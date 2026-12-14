// Creates dist/goodtwitter2.dev.user.js: a small *loader* userscript for development.
//
// On every page load the loader fetches the freshly built dist/goodtwitter2.user.js,
// .style.css, .i18n.js (and static/emoji-regex.txt) from a local server and runs the
// bundle with its own GM_* shims, so after a one-time install of the loader a
// `bun run build` + page reload is all that is needed to try a change.
//
// usage: node tools/dev/make-dev-userscript.mjs [port]
//   serve dist/ with: python3 -m http.server <port> --bind 127.0.0.1 --directory dist
//   install http://127.0.0.1:<port>/goodtwitter2.dev.user.js in the userscript manager (once).
//   Re-run this script (and reinstall) only when the userscript header (@match, @grant, ...) changes.
//
// The loader also mirrors console output and uncaught errors into a hidden <gt2-devlog>
// element on <html>, because automation can't read a userscript sandbox's console:
//   [...document.querySelectorAll("gt2-devlog > i")].map(e => e.dataset.l + " " + e.textContent)
import { copyFileSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"

const port = process.argv[2] ?? "8765"
const base = `http://127.0.0.1:${port}`
const dist = resolve("dist")

const source = readFileSync(resolve(dist, "goodtwitter2.user.js"), "utf8")
const headerEnd = "// ==/UserScript=="
const header = source.slice(0, source.indexOf(headerEnd))
if (!header.includes("// ==UserScript==")) throw new Error("no userscript header found in the build")

const devHeader = header
    .replace(/^(\/\/ @name\s+)(.*)$/m, "$1$2 (dev)")
    // the loader fetches everything itself
    .replace(/^\/\/ @(updateURL|downloadURL|require|resource)\s.*\n/gm, "")
    // @connect is needed for GM_xmlhttpRequest to reach the local server
    .replace(/^(\/\/ @connect\s+api\.twitter\.com)$/m, `// @connect       127.0.0.1\n$1`)
if (!devHeader.includes("@connect       127.0.0.1")) throw new Error("could not add @connect")

const loader = String.raw`${devHeader}${headerEnd}

;(() => {
    const BASE = ${JSON.stringify(base)}

    // ---- console mirror (see top of tools/dev/make-dev-userscript.mjs) ----
    const MAX = 1000
    const logRoot = document.createElement("gt2-devlog")
    logRoot.hidden = true
    document.documentElement.appendChild(logRoot)
    const fmt = a => {
        if (typeof a == "string") return a
        if (a instanceof Error) return a.stack || a.message
        if (a instanceof Element) return "<" + a.tagName.toLowerCase() + " " + (a.className || "") + ">"
        try { return JSON.stringify(a) } catch (e) { return String(a) }
    }
    const push = (level, args) => {
        try {
            const i = document.createElement("i")
            i.dataset.l = level
            i.textContent = args.map(fmt).join(" ").slice(0, 2000)
            logRoot.appendChild(i)
            while (logRoot.childElementCount > MAX) logRoot.firstElementChild.remove()
        } catch (e) {}
    }
    for (const level of ["debug", "info", "warn", "error", "log"]) {
        const orig = console[level]
        console[level] = function (...args) { push(level, args); return orig.apply(this, args) }
    }
    window.addEventListener("error", e => push("uncaught", [e.message, e.filename + ":" + e.lineno]))
    window.addEventListener("unhandledrejection", e => push("unhandledrejection", [e.reason]))

    // ---- loader ----
    const fetchText = name => new Promise((res, rej) => GM_xmlhttpRequest({
        method: "GET",
        url: BASE + "/" + name + "?t=" + Date.now(),
        onload: r => r.status == 200 ? res(r.responseText) : rej(new Error(name + ": HTTP " + r.status)),
        onerror: () => rej(new Error(name + ": request failed (is the dev server running?)"))
    }))

    Promise.all(["goodtwitter2.user.js", "goodtwitter2.style.css", "goodtwitter2.i18n.js", "emoji-regex.txt"].map(fetchText))
        .then(([bundle, css, i18nSource, emojiRegex]) => {
            // goodtwitter2.i18n.js is "(() => { window.i18n = {...} })();", reuse its object literal
            const i18n = new Function("const window = {}; " + i18nSource + "; return window.i18n")()
            const resources = { css, emojiRegex }
            const shimGetResourceText = name => {
                if (!(name in resources)) throw new Error("dev loader: unknown resource " + name)
                return resources[name]
            }
            // "console" is passed so the bundle logs into the mirror above (its realm's console is a different object);
            // "unsafeWindow" / "exportFunction" are what a real script manager would provide
            const names = ["GM_addStyle", "GM_getResourceText", "GM_getValue", "GM_info", "GM_setValue", "GM_xmlhttpRequest", "unsafeWindow", "exportFunction", "console", "i18n"]
            const values = [GM_addStyle, shimGetResourceText, GM_getValue, GM_info, GM_setValue, GM_xmlhttpRequest, unsafeWindow, typeof exportFunction == "function" ? exportFunction : undefined, console, i18n]
            console.info("[dev-loader] running bundle (" + bundle.length + " bytes) from " + BASE)
            new Function(...names, bundle)(...values)
        })
        .catch(e => push("loader-error", [e]))
})()
`

copyFileSync(resolve("static/emoji-regex.txt"), resolve(dist, "emoji-regex.txt"))
writeFileSync(resolve(dist, "goodtwitter2.dev.user.js"), loader)
console.log(`wrote dist/goodtwitter2.dev.user.js (loader, assets from ${base})`)
