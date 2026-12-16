import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme/themes.css'
import App from './App.tsx'
import { applyTheme, loadTheme } from './theme/themes'

// Before the first render, so the page never flashes the default theme.
applyTheme(loadTheme(localStorage))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
