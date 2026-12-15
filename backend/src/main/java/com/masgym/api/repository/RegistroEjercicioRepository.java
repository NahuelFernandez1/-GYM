package com.masgym.api.repository;

import com.masgym.api.model.RegistroEjercicio;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RegistroEjercicioRepository extends JpaRepository<RegistroEjercicio, Long> {

    // Al bajar la cantidad de semanas del plan: los registros de las semanas que ya no existen.
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from RegistroEjercicio r where r.numeroSemana > :cantidad and r.ejercicioPlanificado.id in " +
            "(select e.id from EjercicioPlanificado e where e.diaPlan.planificacion.id = :planId)")
    int borrarSemanasMayoresA(@Param("planId") Long planId, @Param("cantidad") int cantidad);

    Optional<RegistroEjercicio> findByAlumnoIdAndEjercicioPlanificadoIdAndNumeroSemana(
            Long alumnoId, Long ejercicioPlanificadoId, Integer numeroSemana);

    // Lo que anoto el alumno del plan en un plan (el alumno es el duenio del plan).
    @Query("select r from RegistroEjercicio r where r.ejercicioPlanificado.diaPlan.planificacion.id = :planId " +
            "and r.alumno.id = r.ejercicioPlanificado.diaPlan.planificacion.alumno.id")
    List<RegistroEjercicio> findDelPlan(@Param("planId") Long planId);
}
