export type VerdictCode = 'etabli' | 'nuancer' | 'trompeur' | 'indetermine'

export interface Cue {
  kind: string
  label: string
  match: string
  start: number
  end: number
  lr: number
  explanation: string
}

export interface Criterion { key: string; label: string; value: number; reasons: string[] }
export interface Membership { low: number; medium: number; high: number }
export interface RuleFired { rule: string; strength: number; output: string }
export interface Fuzzy {
  criteria: Criterion[]
  memberships: Record<string, Membership>
  rules: RuleFired[]
  solidity: number
  category: string
}

export interface BayesStep {
  label: string
  source: string
  lr: number
  effectiveLr: number
  group: string
  posterior: number
  nodeId: string
}
export interface Bayes { prior: number; steps: BayesStep[]; posterior: number; logOdds: number }

export interface Shannon {
  distribution: Record<VerdictCode, number>
  entropy: number
  maxEntropy: number
  normalized: number
  sufficiency: number
}

export interface QHyp { key: string; label: string; re: number; im: number; probability: number }
export interface Quantum { hypotheses: QHyp[]; fidelity: number; operations: string[]; note: string }

export type NodeType =
  | 'claim' | 'source' | 'repost' | 'cue' | 'gap'
  | 'ref-support' | 'ref-contradict' | 'ref-nuance'
  | 'hyp-support' | 'hyp-contradict'

export interface GNode {
  id: string
  type: NodeType
  label: string
  detail: string
  role: string
  independent: boolean
  group: string | null
  hypothetical: boolean
  ring: number
}
export interface GEdge { source: string; target: string; relation: string; certain: boolean; label: string }
export interface Graph { nodes: GNode[]; edges: GEdge[] }

export interface Argument { title: string; detail: string; weight: number; nodeId: string }
export interface Confrontation {
  favorable: Argument[]
  contradictory: Argument[]
  counterQuestions: string[]
  dependencies: string[]
}

export interface Vector {
  confidence: number
  uncertainty: number
  quality: number
  independence: number
  disagreement: number
  time: number
  phase: string
}

export interface Verdict { code: VerdictCode; label: string; summary: string; explanation: string }
export interface Sensitivity {
  ifSupport: number
  ifContradict: number
  verdictIfSupport: string
  verdictIfContradict: string
  stable: boolean
}

export interface HypEvidence {
  id: string
  claimId: string
  kind: string
  label: string
  dependsOn: string | null
  createdAt: string
}

export interface ClaimResult {
  id: string
  text: string
  start: number
  end: number
  type: string
  aiNote: string | null
  cues: Cue[]
  fuzzy: Fuzzy
  bayes: Bayes
  shannon: Shannon
  quantum: Quantum
  graph: Graph
  confrontation: Confrontation
  vector: Vector
  verdict: Verdict
  sensitivity: Sensitivity
  revisionConditions: string[]
  limits: string[]
  methods: string[]
  hypotheticalEvidence: HypEvidence[]
}

export interface AnalysisResult {
  investigationId: number
  version: number
  createdAt: string
  trigger: string
  text: string
  aiMode: string
  externalVerification: string
  claims: ClaimResult[]
}

export interface ScanResult { cues: Cue[]; sentences: number; words: number }

export interface InvestigationSummary {
  id: number
  title: string
  verdictCode: VerdictCode
  verdictLabel: string
  createdAt: string
  updatedAt: string
  versions: number
  claims: number
}

export interface InvestigationDetail { id: number; title: string; text: string; states: AnalysisResult[] }

export interface Demo { id: string; kind: string; title: string; text: string; expected: string; references: string[] }

export interface Stats {
  investigations: number
  states: number
  claims: number
  avgUncertainty: number
  verdicts: Record<VerdictCode, number>
  aiMode: string
  knowledgeBaseSize: number
}

export type SpaceId = 'observatory' | 'scanner' | 'galaxy' | 'math' | 'time' | 'passport'
