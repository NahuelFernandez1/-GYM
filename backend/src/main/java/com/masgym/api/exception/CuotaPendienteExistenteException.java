package com.masgym.api.exception;

import lombok.Getter;

import java.time.LocalDate;

/**
 * Se lanza al dar de alta un pago a mano para un alumno que ya tiene una cuota PENDIENTE
 * (generada automaticamente o cargada antes). El front ofrece cobrar esa en vez de crear otra.
 */
@Getter
public class CuotaPendienteExistenteException extends RuntimeException {

    private final Long pagoId;
    private final LocalDate fechaVencimiento;

    public CuotaPendienteExistenteException(String mensaje, Long pagoId, LocalDate fechaVencimiento) {
        super(mensaje);
        this.pagoId = pagoId;
        this.fechaVencimiento = fechaVencimiento;
    }
}
