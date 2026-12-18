import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { useAuthStore } from './store/authStore'

// The site has one (light) theme. Remove theme settings saved by older versions.
localStorage.removeItem('gbed-personal-theme')
localStorage.removeItem('gbed-personal-theme-light-default')
// Older versions kept the signed-in user (and role) here. The server owns it now.
localStorage.removeItem('gbed-personal-user')

// After a new version goes live, an open tab asks for files that are gone: load the new version
window.addEventListener('vite:preloadError', (e) => {
  const last = Number(sessionStorage.getItem('gbed-reloaded')) || 0
  if (Date.now() - last < 30_000) return // just tried: let the error show
  sessionStorage.setItem('gbed-reloaded', String(Date.now()))
  e.preventDefault()
  window.location.reload()
})

// Ask the server who is signed in
useAuthStore.getState().init()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Pages live under the site's folder, e.g. /GBED_Dashboard/ on GitHub Pages */}
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
      <App />
    </BrowserRouter>
  </StrictMode>,
)