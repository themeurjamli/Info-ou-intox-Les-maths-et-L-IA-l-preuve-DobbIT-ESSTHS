package com.veritasq.engine;

import com.veritasq.model.Dto.*;

import java.util.*;

/**
 * Les moteurs mathématiques de VERITAS-Q. Chaque moteur a une mission distincte
 * et conserve son sens scientifique : aucun mélange arbitraire en un score unique.
 */
public final class MathEngines {
    private MathEngines() {}

    /** Élément de preuve entrant dans les moteurs. */
    public record EvidenceItem(String label, String source, double lr, String group, String nodeId) {}

    static double round(double v) {
        return Math.round(v * 10000.0) / 10000.0;
    }

    static double clamp(double v) {
        return Math.max(0.0, Math.min(1.0, v));
    }

    // ------------------------------------------------------------------ BAYES
    /**
     * Mise à jour bayésienne séquentielle sous forme de cotes : O(H|E) = O(H) · LR.
     * Correction de dépendance : les n éléments d'un même groupe (même origine) reçoivent
     * chacun LR_rep^(1/n), LR_rep étant le plus informatif du groupe : le groupe compte une seule fois.
     */
    public static Bayes bayes(double prior, List<EvidenceItem> items) {
        Map<String, Integer> groupSize = new HashMap<>();
        Map<String, Double> groupRep = new HashMap<>();
        for (EvidenceItem it : items) {
            groupSize.merge(it.group(), 1, Integer::sum);
            // représentant du groupe : l'élément le plus informatif (|ln LR| maximal)
            groupRep.merge(it.group(), it.lr(), (a, b) -> Math.abs(Math.log(b)) > Math.abs(Math.log(a)) ? b : a);
        }
        double logOdds = Math.log(prior / (1 - prior));
        List<BayesStep> steps = new ArrayList<>();
        for (EvidenceItem it : items) {
            int n = groupSize.getOrDefault(it.group(), 1);
            double eff = Math.pow(groupRep.get(it.group()), 1.0 / n);
            logOdds += Math.log(eff);
            double post = 1.0 / (1.0 + Math.exp(-logOdds));
            steps.add(new BayesStep(it.label(), it.source(), round(it.lr()), round(eff), it.group(), round(post), it.nodeId()));
        }
        double posterior = 1.0 / (1.0 + Math.exp(-logOdds));
        return new Bayes(prior, steps, round(posterior), round(logOdds));
    }

    /** Masse d'information totale : Σ |ln LR effectif|. */
    public static double informationMass(Bayes b) {
        return b.steps().stream().mapToDouble(s -> Math.abs(Math.log(s.effectiveLr()))).sum();
    }

    // ---------------------------------------------------------------- SHANNON
    public static final List<String> OUTCOMES = List.of("etabli", "nuancer", "trompeur", "indetermine");

    /**
     * Distribution sur quatre états épistémiques puis entropie H = -Σ p log2 p.
     * La suffisance s = 1 - exp(-masse/1.2) mesure si les éléments disponibles sont
     * assez informatifs pour sortir de l'indétermination.
     */
    public static Shannon shannon(double posterior, double mass, double contextPrecision) {
        return shannon(posterior, mass, contextPrecision, 0);
    }

    /** nuanceRefs : nombre de références indiquant une dépendance au contexte (informatives, orientées « nuance »). */
    public static Shannon shannon(double posterior, double mass, double contextPrecision, int nuanceRefs) {
        mass += 1.2 * nuanceRefs;
        double s = 1 - Math.exp(-mass / 1.2);
        double p = posterior;
        double ind = 1 - s;
        double est = s * p * contextPrecision;
        double nua = s * (p * (1 - contextPrecision) + 0.5 * (1 - Math.abs(2 * p - 1)) * 0.4) + s * 0.45 * nuanceRefs;
        double tro = s * (1 - p);
        double sum = ind + est + nua + tro;
        Map<String, Double> dist = new LinkedHashMap<>();
        dist.put("etabli", round(est / sum));
        dist.put("nuancer", round(nua / sum));
        dist.put("trompeur", round(tro / sum));
        dist.put("indetermine", round(ind / sum));
        double h = 0;
        for (double v : new double[]{est / sum, nua / sum, tro / sum, ind / sum}) if (v > 0) h -= v * (Math.log(v) / Math.log(2));
        double max = Math.log(4) / Math.log(2);
        return new Shannon(dist, round(h), round(max), round(h / max), round(s));
    }

    public static String argmax(Map<String, Double> dist) {
        return dist.entrySet().stream().max(Map.Entry.comparingByValue()).map(Map.Entry::getKey).orElse("indetermine");
    }

    // ------------------------------------------------------------ LOGIQUE FLOUE
    public static Membership membership(double x) {
        double low = x <= 0 ? 1 : x >= 0.5 ? 0 : 1 - x / 0.5;
        double med = x <= 0.2 || x >= 0.8 ? 0 : x <= 0.5 ? (x - 0.2) / 0.3 : (0.8 - x) / 0.3;
        double high = x <= 0.5 ? 0 : x >= 1 ? 1 : (x - 0.5) / 0.5;
        return new Membership(round(low), round(med), round(high));
    }

    /**
     * Inférence floue de type Sugeno (ordre 0) : règles min/max, défuzzification
     * par moyenne pondérée des sorties (faible 0,15 · moyenne 0,5 · élevée 0,85).
     */
    public static Fuzzy fuzzy(List<Criterion> criteria) {
        Map<String, Membership> m = new LinkedHashMap<>();
        for (Criterion c : criteria) m.put(c.key(), membership(c.value()));
        Membership src = m.get("source"), met = m.get("methode"), ctx = m.get("contexte"),
                tra = m.get("transparence"), coh = m.get("coherence");

        List<RuleFired> rules = new ArrayList<>();
        rules.add(new RuleFired("SI sources élevées ET méthode élevée ALORS solidité élevée", round(Math.min(src.high(), met.high())), "elevee"));
        rules.add(new RuleFired("SI transparence élevée ET contexte élevé ALORS solidité élevée", round(Math.min(tra.high(), ctx.high())), "elevee"));
        rules.add(new RuleFired("SI sources moyennes OU méthode moyenne ALORS solidité moyenne", round(Math.max(src.medium(), met.medium())), "moyenne"));
        rules.add(new RuleFired("SI cohérence moyenne ALORS solidité moyenne", round(coh.medium()), "moyenne"));
        rules.add(new RuleFired("SI cohérence faible ALORS solidité faible", round(coh.low()), "faible"));
        rules.add(new RuleFired("SI contexte faible ET transparence faible ALORS solidité faible", round(Math.min(ctx.low(), tra.low())), "faible"));
        rules.add(new RuleFired("SI sources faibles ET méthode faible ALORS solidité faible", round(Math.min(src.low(), met.low())), "faible"));

        double num = 0, den = 0;
        for (RuleFired r : rules) {
            double out = switch (r.output()) { case "elevee" -> 0.85; case "moyenne" -> 0.5; default -> 0.15; };
            num += r.strength() * out;
            den += r.strength();
        }
        double solidity = den == 0 ? 0.5 : num / den;
        String cat = solidity >= 0.62 ? "Élevée" : solidity >= 0.38 ? "Moyenne" : "Faible";
        return new Fuzzy(criteria, m, rules, round(solidity), cat);
    }

    // ------------------------------------------------------ QUANTUM-INSPIRED
    public static final String[][] Q_HYP = {
            {"H1", "Vraie telle que formulée"},
            {"H2", "Vraie sous conditions"},
            {"H3", "Exagérée ou déformée"},
            {"H4", "Fausse"}
    };

    /**
     * Simulation CLASSIQUE inspirée du formalisme quantique : |ψ⟩ = Σ αᵢ|Hᵢ⟩, amplitudes
     * complexes, opérateurs unitaires (rotations de Givens) appliqués par chaque élément.
     * Les éléments dépendants introduisent une phase, d'où des effets d'interférence.
     * Aucun avantage quantique n'est revendiqué.
     */
    public static Quantum quantum(List<EvidenceItem> items, List<Cue> cues) {
        double[] re = {0.5, 0.5, 0.5, 0.5};
        double[] im = {0, 0, 0, 0};
        List<String> ops = new ArrayList<>();
        Map<String, Integer> seen = new HashMap<>();

        for (EvidenceItem it : items) {
            int k = seen.merge(it.group(), 1, Integer::sum);
            double phase = (k - 1) * Math.PI / 3; // reprise : déphasage
            if (phase != 0) {
                for (int i = 0; i < 4; i++) {
                    double r = re[i] * Math.cos(phase) - im[i] * Math.sin(phase * (i % 2 == 0 ? 1 : -1));
                    double m = re[i] * Math.sin(phase * (i % 2 == 0 ? 1 : -1)) + im[i] * Math.cos(phase);
                    re[i] = r; im[i] = m;
                }
            }
            double theta = Math.max(-Math.PI / 4, Math.min(Math.PI / 4, 0.35 * Math.log(it.lr())));
            String kind = it.group().startsWith("indice:") ? it.group().substring(7) : "";
            if (kind.equals("absolu") || kind.equals("surpreuve")) {
                givens(re, im, 0, 2, Math.abs(theta));     // H1 → H3
                ops.add("R(H1→H3, " + fmt(Math.abs(theta)) + ") · " + it.label());
            } else if (kind.equals("condition") || kind.equals("approximation")) {
                givens(re, im, 2, 1, Math.abs(theta) + 0.05); // H3 → H2
                ops.add("R(H3→H2, " + fmt(Math.abs(theta) + 0.05) + ") · " + it.label());
            } else {
                givens(re, im, 3, 0, theta);   // H4 ↔ H1
                givens(re, im, 2, 1, theta / 2); // H3 ↔ H2
                ops.add("R(H4↔H1, " + fmt(theta) + ") ⊗ R(H3↔H2, " + fmt(theta / 2) + ")" + (phase != 0 ? " · e^{iφ}" : "") + " · " + it.label());
            }
        }
        double norm = 0;
        for (int i = 0; i < 4; i++) norm += re[i] * re[i] + im[i] * im[i];
        norm = Math.sqrt(norm);
        List<QHyp> hyps = new ArrayList<>();
        double overlapRe = 0, overlapIm = 0;
        for (int i = 0; i < 4; i++) {
            double r = re[i] / norm, m = im[i] / norm;
            hyps.add(new QHyp(Q_HYP[i][0], Q_HYP[i][1], round(r), round(m), round(r * r + m * m)));
            overlapRe += 0.5 * r;
            overlapIm += 0.5 * m;
        }
        double fidelity = overlapRe * overlapRe + overlapIm * overlapIm;
        if (ops.isEmpty()) ops.add("Aucun opérateur : l'état reste en superposition uniforme.");
        return new Quantum(hyps, round(fidelity), ops,
                "Simulation classique expérimentale inspirée du formalisme quantique — aucun calcul quantique réel, aucune supériorité revendiquée.");
    }

    /** Rotation unitaire dans le sous-espace (from, to) : transfère de l'amplitude de « from » vers « to ». */
    private static void givens(double[] re, double[] im, int from, int to, double theta) {
        double c = Math.cos(theta), s = Math.sin(theta);
        double fr = re[from], fi = im[from], tr = re[to], ti = im[to];
        re[from] = c * fr - s * tr; im[from] = c * fi - s * ti;
        re[to] = s * fr + c * tr;   im[to] = s * fi + c * ti;
    }

    private static String fmt(double v) {
        return String.format(Locale.ROOT, "%.2f", v);
    }
}
