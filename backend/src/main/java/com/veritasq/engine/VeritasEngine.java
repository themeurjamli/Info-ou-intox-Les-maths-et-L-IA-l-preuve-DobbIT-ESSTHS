package com.veritasq.engine;

import com.veritasq.engine.KnowledgeBase.Entry;
import com.veritasq.engine.KnowledgeBase.Stance;
import com.veritasq.engine.MathEngines.EvidenceItem;
import com.veritasq.model.Dto.*;
import com.veritasq.model.Dto.Vector;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;

import static com.veritasq.engine.MathEngines.clamp;
import static com.veritasq.engine.MathEngines.round;

/**
 * Moteur de confrontation mathématique : orchestre extraction, indices, référentiel,
 * Bayes, Shannon, logique floue, graphe de provenance et simulation quantum-inspired,
 * puis produit une fiche multidimensionnelle V(A,t) = (C, U, Q, I, D, T).
 */
@Service
public class VeritasEngine {

    public static final double PRIOR = 0.5;

    /** Paramètres des preuves simulées (kind → libellé, LR). */
    public static final Map<String, Object[]> HYP_KINDS = new LinkedHashMap<>();
    static {
        HYP_KINDS.put("etude_favorable", new Object[]{"Étude indépendante favorable", 3.0});
        HYP_KINDS.put("meta_analyse", new Object[]{"Méta-analyse favorable", 6.0});
        HYP_KINDS.put("source_officielle", new Object[]{"Source institutionnelle concordante", 4.0});
        HYP_KINDS.put("reprise", new Object[]{"Reprise d'une source existante", 3.0});
        HYP_KINDS.put("etude_contradictoire", new Object[]{"Étude indépendante contradictoire", 1.0 / 3.0});
        HYP_KINDS.put("replication_echouee", new Object[]{"Échec de réplication", 0.4});
        HYP_KINDS.put("retractation", new Object[]{"Rétractation / correction publiée", 0.2});
    }

    private static final Pattern YEAR = Pattern.compile("\\b(19|20)\\d{2}\\b");

    private final LinguisticAnalyzer linguistic;
    private final KnowledgeBase kb;

    public VeritasEngine(LinguisticAnalyzer linguistic, KnowledgeBase kb) {
        this.linguistic = linguistic;
        this.kb = kb;
    }

    public List<Cue> scan(String text) {
        return linguistic.analyze(text);
    }

    public AnalysisResult analyze(Long id, int version, String trigger, String text, String aiMode,
                                  List<ExtractedClaim> claims, List<HypEvidence> evidence) {
        List<ClaimResult> results = new ArrayList<>();
        int kbHits = 0;
        for (ExtractedClaim c : claims) {
            List<HypEvidence> hyp = evidence.stream().filter(e -> c.id().equals(e.claimId())).toList();
            ClaimResult r = analyzeClaim(c, hyp, version);
            if (r.graph().nodes().stream().anyMatch(n -> n.type().startsWith("ref-"))) kbHits++;
            results.add(r);
        }
        String ext = kbHits > 0
                ? "Partielle : confrontation à un référentiel local documenté (" + kb.size() + " références). Aucune recherche web en temps réel."
                : "Non réalisée : aucune référence du référentiel local ne correspond. L'analyse porte sur les indices internes au texte.";
        return new AnalysisResult(id, version, Instant.now().toString(), trigger, text, aiMode, ext, results);
    }

    // =====================================================================
    private ClaimResult analyzeClaim(ExtractedClaim claim, List<HypEvidence> hyp, int version) {
        String text = claim.text();
        List<Cue> cues = linguistic.analyze(text);
        List<Entry> refs = kb.match(text);

        List<Node> nodes = new ArrayList<>();
        List<Edge> edges = new ArrayList<>();
        List<EvidenceItem> items = new ArrayList<>();
        List<Argument> fav = new ArrayList<>();
        List<Argument> con = new ArrayList<>();
        List<String> dependencies = new ArrayList<>();

        nodes.add(new Node("claim", "claim", shorten(text, 80), text, "Affirmation étudiée", true, null, false, 0));

        boolean hasMethod = linguistic.has(cues, "methode");

        // ---- 1. Références du référentiel local
        for (Entry e : refs) {
            String type = switch (e.stance()) { case SUPPORT -> "ref-support"; case CONTRADICT -> "ref-contradict"; default -> "ref-nuance"; };
            double lr = switch (e.stance()) { case SUPPORT -> 8.0; case CONTRADICT -> 0.1; default -> 0.8; };
            String rel = switch (e.stance()) { case SUPPORT -> "confirme"; case CONTRADICT -> "contredit"; default -> "nuance"; };
            nodes.add(new Node(e.id(), type, shorten(e.statement(), 60), e.statement() + " — " + e.detail() + " Référence : " + e.reference(),
                    "Référence documentée", true, "kb:" + e.id(), false, 1));
            edges.add(new Edge(e.id(), "claim", rel, true, rel));
            items.add(new EvidenceItem("Référentiel : " + shorten(e.statement(), 50), "référentiel", lr, "kb:" + e.id(), e.id()));
            Argument a = new Argument(e.statement(), e.reference(), round(Math.abs(Math.log(lr))), e.id());
            if (e.stance() == Stance.SUPPORT) fav.add(a); else con.add(a);
        }

        // ---- 2. Sources citées dans le texte (planètes dorées) et reprises
        String firstSourceId = null;
        int si = 0;
        for (Cue c : cues) {
            if (!c.kind().equals("source_nommee")) continue;
            String id = "src-" + (++si);
            if (firstSourceId == null) firstSourceId = id;
            nodes.add(new Node(id, "source", c.match(), "Source mentionnée dans le texte : « " + c.match() + " ». Elle reste à consulter pour vérifier qu'elle dit bien ce qu'on lui attribue.",
                    si == 1 ? "Source originale citée" : "Source citée", true, "src:" + id, false, 1));
            edges.add(new Edge(id, "claim", "cite", false, "citée par le texte"));
            items.add(new EvidenceItem("Source nommée : " + c.match(), "texte", c.lr(), "src:" + id, id));
            fav.add(new Argument("Source identifiable : " + c.match(), c.explanation(), round(Math.log(c.lr())), id));
        }
        for (Cue c : cues) {
            if (!c.kind().equals("reprise")) continue;
            String id = "rep-" + c.start();
            String grp = firstSourceId != null ? "src:" + firstSourceId : "rep:" + id;
            nodes.add(new Node(id, "repost", "Reprise : « " + c.match() + " »", c.explanation(), "Reprise dépendante", false, grp, false, 1));
            if (firstSourceId != null) {
                edges.add(new Edge(id, firstSourceId, "reprend", true, "dépend de"));
                dependencies.add("La reprise « " + c.match() + " » partage l'origine de " + nodeLabel(nodes, firstSourceId) + " : elle ne compte pas comme preuve indépendante.");
            }
            edges.add(new Edge(id, "claim", "relaie", false, "relaie"));
        }

        // ---- 3. Indices linguistiques (petites étoiles)
        int ci = 0;
        for (Cue c : cues) {
            if (c.kind().equals("source_nommee") || c.kind().equals("reprise")) continue;
            double lr = c.lr();
            if (c.kind().equals("causal") && hasMethod) lr = 1.0;
            String id = "cue-" + (++ci);
            String rel = lr > 1.001 ? "renforce" : lr < 0.999 ? "fragilise" : "caractérise";
            nodes.add(new Node(id, "cue", c.label() + " : « " + c.match() + " »", c.explanation(), c.label(), true, "indice:" + c.kind(), false, 2));
            edges.add(new Edge(id, "claim", rel, false, rel));
            if (Math.abs(lr - 1.0) > 0.001) {
                items.add(new EvidenceItem(c.label() + " « " + c.match() + " »", "texte", lr, "indice:" + c.kind(), id));
                Argument a = new Argument(c.label() + " : « " + c.match() + " »", c.explanation(), round(Math.abs(Math.log(lr))), id);
                if (lr > 1) fav.add(a); else con.add(a);
            }
        }
        long sameKindDupes = cues.stream().map(Cue::kind).distinct().filter(k -> linguistic.count(cues, k) > 1).count();
        if (sameKindDupes > 0)
            dependencies.add("Les indices répétés d'un même type sont regroupés : une rhétorique répétée ne constitue pas plusieurs preuves.");

        // ---- 4. Preuves simulées (Time Dimension)
        for (HypEvidence h : hyp) {
            Object[] def = HYP_KINDS.getOrDefault(h.kind(), new Object[]{"Preuve simulée", 1.0});
            double lr = (double) def[1];
            String id = h.id();
            String label = h.label() == null || h.label().isBlank() ? (String) def[0] : h.label();
            String group = "hyp:" + id;
            boolean independent = true;
            if (h.kind().equals("reprise")) {
                final String requested = h.dependsOn();
                String target = requested;
                if (requested == null || nodes.stream().noneMatch(n -> n.id().equals(requested))) {
                    target = hyp.stream().filter(o -> !o.id().equals(id) && !o.kind().equals("reprise")
                                    && (double) HYP_KINDS.getOrDefault(o.kind(), new Object[]{"", 1.0})[1] > 1)
                            .map(HypEvidence::id).findFirst().orElse(firstSourceId);
                }
                if (target != null) {
                    final String t = target;
                    Node tn = nodes.stream().filter(n -> n.id().equals(t)).findFirst().orElse(null);
                    group = tn != null && tn.group() != null ? tn.group() : "hyp:" + target;
                    independent = false;
                    edges.add(new Edge(id, target, "reprend", true, "dépend de"));
                    dependencies.add("« " + label + " » reprend " + (tn != null ? "« " + tn.label() + " »" : "une source existante") + " : apport bayésien neutralisé par la correction de dépendance.");
                } else {
                    lr = 1.2;
                }
            }
            String type = lr >= 1 ? "hyp-support" : "hyp-contradict";
            String rel = lr >= 1 ? "confirme" : "contredit";
            nodes.add(new Node(id, type, label, (String) def[0] + " — preuve SIMULÉE par l'utilisateur pour tester la stabilité de la conclusion.",
                    independent ? "Preuve simulée indépendante" : "Preuve simulée dépendante", independent, group, true, 1));
            edges.add(new Edge(id, "claim", rel, false, rel + " (simulé)"));
            items.add(new EvidenceItem("Simulée : " + label, "simulée", lr, group, id));
            Argument a = new Argument(label + " (simulée)", (String) def[0], round(Math.abs(Math.log(lr))), id);
            if (lr >= 1) fav.add(a); else con.add(a);
        }

        // ---- 5. Lacunes de preuve (nœuds creux)
        boolean namedSource = linguistic.has(cues, "source_nommee");
        boolean anyEvidence = !refs.isEmpty() || namedSource || hyp.stream().anyMatch(h -> !h.kind().equals("reprise"));
        List<String[]> gaps = new ArrayList<>();
        if (!anyEvidence) gaps.add(new String[]{"gap-source", "Source primaire non identifiée", "Aucune source vérifiable ne soutient l'affirmation dans le texte."});
        if (linguistic.has(cues, "chiffre") && !namedSource && refs.isEmpty())
            gaps.add(new String[]{"gap-chiffre", "Origine du chiffre inconnue", "D'où vient la valeur avancée ? Par rapport à quelle référence a-t-elle été mesurée ?"});
        if (linguistic.has(cues, "causal") && !hasMethod && refs.isEmpty())
            gaps.add(new String[]{"gap-protocole", "Protocole / groupe témoin absent", "Une causalité ne peut être établie sans comparaison contrôlée."});
        if (linguistic.has(cues, "absolu"))
            gaps.add(new String[]{"gap-population", "Population non délimitée", "La formulation universelle ne précise ni la population ni les exceptions."});
        if ((linguistic.has(cues, "nouveaute") || linguistic.has(cues, "conditionnel")) && refs.isEmpty())
            gaps.add(new String[]{"gap-replication", "Réplication indépendante non démontrée", "Le résultat doit être reproduit par une équipe indépendante."});
        if (!YEAR.matcher(text).find() && (claim.type().equals("causal") || claim.type().equals("prédiction")) && refs.isEmpty())
            gaps.add(new String[]{"gap-periode", "Période et conditions de mesure", "Quand, où et dans quelles conditions le résultat a-t-il été obtenu ?"});
        for (String[] g : gaps) {
            nodes.add(new Node(g[0], "gap", g[1], g[2], "Preuve manquante", false, null, false, 3));
            edges.add(new Edge(g[0], "claim", "manque", false, "manquant"));
        }

        // ---- 6. Moteurs
        Bayes bayes = MathEngines.bayes(PRIOR, items);
        List<Criterion> criteria = criteria(cues, refs, hyp, hasMethod);
        Fuzzy fuzzy = MathEngines.fuzzy(criteria);
        double context = criteria.get(2).value();
        double mass = MathEngines.informationMass(bayes);
        int nuanceRefs = (int) refs.stream().filter(r -> r.stance() == Stance.NUANCE).count();
        Shannon shannon = MathEngines.shannon(bayes.posterior(), mass, context, nuanceRefs);
        Quantum quantum = MathEngines.quantum(items, cues);

        // Indépendance : groupes distincts / éléments de type source
        List<EvidenceItem> sourceItems = items.stream().filter(i -> !i.source().equals("texte") || i.group().startsWith("src:")).toList();
        long distinct = sourceItems.stream().map(EvidenceItem::group).distinct().count();
        // les reprises comptent comme des éléments sourcés supplémentaires… sans nouvelle origine
        long reposts = nodes.stream().filter(n -> n.type().equals("repost")).count();
        long sourced = sourceItems.size() + reposts;
        double independence = sourced == 0 ? 0 : (double) distinct / sourced;
        double totalW = bayes.steps().stream().mapToDouble(s -> Math.abs(Math.log(s.effectiveLr()))).sum();
        double contraW = bayes.steps().stream().filter(s -> s.effectiveLr() < 1).mapToDouble(s -> Math.abs(Math.log(s.effectiveLr()))).sum();
        double disagreement = totalW == 0 ? 0 : contraW / totalW;

        String code = MathEngines.argmax(shannon.distribution());
        Verdict verdict = verdict(code, bayes, shannon, fuzzy, fav, con, refs, cues);

        // ---- 7. Sensibilité : la conclusion résiste-t-elle à une nouvelle preuve ?
        double pS = odds(bayes.logOdds() + Math.log(3));
        double pC = odds(bayes.logOdds() + Math.log(1.0 / 3));
        String vS = MathEngines.argmax(MathEngines.shannon(pS, mass + Math.log(3), context, nuanceRefs).distribution());
        String vC = MathEngines.argmax(MathEngines.shannon(pC, mass + Math.log(3), context, nuanceRefs).distribution());
        Sensitivity sens = new Sensitivity(round(pS), round(pC), label(vS), label(vC), vS.equals(code) && vC.equals(code));

        String phase = version <= 1 ? "Évaluation" : "Réévaluation";
        double uncertainty = round(Math.max(shannon.normalized(), shannon.distribution().get("indetermine")));
        Vector vector = new Vector(bayes.posterior(), uncertainty, fuzzy.solidity(), round(independence), round(disagreement), version, phase);

        return new ClaimResult(claim.id(), text, claim.start(), claim.end(), claim.type(), claim.aiNote(), cues, fuzzy, bayes,
                shannon, quantum, new Graph(nodes, edges),
                new Confrontation(sortArgs(fav), sortArgs(con), counterQuestions(cues, refs, claim), dependencies),
                vector, verdict, sens, revisionConditions(code, cues, refs, hasMethod), limits(refs),
                List.of("Analyse linguistique (" + linguistic.rules().size() + " familles d'indices)",
                        "Mise à jour bayésienne séquentielle avec correction de dépendance LR_rep^(1/n)",
                        "Entropie de Shannon sur 4 états épistémiques, U = max(H/log₂4, p_indéterminé)",
                        "Inférence floue de Sugeno (5 critères, 7 règles)",
                        "Graphe de provenance et détection des reprises",
                        "Confrontation adversariale (AER)",
                        "Simulation quantum-inspired (expérimentale, classique)"),
                hyp);
    }

    // ------------------------------------------------------------- CRITÈRES
    private List<Criterion> criteria(List<Cue> cues, List<Entry> refs, List<HypEvidence> hyp, boolean hasMethod) {
        long favHyp = hyp.stream().filter(h -> (double) HYP_KINDS.getOrDefault(h.kind(), new Object[]{"", 1.0})[1] > 1 && !h.kind().equals("reprise")).count();
        long conHyp = hyp.stream().filter(h -> (double) HYP_KINDS.getOrDefault(h.kind(), new Object[]{"", 1.0})[1] < 1).count();

        List<String> rs = new ArrayList<>();
        double src = 0.3;
        long named = linguistic.count(cues, "source_nommee");
        if (named > 0) { src += Math.min(0.35, 0.2 * named); rs.add(named + " source(s) identifiable(s) dans le texte"); }
        if (!refs.isEmpty()) { src += 0.4; rs.add("Référence documentée dans le référentiel local"); }
        if (linguistic.has(cues, "source_vague")) { src -= 0.15; rs.add("Source vague (« une étude », « des experts »)"); }
        if (favHyp + conHyp > 0) { src += Math.min(0.3, 0.12 * (favHyp + conHyp)); rs.add((favHyp + conHyp) + " preuve(s) simulée(s) indépendante(s)"); }
        if (rs.isEmpty()) rs.add("Aucune source mentionnée");

        List<String> rm = new ArrayList<>();
        double met = 0.4;
        if (hasMethod) { met += 0.3; rm.add("Protocole rigoureux mentionné"); }
        if (linguistic.has(cues, "surpreuve")) { met -= 0.2; rm.add("Sur-affirmation (« prouve »)"); }
        if (linguistic.has(cues, "causal") && !hasMethod) { met -= 0.15; rm.add("Causalité sans protocole"); }
        if (linguistic.has(cues, "condition")) { met += 0.15; rm.add("Conditions de mesure précisées"); }
        if (refs.stream().anyMatch(r -> r.stance() == Stance.SUPPORT)) { met += 0.25; rm.add("Résultat établi expérimentalement"); }
        if (rm.isEmpty()) rm.add("Méthode non décrite");

        List<String> rc = new ArrayList<>();
        double ctx = 0.5;
        long cond = linguistic.count(cues, "condition");
        if (cond > 0) { ctx += Math.min(0.3, 0.2 * cond); rc.add("Domaine de validité précisé"); }
        if (linguistic.has(cues, "approximation")) { ctx += 0.1; rc.add("Approximation assumée"); }
        long abs = linguistic.count(cues, "absolu");
        if (abs > 0) { ctx -= Math.min(0.4, 0.25 * abs); rc.add("Généralisation universelle"); }
        if (linguistic.has(cues, "recommandation")) { ctx -= 0.1; rc.add("Norme générale sans contexte individuel"); }
        if (refs.stream().anyMatch(r -> r.stance() == Stance.NUANCE)) { ctx -= 0.15; rc.add("Le référentiel indique une dépendance au contexte"); }
        if (rc.isEmpty()) rc.add("Contexte non précisé");

        List<String> rt = new ArrayList<>();
        double tra = 0.4;
        if (linguistic.has(cues, "chiffre")) { tra += 0.1; rt.add("Données chiffrées explicites"); }
        if (named > 0) { tra += 0.2; rt.add("Origine traçable"); }
        if (linguistic.has(cues, "source_vague")) { tra -= 0.2; rt.add("Origine invérifiable"); }
        if (linguistic.has(cues, "sensationnel")) { tra -= 0.2; rt.add("Registre émotionnel"); }
        if (linguistic.has(cues, "conditionnel")) { tra -= 0.05; rt.add("Statut hypothétique"); }
        if (rt.isEmpty()) rt.add("Transparence non évaluable");

        List<String> rh = new ArrayList<>();
        double coh = 0.6;
        if (refs.stream().anyMatch(r -> r.stance() == Stance.CONTRADICT)) { coh -= 0.5; rh.add("Contredit par une référence établie"); }
        if (refs.stream().anyMatch(r -> r.stance() == Stance.SUPPORT)) { coh += 0.3; rh.add("Concorde avec une référence établie"); }
        if (refs.stream().anyMatch(r -> r.stance() == Stance.NUANCE)) { coh -= 0.1; rh.add("Partiellement concordant"); }
        if (conHyp > 0) { coh -= Math.min(0.4, 0.15 * conHyp); rh.add(conHyp + " élément(s) contradictoire(s) simulé(s)"); }
        if (favHyp > 0) { coh += Math.min(0.25, 0.1 * favHyp); rh.add(favHyp + " élément(s) concordant(s) simulé(s)"); }
        if (rh.isEmpty()) rh.add("Pas d'élément de comparaison");

        return List.of(
                new Criterion("source", "Qualité des sources", round(clamp(src)), rs),
                new Criterion("methode", "Solidité méthodologique", round(clamp(met)), rm),
                new Criterion("contexte", "Pertinence contextuelle", round(clamp(ctx)), rc),
                new Criterion("transparence", "Transparence", round(clamp(tra)), rt),
                new Criterion("coherence", "Cohérence des preuves", round(clamp(coh)), rh));
    }

    // -------------------------------------------------------------- VERDICT
    public static String label(String code) {
        return switch (code) {
            case "etabli" -> "Établi dans ses conditions";
            case "nuancer" -> "À nuancer";
            case "trompeur" -> "Probablement trompeur";
            default -> "Non vérifiable en l'état";
        };
    }

    private Verdict verdict(String code, Bayes b, Shannon s, Fuzzy f, List<Argument> fav, List<Argument> con,
                            List<Entry> refs, List<Cue> cues) {
        String summary = switch (code) {
            case "etabli" -> "Les éléments disponibles soutiennent l'affirmation dans les conditions qu'elle énonce.";
            case "nuancer" -> "L'affirmation contient une part de vrai mais sa formulation dépasse ce que les éléments permettent d'affirmer.";
            case "trompeur" -> "La formulation ou les références disponibles vont à l'encontre de l'affirmation telle qu'elle est présentée.";
            default -> "Les éléments disponibles ne suffisent pas à conclure : l'incertitude reste dominante.";
        };
        StringBuilder sb = new StringBuilder();
        sb.append(String.format(Locale.FRANCE, "Confiance bayésienne %.0f %% (a priori 50 %%), incertitude %.0f %%, solidité floue %s. ",
                b.posterior() * 100, Math.max(s.normalized(), s.distribution().get("indetermine")) * 100, f.category().toLowerCase()));
        if (!con.isEmpty()) sb.append("Élément le plus fragilisant : ").append(con.get(0).title()).append(". ");
        if (!fav.isEmpty()) sb.append("Élément le plus favorable : ").append(fav.get(0).title()).append(". ");
        if (refs.isEmpty() && fav.stream().noneMatch(a -> a.nodeId().startsWith("src")))
            sb.append("Aucune preuve externe n'a été consultée : un texte bien écrit peut être faux, un texte mal écrit peut être vrai.");
        return new Verdict(code, label(code), summary, sb.toString().trim());
    }

    private List<String> counterQuestions(List<Cue> cues, List<Entry> refs, ExtractedClaim claim) {
        List<String> q = new ArrayList<>();
        if (linguistic.has(cues, "absolu")) q.add("Existe-t-il des exceptions ? Un seul contre-exemple suffit à invalider une affirmation universelle.");
        if (linguistic.has(cues, "causal") && !linguistic.has(cues, "methode")) q.add("Un groupe témoin a-t-il été comparé ? La corrélation observée pourrait-elle avoir une autre cause ?");
        if (linguistic.has(cues, "surpreuve")) q.add("L'étude « prouve »-t-elle vraiment, ou suggère-t-elle un lien sur un échantillon limité ?");
        if (linguistic.has(cues, "source_vague")) q.add("Quelle étude précisément ? Auteurs, revue, année, taille de l'échantillon ?");
        if (linguistic.has(cues, "chiffre") && !linguistic.has(cues, "source_nommee")) q.add("D'où vient ce chiffre et par rapport à quelle référence a-t-il été calculé ?");
        if (linguistic.has(cues, "nouveaute")) q.add("Le résultat a-t-il été reproduit par une équipe indépendante ?");
        if (linguistic.has(cues, "conditionnel")) q.add("Le conditionnel décrit-il un résultat mesuré ou une promesse ?");
        if (linguistic.has(cues, "sensationnel")) q.add("Le ton émotionnel sert-il à informer ou à provoquer le partage ?");
        if (linguistic.has(cues, "recommandation")) q.add("La recommandation s'applique-t-elle à tous, quels que soient l'âge, l'activité ou l'état de santé ?");
        for (Entry e : refs) {
            if (e.stance() == Stance.SUPPORT) q.add("Dans quelles conditions l'affirmation cesserait-elle d'être vraie ? (" + e.detail() + ")");
            if (e.stance() == Stance.NUANCE) q.add("Quel contexte modifie la conclusion ? " + e.detail());
        }
        if (q.isEmpty()) q.add("Quelle observation, si elle était faite, prouverait que cette affirmation est fausse ?");
        return q;
    }

    private List<String> revisionConditions(String code, List<Cue> cues, List<Entry> refs, boolean hasMethod) {
        List<String> r = new ArrayList<>();
        switch (code) {
            case "etabli" -> {
                r.add("Une mesure contradictoire reproductible, obtenue dans les mêmes conditions, ferait baisser la confiance.");
                r.add("Un changement des conditions (pression, population, période) peut invalider l'affirmation hors de son domaine.");
            }
            case "trompeur" -> {
                r.add("Une étude contrôlée, indépendante et publiée, montrant l'effet annoncé, ferait remonter la confiance.");
                r.add("Une reformulation limitant la portée (population, conditions) rendrait l'affirmation discutable plutôt que trompeuse.");
            }
            case "nuancer" -> {
                r.add("Préciser la population et les conditions de validité rapprocherait l'affirmation d'un état établi.");
                r.add("Des études indépendantes concordantes renforceraient la conclusion.");
            }
            default -> {
                r.add("Identifier la source primaire (étude, auteurs, date) permettrait de sortir de l'indétermination.");
                r.add("Une réplication indépendante ou une méta-analyse apporterait l'information manquante.");
            }
        }
        if (!hasMethod && linguistic.has(cues, "causal")) r.add("La publication du protocole (groupe témoin, randomisation) serait déterminante.");
        if (refs.isEmpty()) r.add("Une vérification externe (bases scientifiques, sources institutionnelles) est nécessaire avant toute conclusion factuelle.");
        return r;
    }

    private List<String> limits(List<Entry> refs) {
        List<String> l = new ArrayList<>();
        l.add("Les indices linguistiques décrivent la formulation, pas la réalité : ils ne remplacent pas une vérification des faits.");
        if (refs.isEmpty()) l.add("Aucune vérification externe n'a été réalisée pour cette affirmation.");
        else l.add("La confrontation repose sur un référentiel local limité, pas sur une recherche exhaustive.");
        l.add("Les rapports de vraisemblance et règles floues sont des choix documentés, non calibrés sur un jeu de données de référence.");
        l.add("Le module quantum-inspired est une simulation classique exploratoire.");
        return l;
    }

    private static List<Argument> sortArgs(List<Argument> a) {
        List<Argument> s = new ArrayList<>(a);
        s.sort(Comparator.comparingDouble(Argument::weight).reversed());
        return s;
    }

    private static double odds(double logOdds) {
        return 1.0 / (1.0 + Math.exp(-logOdds));
    }

    private static String shorten(String s, int n) {
        return s.length() <= n ? s : s.substring(0, n - 1).strip() + "…";
    }

    private static String nodeLabel(List<Node> nodes, String id) {
        return nodes.stream().filter(n -> n.id().equals(id)).map(n -> "« " + n.label() + " »").findFirst().orElse(id);
    }
}
