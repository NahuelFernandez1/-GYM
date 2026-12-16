package com.masgym.api.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Lo que viaja entre la app del alumno y el backend (y los registros que ve el panel).
 * Solo datos para mostrar: nada de notas internas del alumno ni datos del profe.
 */
public final class AppAlumnoDTO {

    private AppAlumnoDTO() {}

    /** El plan que la app le muestra al alumno, con lo que ya anoto adentro. */
    public record Plan(
            Long id,
            String nombre,
            LocalDate fechaInicio,
            LocalDate fechaFin,
            int cantidadSemanas,
            int semanaActual,
            boolean vencido,
            boolean porEmpezar, // todavia no llego la fecha de inicio: se muestra para que lo vaya viendo
            List<Fijo> ejerciciosFijos,
            List<Dia> dias) {}

    /** Ejercicio de un bloque fijo (MOVILIDAD / ACTIVACION). */
    public record Fijo(String tipoBloque, String nombre, String descripcion, String videoId, String videoUrl,
                       String seriesReps) {}

    public record Dia(Long id, String diaSemana, String notas, List<Ejercicio> ejercicios) {}

    public record Ejercicio(
            Long id, // id del ejercicio planificado: con este se anota
            String nombre,
            String descripcion,
            String videoId,
            String videoUrl, // link original, para "Ver en YouTube" (solo http/https)
            String circuito,
            List<Semana> semanas) {}

    /** Lo pedido para una semana y, si ya anoto algo, su registro (si no, null). */
    public record Semana(int numeroSemana, Integer series, String reps, String rir, String notasPeso, Registro registro) {}

    public record Registro(boolean hecho, BigDecimal kgUsados, String comentario, LocalDateTime fechaActualizacion) {}

    /** Lo que manda la app al anotar un ejercicio de una semana. */
    public record NuevoRegistro(Long ejercicioPlanificadoId, Integer numeroSemana, Boolean hecho,
                                BigDecimal kgUsados, String comentario) {}

    /** Registro tal como lo ve el panel. */
    public record RegistroPanel(Long ejercicioPlanificadoId, String diaSemana, String ejercicio, int numeroSemana, boolean hecho,
                                BigDecimal kgUsados, String comentario, LocalDateTime fechaActualizacion) {}

    /**
     * AL_DIA, POR_VENCER (7 dias o menos), VENCIDA o SIN_DATOS. monto: el de la ultima cuota cargada,
     * si hay pagos. ultimosPagos: los 3 ultimos pagados.
     */
    public record Cuota(LocalDate fechaVencimiento, String estado, Long diasRestantes, BigDecimal monto,
                        List<PagoHecho> ultimosPagos) {}

    public record PagoHecho(LocalDate fechaVencimiento, LocalDate fechaPago, BigDecimal monto) {}
}
