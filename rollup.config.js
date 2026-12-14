import commonjs from "@rollup/plugin-commonjs"
import resolve from "@rollup/plugin-node-resolve"
import babel from "@rollup/plugin-babel"
import replace from "@rollup/plugin-replace"
import postcss from "rollup-plugin-postcss"
import autoprefixer from "autoprefixer"
import cssnano from "cssnano"
import inlineSvg from "postcss-inline-svg"
import addUserscriptHeaderTemp from "rollup-plugin-add-userscript-header"
import { string } from "rollup-plugin-string"
import svgAsSelector from "./tools/build/postcss-plugin.svg-as-selector.js"
import pkg from "./package.json" with { type: "json" }

// TODO: fix this import later(tm)
const addUserscriptHeader = addUserscriptHeaderTemp["default"]

const extensions = [".js", ".ts"]

export default {
    input: "./src/ts/main.ts",
    plugins: [
        // scss
        postcss({
            extract: "goodtwitter2.style.css",
            plugins: [
                inlineSvg(),
                svgAsSelector(),
                autoprefixer(),
                cssnano()
            ],
            sourceMap: "inline"
        }),

        // ts
        commonjs(),
        resolve({
            extensions,
        }),
        babel({
            extensions,
            babelHelpers: "bundled",
            include: ["src/**/*"]
        }),
        replace({
            include: "**/*.svg",
            preventAssignment: true,
            delimiters: ["", ""],
            values: {
                "<svg": `<svg class="gt2-icon"`
            }
        }),
        string({
            include: "**/*.svg"
        }),
        addUserscriptHeader({
            meta: {
                contributor: "ergosteur",
                icon: `https://raw.githubusercontent.com/ergosteur/GoodTwitter2/v${pkg.version}/static/icon.png`,
                "run-at": "document-body",
                match: [
                    "https://twitter.com/*",
                    "https://mobile.twitter.com/*",
                    "https://x.com/*",
                    "https://mobile.x.com/*"
                ],
                exclude: [
                    "https://twitter.com/i/cards/*",
                    "https://twitter.com/i/tweetdeck",
                    "https://twitter.com/i/release_notes",
                    "https://twitter.com/*/privacy",
                    "https://twitter.com/*/tos",
                    "https://twitter.com/account/access",
                ].map(e => [e, e.replace("//twitter", "//x")]).flat(),
                grant: [
                    // page-realm access (history/scroll hooks), see src/ts/util/overrides.ts
                    "unsafeWindow"
                ],
                connect: [
                    "api.twitter.com",
                    "api.x.com",
                    "twitter.com",
                    "x.com"
                ],
                // asset names on a release are flat, so no `dist/` (the plugin's default would add it)
                downloadURL: "https://github.com/ergosteur/GoodTwitter2/releases/latest/download/goodtwitter2.user.js",
                updateURL: "https://github.com/ergosteur/GoodTwitter2/releases/latest/download/goodtwitter2.user.js",
                require: [
                    `releases/download/v${pkg.version}/goodtwitter2.i18n.js`
                ],
                resource: {
                    css: `releases/download/v${pkg.version}/goodtwitter2.style.css`,
                    emojiRegex: `https://raw.githubusercontent.com/ergosteur/GoodTwitter2/v${pkg.version}/static/emoji-regex.txt`
                }
            }
        })
    ],

    output: [{
        file: pkg.main,
        format: "iife",
        name: pkg.name
    }]
}
