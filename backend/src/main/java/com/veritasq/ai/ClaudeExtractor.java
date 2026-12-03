package com.veritasq.ai;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.StructuredMessageCreateParams;
import com.fasterxml.jackson.annotation.JsonPropertyDescription;
import com.veritasq.model.Dto.ExtractedClaim;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Extraction sémantique des affirmations via Claude (optionnelle).
 * Règle fondamentale : l'IA extrait et reformule, elle ne décide jamais de la vérité.
 * Les scores sont calculés indépendamment par les moteurs mathématiques.
 */
@Component
public class ClaudeExtractor {

    private static final Logger log = LoggerFactory.getLogger(ClaudeExtractor.class);
    private static final Set<String> TYPES = Set.of("factuel", "causal", "prédiction", "opinion", "recommandation");

    public record AiClaim(
            @JsonPropertyDescription("Affirmation vérifiable, recopiée MOT POUR MOT depuis le texte source (sous-chaîne exacte).")
            String text,
            @JsonPropertyDescription("Type : factuel, causal, prédiction, opinion ou recommandation.")
            String type,
            @JsonPropertyDescription("En une phrase courte en français : ce qu'il faudrait vérifier pour évaluer cette affirmation.")
            String note) {}

    public record AiClaims(List<AiClaim> claims) {}

    private final boolean enabled;
    private final String model;
    private volatile AnthropicClient client;

    public ClaudeExtractor(@Value("${veritas.ai.enabled}") boolean enabled,
                           @Value("${veritas.ai.model}") String model) {
        String key = System.getenv("ANTHROPIC_API_KEY");
        this.enabled = enabled && key != null && !key.isBlank();
        this.model = model;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public String mode() {
        return enabled ? "claude" : "heuristique";
    }

    private AnthropicClient client() {
        if (client == null) {
            synchronized (this) {
                if (client == null) client = AnthropicOkHttpClient.fromEnv();
            }
        }
        return client;
    }

    public Optional<List<ExtractedClaim>> extract(String text) {
        if (!enabled) return Optional.empty();
        try {
            StructuredMessageCreateParams<AiClaims> params = MessageCreateParams.builder()
                    .model(model)
                    .maxTokens(4000L)
                    .outputConfig(AiClaims.class)
                    .system("Tu es le module d'extraction d'un laboratoire d'esprit critique. "
                            + "Identifie dans le texte fourni au plus 6 affirmations vérifiables (faits, chiffres, causalités, "
                            + "prédictions, recommandations). Recopie chaque affirmation exactement telle qu'elle apparaît dans "
                            + "le texte. Ne juge pas si elles sont vraies : indique seulement ce qu'il faudrait vérifier.")
                    .addUserMessage(text)
                    .build();

            List<ExtractedClaim> out = new ArrayList<>();
            client().messages().create(params).content().stream()
                    .flatMap(cb -> cb.text().stream())
                    .forEach(typed -> {
                        for (AiClaim c : typed.text().claims()) {
                            if (c.text() == null || c.text().isBlank() || out.size() >= 6) continue;
                            String t = c.text().strip();
                            int start = text.indexOf(t);
                            String type = TYPES.contains(c.type()) ? c.type() : "factuel";
                            out.add(new ExtractedClaim("c" + (out.size() + 1), t, start,
                                    start < 0 ? -1 : start + t.length(), type, c.note()));
                        }
                    });
            return out.isEmpty() ? Optional.empty() : Optional.of(out);
        } catch (Exception ex) {
            // Refus, quota, réseau... : on retombe sur l'extracteur heuristique.
            log.warn("Extraction Claude indisponible, repli heuristique : {}", ex.getMessage());
            return Optional.empty();
        }
    }
}
