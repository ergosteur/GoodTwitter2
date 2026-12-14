export {}

// type additions to the global namespace
declare global {
    /**
     * Global helper variable that contains the i18n strings.
     */
    const i18n: {
        [lang: string]: {
            [key: string]: string
        }
    }[]

    /**
     * Firefox content script / sandbox helper: exports a function into the page's scope.
     * Not available (undefined) in other browsers or script managers.
     */
    const exportFunction: undefined | (<T extends Function>(fn: T, targetScope: object, options?: object) => T)

    /**
     * Firefox content script / sandbox helper: clones an object into the page's scope.
     * Not available (undefined) in other browsers or script managers.
     */
    const cloneInto: undefined | (<T extends object>(obj: T, targetScope: object, options?: object) => T)

    interface Window {
        /**
         * Firefox only: the unwrapped page window, when accessed from a sandboxed script.
         */
        wrappedJSObject?: Window

        /**
         * Helper variable for waitForKeyElements.
         * @see waitForKeyElements
         */
        controlObj: any

        /**
         * Temporary user data.
         *
         * Use `getCurrentUserInfo` to get this info.
         * @see getCurrentUserInfo
         */
        userInfo: UserInfo
    }

    interface Node {
        /**
         * Helper attribute for waitForKeyElements.
         * @see waitForKeyElements
         */
        alreadyFound: boolean
    }
}
