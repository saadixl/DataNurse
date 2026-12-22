import { useEffect, useRef } from 'react'
import { useScrollLock } from '../hooks/useScroll'
import { CloseIcon } from './icons'

export function Modal({ title, onClose, children }) {
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  useScrollLock()

  useEffect(() => { closeRef.current = onClose }, [onClose])

  useEffect(() => {
    const opener = document.activeElement
    ref.current?.focus({ preventScroll: true })
    const onKey = (e) => {
      if (e.key === 'Escape') closeRef.current()
      if (e.key !== 'Tab') return
      const items = ref.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')
      const first = items[0]
      const last = items[items.length - 1]
      const at = document.activeElement
      if (e.shiftKey && (at === first || at === ref.current)) { e.preventDefault(); last?.focus() }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus?.({ preventScroll: true })
    }
  }, [])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" ref={ref} tabIndex={-1} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><CloseIcon /></button>
        </div>
        {children}
      </div>
    </div>
  )
}
