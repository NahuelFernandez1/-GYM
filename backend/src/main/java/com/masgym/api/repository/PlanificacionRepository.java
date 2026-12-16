package com.masgym.api.repository;

import com.masgym.api.model.Planificacion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface PlanificacionRepository extends JpaRepository<Planificacion, Long> {
    List<Planificacion> findByAlumnoId(Long alumnoId);
    // App del alumno: sus planes enviados que ya empezaron (el servicio elige cual mostrar).
    // Planes que el alumno puede ver en la app (marcados como visibles, sin archivar) y que ya empezaron.
    List<Planificacion> findByAlumnoIdAndVisibleEnAppTrueAndEstadoNotAndFechaInicioLessThanEqual(
            Long alumnoId, String estado, java.time.LocalDate hoy);
    List<Planificacion> findByEstado(String estado);
    List<Planificacion> findByCreadoPorId(Long usuarioId);
    long countByAlumnoId(Long alumnoId);

    // Planificaciones con fecha fin de alumnos en un estado dado (por ejemplo ACTIVO), sin las archivadas.
    // Se usa para el aviso de "planes por vencer" del dashboard.
    @Query("SELECT p FROM Planificacion p JOIN FETCH p.alumno a " +
           "WHERE a.estado = :estado AND p.fechaFin IS NOT NULL AND p.estado <> 'ARCHIVADA'")
    List<Planificacion> findConFechaFinPorEstadoAlumno(@Param("estado") String estado);
}