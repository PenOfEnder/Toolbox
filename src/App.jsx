import { useEffect, useState } from 'react'
import Nav from './components/Nav.jsx'
import Hero from './components/Hero.jsx'
import Footer from './components/Footer.jsx'
import ToolCard from './components/ToolCard.jsx'
import ToolRunner from './components/ToolRunner.jsx'
import CommandPalette from './components/CommandPalette.jsx'
import Privacy from './components/Privacy.jsx'
import Icon from './components/Icon.jsx'
import { CATEGORIES, TOOLS, findTool, catOf } from './tools/index.js'

function useHash() {
  const [hash, setHash] = useState(() => window.location.hash.slice(1) || '/')
  useEffect(() => {
    const on = () => {
      setHash(window.location.hash.slice(1) || '/')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

function Home() {
  return (
    <>
      <Hero />
      <div className="mx-auto max-w-[1200px] px-6 py-16">
        {CATEGORIES.map((cat) => {
          const list = TOOLS.filter((t) => t.cat === cat.id)
          return (
            <section key={cat.id} id={cat.id} className="mb-14 last:mb-0 scroll-mt-24">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-5">
                <Icon name={cat.icon} className="w-4 h-4 text-ink" />
                <h2 className="t-h-md text-[20px]">{cat.label}</h2>
                <span className="text-[13px] text-mute">{cat.blurb}</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((t) => (
                  <ToolCard key={t.slug} tool={t} />
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </>
  )
}

function ToolPage({ slug }) {
  const tool = findTool(slug)
  if (!tool) {
    return (
      <div className="mx-auto max-w-[1200px] px-6 py-32 text-center">
        <h1 className="t-h-lg text-[28px]">Herramienta no encontrada</h1>
        <p className="mt-3 text-body">«{slug}» no existe.</p>
        <a href="#/" className="inline-block mt-6 h-10 px-4 leading-10 rounded-full bg-ink text-canvas text-[15px]">
          Volver al inicio
        </a>
      </div>
    )
  }
  const cat = catOf(tool.cat)
  return (
    <div className="mx-auto max-w-[1200px] px-6 py-12">
      <a
        href="#/"
        className="inline-flex items-center gap-1.5 text-[14px] text-mute hover:text-ink transition-colors"
      >
        <Icon name="back" className="w-4 h-4" />
        Todas las herramientas
      </a>

      <div className="mt-7 mb-8 flex flex-wrap items-start gap-4">
        <span className="w-11 h-11 grid place-items-center rounded-[6px] bg-soft border border-hairline text-ink shrink-0">
          <Icon name={cat.icon} className="w-5 h-5" />
        </span>
        <div className="min-w-0">
          <p className="t-eyebrow">{cat.label}</p>
          <h1 className="t-h-lg text-[30px] mt-1">{tool.name}</h1>
          <p className="mt-2 max-w-[62ch] text-[15px] leading-6 text-body">{tool.desc}</p>
        </div>
      </div>

      <ToolRunner key={tool.slug} tool={tool} />
    </div>
  )
}

export default function App() {
  const route = useHash()
  const [palette, setPalette] = useState(false)

  useEffect(() => {
    const on = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((v) => !v)
      }
      if (e.key === 'Escape') setPalette(false)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  const m = route.match(/^\/t\/(.+)$/)
  return (
    <div className="min-h-screen flex flex-col">
      <Nav route={m ? '/' : route} onSearch={() => setPalette(true)} />
      <main className="flex-1">
        {m ? <ToolPage slug={decodeURIComponent(m[1])} /> : route === '/evita' ? <Privacy /> : <Home />}
      </main>
      <Footer />
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  )
}
