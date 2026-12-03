package com.veritasq.persistence;

import jakarta.persistence.*;

import java.time.Instant;

/** État daté d'une évaluation : la mémoire temporelle de la connaissance. */
@Entity
@Table(name = "evaluation_state", indexes = @Index(columnList = "investigation_id"))
public class EvaluationState {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "investigation_id", nullable = false)
    private Long investigationId;

    @Column(nullable = false)
    private int version;

    @Column(name = "trigger_label", length = 300)
    private String trigger;

    @Column(name = "uncertainty")
    private double uncertainty;

    @Column(name = "claim_count")
    private int claimCount;

    @Column(name = "result_json", nullable = false, columnDefinition = "TEXT")
    private String resultJson;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public Long getInvestigationId() { return investigationId; }
    public void setInvestigationId(Long investigationId) { this.investigationId = investigationId; }
    public int getVersion() { return version; }
    public void setVersion(int version) { this.version = version; }
    public String getTrigger() { return trigger; }
    public void setTrigger(String trigger) { this.trigger = trigger; }
    public double getUncertainty() { return uncertainty; }
    public void setUncertainty(double uncertainty) { this.uncertainty = uncertainty; }
    public int getClaimCount() { return claimCount; }
    public void setClaimCount(int claimCount) { this.claimCount = claimCount; }
    public String getResultJson() { return resultJson; }
    public void setResultJson(String resultJson) { this.resultJson = resultJson; }
    public Instant getCreatedAt() { return createdAt; }
}
