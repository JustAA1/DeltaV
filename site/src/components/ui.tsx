import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { legible, yearGrid } from '../lib/format'

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string; disabled?: boolean; title?: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          disabled={o.disabled}
          title={o.title}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/**
 * Dropdown drawn by the site rather than the system: a compact list, or a grid with `columns`.
 * The trigger shows only the label; `detail` appears in the open list.
 */
export function Menu<T extends string | number>({
  label,
  value,
  options,
  columns = 1,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string; detail?: string; column?: number }[]
  columns?: number
  onChange: (value: T) => void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    if (!open) return
    const panel = list.current!
    // Keep the panel on screen when the trigger sits near an edge.
    const box = panel.getBoundingClientRect()
    const edge = document.documentElement.clientWidth - 12
    panel.style.left = `${Math.max(12 - box.left, Math.min(0, edge - box.right))}px`
    const chosen = panel.querySelector<HTMLElement>('[aria-selected=true]')
    if (chosen) {
      panel.scrollTop = chosen.offsetTop - panel.clientHeight / 2
      chosen.focus({ preventScroll: true })
    }
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])

  const close = () => {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return close()
    const items = [...list.current!.querySelectorAll<HTMLElement>('[role=option]')]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const aligned = (o: HTMLElement) => o.offsetLeft === items[at]?.offsetLeft
    const to = {
      ArrowDown: items.findIndex((o, i) => i > at && aligned(o)),
      ArrowUp: items.findLastIndex((o, i) => i < at && aligned(o)),
      ArrowRight: at + 1,
      ArrowLeft: at - 1,
      Home: 0,
      End: items.length - 1,
    }[e.key]
    if (to === undefined) return
    e.preventDefault()
    items[to]?.focus()
  }

  return (
    <span className="menu" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="menu-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${options.find((o) => o.value === value)?.label}`}
        onClick={() => setOpen(!open)}
      >
        {options.find((o) => o.value === value)?.label}
      </button>
      {open && (
        <span
          ref={list}
          role="listbox"
          aria-label={label}
          className={columns > 1 ? 'menu-list grid' : 'menu-list'}
          style={{ '--columns': columns } as CSSProperties}
          onKeyDown={keys}
        >
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              style={o.column ? { gridColumn: o.column } : undefined}
              onClick={() => {
                close()
                if (o.value !== value) onChange(o.value)
              }}
            >
              {o.label}
              {o.detail && <small>{o.detail}</small>}
            </button>
          ))}
        </span>
      )}
    </span>
  )
}

export function SeasonStepper({
  season,
  seasons,
  onChange,
}: {
  season: number
  /** Newest first. */
  seasons: number[]
  onChange: (season: number) => void
}) {
  const i = seasons.indexOf(season)
  const step = (to: number | undefined, label: string, glyph: string) => (
    <button
      type="button"
      disabled={to === undefined}
      aria-label={label}
      onClick={() => to !== undefined && onChange(to)}
    >
      {glyph}
    </button>
  )
  return (
    <div className="season">
      {step(seasons[i + 1], 'Previous season', '‹')}
      <Menu
        label="Season"
        columns={10}
        value={season}
        options={yearGrid(seasons)}
        onChange={onChange}
      />
      {step(seasons[i - 1], 'Next season', '›')}
    </div>
  )
}

/** In-page way back up, so nobody needs the browser's Back button. */
export function Crumbs({ trail }: { trail: { label: string; to?: string }[] }) {
  const parent = trail.findLast((t) => t.to)
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {parent?.to && (
        <Link to={parent.to} className="btn back">
          ‹ Back
        </Link>
      )}
      <ol>
        {trail.map((t) => (
          <li key={t.label}>
            {t.to ? <Link to={t.to}>{t.label}</Link> : <span aria-current="page">{t.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  )
}

export function ShareButton({ title }: { title: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const timer = setTimeout(() => setState('idle'), 2200)
    return () => clearTimeout(timer)
  }, [state])

  const share = async () => {
    const url = window.location.href
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      // Dismissing the share sheet rejects; nothing to report.
      await navigator.share({ title, url }).catch(() => {})
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setState('copied')
    } catch {
      setState('failed')
    }
  }
  return (
    <button type="button" className="btn share" onClick={() => void share()}>
      <span aria-live="polite">
        {{ idle: 'Share view', copied: 'Link copied', failed: 'Copy the address bar' }[state]}
      </span>
    </button>
  )
}

export function Bar({ color }: { color: string }) {
  return <i className="bar" style={{ '--team': legible(color) } as CSSProperties} aria-hidden />
}

/** Bottom sheet on phones, side panel on larger screens. */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    // Ready to type with a keyboard; on touch this would throw up the on-screen one.
    if (window.matchMedia('(pointer: fine)').matches) dialog.querySelector('input')?.focus()
    document.documentElement.classList.add('locked')
    return () => {
      document.documentElement.classList.remove('locked')
      dialog.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="sheet"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="sheet-body">
        <header>
          <h2>{title}</h2>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export interface Choice {
  id: string
  label: string
  detail?: string
  color?: string
  group?: string
}

/** Searchable list in a sheet. */
export function Picker({
  title,
  placeholder,
  choices,
  selected,
  onPick,
  onClose,
}: {
  title: string
  placeholder: string
  choices: Choice[]
  selected?: string[]
  onPick: (id: string) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const fold = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  const shown = choices.filter((c) => fold(c.label).includes(fold(query.trim())))
  const groups = [...new Set(shown.map((c) => c.group))]
  return (
    <Sheet title={title} onClose={onClose}>
      <input
        className="search"
        type="search"
        autoFocus
        aria-label={placeholder}
        placeholder={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {shown.length === 0 && <p className="dim">Nobody matches “{query}”.</p>}
      {groups.map((group) => (
        <section key={group ?? ''}>
          {group && <h3 className="group">{group}</h3>}
          <ul className="choices">
            {shown
              .filter((c) => c.group === group)
              .map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-pressed={selected?.includes(c.id)}
                    onClick={() => onPick(c.id)}
                  >
                    {c.color && <Bar color={c.color} />}
                    <span>{c.label}</span>
                    {c.detail && <small>{c.detail}</small>}
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </Sheet>
  )
}
