import { GLOBAL_TOP_OFFSET } from "../constants"
import { onLocationChange } from "./location"
import { exportToPage, pageWindow } from "./page-realm"


/**
 * Overrides various functions to change the behavior of the site.
 *
 * Everything the *page* has to go through (history, scrolling, DOM removal) is patched on the
 * page's window with functions exported into its scope, see `page-realm.ts`.
 */
export function overrideFunctions(): void {
    // remove whitespace when inserting HTML
    // (only used by this script's own templates, so the sandbox's prototype is the right one)
    const Element_insertAdjacentHTML = Element.prototype.insertAdjacentHTML
    Element.prototype.insertAdjacentHTML = function(position, text) {
        Element_insertAdjacentHTML.call(this, position, text.trim())
    }

    // remove "t" search parameter (probably used for tracking?)
    // https://twitter.com/Outrojules/status/1543220843995619328?s=20&t=fCFEatQ_iAtlyiHQCWCxoQ
    const Range_selectNodeContents = exportToPage(pageWindow.Range.prototype.selectNodeContents)
    pageWindow.Range.prototype.selectNodeContents = exportToPage(function(node: Node) {
        node.textContent = node.textContent.replace(/&t=.*$/, "")
        return Range_selectNodeContents.call(this, node)
    })

    // Node removal interception
    const Node_removeChild = exportToPage(pageWindow.Node.prototype.removeChild)
    pageWindow.Node.prototype.removeChild = exportToPage(function<T extends Node>(child: T): T {
        // prevent removal of untranslated tweet texts in timeline
        // (no instanceof: the node comes from the page's realm)
        if (child?.nodeType == Node.ELEMENT_NODE && (child as unknown as HTMLElement).dataset?.testid == "tweetText") {
            return child
        }
        return Node_removeChild.call(this, child)
    })

    // location change: push
    const History_push = exportToPage(pageWindow.History.prototype.pushState)
    pageWindow.History.prototype.pushState = exportToPage(function() {
        const result = History_push.apply(this, arguments)
        onLocationChange("push")
        return result
    })

    // location change: replace
    const History_replace = exportToPage(pageWindow.History.prototype.replaceState)
    pageWindow.History.prototype.replaceState = exportToPage(function() {
        const result = History_replace.apply(this, arguments)
        onLocationChange("replace")
        return result
    })

    // adjust scrollBy with GLOBAL_TOP_OFFSET
    const window_scrollBy = exportToPage(pageWindow.scrollBy)
    pageWindow.scrollBy = exportToPage(function() {
        if (arguments.length == 2) {
            return window_scrollBy.call(this, arguments[0], arguments[1] - GLOBAL_TOP_OFFSET)
        }
        const options = arguments[0]
        if (options && typeof options == "object" && typeof options.top == "number") {
            options.top -= GLOBAL_TOP_OFFSET
        }
        return window_scrollBy.call(this, options)
    })
}
