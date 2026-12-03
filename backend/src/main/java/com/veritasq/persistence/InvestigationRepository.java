package com.veritasq.persistence;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface InvestigationRepository extends JpaRepository<Investigation, Long> {
    List<Investigation> findAllByOrderByUpdatedAtDesc();

    @Query("select i.verdictCode, count(i) from Investigation i group by i.verdictCode")
    List<Object[]> countByVerdict();
}
