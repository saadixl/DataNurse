import { useCallback, useLayoutEffect, useState } from 'react'

// Every page has its own address, so Back, refresh, bookmarks and opening in a
// new tab all work. Page ids stay as the rest of the app knows them:
// 'all', '<reading type id>', 'med:<id>' and 'settings:<name>'.
const PREFIXES = [
  { path: '/medications/', page: 'med:' },
  { path: '/settings/', page: 'settings:' },
  { path: '/readings/', page: '' },
]

export function pageToPath(page) {
  if (page === 'all') return '/'
  const { path, page: prefix } = PREFIXES.find(p => page.startsWith(p.page))
  return path + encodeURIComponent(page.slice(prefix.length))
}

function pathToPage(pathname) {
  const match = PREFIXES.find(p => pathname.startsWith(p.path))
  if (!match) return 'all'
  try {
    const id = decodeURIComponent(pathname.slice(match.path.length).replace(/\/$/, ''))
    return id ? match.page + id : 'all'
  } catch {
    return 'all'
  }
}

// How far down each history entry was, so Back returns to the same place.
const positions = new Map()
const newKey = () => Math.random().toString(36).slice(2)

// Where the page is, including while an overlay has it pinned in place.
function currentY() {
  const { position, top } = document.body.style
  return position === 'fixed' ? -parseFloat(top) || 0 : window.scrollY
}

function readEntry() {
  if (!window.history.state?.key) {
    window.history.replaceState({ key: newKey() }, '')
  }
  return { page: pathToPage(window.location.pathname), key: window.history.state.key }
}

export function usePage() {
  const [entry, setEntry] = useState(readEntry)

  useLayoutEffect(() => {
    window.history.scrollRestoration = 'manual'
  }, [])

  // New pages open at the top; Back and Forward return to where you were.
  useLayoutEffect(() => {
    window.scrollTo(0, positions.get(entry.key) || 0)
    const onPop = () => {
      positions.set(entry.key, currentY())
      setEntry(readEntry())
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [entry.key])

  const navigate = useCallback((page, { replace = false } = {}) => {
    const path = pageToPath(page)
    if (!replace && path === window.location.pathname) return
    positions.set(window.history.state?.key, currentY())
    const key = newKey()
    window.history[replace ? 'replaceState' : 'pushState']({ key }, '', path)
    setEntry({ page, key })
  }, [])

  return [entry.page, navigate]
}
