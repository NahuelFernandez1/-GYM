package com.masgym.api.service;

import com.masgym.api.dto.AppAlumnoDTO;
import com.masgym.api.model.*;
import com.masgym.api.repository.*;
import com.masgym.api.util.YouTube;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Lo que ve y anota el alumno en su app: su plan, sus registros y su cuota.
 * El alumno llega siempre del token (nunca de la URL ni del body).
 */
@Service
@RequiredArgsConstructor
public class AppAlumnoService {

    static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");
    static final int DIAS_CUOTA_POR_VENCER = 7;
    static final BigDecimal KG_MAXIMO = new BigDecimal("9999.99");
    static final int COMENTARIO_MAXIMO = 500;

    private final AlumnoRepository alumnoRepository;
    private final PlanificacionRepository planificacionRepository;
    private final EjercicioPlanificadoRepository ejercicioPlanificadoRepository;
    private final RegistroEjercicioRepository registroRepository;
    private final PagoRepository pagoRepository;

    // ---- Que plan ve el alumno ----

    /**
     * De sus planes visibles en la app (sin archivar), en este orden:
     * 1) el vigente (ya empezo y no termino) que empezo mas recientemente;
     * 2) si no hay, el proximo que va a empezar (se muestra como "por empezar");
     * 3) si no hay, el ultimo que tuvo (se muestra como vencido).
     * Vacio si no tiene ninguno visible. Que sea visible no depende de que se haya mandado el mail.
     */
    Optional<Planificacion> planVisible(Long alumnoId, LocalDate hoy) {
        List<Planificacion> visibles = planificacionRepository
                .findByAlumnoIdAndVisibleEnAppTrueAndEstadoNot(alumnoId, "ARCHIVADA");

        Optional<Planificacion> vigente = visibles.stream()
                .filter(p -> !porEmpezar(p, hoy) && !vencido(p, hoy))
                .max(Comparator.comparing(Planificacion::getFechaInicio).thenComparing(Planificacion::getId));
        if (vigente.isPresent()) return vigente;

        Optional<Planificacion> proximo = visibles.stream()
                .filter(p -> porEmpezar(p, hoy))
                .min(Comparator.comparing(Planificacion::getFechaInicio).thenComparing(Planificacion::getId));
        if (proximo.isPresent()) return proximo;

        return visibles.stream()
                .max(Comparator.comparing(AppAlumnoService::fechaFin).thenComparing(Planificacion::getId));
    }

    static boolean porEmpezar(Planificacion p, LocalDate hoy) {
        return p.getFechaInicio().isAfter(hoy);
    }

    /** La fecha fin cargada o, si no tiene, la que sale de las semanas del plan. */
    static LocalDate fechaFin(Planificacion p) {
        return p.getFechaFin() != null ? p.getFechaFin()
                : p.getFechaInicio().plusDays(7L * p.getCantidadSemanas() - 1);
    }

    static boolean vencido(Planificacion p, LocalDate hoy) {
        return fechaFin(p).isBefore(hoy);
    }

    /** Semana del plan en la que esta hoy (1..cantidadSemanas). */
    static int semanaActual(Planificacion p, LocalDate hoy) {
        long dias = ChronoUnit.DAYS.between(p.getFechaInicio(), hoy);
        long semana = dias < 0 ? 1 : dias / 7 + 1;
        return (int) Math.min(Math.max(semana, 1), p.getCantidadSemanas());
    }

    // ---- Plan ----

    @Transactional(readOnly = true)
    public Optional<AppAlumnoDTO.Plan> verPlan(Long alumnoId) {
        LocalDate hoy = LocalDate.now(ZONA);
        return planVisible(alumnoId, hoy).map(p -> armarPlan(p, alumnoId, hoy));
    }

    private AppAlumnoDTO.Plan armarPlan(Planificacion p, Long alumnoId, LocalDate hoy) {
        // Clave: ejercicioPlanificadoId + "/" + semana
        Map<String, RegistroEjercicio> registros = registroRepository.findDelPlan(p.getId()).stream()
                .filter(r -> r.getAlumno().getId().equals(alumnoId))
                .collect(Collectors.toMap(r -> clave(r.getEjercicioPlanificado().getId(), r.getNumeroSemana()),
                        Function.identity(), (a, b) -> a));

        List<AppAlumnoDTO.Fijo> fijos = Optional.ofNullable(p.getEjerciciosFijos()).orElse(List.of()).stream()
                .sorted(Comparator.comparing(EjercicioFijoPlan::getTipoBloque)
                        .thenComparing(EjercicioFijoPlan::getOrden)
                        .thenComparing(EjercicioFijoPlan::getId))
                .map(f -> new AppAlumnoDTO.Fijo(f.getTipoBloque().name(), f.getEjercicio().getNombre(),
                        f.getEjercicio().getDescripcion(), YouTube.idDeVideo(f.getEjercicio().getVideoUrl()),
                        linkSeguro(f.getEjercicio().getVideoUrl()), f.getSeriesReps()))
                .toList();

        List<AppAlumnoDTO.Dia> dias = Optional.ofNullable(p.getDias()).orElse(List.of()).stream()
                .map(d -> new AppAlumnoDTO.Dia(d.getId(), d.getDiaSemana(), d.getNotas(),
                        Optional.ofNullable(d.getEjercicios()).orElse(List.of()).stream()
                                .map(ep -> armarEjercicio(ep, p.getCantidadSemanas(), registros))
                                .toList()))
                .toList();

        return new AppAlumnoDTO.Plan(p.getId(), p.getNombre(), p.getFechaInicio(), fechaFin(p),
                p.getCantidadSemanas(), semanaActual(p, hoy), vencido(p, hoy), porEmpezar(p, hoy), fijos, dias);
    }

    private AppAlumnoDTO.Ejercicio armarEjercicio(EjercicioPlanificado ep, int cantidadSemanas,
                                                  Map<String, RegistroEjercicio> registros) {
        Map<Integer, PrescripcionSemanal> porSemana = ep.getPrescripciones().stream()
                .collect(Collectors.toMap(PrescripcionSemanal::getNumeroSemana, Function.identity(), (a, b) -> a));
        List<AppAlumnoDTO.Semana> semanas = new ArrayList<>();
        for (int s = 1; s <= cantidadSemanas; s++) {
            PrescripcionSemanal pr = porSemana.get(s);
            RegistroEjercicio r = registros.get(clave(ep.getId(), s));
            semanas.add(new AppAlumnoDTO.Semana(s,
                    pr != null ? pr.getSeries() : null,
                    pr != null ? pr.getReps() : null,
                    pr != null ? pr.getRir() : null,
                    pr != null ? pr.getNotasPeso() : null,
                    r != null ? aRegistro(r) : null));
        }
        Ejercicio e = ep.getEjercicio();
        return new AppAlumnoDTO.Ejercicio(ep.getId(), e.getNombre(), e.getDescripcion(),
                YouTube.idDeVideo(e.getVideoUrl()), linkSeguro(e.getVideoUrl()), ep.getCircuito(), semanas);
    }

    /** El link tal cual, solo si es http(s): nunca un "javascript:" u otra cosa en un href. */
    static String linkSeguro(String url) {
        if (url == null) return null;
        String u = url.trim();
        return u.matches("(?i)https?://[^\\s\"<>]+") ? u : null;
    }

    private static String clave(Long ejercicioPlanificadoId, int semana) {
        return ejercicioPlanificadoId + "/" + semana;
    }

    private static AppAlumnoDTO.Registro aRegistro(RegistroEjercicio r) {
        return new AppAlumnoDTO.Registro(r.isHecho(), r.getKgUsados(), r.getComentario(), r.getFechaActualizacion());
    }

    // ---- Anotar ----

    /**
     * Guarda (o pisa) lo que el alumno anoto de un ejercicio en una semana. Solo sobre
     * el plan que la app le muestra y si no esta vencido. Si viene todo vacio (no hecho,
     * sin kg ni comentario) se borra el registro y devuelve null.
     */
    @Transactional
    public AppAlumnoDTO.Registro anotar(Long alumnoId, AppAlumnoDTO.NuevoRegistro nuevo) {
        if (nuevo == null || nuevo.ejercicioPlanificadoId() == null || nuevo.numeroSemana() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Falta el ejercicio o la semana.");
        }
        LocalDate hoy = LocalDate.now(ZONA);
        Planificacion plan = planVisible(alumnoId, hoy)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No tenés un plan activo."));
        if (vencido(plan, hoy)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Tu plan ya terminó. Cuando el profe te mande uno nuevo vas a poder anotar.");
        }

        // Mismo 404 si el ejercicio no existe o es de otro plan: no se dice cual.
        EjercicioPlanificado ep = ejercicioPlanificadoRepository.findById(nuevo.ejercicioPlanificadoId())
                .filter(e -> e.getDiaPlan().getPlanificacion().getId().equals(plan.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ese ejercicio no está en tu plan."));

        int semana = nuevo.numeroSemana();
        if (semana < 1 || semana > plan.getCantidadSemanas()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La semana tiene que ser entre 1 y " + plan.getCantidadSemanas() + ".");
        }
        BigDecimal kg = nuevo.kgUsados();
        if (kg != null) {
            if (kg.signum() < 0 || kg.compareTo(KG_MAXIMO) > 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Los kilos tienen que ser entre 0 y 9999.99.");
            }
            kg = kg.setScale(2, RoundingMode.HALF_UP);
        }
        String comentario = nuevo.comentario() == null || nuevo.comentario().isBlank() ? null : nuevo.comentario().trim();
        if (comentario != null && comentario.length() > COMENTARIO_MAXIMO) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El comentario puede tener hasta " + COMENTARIO_MAXIMO + " caracteres.");
        }
        boolean hecho = Boolean.TRUE.equals(nuevo.hecho());

        Optional<RegistroEjercicio> existente = registroRepository
                .findByAlumnoIdAndEjercicioPlanificadoIdAndNumeroSemana(alumnoId, ep.getId(), semana);

        if (!hecho && kg == null && comentario == null) {
            existente.ifPresent(registroRepository::delete);
            return null;
        }

        RegistroEjercicio r = existente.orElseGet(() -> {
            RegistroEjercicio n = new RegistroEjercicio();
            n.setAlumno(alumnoRepository.getReferenceById(alumnoId));
            n.setEjercicioPlanificado(ep);
            n.setNumeroSemana(semana);
            return n;
        });
        r.setHecho(hecho);
        r.setKgUsados(kg);
        r.setComentario(comentario);
        return aRegistro(registroRepository.saveAndFlush(r));
    }

    // ---- Cuota ----

    @Transactional(readOnly = true)
    public AppAlumnoDTO.Cuota cuota(Long alumnoId) {
        Alumno a = alumnoRepository.findById(alumnoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alumno no encontrado."));
        BigDecimal monto = pagoRepository.findFirstByAlumnoIdOrderByFechaVencimientoDescIdDesc(alumnoId)
                .map(Pago::getMonto).orElse(null);
        List<AppAlumnoDTO.PagoHecho> ultimos = pagoRepository.findByAlumnoId(alumnoId).stream()
                .filter(p -> "PAGADO".equals(p.getEstado()))
                .sorted(Comparator.comparing(Pago::getFechaVencimiento).reversed())
                .limit(3)
                .map(p -> new AppAlumnoDTO.PagoHecho(p.getFechaVencimiento(), p.getFechaPago(), p.getMonto()))
                .toList();

        LocalDate vence = a.getFechaVencimientoCuota();
        if (vence == null) return new AppAlumnoDTO.Cuota(null, "SIN_DATOS", null, monto, ultimos);

        long dias = ChronoUnit.DAYS.between(LocalDate.now(ZONA), vence);
        String estado = dias < 0 ? "VENCIDA" : dias <= DIAS_CUOTA_POR_VENCER ? "POR_VENCER" : "AL_DIA";
        return new AppAlumnoDTO.Cuota(vence, estado, dias, monto, ultimos);
    }

    // ---- Panel ----

    /** Para el profe: el mismo plan que ve el alumno, con lo indicado y lo registrado. */
    @Transactional(readOnly = true)
    public Optional<AppAlumnoDTO.Plan> verPlanDelAlumno(Long alumnoId) {
        if (!alumnoRepository.existsById(alumnoId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Alumno no encontrado.");
        }
        return verPlan(alumnoId);
    }

    @Transactional(readOnly = true)
    public List<AppAlumnoDTO.RegistroPanel> registrosDelPlan(Long planId) {
        if (!planificacionRepository.existsById(planId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Planificación no encontrada.");
        }
        return registroRepository.findDelPlan(planId).stream()
                .sorted(Comparator.comparing((RegistroEjercicio r) -> r.getEjercicioPlanificado().getId())
                        .thenComparing(RegistroEjercicio::getNumeroSemana))
                .map(r -> new AppAlumnoDTO.RegistroPanel(r.getEjercicioPlanificado().getId(),
                        r.getEjercicioPlanificado().getDiaPlan().getDiaSemana(),
                        r.getEjercicioPlanificado().getEjercicio().getNombre(), r.getNumeroSemana(),
                        r.isHecho(), r.getKgUsados(), r.getComentario(), r.getFechaActualizacion()))
                .toList();
    }
}
