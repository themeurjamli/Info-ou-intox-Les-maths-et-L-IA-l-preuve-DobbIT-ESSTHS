import type { NodeType, VerdictCode } from './types'

export const C = {
  night: '#080D1B',
  deep: '#111C36',
  cyan: '#29C5E8',
  violet: '#8B78F5',
  gold: '#E6B85C',
  text: '#E8EDF7',
  red: '#FF5D7A',
  green: '#4FE3A6',
  muted: '#8C97B5',
}

export const VERDICT: Record<VerdictCode, { label: string; color: string; glyph: string; short: string }> = {
  etabli: { label: 'Établi dans ses conditions', color: C.green, glyph: '◉', short: 'Établi' },
  nuancer: { label: 'À nuancer', color: C.gold, glyph: '◐', short: 'À nuancer' },
  trompeur: { label: 'Probablement trompeur', color: C.red, glyph: '◈', short: 'Trompeur' },
  indetermine: { label: 'Non vérifiable en l’état', color: C.violet, glyph: '◌', short: 'Indéterminé' },
}

export const OUTCOME_ORDER: VerdictCode[] = ['etabli', 'nuancer', 'trompeur', 'indetermine']

/** Couleurs spectrales des indices linguistiques (Scanner). */
export const CUE_STYLE: Record<string, { color: string; name: string }> = {
  absolu: { color: '#FF5D7A', name: 'Généralisation' },
  surpreuve: { color: '#FF8A5C', name: 'Sur-preuve' },
  causal: { color: '#FFB45C', name: 'Causalité' },
  conditionnel: { color: '#B9A8FF', name: 'Conditionnel' },
  approximation: { color: '#7FE0C9', name: 'Approximation' },
  condition: { color: '#4FE3A6', name: 'Condition' },
  chiffre: { color: '#E6B85C', name: 'Chiffre' },
  source_nommee: { color: '#29C5E8', name: 'Source' },
  source_vague: { color: '#C77DFF', name: 'Source vague' },
  sensationnel: { color: '#FF4FB0', name: 'Sensationnel' },
  nouveaute: { color: '#9AD0FF', name: 'Nouveauté' },
  reprise: { color: '#F2D17E', name: 'Reprise' },
  methode: { color: '#5CFFB0', name: 'Méthode' },
  recommandation: { color: '#FFC7A8', name: 'Injonction' },
}

export const cueColor = (kind: string) => CUE_STYLE[kind]?.color ?? C.muted

export const NODE_STYLE: Record<NodeType, { color: string; name: string }> = {
  claim: { color: '#F5F1FF', name: 'Affirmation principale' },
  source: { color: C.gold, name: 'Source originale' },
  repost: { color: '#B89A5A', name: 'Reprise dépendante' },
  cue: { color: '#C9D4F0', name: 'Indice linguistique' },
  gap: { color: '#6E7899', name: 'Preuve manquante' },
  'ref-support': { color: C.cyan, name: 'Preuve favorable' },
  'ref-contradict': { color: C.red, name: 'Preuve contradictoire' },
  'ref-nuance': { color: C.violet, name: 'Référence nuançante' },
  'hyp-support': { color: '#7FDBFF', name: 'Preuve simulée favorable' },
  'hyp-contradict': { color: '#FF8FA3', name: 'Preuve simulée contradictoire' },
}

export const EVIDENCE_KINDS: { kind: string; label: string; lr: string; tone: 'pos' | 'neg' | 'dep' }[] = [
  { kind: 'etude_favorable', label: 'Étude indépendante favorable', lr: '×3', tone: 'pos' },
  { kind: 'meta_analyse', label: 'Méta-analyse favorable', lr: '×6', tone: 'pos' },
  { kind: 'source_officielle', label: 'Source institutionnelle concordante', lr: '×4', tone: 'pos' },
  { kind: 'reprise', label: 'Reprise d’une source existante', lr: 'dépendante', tone: 'dep' },
  { kind: 'etude_contradictoire', label: 'Étude indépendante contradictoire', lr: '×⅓', tone: 'neg' },
  { kind: 'replication_echouee', label: 'Échec de réplication', lr: '×0,4', tone: 'neg' },
  { kind: 'retractation', label: 'Rétractation / correction', lr: '×0,2', tone: 'neg' },
]

export const pct = (v: number, digits = 0) => `${(v * 100).toFixed(digits).replace('.', ',')} %`
export const num = (v: number, digits = 2) => v.toFixed(digits).replace('.', ',')

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })

export const TYPE_LABEL: Record<string, string> = {
  factuel: 'Affirmation factuelle',
  causal: 'Affirmation causale',
  'prédiction': 'Prédiction / promesse',
  opinion: 'Opinion',
  recommandation: 'Recommandation',
}
