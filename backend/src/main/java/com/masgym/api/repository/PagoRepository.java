package com.masgym.api.repository;

import com.masgym.api.model.Pago;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface PagoRepository extends JpaRepository<Pago, Long> {
    List<Pago> findByAlumnoId(Long alumnoId);
    List<Pago> findByEstado(String estado);
    List<Pago> findByFechaVencimientoBefore(LocalDate fecha); //trae los pagos cuya fecha de vencimiento es anteior a una fecha dada
    long countByEstado(String estado);
    // Para el dashboard: VENCIDO no se guarda, se calcula (PENDIENTE con vencimiento pasado).
    long countByEstadoAndFechaVencimientoBefore(String estado, LocalDate fecha);
    long countByEstadoAndFechaVencimientoGreaterThanEqual(String estado, LocalDate fecha);
    long countByAlumnoId(Long alumnoId);
    // Cuota pendiente mas vieja del alumno (para avisar antes de cargar un pago duplicado).
    Optional<Pago> findFirstByAlumnoIdAndEstadoOrderByFechaVencimientoAsc(Long alumnoId, String estado);
    // App del alumno: la cuota mas reciente, para mostrar el monto.
    Optional<Pago> findFirstByAlumnoIdOrderByFechaVencimientoDescIdDesc(Long alumnoId);
    boolean existsByAlumnoIdAndFechaVencimientoBetween(Long alumnoId, LocalDate desde, LocalDate hasta);
}