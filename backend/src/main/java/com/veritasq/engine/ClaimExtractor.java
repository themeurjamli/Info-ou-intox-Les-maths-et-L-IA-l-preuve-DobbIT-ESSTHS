package com.veritasq.engine;

import com.veritasq.model.Dto.Cue;
import com.veritasq.model.Dto.ExtractedClaim;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Extraction heuristique des affirmations vérifiables (segmentation + filtrage). */
@Component
public class ClaimExtractor {

    private static final int MAX_CLAIMS = 6;
    private static final Pattern SENTENCE = Pattern.compile("[^.!?\\n]+(?:[.!?]+|$)", Pattern.MULTILINE);
    private static final int F = Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE | Pattern.UNICODE_CHARACTER_CLASS;
    private static final Pattern OPINION = Pattern.compile("\\b(je pense|à mon avis|selon moi|je crois|meilleure?s?|pires?|magnifique|horrible)\\b", F);
    private static final Pattern FUTURE = Pattern.compile("\\b(sera|seront|va|vont|d'ici|en 20\\d\\d)\\b", F);

    private final LinguisticAnalyzer linguistic;

    public ClaimExtractor(LinguisticAnalyzer linguistic) {
        this.linguistic = linguistic;
    }

    public List<ExtractedClaim> extract(String text) {
        List<ExtractedClaim> out = new ArrayList<>();
        Matcher m = SENTENCE.matcher(text);
        while (m.find() && out.size() < MAX_CLAIMS) {
            String raw = m.group();
            String trimmed = raw.strip();
            if (trimmed.isEmpty()) continue;
            int start = m.start() + raw.indexOf(trimmed);
            int words = trimmed.split("\\s+").length;
            if (words < 4 || trimmed.endsWith("?")) continue;
            List<Cue> cues = linguistic.analyze(trimmed);
            boolean checkworthy = !cues.isEmpty() || trimmed.matches(".*\\d.*") || words >= 6;
            if (!checkworthy) continue;
            out.add(new ExtractedClaim("c" + (out.size() + 1), trimmed, start, start + trimmed.length(),
                    classify(trimmed, cues), null));
        }
        if (out.isEmpty() && !text.isBlank()) {
            String t = text.strip();
            int start = text.indexOf(t);
            out.add(new ExtractedClaim("c1", t, start, start + t.length(), classify(t, linguistic.analyze(t)), null));
        }
        return out;
    }

    public String classify(String text, List<Cue> cues) {
        if (OPINION.matcher(text).find()) return "opinion";
        if (linguistic.has(cues, "recommandation") || (linguistic.has(cues, "absolu") && text.toLowerCase().contains("obligatoire")))
            return "recommandation";
        if (linguistic.has(cues, "causal")) return linguistic.has(cues, "conditionnel") ? "prédiction" : "causal";
        if (linguistic.has(cues, "conditionnel") || FUTURE.matcher(text).find()) return "prédiction";
        return "factuel";
    }
}
