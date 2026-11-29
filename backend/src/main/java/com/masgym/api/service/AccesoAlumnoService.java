package com.masgym.api.service;

import com.masgym.api.config.MensajesWhatsApp;
import com.masgym.api.model.Alumno;
import com.masgym.api.repository.AlumnoRepository;
import com.masgym.api.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Optional;

/**
 * Acceso de los alumnos a su app: login con DNI + PIN, bloqueo por intentos y la
 * generacion / reseteo del PIN que hace el profe desde el panel.
 */
@Service
@RequiredArgsConstructor
public class AccesoAlumnoService {

    public static final String MENSAJE_LOGIN_INVALIDO =
            "DNI o PIN incorrecto. Si fallaste varias veces, esperá 15 minutos y probá de nuevo.";
    static final int MAX_INTENTOS = 5;
    static final int MINUTOS_BLOQUEO = 15;

    private static final SecureRandom RANDOM = new SecureRandom();

    private final AlumnoRepository alumnoRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Value("${app.public-url:http://localhost:3000}")
    private String urlPublica;

    // Hash de un PIN cualquiera: si el DNI no existe se compara igual contra esto, para
    // que la respuesta tarde lo mismo y no se pueda saber que DNIs existen.
    private String hashDeRelleno;

    public record LoginAlumno(String token, Long alumnoId, String nombre) {}

    public record PinGenerado(String pin, String mensaje, String telefono) {}

    // ---- Login ----

    /**
     * Devuelve el token si DNI y PIN son correctos y el alumno puede entrar. Ante
     * cualquier problema (DNI inexistente, PIN mal, bloqueado, sin acceso, dado de baja)
     * responde lo mismo: MENSAJE_LOGIN_INVALIDO.
     */
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public LoginAlumno login(String dni, String pin) {
        String dniNormalizado = AlumnoServiceImpl.normalizarDni(dni);
        Optional<Alumno> encontrado = dniNormalizado == null ? Optional.empty()
                : alumnoRepository.findByDni(dniNormalizado);

        if (encontrado.isEmpty() || encontrado.get().getPinHash() == null) {
            passwordEncoder.matches(pin == null ? "" : pin, hashDeRelleno());
            throw invalido();
        }
        Alumno alumno = encontrado.get();
        LocalDateTime ahora = LocalDateTime.now();

        if (alumno.getBloqueadoHasta() != null && alumno.getBloqueadoHasta().isAfter(ahora)) {
            throw invalido();
        }
        if (pin == null || !passwordEncoder.matches(pin, alumno.getPinHash())) {
            registrarFallo(alumno, ahora);
            throw invalido();
        }
        if (!alumno.isAccesoActivo() || "INACTIVO".equals(alumno.getEstado())) {
            throw invalido();
        }

        alumno.setIntentosFallidos(0);
        alumno.setBloqueadoHasta(null);
        alumno.setUltimoIngresoApp(ahora);
        alumnoRepository.save(alumno);
        return new LoginAlumno(
                jwtService.generarTokenAlumno(alumno.getId(), alumno.getVersionAcceso()),
                alumno.getId(),
                alumno.getNombre());
    }

    private void registrarFallo(Alumno alumno, LocalDateTime ahora) {
        int intentos = alumno.getIntentosFallidos() + 1;
        if (intentos >= MAX_INTENTOS) {
            alumno.setBloqueadoHasta(ahora.plusMinutes(MINUTOS_BLOQUEO));
            intentos = 0;
        }
        alumno.setIntentosFallidos(intentos);
        alumnoRepository.save(alumno);
    }

    // ---- Panel: dar acceso, resetear PIN, quitar acceso ----

    /** Primer acceso: genera PIN, activa el acceso y arma el mensaje "Primer acceso". */
    @Transactional
    public PinGenerado darAcceso(Long alumnoId) {
        return generarPin(alumnoId, MensajesWhatsApp.PRIMER_ACCESO);
    }

    /** PIN nuevo: reemplaza el anterior, desbloquea y corta las sesiones abiertas. */
    @Transactional
    public PinGenerado resetearPin(Long alumnoId) {
        return generarPin(alumnoId, MensajesWhatsApp.PIN_NUEVO);
    }

    private PinGenerado generarPin(Long alumnoId, String plantilla) {
        Alumno alumno = buscar(alumnoId);
        if (alumno.getDni() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El alumno no tiene DNI cargado: lo necesita para entrar a la app.");
        }
        String pin = String.format("%04d", RANDOM.nextInt(10_000));
        alumno.setPinHash(passwordEncoder.encode(pin));
        alumno.setAccesoActivo(true);
        alumno.setIntentosFallidos(0);
        alumno.setBloqueadoHasta(null);
        alumno.setVersionAcceso(alumno.getVersionAcceso() + 1);
        alumnoRepository.save(alumno);

        String mensaje = MensajesWhatsApp.completar(plantilla, alumno.getNombre(), pin, urlSinBarraFinal());
        return new PinGenerado(pin, mensaje, alumno.getTelefono());
    }

    /** Quita el acceso a la app y corta las sesiones abiertas. */
    @Transactional
    public void quitarAcceso(Long alumnoId) {
        Alumno alumno = buscar(alumnoId);
        alumno.setAccesoActivo(false);
        alumno.setVersionAcceso(alumno.getVersionAcceso() + 1);
        alumnoRepository.save(alumno);
    }

    // ---- Alumno: cambiar su PIN ----

    /**
     * Cambia el PIN si el actual es correcto. Corta las otras sesiones y devuelve un
     * token nuevo para el dispositivo desde el que se cambio.
     */
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public String cambiarPin(Long alumnoId, String pinActual, String pinNuevo) {
        if (pinNuevo == null || !pinNuevo.matches("\\d{4}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El PIN nuevo tiene que ser de 4 números.");
        }
        Alumno alumno = buscar(alumnoId);
        LocalDateTime ahora = LocalDateTime.now();
        if (alumno.getBloqueadoHasta() != null && alumno.getBloqueadoHasta().isAfter(ahora)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Fallaste el PIN varias veces. Esperá 15 minutos y probá de nuevo.");
        }
        if (pinActual == null || !passwordEncoder.matches(pinActual, alumno.getPinHash())) {
            registrarFallo(alumno, ahora);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El PIN actual no es correcto.");
        }
        alumno.setPinHash(passwordEncoder.encode(pinNuevo));
        alumno.setIntentosFallidos(0);
        alumno.setVersionAcceso(alumno.getVersionAcceso() + 1);
        alumnoRepository.save(alumno);
        return jwtService.generarTokenAlumno(alumno.getId(), alumno.getVersionAcceso());
    }

    private Alumno buscar(Long id) {
        return alumnoRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alumno no encontrado."));
    }

    private String urlSinBarraFinal() {
        return urlPublica.endsWith("/") ? urlPublica.substring(0, urlPublica.length() - 1) : urlPublica;
    }

    private String hashDeRelleno() {
        if (hashDeRelleno == null) hashDeRelleno = passwordEncoder.encode("0000");
        return hashDeRelleno;
    }

    private static ResponseStatusException invalido() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, MENSAJE_LOGIN_INVALIDO);
    }
}
