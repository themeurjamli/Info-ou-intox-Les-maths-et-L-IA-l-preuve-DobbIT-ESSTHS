import type { SpaceId } from '../lib/types'

export const SPACES: { id: SpaceId; n: string; name: string; hint: string; color: string }[] = [
  { id: 'observatory', n: '01', name: 'The Observatory', hint: 'Accueil du laboratoire', color: '#E8EDF7' },
  { id: 'scanner', n: '02', name: 'The Scanner', hint: 'Introduire une information', color: '#29C5E8' },
  { id: 'galaxy', n: '03', name: 'Evidence Galaxy', hint: 'Univers des preuves', color: '#8B78F5' },
  { id: 'math', n: '04', name: 'Mathematics Core', hint: 'Bayes · Shannon · Flou · Quantum', color: '#4FE3A6' },
  { id: 'time', n: '05', name: 'Time Dimension', hint: 'Mémoire et réévaluation', color: '#E6B85C' },
  { id: 'passport', n: '06', name: 'Truth Passport', hint: 'Traçabilité de l’évaluation', color: '#FF8FA3' },
]

interface Props {
  space: SpaceId
  onChange: (s: SpaceId) => void
  hasInvestigation: boolean
  calm: boolean
  onToggleCalm: () => void
  online: boolean | null
  aiMode: string
}

/** Rail orbital : chaque espace est une planète reliée par une orbite lumineuse. */
export function OrbitalNav({ space, onChange, hasInvestigation, calm, onToggleCalm, online, aiMode }: Props) {
  const needs: SpaceId[] = ['galaxy', 'math', 'time', 'passport']
  return (
    <nav aria-label="Espaces du laboratoire"
      className="no-print fixed z-40 left-0 bottom-0 right-0 md:right-auto md:top-0 md:w-[92px] flex md:flex-col items-center justify-between md:justify-center gap-1 md:gap-0 px-3 py-2 md:py-6 bg-[#070b18]/85 md:bg-transparent backdrop-blur md:backdrop-blur-0 border-t md:border-0 border-white/10">
      <button onClick={() => onChange('observatory')} className="hidden md:flex absolute top-6 flex-col items-center gap-1 group" aria-label="VERITAS-Q, accueil">
        <Logo />
        <span className="mono text-[9px] tracking-[.25em] text-muted group-hover:text-cyan">V·Q</span>
      </button>

      <div className="relative flex md:flex-col items-center gap-2 md:gap-5">
        <div className="hidden md:block absolute left-1/2 top-2 bottom-2 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-cyan/30 to-transparent" />
        {SPACES.map(s => {
          const active = s.id === space
          const locked = needs.includes(s.id) && !hasInvestigation
          return (
            <button key={s.id} onClick={() => onChange(s.id)}
              aria-current={active ? 'page' : undefined}
              title={`${s.n} — ${s.name}${locked ? ' (lancez d’abord une investigation)' : ''}`}
              className="group relative flex items-center justify-center w-11 h-11">
              <span className="absolute inset-0 rounded-full transition-all duration-500"
                style={{
                  border: `1px solid ${active ? s.color : 'transparent'}`,
                  boxShadow: active ? `0 0 22px ${s.color}66, inset 0 0 12px ${s.color}33` : 'none',
                  transform: active ? 'scale(1)' : 'scale(.6)',
                }} />
              <span className="relative rounded-full transition-all duration-300 group-hover:scale-125"
                style={{
                  width: active ? 14 : 10, height: active ? 14 : 10,
                  background: `radial-gradient(circle at 35% 35%, #fff, ${s.color} 55%, ${s.color}55)`,
                  opacity: locked ? .35 : 1,
                  boxShadow: `0 0 ${active ? 16 : 8}px ${s.color}`,
                }} />
              <span className="mono absolute -top-1 -right-1 text-[8.5px] text-muted">{s.n}</span>
              <span className="pointer-events-none hidden md:block absolute left-14 whitespace-nowrap rounded-xl glass px-3 py-2 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                <span className="block text-sm font-medium" style={{ color: s.color }}>{s.name}</span>
                <span className="block text-xs text-muted">{locked ? 'Lancez d’abord une investigation' : s.hint}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="md:absolute md:bottom-6 flex md:flex-col items-center gap-3">
        <span title={online === null ? 'Connexion…' : online ? `Backend en ligne · IA : ${aiMode}` : 'Backend hors ligne'}
          className="relative flex w-3 h-3">
          <span className="absolute inset-0 rounded-full animate-ping opacity-60"
            style={{ background: online ? '#4FE3A6' : online === null ? '#E6B85C' : '#FF5D7A' }} />
          <span className="relative w-3 h-3 rounded-full" style={{ background: online ? '#4FE3A6' : online === null ? '#E6B85C' : '#FF5D7A' }} />
        </span>
        <button onClick={onToggleCalm} aria-pressed={calm}
          title={calm ? 'Réactiver les animations' : 'Mode sobre : couper les animations'}
          className="mono text-[9px] tracking-widest px-2 py-1 rounded-md border border-white/15 text-muted hover:text-ink hover:border-cyan/60">
          {calm ? 'SOBRE' : 'COSMOS'}
        </button>
      </div>
    </nav>
  )
}

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <radialGradient id="lg" cx="40%" cy="35%">
          <stop offset="0" stopColor="#d9f8ff" />
          <stop offset=".45" stopColor="#29C5E8" />
          <stop offset="1" stopColor="#3b2a8f" />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="32" rx="28" ry="9" fill="none" stroke="#E6B85C" strokeWidth="1.6" transform="rotate(-22 32 32)" opacity=".9" />
      <circle cx="32" cy="32" r="13" fill="url(#lg)" />
    </svg>
  )
}
