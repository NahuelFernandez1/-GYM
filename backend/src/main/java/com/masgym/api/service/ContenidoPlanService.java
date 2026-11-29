package com.masgym.api.service;

import com.masgym.api.dto.ContenidoPlanDTO;
import com.masgym.api.model.*;
import com.masgym.api.repository.EjercicioRepository;
import com.masgym.api.repository.PlanificacionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Guarda de una vez el contenido del plan (bloques fijos, dias y ejercicios) que se
 * edito en pantalla. Hasta que se toca "Guardar" nada de eso llega a la base.
 *
 * Lo que viene con id se actualiza en el lugar (asi se conservan los registros que
 * hizo el alumno sobre cada ejercicio); lo que viene sin id se crea, y lo que estaba
 * en la base y no vino se borra (sus registros se borran en cascada). Todo en una
 * transaccion: primero se valida y si algo falla queda como estaba.
 */
@Service
@RequiredArgsConstructor
public class ContenidoPlanService {

    private final PlanificacionRepository planificacionRepository;
    private final EjercicioRepository ejercicioRepository;

    @Transactional
    public void guardar(Long planId, ContenidoPlanDTO contenido) {
        Planificacion plan = planificacionRepository.findById(planId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Planificación no encontrada."));
        int semanas = plan.getCantidadSemanas();

        Map<Long, Ejercicio> catalogo = new HashMap<>();
        validar(contenido, semanas, catalogo);

        guardarFijos(plan, contenido.getEjerciciosFijos(), catalogo);
        guardarDias(plan, contenido.getDias(), semanas, catalogo);
        planificacionRepository.save(plan);
    }

    // ---- Bloques fijos ----

    private void guardarFijos(Planificacion plan, List<ContenidoPlanDTO.Fijo> recibidos, Map<Long, Ejercicio> catalogo) {
        Map<Long, EjercicioFijoPlan> existentes = porId(plan.getEjerciciosFijos(), EjercicioFijoPlan::getId);
        List<EjercicioFijoPlan> resultado = new ArrayList<>();
        Map<TipoBloqueFijo, Integer> ordenPorBloque = new EnumMap<>(TipoBloqueFijo.class);

        for (ContenidoPlanDTO.Fijo f : recibidos) {
            EjercicioFijoPlan item = f.getId() != null ? existentes.remove(f.getId()) : null;
            if (item == null) {
                item = new EjercicioFijoPlan();
                item.setPlanificacion(plan);
            }
            item.setTipoBloque(f.getTipoBloque());
            item.setEjercicio(catalogo.get(f.getEjercicioId()));
            item.setSeriesReps(textoONull(f.getSeriesReps()));
            item.setOrden(ordenPorBloque.merge(f.getTipoBloque(), 1, Integer::sum));
            resultado.add(item);
        }
        // Lo que quedo en "existentes" no vino: se borra por orphanRemoval.
        plan.getEjerciciosFijos().clear();
        plan.getEjerciciosFijos().addAll(resultado);
    }

    // ---- Dias y ejercicios ----

    private void guardarDias(Planificacion plan, List<ContenidoPlanDTO.Dia> recibidos, int semanas,
                             Map<Long, Ejercicio> catalogo) {
        Map<Long, DiaPlan> existentes = porId(plan.getDias(), DiaPlan::getId);
        List<DiaPlan> resultado = new ArrayList<>();

        for (ContenidoPlanDTO.Dia d : recibidos) {
            DiaPlan dia = d.getId() != null ? existentes.remove(d.getId()) : null;
            if (dia == null) {
                dia = new DiaPlan();
                dia.setPlanificacion(plan);
                dia.setEjercicios(new ArrayList<>());
            }
            dia.setDiaSemana(d.getDiaSemana().trim());
            dia.setNotas(textoONull(d.getNotas()));
            guardarEjercicios(dia, d.getEjercicios(), semanas, catalogo);
            resultado.add(dia);
        }
        // Los dias que no vinieron se borran (con sus ejercicios) por orphanRemoval.
        // El orden de los dias es el de su id: un dia nuevo siempre queda al final.
        plan.getDias().clear();
        plan.getDias().addAll(resultado);
    }

    private void guardarEjercicios(DiaPlan dia, List<ContenidoPlanDTO.EjercicioDia> recibidos, int semanas,
                                   Map<Long, Ejercicio> catalogo) {
        if (dia.getEjercicios() == null) dia.setEjercicios(new ArrayList<>());
        // Solo se reusan ids que ya son de ESTE dia: un id ajeno se trata como nuevo.
        Map<Long, EjercicioPlanificado> existentes = porId(dia.getEjercicios(), EjercicioPlanificado::getId);
        List<EjercicioPlanificado> resultado = new ArrayList<>();

        int orden = 0;
        for (ContenidoPlanDTO.EjercicioDia e : recibidos) {
            EjercicioPlanificado ep = e.getId() != null ? existentes.remove(e.getId()) : null;
            if (ep == null) {
                ep = new EjercicioPlanificado();
                ep.setDiaPlan(dia);
            }
            ep.setEjercicio(catalogo.get(e.getEjercicioId()));
            ep.setCircuito(textoONull(e.getCircuito()));
            ep.setOrden(++orden);
            guardarSemanas(ep, e.getPrescripciones(), semanas);
            resultado.add(ep);
        }
        dia.getEjercicios().clear();
        dia.getEjercicios().addAll(resultado);
    }

    /** Una prescripcion por semana 1..N; las que no vienen arrancan igual que la semana 1. */
    private void guardarSemanas(EjercicioPlanificado ep, List<ContenidoPlanDTO.Semana> recibidas, int semanas) {
        Map<Integer, ContenidoPlanDTO.Semana> porSemana = new HashMap<>();
        for (ContenidoPlanDTO.Semana s : recibidas) porSemana.put(s.getNumeroSemana(), s);
        ContenidoPlanDTO.Semana base = porSemana.get(1);

        Map<Integer, PrescripcionSemanal> actuales = ep.getPrescripciones().stream()
                .collect(Collectors.toMap(PrescripcionSemanal::getNumeroSemana, Function.identity(), (a, b) -> a));
        for (int s = 1; s <= semanas; s++) {
            ContenidoPlanDTO.Semana datos = porSemana.getOrDefault(s, base);
            PrescripcionSemanal p = actuales.get(s);
            if (p == null) {
                p = new PrescripcionSemanal();
                p.setEjercicioPlanificado(ep);
                p.setNumeroSemana(s);
                ep.getPrescripciones().add(p);
            }
            p.setSeries(datos.getSeries());
            p.setReps(textoONull(datos.getReps()));
            p.setRir(textoONull(datos.getRir()));
            p.setNotasPeso(textoONull(datos.getNotasPeso()));
        }
        // Semanas de mas (no deberia haber: el plan las recorta al bajar la cantidad).
        ep.getPrescripciones().removeIf(p -> p.getNumeroSemana() > semanas);
    }

    // ---- Validacion ----

    /** Revisa todo antes de tocar nada; carga en {@code catalogo} los ejercicios usados. */
    private void validar(ContenidoPlanDTO contenido, int semanas, Map<Long, Ejercicio> catalogo) {
        for (ContenidoPlanDTO.Fijo f : contenido.getEjerciciosFijos()) {
            if (f.getTipoBloque() == null) throw error(HttpStatus.BAD_REQUEST, "Falta el bloque de un ejercicio fijo.");
            buscarEjercicio(f.getEjercicioId(), catalogo);
        }
        for (ContenidoPlanDTO.Dia d : contenido.getDias()) {
            if (d.getDiaSemana() == null || d.getDiaSemana().isBlank()) {
                throw error(HttpStatus.BAD_REQUEST, "Hay un día sin nombre.");
            }
            for (ContenidoPlanDTO.EjercicioDia e : d.getEjercicios()) {
                Ejercicio ej = buscarEjercicio(e.getEjercicioId(), catalogo);
                ContenidoPlanDTO.Semana s1 = null;
                for (ContenidoPlanDTO.Semana s : e.getPrescripciones()) {
                    Integer n = s.getNumeroSemana();
                    if (n == null || n < 1 || n > semanas) {
                        throw error(HttpStatus.BAD_REQUEST, "La semana " + n + " no existe en este plan.");
                    }
                    if (n == 1) s1 = s;
                }
                if (s1 == null || s1.getSeries() == null || s1.getReps() == null || s1.getReps().isBlank()) {
                    throw error(HttpStatus.BAD_REQUEST, d.getDiaSemana().trim() + ", " + ej.getNombre()
                            + ": la semana 1 necesita series y repeticiones.");
                }
            }
        }
    }

    private Ejercicio buscarEjercicio(Long id, Map<Long, Ejercicio> catalogo) {
        if (id == null) throw error(HttpStatus.BAD_REQUEST, "Hay un ejercicio sin elegir.");
        Ejercicio ej = catalogo.get(id);
        if (ej == null) {
            ej = ejercicioRepository.findById(id)
                    .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "Uno de los ejercicios elegidos no existe."));
            catalogo.put(id, ej);
        }
        return ej;
    }

    private static <T> Map<Long, T> porId(List<T> lista, Function<T, Long> id) {
        Map<Long, T> mapa = new HashMap<>();
        if (lista != null) for (T t : lista) mapa.put(id.apply(t), t);
        return mapa;
    }

    private static String textoONull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
