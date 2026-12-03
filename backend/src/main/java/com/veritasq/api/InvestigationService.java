package com.veritasq.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.veritasq.ai.ClaudeExtractor;
import com.veritasq.engine.ClaimExtractor;
import com.veritasq.engine.KnowledgeBase;
import com.veritasq.engine.VeritasEngine;
import com.veritasq.model.Dto.*;
import com.veritasq.persistence.EvaluationState;
import com.veritasq.persistence.EvaluationStateRepository;
import com.veritasq.persistence.Investigation;
import com.veritasq.persistence.InvestigationRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;

@Service
public class InvestigationService {

    public static final int MAX_TEXT = 6000;

    private final VeritasEngine engine;
    private final ClaimExtractor heuristic;
    private final ClaudeExtractor claude;
    private final KnowledgeBase kb;
    private final InvestigationRepository investigations;
    private final EvaluationStateRepository states;
    private final ObjectMapper json;

    public InvestigationService(VeritasEngine engine, ClaimExtractor heuristic, ClaudeExtractor claude, KnowledgeBase kb,
                                InvestigationRepository investigations, EvaluationStateRepository states, ObjectMapper json) {
        this.engine = engine;
        this.heuristic = heuristic;
        this.claude = claude;
        this.kb = kb;
        this.investigations = investigations;
        this.states = states;
        this.json = json;
    }

    public String aiMode() {
        return claude.mode();
    }

    public ScanResult scan(String text) {
        String t = validate(text, true);
        int sentences = t.isBlank() ? 0 : t.split("[.!?\\n]+\\s*").length;
        int words = t.isBlank() ? 0 : t.strip().split("\\s+").length;
        return new ScanResult(engine.scan(t), sentences, words);
    }

    @Transactional
    public AnalysisResult create(String text) {
        String t = validate(text, false);
        Optional<List<ExtractedClaim>> ai = claude.extract(t);
        List<ExtractedClaim> claims = ai.orElseGet(() -> heuristic.extract(t));
        String mode = ai.isPresent() ? "claude" : "heuristique";

        Investigation inv = new Investigation();
        inv.setTitle(shorten(claims.get(0).text(), 280));
        inv.setInputText(t);
        inv.setAiMode(mode);
        inv.setClaimsJson(write(claims));
        inv.setEvidenceJson("[]");
        investigations.save(inv);

        AnalysisResult result = engine.analyze(inv.getId(), 1, "Émergence : première investigation", t, mode, claims, List.of());
        saveState(inv, result);
        return result;
    }

    @Transactional
    public AnalysisResult addEvidence(Long id, EvidenceRequest req) {
        Investigation inv = investigations.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Investigation introuvable"));
        if (req == null || req.kind() == null || !VeritasEngine.HYP_KINDS.containsKey(req.kind()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Type de preuve inconnu");
        List<ExtractedClaim> claims = read(inv.getClaimsJson(), new TypeReference<>() {});
        String claimId = req.claimId() != null && claims.stream().anyMatch(c -> c.id().equals(req.claimId()))
                ? req.claimId() : claims.get(0).id();
        List<HypEvidence> evidence = new ArrayList<>(read(inv.getEvidenceJson(), new TypeReference<List<HypEvidence>>() {}));
        String label = req.label() == null ? "" : shorten(req.label().strip(), 120);
        HypEvidence h = new HypEvidence("hyp-" + (evidence.size() + 1), claimId, req.kind(), label, req.dependsOn(), Instant.now().toString());
        evidence.add(h);
        inv.setEvidenceJson(write(evidence));

        int version = (int) states.countByInvestigationId(id) + 1;
        String kindLabel = (String) VeritasEngine.HYP_KINDS.get(req.kind())[0];
        String trigger = "Réévaluation : " + kindLabel + (label.isBlank() ? "" : " — « " + label + " »");
        AnalysisResult result = engine.analyze(id, version, trigger, inv.getInputText(), inv.getAiMode(), claims, evidence);
        inv.setUpdatedAt(Instant.now());
        saveState(inv, result);
        return result;
    }

    public List<InvestigationSummary> list() {
        return investigations.findAllByOrderByUpdatedAtDesc().stream().map(i -> {
            String code = i.getVerdictCode() == null ? "indetermine" : i.getVerdictCode();
            int claims = read(i.getClaimsJson(), new TypeReference<List<ExtractedClaim>>() {}).size();
            return new InvestigationSummary(i.getId(), i.getTitle(), code, VeritasEngine.label(code),
                    i.getCreatedAt().toString(), i.getUpdatedAt().toString(),
                    (int) states.countByInvestigationId(i.getId()), claims);
        }).toList();
    }

    public InvestigationDetail detail(Long id) {
        Investigation inv = investigations.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Investigation introuvable"));
        List<AnalysisResult> all = states.findByInvestigationIdOrderByVersionAsc(id).stream()
                .map(s -> read(s.getResultJson(), new TypeReference<AnalysisResult>() {})).toList();
        return new InvestigationDetail(inv.getId(), inv.getTitle(), inv.getInputText(), all);
    }

    @Transactional
    public void delete(Long id) {
        states.deleteByInvestigationId(id);
        investigations.deleteById(id);
    }

    public Stats stats() {
        Map<String, Long> verdicts = new LinkedHashMap<>();
        for (String k : List.of("etabli", "nuancer", "trompeur", "indetermine")) verdicts.put(k, 0L);
        for (Object[] row : investigations.countByVerdict())
            if (row[0] != null) verdicts.put((String) row[0], ((Number) row[1]).longValue());
        return new Stats(investigations.count(), states.count(), states.totalClaims(),
                Math.round(states.averageUncertainty() * 1000) / 1000.0, verdicts, claude.mode(), kb.size());
    }

    // ---------------------------------------------------------------------
    private void saveState(Investigation inv, AnalysisResult result) {
        EvaluationState s = new EvaluationState();
        s.setInvestigationId(inv.getId());
        s.setVersion(result.version());
        s.setTrigger(shorten(result.trigger(), 290));
        s.setClaimCount(result.claims().size());
        s.setUncertainty(result.claims().stream().mapToDouble(c -> c.vector().uncertainty()).average().orElse(0));
        s.setResultJson(write(result));
        states.save(s);
        inv.setVerdictCode(result.claims().get(0).verdict().code());
        investigations.save(inv);
    }

    private String validate(String text, boolean allowEmpty) {
        if (text == null) text = "";
        if (!allowEmpty && text.isBlank())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le texte à analyser est vide.");
        if (text.length() > MAX_TEXT)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Texte trop long (" + MAX_TEXT + " caractères maximum).");
        return text;
    }

    private String write(Object o) {
        try {
            return json.writeValueAsString(o);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private <T> T read(String s, TypeReference<T> type) {
        try {
            return json.readValue(s == null ? "[]" : s, type);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static String shorten(String s, int n) {
        return s.length() <= n ? s : s.substring(0, n - 1) + "…";
    }
}
