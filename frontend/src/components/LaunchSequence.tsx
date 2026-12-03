import { useEffect, useState } from 'react'

const STEPS = [
  { t: 'Introduction de l’information', d: 'Le texte entre dans le laboratoire.' },
  { t: 'Extraction intelligente', d: 'Identification des affirmations vérifiables.' },
  { t: 'Construction de l’univers', d: 'Sources, références, dépendances, lacunes.' },
  { t: 'Confrontation mathématique', d: 'Bayes · Shannon · logique floue · AER.' },
  { t: 'Restitution scientifique', d: 'Verdict nuancé, limites et conditions de révision.' },
]

/** Séquence de lancement : les étapes avancent en rythme, la dernière attend la réponse réelle du backend. */
export function LaunchSequence({ text, done, error, onClose, calm }: { text: string; done: boolean; error: string | null; onClose: () => void; calm: boolean }) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (error) return
    const id = setInterval(() => setStep(s => (s < 3 ? s + 1 : s)), calm ? 220 : 650)
    return () => clearInterval(id)
  }, [error, calm])

  useEffect(() => {
    if (done && step >= 3) setStep(4)
  }, [done, step])

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#050812]/80 backdrop-blur-md" role="dialog" aria-live="polite" aria-label="Investigation en cours">
      <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
        <defs>
          <radialGradient id="bb">
            <stop offset="0" stopColor="#ffffff" stopOpacity=".9" />
            <stop offset=".3" stopColor="#29C5E8" stopOpacity=".4" />
            <stop offset="1" stopColor="#8B78F5" stopOpacity="0" />
          </radialGradient>
        </defs>
        {[0, 1, 2].map(i => (
          <circle key={i} cx="50%" cy="50%" r="40" fill="none" stroke="#29C5E8" strokeOpacity=".5"
            style={{ animation: calm ? 'none' : `shock 2.4s ${i * .8}s ease-out infinite` }} />
        ))}
        <circle cx="50%" cy="50%" r={step >= 4 ? 900 : 60 + step * 18} fill="url(#bb)" style={{ transition: 'r 1s cubic-bezier(.7,0,.2,1)' }} />
      </svg>

      <div className="relative w-[min(560px,92vw)] glass corners p-7">
        <div className="eyebrow mb-2">Investigation en cours</div>
        <p className="display text-2xl leading-snug mb-6 line-clamp-3">« {text} »</p>
        <ol className="space-y-3">
          {STEPS.map((s, i) => {
            const state = i < step ? 'done' : i === step ? 'now' : 'todo'
            return (
              <li key={s.t} className="flex items-start gap-3 transition-opacity" style={{ opacity: state === 'todo' ? .35 : 1 }}>
                <span className="mono mt-0.5 w-7 h-7 shrink-0 grid place-items-center rounded-full text-[11px]"
                  style={{
                    border: `1px solid ${state === 'todo' ? 'rgba(140,170,255,.25)' : '#29C5E8'}`,
                    background: state === 'done' ? '#29C5E8' : 'transparent',
                    color: state === 'done' ? '#041019' : '#29C5E8',
                    boxShadow: state === 'now' ? '0 0 18px #29C5E8' : 'none',
                  }}>
                  {state === 'done' ? '✓' : i + 1}
                </span>
                <div>
                  <div className="font-medium">{s.t}{state === 'now' && !error && <span className="ml-2 inline-block w-2 h-2 rounded-full bg-cyan animate-pulse" />}</div>
                  <div className="text-sm text-muted">{s.d}</div>
                </div>
              </li>
            )
          })}
        </ol>
        {error && (
          <div className="mt-6 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm">
            <div className="font-medium text-danger mb-1">L’investigation n’a pas pu aboutir</div>
            <p className="text-ink/80">{error}</p>
            <button className="btn btn-ghost mt-3 !py-2" onClick={onClose}>Revenir au Scanner</button>
          </div>
        )}
      </div>
    </div>
  )
}
