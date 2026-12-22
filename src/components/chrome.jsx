import { useState, useEffect } from 'react'
import { loginWithGoogle, consumeRedirectError } from '../firebase'
import { dayKey, todayProgress, progressState } from '../medications'
import { HomeIcon, MenuIcon, PlusIcon, CloseIcon } from './icons'
import { PageLink } from './PageLink'
import { useScrollLock } from '../hooks/useScroll'
import { SETTINGS_PAGES } from './settingsPages'

export function LoginScreen() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    consumeRedirectError().then(err => {
      if (err && err.code !== 'auth/popup-closed-by-user') {
        setError('Sign-in failed. Please try again.')
      }
    })
  }, [])

  async function handleLogin() {
    setLoading(true)
    setError(null)
    try {
      await loginWithGoogle()
    } catch (err) {
      if (err.code !== 'auth/popup-closed-by-user') {
        setError('Sign-in failed. Please try again.')
      }
    }
    setLoading(false)
  }

  return (
    <div className="login-screen">
      <svg className="login-trace" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d="M0 170h330l30-40 28 40h60l26 20 34-170 40 250 32-100h70l36-54 40 54h474" />
      </svg>
      <div className="login-card">
        <div className="login-brand"><BrandMark size={36} /> DataNurse</div>
        <h1>Know your numbers.</h1>
        <p>Track readings and medications, and see how they trend over time.</p>
        <button className="btn btn-google" onClick={handleLogin} disabled={loading}>
          <svg viewBox="0 0 24 24" width="20" height="20">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          {loading ? 'Signing in...' : 'Sign in with Google'}
        </button>
        {error && <p className="error-text">{error}</p>}
      </div>
    </div>
  )
}

export function SkeletonReadings() {
  return (
    <div className="card">
      <div className="skeleton skeleton-text" style={{ width: 120, marginBottom: 20 }} />
      {[1, 2, 3, 4, 5].map(i => <div key={i} className="skeleton skeleton-row" />)}
    </div>
  )
}

export function SkeletonStatCards() {
  return (
    <div className="stat-cards">
      {[1, 2, 3].map(i => (
        <div key={i} className="stat-card">
          <div className="skeleton skeleton-text" style={{ width: 80, height: 11, marginBottom: 8 }} />
          <div className="skeleton skeleton-text" style={{ width: 60, height: 26, marginBottom: 8 }} />
          <div className="skeleton skeleton-text" style={{ width: 100, height: 11 }} />
        </div>
      ))}
    </div>
  )
}

export function SkeletonChart() {
  return (
    <div className="chart-card">
      <div className="skeleton skeleton-text" style={{ width: 180, height: 14, marginBottom: 16 }} />
      <div className="skeleton skeleton-chart" />
    </div>
  )
}

export function Toast({ toasts, onDismiss }) {
  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type || 'success'}${t.action ? ' toast-with-action' : ''}`}>
          <span>{t.message}</span>
          {t.action && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                t.action.onClick()
                onDismiss(t.id)
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

export function BrandMark({ size = 32 }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={size * 0.66} height={size * 0.66}>
        <path d="M2.5 13.5h4.2l2.6-6.5 4.6 11 2.6-4.5h5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

export function PageHeader({ title, color, lead }) {
  return (
    <header className="page-header">
      <h1 className="page-title">
        {color && <span className="dot" style={{ background: color }} />}
        {title}
      </h1>
      {lead && <p className="page-lead">{lead}</p>}
    </header>
  )
}

function NavItem({ active, page, onSelect, children }) {
  return (
    <PageLink page={page} onSelect={onSelect} className={`sidebar-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
      {children}
    </PageLink>
  )
}

// A fixed column on wide screens; on small ones it slides in from the header's menu button.
export function Sidebar({ definitions, medications, medicationLogs, page, onSelect, onAdd, counts, total, open, onClose }) {
  const day = dayKey()
  useScrollLock(open)

  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
      <nav className={`sidebar ${open ? 'sidebar-open' : ''}`} aria-label="Main">
        <div className="sidebar-top">
          <PageLink page="all" onSelect={onSelect} className="brand">
            <BrandMark /> DataNurse
          </PageLink>
          <button type="button" className="icon-btn sidebar-close" onClick={onClose} aria-label="Close menu"><CloseIcon /></button>
        </div>

        {definitions.length > 0 && (
          <button type="button" className="btn btn-primary sidebar-add" onClick={onAdd}>
            <PlusIcon size={16} /> Add reading
          </button>
        )}

        <div className="sidebar-section">
          <NavItem active={page === 'all'} page="all" onSelect={onSelect}>
            <HomeIcon />
            <span className="sidebar-item-name">Home</span>
            <span className="sidebar-count">{total}</span>
          </NavItem>
        </div>

        {definitions.length > 0 && (
          <div className="sidebar-section">
            <div className="sidebar-label">Readings</div>
            {definitions.map(d => (
              <NavItem key={d.id} active={page === d.id} page={d.id} onSelect={onSelect}>
                <span className="dot sidebar-dot" style={{ background: d.color || 'var(--ink)' }} />
                <span className="sidebar-item-name">{d.name}</span>
                <span className="sidebar-count">{counts[d.id] || 0}</span>
              </NavItem>
            ))}
          </div>
        )}

        {medications.length > 0 && (
          <div className="sidebar-section">
            <div className="sidebar-label">Medications</div>
            {medications.map(m => {
              const progress = todayProgress(m, medicationLogs, day)
              return (
                <NavItem key={m.id} active={page === `med:${m.id}`} page={`med:${m.id}`} onSelect={onSelect}>
                  <span className={`dose-pips pips-${progressState(progress)}`} aria-hidden="true">
                    {progress.slots.map((slot, i) => <i key={slot.key} className={i < progress.taken ? 'on' : ''} />)}
                  </span>
                  <span className="sidebar-item-name">{m.name}</span>
                  <span className="sidebar-count">{progress.taken}/{progress.total}</span>
                </NavItem>
              )
            })}
          </div>
        )}

        <div className="sidebar-section sidebar-footer">
          <div className="sidebar-label">Settings</div>
          {SETTINGS_PAGES.map(({ id, label, Icon }) => (
            <NavItem key={id} active={page === id} page={id} onSelect={onSelect}>
              <Icon />
              <span className="sidebar-item-name">{label}</span>
            </NavItem>
          ))}
        </div>
      </nav>
    </>
  )
}

// Site header for screens too narrow for the sidebar.
export function TopBar({ menuOpen, canAdd, onSelect, onAdd, onMenu }) {
  return (
    <header className="top-bar">
      <button type="button" className="icon-btn" onClick={onMenu} aria-label="Open menu" aria-expanded={menuOpen}>
        <MenuIcon />
      </button>
      <PageLink page="all" onSelect={onSelect} className="brand">
        <BrandMark size={28} /> DataNurse
      </PageLink>
      {canAdd && (
        <button type="button" className="btn btn-primary top-bar-add" onClick={onAdd}>
          <PlusIcon size={16} /> Add reading
        </button>
      )}
    </header>
  )
}
