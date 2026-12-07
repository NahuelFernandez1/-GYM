package com.masgym.api.service;

import com.masgym.api.model.Pago;
import java.util.List;
import java.util.Optional;

public interface PagoService {
    List<Pago> obtenerTodos();
    Optional<Pago> obtenerPorId(Long id);
    List<Pago> obtenerPorAlumno(Long alumnoId);
    List<Pago> obtenerVencidos();
    List<Pago> obtenerProximosAVencer(int dias);
    Pago guardar(Pago pago);
    /** Alta manual. Si el alumno ya tiene una cuota PENDIENTE y no se fuerza, lanza CuotaPendienteExistenteException. */
    Pago crear(Pago pago, boolean forzar);
    void eliminar(Long id);
    long contarPorEstado(String estado);
    /** Pendientes que todavia no vencieron (vencimiento hoy o despues). */
    long contarPendientesAlDia();
    /** Pendientes con el vencimiento ya pasado (lo que se muestra como VENCIDO). */
    long contarVencidos();
    int generarPagosDelMes();
    /** Cuantas cuotas generaria hoy generarPagosDelMes() (alumnos activos sin pago en el mes). */
    int contarPagosAGenerar();
}