package com.masgym.api.service;

import com.masgym.api.exception.AlumnoConDatosAsociadosException;
import com.masgym.api.model.Alumno;
import com.masgym.api.repository.AlumnoRepository;
import com.masgym.api.repository.PagoRepository;
import com.masgym.api.repository.PlanificacionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AlumnoServiceImpl implements AlumnoService {

    private final AlumnoRepository alumnoRepository;
    private final PlanificacionRepository planificacionRepository;
    private final PagoRepository pagoRepository;

    @Override
    public List<Alumno> obtenerTodos() {
        return alumnoRepository.findAll();
    }

    @Override
    public Optional<Alumno> obtenerPorId(Long id) {
        return alumnoRepository.findById(id);
    }

    @Override
    public List<Alumno> obtenerPorEstado(String estado) {
        return alumnoRepository.findByEstado(estado);
    }

    @Override
    public List<Alumno> obtenerPorProfesor(Long usuarioId) {
        return alumnoRepository.findByUsuarioAsignadoId(usuarioId);
    }

    @Override
    public Alumno guardar(Alumno alumno) {
        alumno.setDni(normalizarDni(alumno.getDni()));
        return alumnoRepository.save(alumno);
    }

    /**
     * Pisa solo los datos que se editan desde el panel. A proposito no guarda el objeto
     * que llega: asi no se pierden el PIN ni el estado del acceso a la app (que no viajan
     * en el JSON) ni la fecha de alta.
     */
    @Override
    public Alumno actualizarDatos(Alumno existente, Alumno cambios) {
        existente.setUsuarioAsignado(cambios.getUsuarioAsignado());
        existente.setNombre(cambios.getNombre());
        existente.setApellido(cambios.getApellido());
        existente.setDni(normalizarDni(cambios.getDni()));
        existente.setTelefono(cambios.getTelefono());
        existente.setEmail(cambios.getEmail());
        existente.setFechaNacimiento(cambios.getFechaNacimiento());
        existente.setFotoUrl(cambios.getFotoUrl());
        existente.setEstado(cambios.getEstado());
        existente.setFechaVencimientoCuota(cambios.getFechaVencimientoCuota());
        existente.setObjetivos(cambios.getObjetivos());
        existente.setNotas(cambios.getNotas());
        return alumnoRepository.save(existente);
    }

    /** El DNI se guarda solo con numeros ("30.123.456" -> "30123456"); vacio queda null. */
    public static String normalizarDni(String dni) {
        if (dni == null) return null;
        String soloNumeros = dni.replaceAll("[^0-9]", "");
        return soloNumeros.isEmpty() ? null : soloNumeros;
    }

    @Override
    public void eliminar(Long id) {
        long planificaciones = planificacionRepository.countByAlumnoId(id);
        long pagos = pagoRepository.countByAlumnoId(id);

        if (planificaciones > 0 || pagos > 0) {
            throw new AlumnoConDatosAsociadosException(
                    construirMensajeDatosAsociados(planificaciones, pagos),
                    planificaciones,
                    pagos
            );
        }

        alumnoRepository.deleteById(id);
    }

    private String construirMensajeDatosAsociados(long planificaciones, long pagos) {
        StringBuilder sb = new StringBuilder("No se puede eliminar: el alumno tiene ");
        if (planificaciones > 0) {
            sb.append(planificaciones).append(planificaciones == 1 ? " planificación" : " planificaciones");
        }
        if (planificaciones > 0 && pagos > 0) {
            sb.append(" y ");
        }
        if (pagos > 0) {
            sb.append(pagos).append(pagos == 1 ? " pago" : " pagos");
        }
        sb.append(" asociado").append((planificaciones + pagos) == 1 ? "." : "s.");
        return sb.toString();
    }

    @Override
    public long contarActivos() {
        return alumnoRepository.countByEstado("ACTIVO");
    }
}