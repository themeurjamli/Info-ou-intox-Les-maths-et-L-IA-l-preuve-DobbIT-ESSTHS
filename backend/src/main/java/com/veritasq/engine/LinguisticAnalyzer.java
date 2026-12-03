package com.veritasq.engine;

import com.veritasq.model.Dto.Cue;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Détection d'indices linguistiques internes au texte.
 * Ces indices ne prouvent rien sur la vérité factuelle : ils renseignent sur la manière
 * dont l'affirmation est formulée (généralisation, causalité, sourcing, prudence...).
 * Chaque indice porte un rapport de vraisemblance (LR) volontairement modéré.
 */
@Component
public class LinguisticAnalyzer {

    public record Rule(String kind, String label, Pattern pattern, double lr, String explanation) {}

    private static final int F = Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE | Pattern.UNICODE_CHARACTER_CLASS;

    private static Rule r(String kind, String label, String regex, double lr, String explanation) {
        return new Rule(kind, label, Pattern.compile(regex, F), lr, explanation);
    }

    private final List<Rule> rules = List.of(
            r("absolu", "Généralisation absolue",
                    "\\b(tous|toutes|tout le monde|jamais|toujours|aucun|aucune|personne ne|sans exception|systématiquement|forcément|obligatoires?|garanti(?:e|es|s)?|everyone|always|never|all people)\\b|\\b100\\s?%",
                    0.6, "Une formulation universelle est fragile : un seul contre-exemple suffit à l'invalider."),
            r("surpreuve", "Sur-affirmation de preuve",
                    "\\b(prouvée?s?|prouve|prouvent|démontre|démontrent|c'est prouvé|scientifiquement prouvé|preuve que|proves?|proven)\\b",
                    0.75, "Une étude isolée « suggère » rarement plus qu'elle ne « prouve » ; le verbe surévalue souvent le résultat."),
            r("causal", "Relation causale affirmée",
                    "\\b(guérit|guérissent|guérir|soigne|soignent|provoquent?|causent?|entraînent?|réduit|réduisent|réduire|augmente|augmentent|élimine|éliminent|empêche|empêchent|protège|protègent|permet de|permettrait de|cures?|causes?)\\b",
                    0.85, "Une causalité exige un protocole (groupe témoin, contrôle des biais) : corrélation n'est pas causalité."),
            r("conditionnel", "Formulation conditionnelle",
                    "\\b(permettrait|pourrait|pourraient|serait|seraient|aurait|auraient|probablement|peut-être|possiblement|semble|semblent|il se peut|might|could|may)\\b",
                    0.95, "Le conditionnel signale une hypothèse ou une promesse, pas un résultat établi."),
            r("approximation", "Approximation assumée",
                    "\\b(environ|près de|approximativement|autour de|about|approximately|roughly)\\b",
                    1.05, "Une approximation explicite est un signe d'honnêteté sur la précision de la mesure."),
            r("condition", "Condition de validité",
                    "\\b(sous (?:une )?pression|à condition|lorsque|dans (?:les|des) conditions|en moyenne|sous réserve|chez les|pour les adultes|au niveau de la mer|at sea level|under standard)\\b|\\b\\d+([.,]\\d+)?\\s?(atm|kpa|hpa)\\b",
                    1.25, "Préciser les conditions délimite le domaine de validité de l'affirmation."),
            r("chiffre", "Donnée chiffrée",
                    "\\b\\d+([.,]\\d+)?\\s?(%|°\\s?c|°|kg|km|litres?|l\\b|atm|ans|fois|millions?|milliards?)",
                    1.0, "Un chiffre donne une apparence de précision ; il doit être relié à une mesure et une source."),
            r("source_nommee", "Source identifiable",
                    "\\b(selon (?:l'|le |la |les )?[A-ZÉÈ][\\p{L}-]+|d'après (?:l'|le |la |les )?[A-ZÉÈ][\\p{L}-]+|publiée? dans|OMS|WHO|INSERM|CNRS|NASA|ESA|GIEC|IPCC|INSEE|EFSA|ANSES|Santé publique France|Nature|Science|The Lancet|NEJM|BMJ|Institut Pasteur)\\b|https?://\\S+|doi:\\s?\\S+|\\((19|20)\\d{2}\\)",
                    1.35, "Une source nommée peut être consultée et vérifiée, ce qui rend l'affirmation auditable."),
            r("source_vague", "Source vague",
                    "\\b(une étude|des études|une recherche|des scientifiques|des chercheurs|des experts|les experts|on dit|il paraît|selon certains|des spécialistes|studies show|experts say|scientists say)\\b",
                    0.85, "« Une étude » sans auteur, revue ni date ne peut pas être vérifiée."),
            r("sensationnel", "Ton sensationnel",
                    "\\b(incroyable|choquant|scandale|révélation|miracle|miraculeux|on vous cache|ils ne veulent pas|urgent|secret|révolutionnaire)\\b|!{2,}",
                    0.6, "Le registre émotionnel cherche à convaincre plutôt qu'à informer."),
            r("nouveaute", "Effet de nouveauté",
                    "\\b(nouvelles?|nouveaux?|nouvel|inédite?s?|première fois|récemment découvert)\\b",
                    0.95, "Un résultat nouveau n'a, par définition, pas encore été reproduit indépendamment."),
            r("reprise", "Reprise d'une autre source",
                    "\\b(repris par|reprise par|relayée? par|cité par|citée par|selon un article qui cite)\\b",
                    1.0, "Une reprise n'est pas une preuve indépendante : elle partage l'origine de la source citée."),
            r("methode", "Indice méthodologique",
                    "\\b(essai clinique|essai randomisé|randomisée?|groupe témoin|groupe contrôle|double aveugle|méta-analyse|revue systématique|cohorte|placebo|échantillon de \\d+|reproduite?s?|répliquée?s?)\\b",
                    1.5, "La mention d'un protocole rigoureux augmente la solidité potentielle du résultat."),
            r("recommandation", "Injonction / norme",
                    "\\b(il faut|doit|doivent|devez|est recommandé|indispensable|nécessaire)\\b",
                    0.95, "Une recommandation générale dépend souvent du contexte individuel.")
    );

    public List<Rule> rules() {
        return rules;
    }

    public List<Cue> analyze(String text) {
        List<Cue> cues = new ArrayList<>();
        if (text == null || text.isBlank()) return cues;
        for (Rule rule : rules) {
            Matcher m = rule.pattern().matcher(text);
            while (m.find()) {
                if (m.end() <= m.start()) continue;
                cues.add(new Cue(rule.kind(), rule.label(), m.group(), m.start(), m.end(), rule.lr(), rule.explanation()));
            }
        }
        // Suppression des chevauchements d'un même type
        cues.sort(Comparator.comparingInt(Cue::start).thenComparing(c -> -(c.end() - c.start())));
        List<Cue> out = new ArrayList<>();
        for (Cue c : cues) {
            boolean dup = out.stream().anyMatch(o -> o.kind().equals(c.kind()) && c.start() < o.end() && o.start() < c.end());
            if (!dup) out.add(c);
        }
        return out;
    }

    public boolean has(List<Cue> cues, String kind) {
        return cues.stream().anyMatch(c -> c.kind().equals(kind));
    }

    public long count(List<Cue> cues, String kind) {
        return cues.stream().filter(c -> c.kind().equals(kind)).count();
    }
}
