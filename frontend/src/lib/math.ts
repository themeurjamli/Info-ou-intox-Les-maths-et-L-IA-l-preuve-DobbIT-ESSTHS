import type { BayesStep, Criterion, Membership } from './types'

/** Réplique client du moteur flou (exploration interactive, ne modifie pas l'analyse). */
export function membership(x: number): Membership {
  const low = x <= 0 ? 1 : x >= 0.5 ? 0 : 1 - x / 0.5
  const medium = x <= 0.2 || x >= 0.8 ? 0 : x <= 0.5 ? (x - 0.2) / 0.3 : (0.8 - x) / 0.3
  const high = x <= 0.5 ? 0 : x >= 1 ? 1 : (x - 0.5) / 0.5
  return { low, medium, high }
}

export function fuzzySolidity(values: Record<string, number>) {
  const m = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, membership(v)]))
  const { source: s, methode: me, contexte: c, transparence: t, coherence: h } = m as Record<string, Membership>
  const rules: [number, number][] = [
    [Math.min(s.high, me.high), 0.85],
    [Math.min(t.high, c.high), 0.85],
    [Math.max(s.medium, me.medium), 0.5],
    [h.medium, 0.5],
    [h.low, 0.15],
    [Math.min(c.low, t.low), 0.15],
    [Math.min(s.low, me.low), 0.15],
  ]
  const den = rules.reduce((a, [w]) => a + w, 0)
  const sol = den === 0 ? 0.5 : rules.reduce((a, [w, o]) => a + w * o, 0) / den
  return { solidity: sol, strengths: rules.map(r => r[0]) }
}

export const criteriaValues = (cs: Criterion[]) => Object.fromEntries(cs.map(c => [c.key, c.value]))

/** Re-joue la trajectoire bayésienne avec un a priori différent. */
export function replayBayes(prior: number, steps: BayesStep[]) {
  let lo = Math.log(prior / (1 - prior))
  const pts = [prior]
  for (const s of steps) {
    lo += Math.log(s.effectiveLr)
    pts.push(1 / (1 + Math.exp(-lo)))
  }
  return pts
}

/** Empreinte SHA-256 (repli FNV-1a si crypto.subtle indisponible hors contexte sécurisé). */
export async function fingerprint(data: string): Promise<string> {
  try {
    if (globalThis.crypto?.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data))
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
    }
  } catch { /* repli */ }
  let out = ''
  for (let round = 0; round < 8; round++) {
    let h = 0x811c9dc5 ^ round
    for (let i = 0; i < data.length; i++) {
      h ^= data.charCodeAt(i)
      h = Math.imul(h, 0x01000193)
    }
    out += (h >>> 0).toString(16).padStart(8, '0')
  }
  return out
}

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
export function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const hashSeed = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
