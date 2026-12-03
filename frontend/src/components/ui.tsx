import type { ReactNode } from 'react'
import type { AnalysisResult, ClaimResult, VerdictCode } from '../lib/types'
import { VERDICT, TYPE_LABEL } from '../lib/theme'

export function SpaceHeader({ n, title, kicker, children }: { n: string; title: ReactNode; kicker: string; children?: ReactNode }) {
  return (
    <header className="rise flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
      <div>
        <div className="eyebrow mb-3"><span className="opacity-60">{n} —</span> {kicker}</div>
        <h1 className="display text-5xl md:text-6xl">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap gap-2 items-center">{children}</div>}
    </header>
  )
}

export function Panel({ title, sub, children, className = '', right }: { title?: ReactNode; sub?: ReactNode; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <section className={`glass corners p-5 md:p-6 ${className}`}>
      {(title || right) && (
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            {title && <h2 className="text-lg font-medium leading-tight">{title}</h2>}
            {sub && <p className="text-sm text-muted mt-1">{sub}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

export function VerdictPill({ code, big = false }: { code: VerdictCode; big?: boolean }) {
  const v = VERDICT[code]
  return (
    <span className={`chip ${big ? 'text-sm px-4 py-2' : ''}`}
      style={{ borderColor: `${v.color}66`, color: v.color, background: `${v.color}12`, boxShadow: `0 0 20px -6px ${v.color}` }}>
      <span aria-hidden>{v.glyph}</span>{v.label}
    </span>
  )
}

export function Meter({ value, color = '#29C5E8', label, hint }: { value: number; color?: string; label: string; hint?: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5">
        <span className="text-muted">{label}</span>
        <span className="mono" style={{ color }}>{Math.round(value * 100)}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700"
          style={{ width: `${Math.max(2, value * 100)}%`, background: `linear-gradient(90deg, ${color}55, ${color})`, boxShadow: `0 0 12px ${color}` }} />
      </div>
      {hint && <p className="text-[11px] text-muted mt-1">{hint}</p>}
    </div>
  )
}

/** Sélecteur d'affirmation, partagé entre les espaces d'analyse. */
export function ClaimTabs({ state, claimId, onSelect }: { state: AnalysisResult; claimId: string; onSelect: (id: string) => void }) {
  if (state.claims.length < 2) return null
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 mb-6 rise" role="tablist" aria-label="Affirmations extraites">
      {state.claims.map((c, i) => {
        const active = c.id === claimId
        const v = VERDICT[c.verdict.code]
        return (
          <button key={c.id} role="tab" aria-selected={active} onClick={() => onSelect(c.id)}
            className="text-left shrink-0 max-w-[300px] rounded-2xl px-4 py-3 border transition-all"
            style={{ borderColor: active ? v.color : 'rgba(140,170,255,.14)', background: active ? `${v.color}10` : 'rgba(255,255,255,.02)' }}>
            <span className="mono text-[10px] tracking-widest" style={{ color: v.color }}>A{i + 1} · {v.short.toUpperCase()}</span>
            <span className="block text-sm truncate mt-1">{c.text}</span>
          </button>
        )
      })}
    </div>
  )
}

export function ClaimQuote({ claim }: { claim: ClaimResult }) {
  return (
    <div>
      <div className="hud-label mb-2">{TYPE_LABEL[claim.type] ?? claim.type}</div>
      <blockquote className="display text-2xl md:text-3xl leading-tight">« {claim.text} »</blockquote>
      {claim.aiNote && <p className="text-sm text-cyan/90 mt-3"><span className="mono text-[10px] tracking-widest mr-2">IA</span>{claim.aiNote}</p>}
    </div>
  )
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rise min-h-[60vh] flex flex-col items-center justify-center text-center gap-5">
      <svg width="140" height="140" viewBox="0 0 140 140" className="float" aria-hidden>
        <circle cx="70" cy="70" r="22" fill="none" stroke="#29C5E8" strokeOpacity=".6" />
        <ellipse cx="70" cy="70" rx="60" ry="18" fill="none" stroke="#8B78F5" strokeOpacity=".5" strokeDasharray="3 6" className="spin-slow" />
        <circle cx="70" cy="70" r="5" fill="#E6B85C" />
      </svg>
      <h2 className="display text-4xl">{title}</h2>
      <p className="text-muted max-w-md">{text}</p>
      {action}
    </div>
  )
}

export function Honesty({ state }: { state: AnalysisResult }) {
  return (
    <div className="flex flex-wrap gap-2 text-xs">
      <span className="chip" title={state.externalVerification}>
        <span className="w-1.5 h-1.5 rounded-full" style={{ background: state.externalVerification.startsWith('Partielle') ? '#E6B85C' : '#FF5D7A' }} />
        Vérification externe : {state.externalVerification.startsWith('Partielle') ? 'référentiel local' : 'non réalisée'}
      </span>
      <span className="chip" title="L'IA extrait les affirmations ; elle ne décide jamais de la vérité.">
        <span className="w-1.5 h-1.5 rounded-full" style={{ background: state.aiMode === 'claude' ? '#29C5E8' : '#8B78F5' }} />
        Extraction : {state.aiMode === 'claude' ? 'IA Claude' : 'moteur heuristique'}
      </span>
      <span className="chip mono">v{state.version}</span>
    </div>
  )
}
