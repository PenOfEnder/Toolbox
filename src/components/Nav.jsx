import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'

export function useTheme() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('rt-theme')
    if (saved) return saved === 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('rt-theme', dark ? 'dark' : 'light')
  }, [dark])
  return [dark, setDark]
}

export function Logo({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="var(--ink)" />
      {/* careta de mapache: banda de ojos + hocico */}
      <path
        d="M5 10.2c0-1.2.9-2.2 2-2.2h10c1.1 0 2 1 2 2.2v2.1c0 2.9-2.6 5.2-5.8 5.2h-2.4C7.6 17.5 5 15.2 5 12.3v-2.1Z"
        fill="var(--canvas)"
        opacity="0.14"
      />
      <circle cx="9" cy="11.6" r="1.7" fill="var(--canvas)" />
      <circle cx="15" cy="11.6" r="1.7" fill="var(--canvas)" />
      <path d="M12 14.4v2.1" stroke="var(--canvas)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

export default function Nav({ route, onSearch }) {
  const [dark, setDark] = useTheme()
  const go = (h) => (e) => {
    e.preventDefault()
    window.location.hash = h
  }

  return (
    <header className="sticky top-0 z-40 bg-canvas/85 backdrop-blur-md border-b border-hairline">
      <div className="mx-auto max-w-[1200px] px-6 py-3 flex items-center gap-6">
        <a href="#/" onClick={go('/')} className="flex items-center gap-2.5 shrink-0">
          <Logo />
          <span className="t-label text-[15px] text-ink">
            Raccoon<span className="text-mute">Toolbox</span>
          </span>
        </a>

        <nav className="hidden sm:flex items-center gap-1 text-[14px]">
          <a
            href="#/"
            onClick={go('/')}
            className={`px-3 py-1.5 rounded-full transition-colors ${
              route === '/' ? 'text-ink' : 'text-body hover:text-ink'
            }`}
          >
            Herramientas
          </a>
          <a
            href="#/evita"
            onClick={go('/evita')}
            className={`px-3 py-1.5 rounded-full transition-colors ${
              route === '/evita' ? 'text-ink' : 'text-body hover:text-ink'
            }`}
          >
            Por qué es gratis
          </a>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={onSearch}
            className="hidden sm:flex items-center gap-2 h-8 px-2.5 rounded-[6px] border border-hairline bg-elevated text-mute hover:border-hairline-strong transition-colors"
          >
            <Icon name="search" className="w-3.5 h-3.5" />
            <span className="text-[13px]">Buscar</span>
            <kbd className="font-mono text-[11px] px-1 py-px rounded bg-soft text-faint border border-hairline">
              ⌘K
            </kbd>
          </button>
          <button
            onClick={() => setDark(!dark)}
            aria-label={dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            className="w-8 h-8 grid place-items-center rounded-full border border-hairline bg-elevated text-ink hover:border-hairline-strong transition-colors"
          >
            <Icon name={dark ? 'sun' : 'moon'} className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  )
}
