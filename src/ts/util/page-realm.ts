/**
 * Helpers for talking to the page's own JavaScript realm.
 *
 * Userscript managers (notably Violentmonkey/Tampermonkey on Firefox) run the script in an
 * isolated sandbox. From there:
 * - changes to built-in prototypes made through `window` are invisible to the page,
 * - expando properties the page put on DOM elements (React's `__reactFiber$…`) are hidden,
 * - objects/functions can't be passed to the page without being cloned/exported into it.
 * Elsewhere (Chrome-based managers using the page context) these helpers are no-ops.
 */

/**
 * The page's window object.
 */
export const pageWindow: any = window.wrappedJSObject ?? (typeof unsafeWindow !== "undefined" ? unsafeWindow : window)


/**
 * Gets a version of an object (e.g. a DOM element) that exposes the properties set by the page.
 * @param obj the object to unwrap
 * @returns the unwrapped object
 */
export function unwrap<T>(obj: T): T {
    return (obj as any)?.wrappedJSObject ?? obj
}


/**
 * Makes a function callable from the page's scope (Firefox sandbox), no-op elsewhere.
 *
 * Also needed for the *original* page functions that get wrapped: calling those directly with the
 * sandbox's `arguments` object fails with "Permission denied to access property length".
 */
export function exportToPage<T extends Function>(fn: T): T {
    return typeof exportFunction === "function" ? exportFunction(fn, pageWindow) : fn
}


/**
 * Clones a plain object into the page's scope (Firefox sandbox), so page functions can read it.
 * No-op elsewhere.
 */
export function cloneToPage<T extends object>(obj: T): T {
    return typeof cloneInto === "function" ? cloneInto(obj, pageWindow) : obj
}


/**
 * Pushes a new history entry through the *page's* history object.
 *
 * `window.history.pushState` from a sandboxed script calls the pristine native function and
 * bypasses the hooks installed on the page (see `overrides.ts`), so `onLocationChange` would
 * never run for it.
 * @param url the url to push
 */
export function pushHistoryState(url: string): void {
    pageWindow.history.pushState(null, "", url)
}
