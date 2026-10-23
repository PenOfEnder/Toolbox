import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Aplica el tema antes de pintar para evitar el flash blanco/oscuro.
const saved = localStorage.getItem('rt-theme')
if (saved === 'dark' || (!saved && matchMedia('(prefers-color-scheme: dark)').matches)) {
  document.documentElement.classList.add('dark')
}

createRoot(document.getElementById('root')).render(<App />)
