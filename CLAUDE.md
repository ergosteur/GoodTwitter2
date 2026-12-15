# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

GoodTwitter 2 ("Electric Boogaloo") is a userscript (Tampermonkey/Violentmonkey) that restyles twitter.com / x.com to look like the legacy 2014-era layout. This is the **TypeScript rewrite** (upstream's `1.0.0-beta.N`; this fork's releases are `1.0.0-ergo.N`), which is the default branch of this fork (`ergosteur/GoodTwitter2`). The old single-file jQuery version (0.0.x) lives on the `master` branch, which is a completely different codebase. Upstream is `Bl4Cc4t/GoodTwitter2`; the git remote `upstream` points at it (`git pull upstream typescript-port`).

There is no test suite and no lint script. Twitter's DOM changes often, so most breakage means a selector needs updating. ESLint is not set up (no config, no TypeScript parser). A one-off run with typescript-eslint's recommended rules found no real bugs, only style noise (`prefer-const`, `no-explicit-any`) and deliberate `arguments` use in `util/overrides.ts`. ESLint ignores files outside its config's folder, so to rerun it install `eslint` and `typescript-eslint` in a scratch folder and lint a copy of `src/ts`.

## Commands

The `tools/` scripts run under **Bun** (`packageManager: bun@1.2.17`; Bun 1.4.5 works). `~/.bun/bin` is not on `PATH` in non-login shells, so use `export PATH="$HOME/.bun/bin:$PATH"`. The rollup build alone (`bun run build:js`) also works under Node via `npx rollup -c`.

```sh
bun install
bun run build                       # build:js, then i18n-add-new-strings, then build:i18n -> dist/
bun run build:js                    # rollup -c: userscript + stylesheet only
bun run build:js --watch            # dev loop
bun run build:i18n                  # i18n/*.yml -> dist/goodtwitter2.i18n.js
bun run i18n-add-new-strings        # copy keys missing from other languages out of en.yml
bun run build:icon-maps             # icon/mapping.yml -> src/style/common/icons-*.scss + doc/icons.md table
```

Output is `dist/goodtwitter2.user.js`, `goodtwitter2.style.css` and `goodtwitter2.i18n.js` (`dist` is gitignored).

### The built script does not contain its own CSS and i18n

`rollup.config.js` writes a userscript header whose `@require` (i18n) and `@resource css` point at this fork's **GitHub release assets**, `releases/download/v<package.json version>/goodtwitter2.*`, not at your local build. Installing `dist/goodtwitter2.user.js` therefore runs your JS against the *released* CSS and i18n, so a version must be released (see "Releasing") before an installed script works. To test local CSS or i18n use the dev loop below. `@updateURL`/`@downloadURL` are `releases/latest/download/goodtwitter2.user.js` (the plugin's default adds a `dist/` that can't exist on a release), and `@resource emojiRegex` is `static/emoji-regex.txt` at the version's tag.

## Architecture

Entry point `src/ts/main.ts` runs one IIFE, in order:

1. `Settings.setAllInDom()`.
2. `overrideFunctions()`.
3. `initializeLocation()`.
4. `watchForTweets()`.
5. `initializeStyle()`.
6. The components: `initializeInlineTranslation`, `initializeNavbar`, `initializeSidebar`, `initializeProfile`.
7. The scroll/resize/visibility handlers.

It also imports `../style/main.scss`, which Rollup extracts into the separate CSS file (see the PostCSS pipeline below).

- **Settings → CSS bridge** (`util/settings.ts`): `INITIAL_SETTINGS` holds every option and its default. `Settings.set` stores it with `GM_setValue` and toggles a body class `gt2-opt-<kebab-key>` (numeric options append `-<n>`). The SCSS keys off those classes. Options named `*Sel` are bitmasks edited with `Settings.xor`, and the settings UI in `component/page-settings.ts` writes them as `data-sel` toggles. Adding an option means `INITIAL_SETTINGS`, `page-settings.ts` (the toggle HTML), the `i18n/en.yml` name and `...Desc` strings, and the SCSS.
- **Page routing** (`util/location.ts`, `location.page.ts`, `util/overrides.ts`): Twitter is a single-page app. `overrides.ts` patches `History.pushState/replaceState` (plus `removeChild`, `Range.selectNodeContents` and `window.scrollBy`) **on the page's window** so that `onLocationChange` runs on every navigation. That function sets `body[data-page-type]` (`tweet`, `home`, `search`, `settings`, `profile`, …) and `data-page-pathname`, which the SCSS keys off. `onPage()` matches the current path against nested path objects, and `MODAL_PAGES` in `constants.ts` lists the modal routes. To push history from the script use `pushHistoryState()`, never `window.history.pushState` (see the next section).
- **DOM hooks** (`util/util.ts`): `waitForElements` is a jQuery-free `waitForKeyElements` built on `MutationObserver`; it marks handled nodes with `node.alreadyFound`. `watchForElementChanges` and `watchForMultipleElementChanges` re-run a callback when a source element changes, which is how elements are cloned into the navbar, sidebars and legacy profile. Selectors lean on `data-testid` attributes, positional `:nth-child` chains and SVG `path[d^=…]` fingerprints (`getSvgSelector`).
- **React internals** (`util/react-util.ts`): tweet and user data is read from React fibers, not scraped from the DOM. `getReactPropByName(el, "tweet")` reads `__reactFiber$…` from the element, walks up the `return` chain looking at `memoizedProps`, then does a bounded breadth-first search below it (e.g. `entry` lives *below* `cellInnerDiv`). `getRootReactPropByName("history")` searches down from the `__reactContainer$…` root fiber (React 18, there is no `_reactRootContainer` anymore). `navigate()` uses the router history found that way. Fragile across Twitter deploys.
- **Twitter API**: `util/request.ts` (`GM_xmlhttpRequest` with the page's `ct0` CSRF cookie and the public bearer token, always against `location.origin`) is only used for tweet translation now. The v1.1 `statuses/show` endpoints are gone (404), and X no longer sends a tweet's `source` at all, so the source label cannot be restored.
- **Theming** (`style.ts`): detects the user's Twitter theme, accent colour, font size and scrollbar width, and sets `html[data-theme]` and CSS variables (`--color-raw-accent-normal`, `--font-size`, `--font-family-override`, …). The stylesheet is added with `GM_addStyle`. The old `$userColor`-style string substitution no longer exists.
- **i18n**: `i18n/*.yml` is compiled into a global `window.i18n` (`goodtwitter2.i18n.js`, loaded by `@require`). `getLocalizedString(key)` falls back to English per key. The build strips strings tagged `# TODO translation missing!`. `en.yml` is the source of truth.

### Sandbox vs. page realm (Firefox)

Violentmonkey/Tampermonkey on Firefox run the script in an isolated sandbox. From there the script sees pristine natives (so patching `History.prototype` through `window` never reaches the page), cannot see the expando properties the page puts on elements (`__reactFiber$…`), and cannot hand plain objects/functions to page code. `util/page-realm.ts` is the one place that deals with it: `pageWindow` (`window.wrappedJSObject`), `unwrap()`, `exportToPage()` (also wrap *original* page functions you call with `arguments`, or you get "Permission denied to access property length"), `cloneToPage()` and `pushHistoryState()`. On Chrome these are no-ops. The header therefore needs `@grant unsafeWindow`.

### Branding / feature removal

- `component/branding.ts`: swaps the X logo `<path d>` for the bird (`birdIcon` option), rewrites interface strings (`brandText`: X→Twitter, Post→Tweet, Repost→Retweet, english only for the post words; user content such as tweets, bios, names, messages and inputs is skipped via `USER_CONTENT_SELECTOR`), and marks "primary" pill buttons (black, or white in dark themes) with `.gt2-primary-button`, which `component/branding.scss` paints in the accent colour with an inset `box-shadow` (not `background-color`, so the detection can keep reading X's own colour).
- `component/quick-links.ts` supplies the Likes and Bookmarks links shown in the navbar dropdown and under the dashboard card. X removed the Bookmarks sidebar entry and moved bookmarks and likes onto one "History" page: `/i/history` (Bookmarks tab) and `/i/history/likes`. `/<user>/likes` and `/i/bookmarks` redirect there in-app. The bookmarks href is read from X's own nav when present, so a revert by X keeps working.
- `component/no-grok-premium.scss` hides Grok and Premium/verification upsells by stable `href`/`data-testid`/`aria-label` values. Never use substring matches on test ids or labels: user handles end up in them.

### Dev loop (Firefox + Violentmonkey, no reinstall per change)

```sh
bun run build                                   # or: bun run build:js
node tools/dev/make-dev-userscript.mjs          # once, and again whenever the userscript header changes
python3 -m http.server 8765 --bind 127.0.0.1 --directory dist
```

Install `http://127.0.0.1:8765/goodtwitter2.dev.user.js` once (it is a stub that fetches `dist/dev-runtime.js`, which runs the freshly built bundle with the css/i18n from `dist/` on every page load; reinstall only after a header change). After that `bun run build:js` + a page reload is enough. The runtime mirrors console output and uncaught errors into `<gt2-devlog>` on `<html>`: `[...document.querySelectorAll("gt2-devlog > i")].map(e => e.dataset.l + " " + e.textContent)`. Limitation: the runtime runs the bundle via `new Function`, which some direct page loads (e.g. `/settings/account`) block with a CSP error (`stub-error`); load `/home` first and navigate in-app instead. The real script is injected by the manager and is not affected.

### Releasing

The header URLs only resolve once the release exists. After bumping the version and the changelog: `bun run build`, commit and push, then `git tag v<version> && git push origin v<version>` and `gh release create v<version> dist/goodtwitter2.user.js dist/goodtwitter2.style.css dist/goodtwitter2.i18n.js --title ... --notes ...`. Keep it a normal (non-pre) release, `releases/latest` ignores pre-releases and that is what `@updateURL` uses. The header's `@icon` and `@resource emojiRegex` are raw URLs at the version's tag (`static/icon.png`, `static/emoji-regex.txt`), so they only resolve once the tag is pushed. A GitHub login without the `workflow` scope can't create the tag through `gh release create`: push the tag with git first and use `--verify-tag`.

### Styles and icons

`src/style/main.scss` pulls in `common/`, `component/`, `page/`, `global` and `responsive`. Rollup runs it through PostCSS (`postcss-inline-svg`, the local `tools/build/postcss-plugin.svg-as-selector.js`, autoprefixer, cssnano) into a single extracted CSS file. SVGs are imported as strings through the `@icon/*` and `@/*` aliases (set in both `tsconfig.json` and `babel.config.json`), and Rollup adds `class="gt2-icon"` to them. `src/style/common/icons-2014-rosetta.scss` and `icons-2017-edge.scss` are **generated** from `icon/mapping.yml`, so edit the mapping and rerun `build:icon-maps` instead. The icon sets live under `icon/` (`2014-rosetta`, `2017-edge`, `2022`).

### Compatibility

Babel (`babel.config.json`) targets old browsers (Chrome 67, Firefox 60, Safari 11.1, Edge 17) and injects core-js polyfills by usage, so the bundle is large and full of `requireXxx()` wrappers. Read `src/`, not `dist/`.

## Gotchas

- Version bump = `package.json` `version` (it feeds the header and the release-asset URLs) plus a `doc/changelog.md` entry; the update notice links to that file on this fork. The upstream-style `-beta.N` numbers are not used here, this fork's releases are `1.0.0-ergo.N`.
