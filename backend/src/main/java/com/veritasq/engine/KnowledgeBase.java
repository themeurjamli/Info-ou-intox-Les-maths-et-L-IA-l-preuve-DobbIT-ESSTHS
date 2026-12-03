package com.veritasq.engine;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Référentiel local de connaissances établies, avec références vérifiables.
 * Ce n'est PAS une vérification externe en temps réel : c'est un petit corpus
 * documenté permettant de démontrer la confrontation d'une affirmation à des preuves.
 */
@Component
public class KnowledgeBase {

    public enum Stance { SUPPORT, CONTRADICT, NUANCE }

    public record Entry(String id, List<Pattern> patterns, Stance stance, String statement,
                        String reference, String detail) {}

    private static final int F = Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE | Pattern.UNICODE_CHARACTER_CLASS;

    private static Entry e(String id, Stance stance, String statement, String reference, String detail, String... regexes) {
        List<Pattern> ps = new ArrayList<>();
        for (String r : regexes) ps.add(Pattern.compile(r, F));
        return new Entry(id, ps, stance, statement, reference, detail);
    }

    private final List<Entry> entries = List.of(
            e("kb-ebullition", Stance.SUPPORT,
                    "L'eau pure bout à environ 100 °C sous une pression de 1 atm (101,325 kPa).",
                    "CRC Handbook of Chemistry and Physics — point d'ébullition de l'eau : 99,97 °C à 101,325 kPa (échelle EIT-90).",
                    "Valeur établie expérimentalement ; la température d'ébullition diminue avec l'altitude (pression plus faible).",
                    "\\beau\\b", "\\b(bout|bouillir|ébullition|boils?)\\b", "\\b100\\b"),
            e("kb-terre-plate", Stance.CONTRADICT,
                    "La Terre est un sphéroïde légèrement aplati aux pôles.",
                    "Géodésie satellitaire (WGS 84), imagerie orbitale NASA/ESA ; mesure d'Ératosthène (IIIe s. av. J.-C.).",
                    "La forme de la Terre est mesurée directement et de manière concordante par de multiples méthodes indépendantes.",
                    "\\bterre\\b", "\\b(plate|flat)\\b"),
            e("kb-vaccins-autisme", Stance.CONTRADICT,
                    "Aucun lien entre vaccination et autisme n'a été établi.",
                    "Taylor, Swerdfeger & Eslick, Vaccine (2014) : méta-analyse portant sur plus de 1,2 million d'enfants ; article de Wakefield (1998) rétracté par The Lancet en 2010.",
                    "L'étude à l'origine de la rumeur a été rétractée pour fraude ; les études ultérieures, larges et indépendantes, ne montrent aucun lien.",
                    "\\bvaccin", "\\bautis"),
            e("kb-cerveau-10", Stance.CONTRADICT,
                    "Le cerveau humain est utilisé dans sa totalité, pas seulement à 10 %.",
                    "Imagerie cérébrale fonctionnelle (IRMf, TEP) ; neurologie clinique des lésions cérébrales.",
                    "L'imagerie montre une activité dans l'ensemble des régions cérébrales au cours d'une journée.",
                    "\\bcerveau|\\bbrain", "\\b10\\s?%"),
            e("kb-muraille", Stance.CONTRADICT,
                    "La Grande Muraille n'est pas visible à l'œil nu depuis l'espace lointain ni depuis la Lune.",
                    "Témoignage de l'astronaute Yang Liwei (2003) ; NASA Earth Observatory.",
                    "Sa largeur (quelques mètres) est trop faible pour être distinguée à l'œil nu depuis l'orbite.",
                    "\\bmuraille|\\bgreat wall", "\\b(visible|voir|vue|seen)\\b"),
            e("kb-eau-2l", Stance.NUANCE,
                    "Les besoins hydriques varient selon l'âge, le sexe, l'activité et le climat.",
                    "EFSA (2010), Scientific Opinion on Dietary Reference Values for water : apports adéquats totaux de 2,0 L/j (femmes) et 2,5 L/j (hommes), aliments compris.",
                    "Une partie de l'eau provient de l'alimentation ; la recommandation n'est ni universelle ni limitée à l'eau bue.",
                    "\\beau\\b", "\\b(deux|2)\\s?(litres?|l)\\b"),
            e("kb-climat", Stance.SUPPORT,
                    "Le réchauffement climatique actuel est principalement d'origine humaine.",
                    "GIEC, Sixième rapport d'évaluation (AR6, Groupe I, 2021).",
                    "Le GIEC qualifie d'« sans équivoque » l'influence humaine sur le réchauffement de l'atmosphère, des océans et des terres.",
                    "\\b(réchauffement|climat)", "\\b(humain|homme|anthropique|activités humaines)"),
            e("kb-antibiotiques", Stance.CONTRADICT,
                    "Les antibiotiques n'agissent pas sur les virus.",
                    "Organisation mondiale de la Santé (OMS) — fiche « Résistance aux antibiotiques ».",
                    "Les antibiotiques ciblent les bactéries ; ils sont inefficaces contre la grippe ou le rhume, d'origine virale.",
                    "\\bantibiotique", "\\b(virus|viral|grippe|rhume)"),
            e("kb-foudre", Stance.CONTRADICT,
                    "La foudre peut frapper plusieurs fois le même endroit.",
                    "NOAA / National Weather Service — Lightning Myths ; l'Empire State Building est frappé environ 20 à 25 fois par an.",
                    "Les points élevés et isolés sont frappés de manière répétée.",
                    "\\bfoudre|\\blightning", "\\b(jamais|deux fois|never|twice)"),
            e("kb-heliocentre", Stance.SUPPORT,
                    "La Terre tourne autour du Soleil en environ 365,25 jours.",
                    "Mécanique céleste (Kepler, Newton) ; observations de la parallaxe stellaire (Bessel, 1838).",
                    "Fait astronomique établi et mesuré avec une très grande précision.",
                    "\\bterre\\b", "\\b(tourne|orbite)", "\\bsoleil\\b")
    );

    public List<Entry> match(String text) {
        List<Entry> out = new ArrayList<>();
        for (Entry entry : entries) {
            boolean all = entry.patterns().stream().allMatch(p -> p.matcher(text).find());
            if (all) out.add(entry);
        }
        return out;
    }

    public int size() {
        return entries.size();
    }
}
