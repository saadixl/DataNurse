import { useLayoutEffect } from 'react'

const COMPACT = '(max-width: 900px)'

// Several overlays can be open at once; the page unlocks when the last closes.
let locks = 0
let release = null

function lockPage() {
  const { body, documentElement: root } = document
  // iOS Safari still scrolls an `overflow: hidden` page under touch, so on small
  // screens the body is pinned in place and put back where it was afterwards.
  if (window.matchMedia(COMPACT).matches) {
    const y = window.scrollY
    Object.assign(body.style, { position: 'fixed', top: `-${y}px`, left: '0', right: '0' })
    return () => {
      Object.assign(body.style, { position: '', top: '', left: '', right: '' })
      window.scrollTo(0, y)
    }
  }
  root.style.overflow = 'hidden'
  return () => { root.style.overflow = '' }
}

/** Holds the page exactly where it is while an overlay is open. */
export function useScrollLock(active = true) {
  useLayoutEffect(() => {
    if (!active) return undefined
    if (locks++ === 0) release = lockPage()
    return () => {
      if (--locks === 0) {
        release?.()
        release = null
      }
    }
  }, [active])
}

/** For a form that replaces a list: opens at the top, then returns to the list's position. */
export function useSubviewScroll(open) {
  useLayoutEffect(() => {
    if (!open) return undefined
    const y = window.scrollY
    window.scrollTo(0, 0)
    // The list is back in the DOM only after this cleanup's commit.
    return () => { requestAnimationFrame(() => window.scrollTo(0, y)) }
  }, [open])
}
