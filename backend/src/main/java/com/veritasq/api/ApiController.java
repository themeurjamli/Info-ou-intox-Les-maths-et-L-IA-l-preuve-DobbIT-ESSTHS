package com.veritasq.api;

import com.veritasq.model.Dto.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ApiController {

    private final InvestigationService service;

    public ApiController(InvestigationService service) {
        this.service = service;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("status", "UP", "service", "VERITAS-Q", "aiMode", service.aiMode(), "time", Instant.now().toString());
    }

    @PostMapping("/scan")
    public ScanResult scan(@RequestBody TextRequest req) {
        return service.scan(req.text());
    }

    @PostMapping("/investigations")
    public AnalysisResult create(@RequestBody TextRequest req) {
        return service.create(req.text());
    }

    @GetMapping("/investigations")
    public List<InvestigationSummary> list() {
        return service.list();
    }

    @GetMapping("/investigations/{id}")
    public InvestigationDetail detail(@PathVariable Long id) {
        return service.detail(id);
    }

    @PostMapping("/investigations/{id}/evidence")
    public AnalysisResult addEvidence(@PathVariable Long id, @RequestBody EvidenceRequest req) {
        return service.addEvidence(id, req);
    }

    @DeleteMapping("/investigations/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/stats")
    public Stats stats() {
        return service.stats();
    }

    @GetMapping("/demos")
    public List<Demo> demos() {
        return List.of(
                new Demo("fiable", "Information fiable", "Le point d'ébullition",
                        "L'eau bout à environ 100 °C sous une pression atmosphérique de 1 atm.",
                        "Établi dans ses conditions — le système doit souligner le rôle de la pression.",
                        List.of("CRC Handbook of Chemistry and Physics : 99,97 °C à 101,325 kPa (EIT-90).")),
                new Demo("trompeur", "Information trompeuse", "L'aliment miracle",
                        "Une étude prouve que toutes les personnes qui consomment un aliment particulier guérissent d'une maladie.",
                        "Probablement trompeur — généralisation abusive, causalité non démontrée, source vague.",
                        List.of("Principe de l'essai contrôlé randomisé (groupe témoin, double aveugle).")),
                new Demo("incertain", "Information difficile à vérifier", "La technologie des 40 %",
                        "Une nouvelle technologie permettrait de réduire de 40 % la consommation énergétique des bâtiments.",
                        "Non vérifiable en l'état — étude, conditions, période, méthode et reproductibilité manquent.",
                        List.of("Aucune source primaire n'est fournie par le texte : la vérification externe reste à faire.")),
                new Demo("faux-consensus", "Faux consensus", "Une rumeur relayée",
                        "Selon le Blog Horizon, les vaccins provoquent l'autisme chez tous les enfants. L'information a été reprise par trois sites et relayée par des milliers de comptes.",
                        "Probablement trompeur — contredit par une méta-analyse ; les reprises ne sont pas des preuves indépendantes.",
                        List.of("Taylor et al., Vaccine (2014) ; rétractation de Wakefield (1998) par The Lancet en 2010.")),
                new Demo("nuance", "À nuancer", "Les deux litres d'eau",
                        "Boire deux litres d'eau chaque jour est obligatoire pour toutes les personnes.",
                        "À nuancer — besoins hydriques dépendant de l'âge, de l'activité, du climat ; eau des aliments incluse.",
                        List.of("EFSA (2010), valeurs de référence pour l'eau : 2,0 L/j (femmes), 2,5 L/j (hommes), aliments compris."))
        );
    }
}
