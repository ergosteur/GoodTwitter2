import { Logger } from "./logger"
import { unwrap } from "./page-realm"


const _logger = new Logger("react-util")


/**
 * Minimal shape of a React fiber node (only what is used here).
 */
interface Fiber {
    memoizedProps: ReactProps | null
    pendingProps: ReactProps | null
    return: Fiber | null
    child: Fiber | null
    sibling: Fiber | null
}


/**
 * How many fibers to go up / visit at most. Fiber trees on twitter are deep.
 */
const MAX_UP = 150
const MAX_DOWN = 400


/**
 * Gets the React fiber of a DOM element (React 17+: `__reactFiber$<random>`).
 */
function getFiber(element: Element): Fiber | null {
    const el = unwrap(element)
    const key = Object.keys(el).find(e => e.startsWith("__reactFiber$"))
    return key ? el[key] : null
}


/**
 * Gets the props of a fiber.
 */
function getProps(fiber: Fiber): ReactProps | null {
    const props = fiber.memoizedProps ?? fiber.pendingProps
    return props && typeof props == "object" ? props : null
}


/**
 * Searches a prop by name in the fibers of an element.
 *
 * Goes up the tree first (that is where components pass data like `tweet` or `user` down to the
 * elements they render), the element's own props included. If nothing is found, searches a limited
 * number of fibers below the element.
 * @returns a tuple of whether the prop exists and its value
 */
function findProp<T>(element: Element, propName: string): [boolean, T | null] {
    const fiber = getFiber(element)
    if (!fiber)
        return [false, null]

    // up
    let current: Fiber | null = fiber
    for (let i = 0; current && i < MAX_UP; i++, current = current.return) {
        const props = getProps(current)
        if (props && propName in props)
            return [true, props[propName] as T]
    }

    // down (breadth first)
    return findPropBelow<T>(fiber, propName)
}


/**
 * Breadth first search for a prop in the fibers below (and including) a start fiber.
 */
function findPropBelow<T>(start: Fiber, propName: string, limit = MAX_DOWN): [boolean, T | null] {
    const queue: Fiber[] = [start]
    for (let visited = 0; queue.length && visited < limit; visited++) {
        const fiber = queue.shift() as Fiber
        const props = getProps(fiber)
        if (props && propName in props)
            return [true, props[propName] as T]

        if (fiber.child)
            queue.push(fiber.child)
        if (fiber.sibling)
            queue.push(fiber.sibling)
    }
    return [false, null]
}


/**
 * Checks whether a react prop exists for an element.
 * @param element the DOM element
 * @param propName the name of the prop
 */
export function reactPropExists(element: Element, propName: string): boolean {
    return findProp(element, propName)[0]
}


/**
 * Gets a react prop for a DOM element by its name.
 * @param element the DOM element
 * @param propName the name of the prop
 * @param quiet do not log an error if the prop could not be found
 * @returns the value of the prop or null if not found
 */
export function getReactPropByName<T>(element: Element, propName: string, quiet = false): T | null {
    const [found, value] = findProp<T>(element, propName)

    if (!found && !quiet)
        _logger.error(`Error getting react prop "${propName}" from element: `, element)

    return value
}


/**
 * Gets a react prop from the top of the component tree (e.g. the router history).
 * @param propName the name of the prop
 * @param quiet do not log an error if the prop could not be found
 * @returns the value of the prop or null if not found
 */
export function getRootReactPropByName<T>(propName: string, quiet = false): T | null {
    const root = document.querySelector("#react-root")
    if (!root) {
        if (!quiet)
            _logger.error("react root not found")
        return null
    }

    // React 18 (createRoot) stores the root fiber on the container as `__reactContainer$<random>`
    const container = unwrap(root)
    const key = Object.keys(container).find(e => e.startsWith("__reactContainer$"))
    const [found, value] = key ? findPropBelow<T>(container[key], propName, 5000) : [false, null]

    if (!found && !quiet)
        _logger.error(`Error getting react prop "${propName}" from react root`, root)

    return value
}
