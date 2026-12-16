import { useState } from 'react'
import { applyTheme, loadTheme, saveTheme, type Theme, THEMES, type ThemeId } from './themes'
import './ThemesPage.css'
import { BlurIn } from '../layout/BlurIn'

function ThemePreview({ theme }: { theme: Theme }) {
  const [background, surface, accent] = theme.swatches
  return (
    <span className="theme-preview" style={{ background }} aria-hidden="true">
      <span className="theme-preview-sidebar" style={{ background: surface }} />
      <span className="theme-preview-page" style={{ background: surface }}>
        <span className="theme-preview-title" style={{ background: accent }} />
        <span className="theme-preview-cards">
          <span style={{ background: accent }} />
          <span style={{ background: background }} />
          <span style={{ background: background }} />
        </span>
      </span>
    </span>
  )
}

export function ThemesPage() {
  const [current, setCurrent] = useState<ThemeId>(() => loadTheme(localStorage))
  const [notSaved, setNotSaved] = useState(false)
  const currentName = THEMES.find((theme) => theme.id === current)?.name

  const choose = (id: ThemeId) => {
    applyTheme(id)
    setCurrent(id)
    setNotSaved(!saveTheme(localStorage, id))
  }

  return (
    <div className="themes-page">
      <p className="eyebrow">// Themes</p>
      <BlurIn as="h1" className="page-title" text="~Pick ~the room ~you're playing" />
      <p className="themes-subtitle">The whole app changes with it. b2b remembers your pick.</p>

      <p className="notice notice-success" role="status">
        Now playing: {currentName}
      </p>
      {notSaved && (
        <p className="notice notice-waiting" role="alert">
          This browser is blocking saved data, so the theme resets when you reload.
        </p>
      )}

      <ul className="theme-grid">
        {THEMES.map((theme) => (
          <li key={theme.id}>
            <button
              className="theme-card"
              onClick={() => choose(theme.id)}
              aria-pressed={theme.id === current}
            >
              <ThemePreview theme={theme} />
              <span className="theme-card-name">
                {theme.name}
                {theme.id === current && <span className="theme-card-badge">On</span>}
              </span>
              <span className="theme-card-vibe">{theme.vibe}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
