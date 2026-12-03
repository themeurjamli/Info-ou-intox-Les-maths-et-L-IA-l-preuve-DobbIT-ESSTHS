package com.veritasq.persistence;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface EvaluationStateRepository extends JpaRepository<EvaluationState, Long> {
    List<EvaluationState> findByInvestigationIdOrderByVersionAsc(Long investigationId);

    long countByInvestigationId(Long investigationId);

    @Transactional
    void deleteByInvestigationId(Long investigationId);

    @Query("select coalesce(avg(s.uncertainty), 0) from EvaluationState s")
    double averageUncertainty();

    @Query("select coalesce(sum(s.claimCount), 0) from EvaluationState s where s.version = 1")
    long totalClaims();
}
