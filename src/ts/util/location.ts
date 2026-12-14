import { removeSearch } from "../component/navbar"
import { addSettings, addSettingsMenuEntry, hideSettings } from "../component/page-settings"
import { brandText } from "../component/branding"
import { TITLE_ADJUSTMENTS } from "../constants"
import { onModal, onPage } from "./location.page"
import { Logger } from "./logger"
import { Settings } from "./settings"
import { enableLatestTweets, resetLatestTweetsSwitch } from "./timeline"
import { addSourceLabel, labelMoreTweetsElement, scrollTweetUp } from "./tweet"
import { isLoggedIn, waitForElements, watchForElementChanges } from "./util"


const _logger = new Logger("location")


/**
 * Entry function for all location adjustments.
 */
export function initializeLocation(): void {
    window.addEventListener("popstate", function() {
        onLocationChange("pop")
    })

    onLocationChange("init")
    watchTitle()
    if (Settings.get("birdIcon"))
        watchFavicon()
}


/**
 * Sets the type of the page.
 * @param type type of the page
 */
function setPageType(type: string): void {
    if (document.body.dataset.pageType != type) {
        document.body.dataset.pageType = type
        _logger.debug(`page type set to: ${type}`)
    }
}


/**
 * Resets the page type.
 */
function resetPageType(): void {
    delete document.body.dataset.pageType
    _logger.debug("reset page type")
}


/**
 * Sets the current page as an error page.
 */
function setErrorPage(): void {
    document.body.dataset.pageError = "true"
    _logger.debug("on error page")
}


/**
 * Watches the page title for changes and modifies it if necessary.
 *
 * The whole <head> is observed (not a single <title> node), because the site updates the title
 * on every route change and may replace the element.
 */
function watchTitle(): void {
    const apply = () => {
        const adjustment = TITLE_ADJUSTMENTS.find(e => e.location == location.pathname)
        if (adjustment)
            changeTitle(adjustment.title)

        // " / X" -> " / Twitter"
        const title = document.querySelector("title")
        const branded = title && brandText(title.textContent)
        if (title && branded != title.textContent)
            title.textContent = branded
    }

    new MutationObserver(apply).observe(document.head ?? document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true
    })
    apply()
}


function watchFavicon(): void {
    watchForElementChanges(`head [rel="shortcut icon"]:not(.gt2-favicon)`, favicon => {
        const href = favicon.getAttribute("href").replace(".3", ".2")
        _logger.debug("resetting favicon to twitter bird:", href)
        document.querySelector(".gt2-favicon")?.remove()
        favicon.insertAdjacentHTML("beforebegin", /*html*/`<link rel="shortcut icon" class="gt2-favicon" href="${href}">`)
    })
}


/**
 * Changes the current page title, keeping the notification counter prefix, e.g. "(3) "
 * and the site name suffix, e.g. " / X".
 * @param newTitle the new title of the page
 */
export function changeTitle(newTitle: string): void {
    const title = document.querySelector("title")
    if (!title) {
        _logger.debug("title element does not exist (yet)")
        return
    }

    const [, prefix = "", , suffix = " / Twitter"] = title.textContent.match(/^(\(.*?\) )?(.*?)( \/ [^/]+)?$/) ?? []
    const newContent = `${prefix}${newTitle}${suffix}`
    if (title.textContent != newContent) {
        title.setAttribute("content-old", title.textContent)
        title.textContent = newContent
        title.setAttribute("content", newContent)
        _logger.debug(`title changed to "${newContent}"`)
    }
}


/**
 * Resets the page title to the last one.
 */
export function resetTitle(): void {
    const title = document.querySelector("title")
    if (!title)
        return

    const oldContent = title.getAttribute("content-old")
    if (oldContent) {
        title.setAttribute("content", oldContent)
        title.removeAttribute("content-old")
        title.textContent = oldContent
        _logger.debug("reset title to: ", oldContent)
    }
}


/**
 * Changes to apply to the page whenever a location change happens.
 * Gets called by push/pop/replace event listeners.
 * @param type type of the change event
 */
export function onLocationChange(type: string): void {
    _logger.info(`location change: [${type}] ${location.pathname}`)

    document.body.dataset.pagePathname = location.pathname.slice(1)

    // switch to the latest tweets again the next time the home page gets visited
    if (!onPage(["home"]) && !onModal())
        resetLatestTweetsSwitch()

    // not logged in
    if (!isLoggedIn()) {
        document.body.classList.add("gt2-not-logged-in")
    }

    // error
    delete document.body.dataset.pageError
    waitForElements(`main > div > div > div [data-testid=error-detail]`, e => {
        if (!onPage({ settings: ["gt2"] })) {
            setErrorPage()
        }
    }, { waitOnce: false })

    // tweet
    if (onPage({
        "*": ["status"],
        i: { web: ["status"] }
    }) && !onPage({
        "*": { "status": { "*": { "retweets": ["with_comments"] } } },
        i: { web: { "status": { "*": { "retweets": ["with_comments"] } } } }
    })) {
        setPageType("tweet")

        addSourceLabel()
        labelMoreTweetsElement()
        scrollTweetUp(75)
    }

    // home
    else if (onPage(["home"])) {
        setPageType("home")

        enableLatestTweets()
    }

    // search/explore
    else if (onPage(["search", "explore"])) {
        setPageType("search")

        // remove navbar search
        removeSearch()
    }

    // settings
    else if (onPage(["settings"]) && !onModal()) {
        setPageType("settings")
        addSettingsMenuEntry()

        if (onPage({settings: ["gt2"]})) {
            changeTitle("GoodTwitter2")
            addSettings()
        } else {
            resetTitle()
            hideSettings()
        }
    }

    // messages
    else if (onPage(["messages"])) {
        setPageType("messages")
    }

    // 404
    else if (onPage(["404"])) {
        setErrorPage()
    }

    else if (onModal()) {
        _logger.debug("on modal")
    }

    // unhandled / not important
    else if (onPage(["hashtag", "i", "places", "notifications"]) || onPage({
        "*": ["communities", "followers", "followers_you_follow", "following", "lists", "moments", "status", "topics"],
    })) {
        _logger.warn("on unhandled page")
        resetPageType()
    }

    // profile page
    else if (!onModal() || onPage({intent: ["user"]})) {
        setPageType("profile")

        // @option profileMediaRedirect
        if (Settings.get("profileMediaRedirect") && !location.pathname.endsWith("/media")) {
            waitForElements(`[href$="/media"][aria-selected=false]`, e => e.click())
            _logger.debug("redirected to /media page")
        }
    }

    // unhandled modals
    else {
        _logger.warn("on unhandled modal")
        // resetPageType()
    }
}
