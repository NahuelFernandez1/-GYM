package com.masgym.api.controller;

import com.masgym.api.dto.AlumnoPorVencerDTO;
import com.masgym.api.model.Alumno;
import com.masgym.api.model.Planificacion;
import com.masgym.api.repository.PlanificacionRepository;
import com.masgym.api.service.AlumnoService;
import com.masgym.api.service.PagoService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.BinaryOperator;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private static final long DIAS_VENTANA_POR_VENCER = 5;
    // El VPS corre en UTC: "hoy" se calcula en hora argentina.
    private static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");

    private final AlumnoService alumnoService;
    private final PagoService pagoService;
    private final PlanificacionRepository planificacionRepository;

    @GetMapping
    public ResponseEntity<Map<String, Object>> obtenerKpis() {
        Map<String, Object> kpis = new HashMap<>();
        kpis.put("alumnosActivos", alumnoService.contarActivos());
        // Pendientes al dia y vencidos no se superponen: un pago PENDIENTE cuenta en uno u otro.
        kpis.put("pagosPendientes", pagoService.contarPendientesAlDia());
        kpis.put("pagosVencidos", pagoService.contarVencidos());
        return ResponseEntity.ok(kpis);
    }

    /**
     * Alumnos activos cuyo plan termina en los proximos DIAS_VENTANA_POR_VENCER dias o ya termino.
     * Se toma la ultima planificacion de cada alumno (la de mayor fecha fin, sin archivadas):
     * si el alumno ya tiene un plan nuevo, el viejo no cuenta.
     */
    @GetMapping("/planes-por-vencer")
    public ResponseEntity<List<AlumnoPorVencerDTO>> obtenerPlanesPorVencer() {
        LocalDate hoy = LocalDate.now(ZONA);

        BinaryOperator<Planificacion> laQueTerminaDespues =
                BinaryOperator.maxBy(Comparator.comparing(Planificacion::getFechaFin));

        Map<Long, Planificacion> ultimaPorAlumno = planificacionRepository
                .findConFechaFinPorEstadoAlumno("ACTIVO").stream()
                .collect(Collectors.toMap(p -> p.getAlumno().getId(), p -> p, laQueTerminaDespues));

        List<AlumnoPorVencerDTO> resultado = ultimaPorAlumno.values().stream()
                .map(p -> {
                    long dias = ChronoUnit.DAYS.between(hoy, p.getFechaFin());
                    return new AlumnoPorVencerDTO(
                            p.getAlumno().getId(),
                            nombreCompleto(p.getAlumno()),
                            p.getId(),
                            p.getNombre(),
                            p.getFechaFin(),
                            dias,
                            dias < 0
                    );
                })
                .filter(dto -> dto.getDiasRestantes() <= DIAS_VENTANA_POR_VENCER)
                .sorted(Comparator.comparingLong(AlumnoPorVencerDTO::getDiasRestantes))
                .toList();

        return ResponseEntity.ok(resultado);
    }

    private String nombreCompleto(Alumno alumno) {
        return (alumno.getNombre() + " " + alumno.getApellido()).trim();
    }
}