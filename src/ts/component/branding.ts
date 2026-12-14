import BirdSvg from "@icon/vendor/twitter-bird.svg"
import { Settings } from "../util/settings"
import { Logger } from "../util/logger"
import { waitForElements } from "../util/util"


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
