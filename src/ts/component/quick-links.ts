import { getCurrentUserInfo, getLocalizedString } from "../util/util"
import FavoriteSvg from "@icon/2022/favorite.svg"
import BookmarkSvg from "@icon/2022/bookmark.svg"


export interface QuickLink {
    id: "likes" | "bookmarks"
    href: string
    label: string
    svg: string
}


/**
 * Gets the links to the user's likes and bookmarks.
 *
 * X moved bookmarks and likes onto one "History" page (`/i/history`), and removed the
 * bookmarks entry from the sidebar. The bookmarks link is therefore taken from the sidebar
 * if X still shows one, and falls back to `/i/history`. `/i/bookmarks` redirects there too.
 * Likes use the profile's likes tab, which has always been stable.
 */
export function getQuickLinks(): QuickLink[] {
    const screenName = getCurrentUserInfo().screenName
    const bookmarksHref = document
        .querySelector<HTMLAnchorElement>(`header nav a[href$="/bookmarks"], header nav a[href="/i/history"]`)
        ?.getAttribute("href") ?? "/i/history"

    return [
        {
            id: "likes",
            href: `/${screenName}/likes`,
            label: getLocalizedString("navLikes"),
            svg: FavoriteSvg
        }, {
            id: "bookmarks",
            href: bookmarksHref,
            label: getLocalizedString("navBookmarks"),
            svg: BookmarkSvg
        }
    ]
}
