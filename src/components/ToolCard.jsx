import Icon from './Icon.jsx'
import { catOf } from '../tools/index.js'

export default function ToolCard({ tool }) {
  const cat = catOf(tool.cat)
  return (
    <a
      href={`#/t/${tool.slug}`}
      className="group block bg-elevated border border-hairline rounded-xl p-6 hover:border-hairline-strong hover:shadow-float transition-all duration-150"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="w-9 h-9 grid place-items-center rounded-[6px] bg-soft border border-hairline text-ink">
          <Icon name={cat.icon} className="w-[18px] h-[18px]" />
        </span>
        <span className="t-eyebrow pt-1.5">{cat.label}</span>
      </div>
      <h3 className="t-h-md mt-5 text-[17px] group-hover:text-link transition-colors">
        {tool.name}
      </h3>
      <p className="mt-2 text-[14px] leading-5 text-body">{tool.desc}</p>
    </a>
  )
}
