import BirdSvg from "@icon/vendor/twitter-bird.svg"
import { Settings } from "../util/settings"
import { Logger } from "../util/logger"
import { getLanguage, waitForElements } from "../util/util"


const _logger = new Logger("component", "branding")


/**
 * Start of the path data (`d` attribute) of the different versions of the X logo.
 */
const X_LOGO_PATH_PREFIXES = [
    // current logo used by the site
    "M21.742 21.75l-7.563-11.179",
    // variant used on some pages
    "M18.244 2.25h3.308l-7.227"
]


/**
 * Entry function for the branding adjustments (replacing X with Twitter).
 */
export function initializeBranding(): void {
    // @option birdIcon
    if (Settings.get("birdIcon"))
        replaceXLogos()

    replaceBrandingTexts()
    recolorPrimaryButtons()
}


/**
 * Replaces all X logos with the Twitter bird.
 *
 * The logo is always an svg with a single path, so exchanging the path data is enough. This works
 * for all places the logo is used and does not depend on css masks (which behave differently
 * across browsers).
 * @option birdIcon
 */
function replaceXLogos(): void {
    const birdPath = BirdSvg.match(/<path d="([^"]+)"/)?.[1]
    if (!birdPath) {
        _logger.error("could not extract the bird path")
        return
    }

    const selector = X_LOGO_PATH_PREFIXES.map(prefix => `svg path[d^="${prefix}"]`).join(", ")
    waitForElements(selector, path => {
        path.setAttribute("d", birdPath)
        path.closest("svg")?.classList.add("gt2-bird")
        _logger.debug("replaced X logo with the twitter bird")
    }, {
        waitOnce: false
    })
}


/**
 * Elements whose texts are made by users (tweets, bios, names, messages, input) and must never be
 * rewritten. `[lang]` marks user generated texts, but is also set on <html>.
 */
const USER_CONTENT_SELECTOR = [
    "[lang]:not(html)",
    "[contenteditable]",
    "[role=textbox]",
    "[data-testid=tweetText]",
    "[data-testid=UserDescription]",
    "[data-testid=User-Name]",
    "[data-testid=UserName]",
    "[data-testid=UserCell]",
    "[data-testid=trend]",
    "[data-testid=messageEntry]",
    "[data-testid^=card]",
    "gt2-devlog",
    "script",
    "style",
    "textarea",
    "input"
].join(", ")

/**
 * Quick check whether a text might contain something to replace.
 */
const BRANDING_QUICK_CHECK = /\bX\b|\b(re)?post(s|ed|ing)?\b/i

const BRANDING_ATTRIBUTES = ["aria-label", "placeholder", "alt", "title"]


/**
 * Whether the match at the given offset is part of a handle, hashtag, path or the like.
 */
function isInsideToken(text: string, offset: number, length: number): boolean {
    const before = text[offset - 1] ?? ""
    const after = text[offset + length] ?? ""
    return /[@#\/._\-]/.test(before) || /[_\/@#]/.test(after) || (after == "." && /\w/.test(text[offset + length + 1] ?? ""))
}


/**
 * Replaces X related wording with the Twitter wording in a text from the user interface.
 * - "X" -> "Twitter"
 * - "Post" -> "Tweet" and "Repost" -> "Retweet" (all forms, only for english)
 * @param text the original text
 * @returns the text with the Twitter wording
 */
export function brandText(text: string): string {
    if (!BRANDING_QUICK_CHECK.test(text))
        return text

    let out = text

    // posts -> tweets (english only: the other languages have their own translations)
    if (getLanguage().startsWith("en")) {
        out = out.replace(/\b(re)?post(s|ed|ing)?\b/gi, (match, re, suffix, offset, full) => {
            if (isInsideToken(full, offset, match.length))
                return match
            return `${re ? "Retweet" : "Tweet"}${(suffix ?? "").toLowerCase()}`
        })
    }

    // the company name
    out = out
        .replace(/\bX Corp\.?/g, "Twitter, Inc.")
        .replace(/\bX\b/g, (match, offset, full) => isInsideToken(full, offset, 1) ? match : "Twitter")

    return out
}


/**
 * Processes a single text node.
 */
function brandTextNode(node: Text): void {
    const original = node.nodeValue
    if (!original || original.length > 400 || !BRANDING_QUICK_CHECK.test(original))
        return

    const parent = node.parentElement
    if (!parent || parent.closest(USER_CONTENT_SELECTOR))
        return

    const branded = brandText(original)
    if (branded != original)
        node.nodeValue = branded
}


/**
 * Processes the attributes of a single element (aria-label, ...).
 */
function brandAttributes(element: Element): void {
    for (const name of BRANDING_ATTRIBUTES) {
        const original = element.getAttribute(name)
        if (!original || original.length > 400 || !BRANDING_QUICK_CHECK.test(original))
            continue

        if (element.closest(USER_CONTENT_SELECTOR))
            return

        const branded = brandText(original)
        if (branded != original)
            element.setAttribute(name, branded)
    }
}


/**
 * Processes a node and everything below it.
 */
function brandNode(node: Node): void {
    if (node.nodeType == Node.TEXT_NODE) {
        brandTextNode(node as Text)
        return
    }

    if (node.nodeType != Node.ELEMENT_NODE)
        return

    const element = node as Element
    brandAttributes(element)
    element.querySelectorAll(BRANDING_ATTRIBUTES.map(e => `[${e}]`).join(", ")).forEach(brandAttributes)

    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let text = walker.nextNode(); text; text = walker.nextNode())
        brandTextNode(text as Text)
}


/**
 * Replaces X related wording in the user interface, and keeps doing so for everything that is added
 * or changed later on.
 */
function replaceBrandingTexts(): void {
    brandNode(document.body)

    new MutationObserver(records => {
        for (const record of records) {
            if (record.type == "characterData")
                brandNode(record.target)
            else if (record.type == "attributes")
                brandAttributes(record.target as Element)
            else
                record.addedNodes.forEach(brandNode)
        }
    }).observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: BRANDING_ATTRIBUTES
    })
    _logger.debug("replacing branding texts")
}


/**
 * Background colors of the primary buttons (Follow, Post, ...): black in the light theme,
 * white in the dark ones.
 */
const PRIMARY_BUTTON_COLORS = ["rgb(15, 20, 25)", "rgb(239, 243, 244)", "rgb(231, 233, 234)"]

/**
 * Class for primary buttons, which are shown in the accent color (twitter blue) instead.
 */
const PRIMARY_BUTTON_CLASS = "gt2-primary-button"


/**
 * Checks whether a button is a primary button and (un)marks it accordingly.
 */
function checkPrimaryButton(button: Element): void {
    const height = button.getBoundingClientRect().height
    let isPrimary = false

    if (height >= 20 && height <= 70) {
        const style = getComputedStyle(button)
        isPrimary = PRIMARY_BUTTON_COLORS.includes(style.backgroundColor) && parseFloat(style.borderTopLeftRadius) >= 12
    }

    if (isPrimary != button.classList.contains(PRIMARY_BUTTON_CLASS))
        button.classList.toggle(PRIMARY_BUTTON_CLASS, isPrimary)
}


/**
 * Marks primary buttons so they can be recolored with the accent color via css.
 *
 * Buttons change their state (Follow -> Following) by changing their classes, so a class
 * change on a button triggers another check.
 */
function recolorPrimaryButtons(): void {
    const selector = "button, [role=button]"
    const check = (node: Node) => {
        if (node.nodeType != Node.ELEMENT_NODE)
            return
        const element = node as Element
        if (element.matches(selector))
            checkPrimaryButton(element)
        element.querySelectorAll(selector).forEach(checkPrimaryButton)
    }

    check(document.body)

    new MutationObserver(records => {
        for (const record of records) {
            if (record.type == "attributes") {
                if ((record.target as Element).matches(selector))
                    checkPrimaryButton(record.target as Element)
            } else {
                record.addedNodes.forEach(check)
            }
        }
    }).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class"]
    })
}
