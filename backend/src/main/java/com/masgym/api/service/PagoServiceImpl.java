package com.masgym.api.service;

import com.masgym.api.exception.CuotaPendienteExistenteException;
import com.masgym.api.model.Alumno;
import com.masgym.api.model.Pago;
import com.masgym.api.repository.AlumnoRepository;
import com.masgym.api.repository.PagoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.TextStyle;
import java.util.Locale;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class PagoServiceImpl implements PagoService {

    private final PagoRepository pagoRepository;
    private final AlumnoRepository alumnoRepository;

    @Override
    public List<Pago> obtenerTodos() {
        return pagoRepository.findAll();
    }

    @Override
    public Optional<Pago> obtenerPorId(Long id) {
        return pagoRepository.findById(id);
    }

    @Override
    public List<Pago> obtenerPorAlumno(Long alumnoId) {
        return pagoRepository.findByAlumnoId(alumnoId);
    }

    @Override
    public List<Pago> obtenerVencidos() {
        return pagoRepository.findByFechaVencimientoBefore(LocalDate.now());
    }

    @Override
    public List<Pago> obtenerProximosAVencer(int dias) {
        return pagoRepository.findByFechaVencimientoBefore(
                LocalDate.now().plusDays(dias)
        );
    }

    @Override
    @Transactional
    public Pago guardar(Pago pago) {
        // Si se esta cobrando una cuota que estaba pendiente, se corre el vencimiento de la
        // ficha del alumno al mes siguiente (ej.: se cobra la cuota que vence el 10/12 -> la
        // ficha pasa a 10/01). Solo en ese cambio de estado, para no pisar fechas cargadas a mano.
        boolean seEstaCobrando = pago.getId() != null
                && "PAGADO".equals(pago.getEstado())
                && pagoRepository.findById(pago.getId())
                        .map(anterior -> !"PAGADO".equals(anterior.getEstado()))
                        .orElse(false);

        Pago guardado = pagoRepository.save(pago);

        if (seEstaCobrando) {
            actualizarVencimientoDeLaFicha(guardado);
        }
        return guardado;
    }

    @Override
    @Transactional
    public Pago crear(Pago pago, boolean forzar) {
        if (!forzar && pago.getAlumno() != null && pago.getAlumno().getId() != null) {
            pagoRepository.findFirstByAlumnoIdAndEstadoOrderByFechaVencimientoAsc(pago.getAlumno().getId(), "PENDIENTE")
                    .ifPresent(pendiente -> {
                        String mes = pendiente.getFechaVencimiento().getMonth()
                                .getDisplayName(TextStyle.FULL, Locale.of("es", "AR"));
                        throw new CuotaPendienteExistenteException(
                                "Este alumno ya tiene la cuota de " + mes + " pendiente.",
                                pendiente.getId(),
                                pendiente.getFechaVencimiento());
                    });
        }
        pago.setId(null);
        return pagoRepository.save(pago);
    }

    private void actualizarVencimientoDeLaFicha(Pago pago) {
        if (pago.getAlumno() == null || pago.getAlumno().getId() == null || pago.getFechaVencimiento() == null) {
            return;
        }
        alumnoRepository.findById(pago.getAlumno().getId()).ifPresent(alumno -> {
            LocalDate proximo = pago.getFechaVencimiento().plusMonths(1);
            LocalDate actual = alumno.getFechaVencimientoCuota();
            if (actual == null || actual.isBefore(proximo)) {
                alumno.setFechaVencimientoCuota(proximo);
                alumnoRepository.save(alumno);
            }
        });
    }

    @Override
    public void eliminar(Long id) {
        pagoRepository.deleteById(id);
    }

    @Override
    public long contarPorEstado(String estado) {
        return pagoRepository.countByEstado(estado);
    }

    // El VPS corre en UTC: "hoy" se toma en hora argentina.
    private static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");

    @Override
    public long contarPendientesAlDia() {
        return pagoRepository.countByEstadoAndFechaVencimientoGreaterThanEqual("PENDIENTE", LocalDate.now(ZONA));
    }

    @Override
    public long contarVencidos() {
        return pagoRepository.countByEstadoAndFechaVencimientoBefore("PENDIENTE", LocalDate.now(ZONA));
    }

    @Override
    @Transactional
    public int generarPagosDelMes() {
        YearMonth mesActual = YearMonth.now();
        LocalDate vencimiento = mesActual.atDay(Math.min(10, mesActual.lengthOfMonth()));

        int generados = 0;

        for (Alumno alumno : alumnosSinPagoEnElMes(mesActual)) {
            Pago pago = new Pago();
            pago.setAlumno(alumno);
            pago.setMonto(BigDecimal.ZERO);
            pago.setFechaVencimiento(vencimiento);
            pago.setEstado("PENDIENTE");
            pago.setNotas("Generado automáticamente");
            pagoRepository.save(pago);
            generados++;
        }

        return generados;
    }

    @Override
    public int contarPagosAGenerar() {
        return alumnosSinPagoEnElMes(YearMonth.now()).size();
    }

    // Alumnos ACTIVO que todavia no tienen ningun pago con vencimiento en ese mes.
    private List<Alumno> alumnosSinPagoEnElMes(YearMonth mes) {
        LocalDate inicioMes = mes.atDay(1);
        LocalDate finMes = mes.atEndOfMonth();
        return alumnoRepository.findByEstado("ACTIVO").stream()
                .filter(a -> !pagoRepository.existsByAlumnoIdAndFechaVencimientoBetween(a.getId(), inicioMes, finMes))
                .toList();
    }

    // Corre a la 01:00 del dia 1 de cada mes. El endpoint POST /api/pagos/generar-mes
    // llama al mismo generarPagosDelMes() y es idempotente, asi que sirve de respaldo
    // manual si el servidor estuvo caido justo ese dia.
    @Scheduled(cron = "0 0 1 1 * *")
    public void generarPagosDelMesAutomatico() {
        int generados = generarPagosDelMes();
        log.info("Job mensual de pagos: {} pago(s) generado(s).", generados);
    }
}