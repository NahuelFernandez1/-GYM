package com.masgym.api.controller;

import com.masgym.api.dto.AppAlumnoDTO;
import com.masgym.api.dto.ContenidoPlanDTO;
import com.masgym.api.model.Planificacion;
import com.masgym.api.service.AppAlumnoService;
import com.masgym.api.service.ContenidoPlanService;
import com.masgym.api.service.PlanificacionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import com.masgym.api.service.EmailService;
import com.masgym.api.service.PdfService;
import com.masgym.api.repository.PlanificacionRepository;


@RestController
@RequestMapping("/api/planificaciones")
@RequiredArgsConstructor
public class PlanificacionController {

    private final PlanificacionService planificacionService;
    private final EmailService emailService;
    private final PdfService pdfService;
    private final PlanificacionRepository planificacionRepository;
    private final ContenidoPlanService contenidoPlanService;
    private final AppAlumnoService appAlumnoService;

    @GetMapping
    public ResponseEntity<List<Planificacion>> obtenerTodas() {
        return ResponseEntity.ok(planificacionService.obtenerTodas());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Planificacion> obtenerPorId(@PathVariable Long id) {
        return planificacionService.obtenerPorId(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/alumno/{alumnoId}")
    public ResponseEntity<List<Planificacion>> obtenerPorAlumno(@PathVariable Long alumnoId) {
        return ResponseEntity.ok(planificacionService.obtenerPorAlumno(alumnoId));
    }

    @GetMapping("/profesor/{usuarioId}")
    public ResponseEntity<List<Planificacion>> obtenerPorProfesor(@PathVariable Long usuarioId) {
        return ResponseEntity.ok(planificacionService.obtenerPorProfesor(usuarioId));
    }

    @PostMapping
    public ResponseEntity<Planificacion> crear(@RequestBody Planificacion planificacion) {
        return ResponseEntity.ok(planificacionService.guardar(planificacion));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Planificacion> actualizar(
            @PathVariable Long id,
            @RequestBody Planificacion cambios) {
        return planificacionService.actualizarDatosBasicos(id, cambios)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // Guarda de una vez los bloques fijos, dias y ejercicios armados en pantalla.
    @PutMapping("/{id}/contenido")
    public ResponseEntity<Void> guardarContenido(@PathVariable Long id, @RequestBody ContenidoPlanDTO contenido) {
        contenidoPlanService.guardar(id, contenido);
        return ResponseEntity.noContent().build();
    }

    /** Lo que el alumno anoto en este plan desde su app (hecho, kg, comentario por semana). */
    @GetMapping("/{id}/registros")
    public ResponseEntity<List<AppAlumnoDTO.RegistroPanel>> registros(@PathVariable Long id) {
        return ResponseEntity.ok(appAlumnoService.registrosDelPlan(id));
    }

    @PostMapping("/{id}/copiar")
    public ResponseEntity<Planificacion> copiar(@PathVariable Long id) {
        return ResponseEntity.ok(planificacionService.copiar(id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        planificacionService.eliminar(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/pdf")
    public ResponseEntity<byte[]> descargarPdf(@PathVariable Long id) {
        try {
            Planificacion plan = planificacionRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Planificacion no encontrada"));
            byte[] pdf = pdfService.generarPdf(plan);
            return ResponseEntity.ok()
                    .contentType(MediaType.APPLICATION_PDF)
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=Planificacion_" + id + ".pdf")
                    .body(pdf);
        } catch (Exception e) {
            return ResponseEntity.status(500).build();
        }
    }

    /**
     * Muestra u oculta el plan en la app del alumno, sin mandar ningun mail.
     * Body: { "visible": true | false }.
     */
    @PutMapping("/{id}/visible-en-app")
    public ResponseEntity<Planificacion> cambiarVisibleEnApp(@PathVariable Long id,
                                                             @RequestBody java.util.Map<String, Boolean> body) {
        Boolean visible = body.get("visible");
        if (visible == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Falta indicar si el plan es visible.");
        }
        Planificacion plan = planificacionRepository.findById(id)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "Planificación no encontrada."));
        if (visible && "ARCHIVADA".equals(plan.getEstado())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Un plan archivado no se puede mostrar en la app.");
        }
        plan.setVisibleEnApp(visible);
        return ResponseEntity.ok(planificacionRepository.save(plan));
    }

    @PostMapping("/{id}/enviar")
    public ResponseEntity<String> enviar(@PathVariable Long id) {
        Planificacion plan = planificacionRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Planificacion no encontrada"));

        String email = plan.getAlumno() != null ? plan.getAlumno().getEmail() : null;
        if (email == null || email.isBlank() || !email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
            return ResponseEntity.badRequest().body("El email del alumno no es válido. Revisalo en su ficha antes de enviar.");
        }

        try {
            emailService.enviarPlanificacion(plan);
            plan.setEstado("ENVIADA");
            plan.setEnviadoAt(java.time.LocalDateTime.now());
            plan.setVisibleEnApp(true); // lo que se manda por mail también se ve en la app
            planificacionRepository.save(plan);
            return ResponseEntity.ok("Mail enviado correctamente");
        } catch (EmailService.MailDeshabilitadoException e) {
            return ResponseEntity.status(503).body(e.getMessage());
        } catch (Exception e) {
            return ResponseEntity.status(500).body("No se pudo enviar el mail. Intentá de nuevo en unos minutos.");
        }
    }
}