package com.masgym.api.controller;

import com.masgym.api.model.Alumno;
import com.masgym.api.repository.AlumnoRepository;
import com.masgym.api.security.AlumnoPrincipal;
import com.masgym.api.service.AccesoAlumnoService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * App del alumno. Todo cuelga de /api/alumno/me (solo rol ALUMNO, ver SecurityConfig)
 * y el alumno sale SIEMPRE del token (AlumnoPrincipal), nunca de la URL ni del body.
 */
@RestController
@RequestMapping("/api/alumno/me")
@RequiredArgsConstructor
public class AlumnoAppController {

    private final AlumnoRepository alumnoRepository;
    private final AccesoAlumnoService accesoAlumnoService;

    public record Perfil(String nombre, String apellido, String dniEnmascarado, LocalDateTime fechaAlta) {}

    public record CambioPin(String pinActual, String pinNuevo) {}

    @GetMapping("/perfil")
    public Perfil perfil(@AuthenticationPrincipal AlumnoPrincipal yo) {
        Alumno a = alumnoRepository.findById(yo.alumnoId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alumno no encontrado."));
        return new Perfil(a.getNombre(), a.getApellido(), enmascarar(a.getDni()), a.getCreatedAt());
    }

    /** Cambia el PIN y devuelve un token nuevo (las otras sesiones quedan cerradas). */
    @PutMapping("/pin")
    public ResponseEntity<Map<String, String>> cambiarPin(@AuthenticationPrincipal AlumnoPrincipal yo,
                                                          @RequestBody CambioPin cambio) {
        String token = accesoAlumnoService.cambiarPin(yo.alumnoId(), cambio.pinActual(), cambio.pinNuevo());
        return ResponseEntity.ok(Map.of("token", token));
    }

    /** "30123456" -> "*****456". */
    static String enmascarar(String dni) {
        if (dni == null || dni.length() <= 3) return dni;
        return "*".repeat(dni.length() - 3) + dni.substring(dni.length() - 3);
    }
}
