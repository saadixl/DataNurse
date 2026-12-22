import { pageToPath } from '../hooks/usePage'

// A real link, so it can be opened in a new tab or copied; a plain click stays in the app.
export function PageLink({ page, onSelect, children, ...rest }) {
  return (
    <a
      href={pageToPath(page)}
      onClick={e => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        onSelect(page)
      }}
      {...rest}
    >
      {children}
    </a>
  )
}
