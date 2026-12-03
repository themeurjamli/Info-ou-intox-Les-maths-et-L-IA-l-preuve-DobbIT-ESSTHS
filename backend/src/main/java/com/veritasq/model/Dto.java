package com.veritasq.model;

import java.util.List;
import java.util.Map;

/** Objets d'échange JSON de VERITAS-Q. */
public final class Dto {
    private Dto() {}

    /** Indice linguistique détecté dans une affirmation (offsets relatifs au texte analysé). */
    public record Cue(String kind, String label, String match, int start, int end, double lr, String explanation) {}

    /** Affirmation extraite du texte (offsets dans le texte complet, -1 si introuvable). */
    public record ExtractedClaim(String id, String text, int start, int end, String type, String aiNote) {}

    /** Preuve simulée introduite par l'utilisateur dans la Time Dimension. */
    public record HypEvidence(String id, String claimId, String kind, String label, String dependsOn, String createdAt) {}

    public record Criterion(String key, String label, double value, List<String> reasons) {}
    public record Membership(double low, double medium, double high) {}
    public record RuleFired(String rule, double strength, String output) {}
    public record Fuzzy(List<Criterion> criteria, Map<String, Membership> memberships,
                        List<RuleFired> rules, double solidity, String category) {}

    public record BayesStep(String label, String source, double lr, double effectiveLr,
                            String group, double posterior, String nodeId) {}
    public record Bayes(double prior, List<BayesStep> steps, double posterior, double logOdds) {}

    public record Shannon(Map<String, Double> distribution, double entropy, double maxEntropy,
                          double normalized, double sufficiency) {}

    public record QHyp(String key, String label, double re, double im, double probability) {}
    public record Quantum(List<QHyp> hypotheses, double fidelity, List<String> operations, String note) {}

    public record Node(String id, String type, String label, String detail, String role,
                       boolean independent, String group, boolean hypothetical, int ring) {}
    public record Edge(String source, String target, String relation, boolean certain, String label) {}
    public record Graph(List<Node> nodes, List<Edge> edges) {}

    public record Argument(String title, String detail, double weight, String nodeId) {}
    public record Confrontation(List<Argument> favorable, List<Argument> contradictory,
                                List<String> counterQuestions, List<String> dependencies) {}

    /** V(A,t) = (C, U, Q, I, D, T). */
    public record Vector(double confidence, double uncertainty, double quality, double independence,
                         double disagreement, int time, String phase) {}

    public record Verdict(String code, String label, String summary, String explanation) {}

    public record Sensitivity(double ifSupport, double ifContradict, String verdictIfSupport,
                              String verdictIfContradict, boolean stable) {}

    public record ClaimResult(String id, String text, int start, int end, String type, String aiNote,
                              List<Cue> cues, Fuzzy fuzzy, Bayes bayes, Shannon shannon, Quantum quantum,
                              Graph graph, Confrontation confrontation, Vector vector, Verdict verdict,
                              Sensitivity sensitivity, List<String> revisionConditions,
                              List<String> limits, List<String> methods, List<HypEvidence> hypotheticalEvidence) {}

    public record AnalysisResult(Long investigationId, int version, String createdAt, String trigger,
                                 String text, String aiMode, String externalVerification,
                                 List<ClaimResult> claims) {}

    // ---- Requêtes / réponses API ----
    public record TextRequest(String text) {}
    public record EvidenceRequest(String claimId, String kind, String label, String dependsOn) {}
    public record ScanResult(List<Cue> cues, int sentences, int words) {}
    public record InvestigationSummary(Long id, String title, String verdictCode, String verdictLabel,
                                       String createdAt, String updatedAt, int versions, int claims) {}
    public record InvestigationDetail(Long id, String title, String text, List<AnalysisResult> states) {}
    public record Demo(String id, String kind, String title, String text, String expected, List<String> references) {}
    public record Stats(long investigations, long states, long claims, double avgUncertainty,
                        Map<String, Long> verdicts, String aiMode, int knowledgeBaseSize) {}
}
