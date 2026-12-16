package com.masgym.api;

import com.masgym.api.model.*;
import com.masgym.api.repository.*;
import com.masgym.api.security.JwtService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * App del alumno, etapa b: que plan ve, anotar ejercicios, su cuota y los registros
 * que ve el panel. Y que nadie salga de lo suyo.
 */
@SpringBootTest
@AutoConfigureMockMvc
class AppAlumnoTest {

    private static final LocalDate HOY = LocalDate.now(ZoneId.of("America/Argentina/Buenos_Aires"));

    @Autowired MockMvc mvc;
    @Autowired AlumnoRepository alumnoRepository;
    @Autowired UsuarioRepository usuarioRepository;
    @Autowired PlanificacionRepository planificacionRepository;
    @Autowired EjercicioRepository ejercicioRepository;
    @Autowired RegistroEjercicioRepository registroRepository;
    @Autowired PagoRepository pagoRepository;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtService jwtService;

    private String tokenProfe;
    private Alumno ana;
    private Alumno beto;
    private String tokenAna;
    private String tokenBeto;
    private Ejercicio sentadilla;

    @BeforeEach
    void preparar() {
        limpiar();
        Usuario profe = new Usuario();
        profe.setNombre("Profe");
        profe.setEmail("profe-app@masgym.test");
        profe.setPasswordHash(passwordEncoder.encode("x"));
        profe.setRol(Rol.PROFESOR);
        usuarioRepository.save(profe);
        tokenProfe = jwtService.generarToken(profe.getEmail(), "PROFESOR");

        ana = alumnoRepository.save(alumno("Ana", "40111222"));
        beto = alumnoRepository.save(alumno("Beto", "40333444"));
        tokenAna = jwtService.generarTokenAlumno(ana.getId(), ana.getVersionAcceso());
        tokenBeto = jwtService.generarTokenAlumno(beto.getId(), beto.getVersionAcceso());

        sentadilla = new Ejercicio();
        sentadilla.setNombre("Sentadilla");
        sentadilla.setPatronMovimiento("Rodilla");
        sentadilla.setDescripcion("Espalda recta");
        sentadilla.setVideoUrl("https://www.youtube.com/shorts/xOyg1f__U_Q?feature=share");
        sentadilla = ejercicioRepository.save(sentadilla);
    }

    @AfterEach
    void limpiar() {
        registroRepository.deleteAll();
        pagoRepository.deleteAll();
        planificacionRepository.deleteAll();
        ejercicioRepository.deleteAll();
        alumnoRepository.deleteAll();
        usuarioRepository.deleteAll();
    }

    private static Alumno alumno(String nombre, String dni) {
        Alumno a = new Alumno();
        a.setNombre(nombre);
        a.setApellido("Prueba");
        a.setDni(dni);
        a.setEstado("ACTIVO");
        a.setAccesoActivo(true);
        return a;
    }

    /** Plan con un dia ("Lunes") y una sentadilla, con prescripcion "10" reps en cada semana. */
    private Planificacion plan(Alumno a, String nombre, String estado, LocalDate inicio, int semanas) {
        Planificacion p = new Planificacion();
        p.setAlumno(a);
        p.setNombre(nombre);
        p.setEstado(estado);
        p.setVisibleEnApp("ENVIADA".equals(estado)); // como queda despues de la migracion
        p.setFechaInicio(inicio);
        p.setCantidadSemanas(semanas);

        DiaPlan dia = new DiaPlan();
        dia.setPlanificacion(p);
        dia.setDiaSemana("Lunes");
        dia.setNotas("Entrar en calor");

        EjercicioPlanificado ep = new EjercicioPlanificado();
        ep.setDiaPlan(dia);
        ep.setEjercicio(sentadilla);
        ep.setOrden(1);
        ep.setCircuito("A");
        for (int s = 1; s <= semanas; s++) {
            PrescripcionSemanal pr = new PrescripcionSemanal();
            pr.setEjercicioPlanificado(ep);
            pr.setNumeroSemana(s);
            pr.setSeries(3);
            pr.setReps("10");
            pr.setRir("2");
            ep.getPrescripciones().add(pr);
        }
        dia.setEjercicios(new ArrayList<>(List.of(ep)));
        p.setDias(new ArrayList<>(List.of(dia)));
        return planificacionRepository.save(p);
    }

    private static Long epId(Planificacion p) {
        return p.getDias().get(0).getEjercicios().get(0).getId();
    }

    private ResultActions anotar(String token, Long ep, int semana, String cuerpoExtra) throws Exception {
        String cuerpo = "{\"ejercicioPlanificadoId\":" + ep + ",\"numeroSemana\":" + semana + cuerpoExtra + "}";
        return mvc.perform(put("/api/alumno/me/registros").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(cuerpo));
    }

    private ResultActions verPlan(String token) throws Exception {
        return mvc.perform(get("/api/alumno/me/plan").header("Authorization", "Bearer " + token));
    }

    // ---- que plan ve ----

    @Test
    void sinPlanVisibleNoVeNada() throws Exception {
        plan(ana, "Borrador", "BORRADOR", HOY.minusDays(3), 4);
        verPlan(tokenAna).andExpect(status().isNoContent());
    }

    @Test
    void veElPlanQueEmpiezaMasAdelanteComoPorEmpezar() throws Exception {
        plan(ana, "Borrador", "BORRADOR", HOY.minusDays(3), 4);
        Planificacion p = plan(ana, "Empieza el mes que viene", "ENVIADA", HOY.plusDays(20), 4);
        verPlan(tokenAna)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(p.getId()))
                .andExpect(jsonPath("$.porEmpezar").value(true))
                .andExpect(jsonPath("$.semanaActual").value(1));
    }

    @Test
    void conUnoVigenteYOtroPorEmpezarVeElVigente() throws Exception {
        Planificacion actual = plan(ana, "Actual", "ENVIADA", HOY.minusDays(3), 4);
        plan(ana, "Siguiente", "ENVIADA", HOY.plusDays(25), 4);
        verPlan(tokenAna).andExpect(jsonPath("$.id").value(actual.getId())).andExpect(jsonPath("$.porEmpezar").value(false));
    }

    @Test
    void veUnPlanMostradoEnLaAppAunqueNoSeHayaMandadoPorMail() throws Exception {
        Planificacion p = plan(ana, "Sin mail", "BORRADOR", HOY.minusDays(1), 4);
        p.setVisibleEnApp(true);
        planificacionRepository.save(p);
        verPlan(tokenAna).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(p.getId()));
    }

    @Test
    void noVeUnPlanOcultoAunqueSeHayaMandadoPorMail() throws Exception {
        Planificacion p = plan(ana, "Oculto", "ENVIADA", HOY.minusDays(1), 4);
        p.setVisibleEnApp(false);
        planificacionRepository.save(p);
        verPlan(tokenAna).andExpect(status().isNoContent());
    }

    @Test
    void veSuPlanVigenteConLaSemanaDeHoyYElIdDelVideo() throws Exception {
        Planificacion p = plan(ana, "Fuerza", "ENVIADA", HOY.minusDays(8), 4);
        verPlan(tokenAna)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(p.getId()))
                .andExpect(jsonPath("$.semanaActual").value(2))
                .andExpect(jsonPath("$.vencido").value(false))
                .andExpect(jsonPath("$.fechaFin").value(HOY.minusDays(8).plusDays(27).toString()))
                .andExpect(jsonPath("$.dias[0].diaSemana").value("Lunes"))
                .andExpect(jsonPath("$.dias[0].ejercicios[0].nombre").value("Sentadilla"))
                .andExpect(jsonPath("$.dias[0].ejercicios[0].videoId").value("xOyg1f__U_Q"))
                .andExpect(jsonPath("$.dias[0].ejercicios[0].videoUrl").value("https://www.youtube.com/shorts/xOyg1f__U_Q?feature=share"))
                .andExpect(jsonPath("$.dias[0].ejercicios[0].semanas.length()").value(4))
                .andExpect(jsonPath("$.dias[0].ejercicios[0].semanas[1].reps").value("10"))
                .andExpect(jsonPath("$.dias[0].ejercicios[0].semanas[1].registro").value(nullValue()));
    }

    @Test
    void conVariosPlanesVeElVigenteMasNuevoYSiNoHayElUltimoVencido() throws Exception {
        Planificacion viejo = plan(ana, "Viejo", "ENVIADA", HOY.minusDays(60), 4);
        verPlan(tokenAna)
                .andExpect(jsonPath("$.id").value(viejo.getId()))
                .andExpect(jsonPath("$.vencido").value(true))
                .andExpect(jsonPath("$.semanaActual").value(4));

        Planificacion nuevo = plan(ana, "Nuevo", "ENVIADA", HOY.minusDays(2), 4);
        verPlan(tokenAna).andExpect(jsonPath("$.id").value(nuevo.getId()));
        verPlan(tokenBeto).andExpect(status().isNoContent());
    }

    // ---- anotar ----

    @Test
    void anotaYLoVeEnSuPlanYElProfeEnElPanel() throws Exception {
        Planificacion p = plan(ana, "Fuerza", "ENVIADA", HOY.minusDays(1), 4);
        Long ep = epId(p);

        anotar(tokenAna, ep, 1, ",\"hecho\":true,\"kgUsados\":42.5,\"comentario\":\"  bien  \"")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hecho").value(true))
                .andExpect(jsonPath("$.kgUsados").value(42.5))
                .andExpect(jsonPath("$.comentario").value("bien"));
        // Lo pisa, no duplica.
        anotar(tokenAna, ep, 1, ",\"hecho\":true,\"kgUsados\":45").andExpect(status().isOk());
        assertThat(registroRepository.count()).isEqualTo(1);

        verPlan(tokenAna)
                .andExpect(jsonPath("$.dias[0].ejercicios[0].semanas[0].registro.kgUsados").value(45))
                .andExpect(jsonPath("$.dias[0].ejercicios[0].semanas[0].registro.comentario").value(nullValue()));

        mvc.perform(get("/api/planificaciones/" + p.getId() + "/registros").header("Authorization", "Bearer " + tokenProfe))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].ejercicioPlanificadoId").value(ep))
                .andExpect(jsonPath("$[0].diaSemana").value("Lunes"))
                .andExpect(jsonPath("$[0].ejercicio").value("Sentadilla"))
                .andExpect(jsonPath("$[0].numeroSemana").value(1))
                .andExpect(jsonPath("$[0].kgUsados").value(45));

        // El profe ve el mismo plan, con lo indicado y lo registrado, desde la ficha del alumno.
        mvc.perform(get("/api/alumnos/" + ana.getId() + "/registros").header("Authorization", "Bearer " + tokenProfe))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(p.getId()))
                .andExpect(jsonPath("$.dias[0].ejercicios[0].semanas[0].reps").value("10"))
                .andExpect(jsonPath("$.dias[0].ejercicios[0].semanas[0].registro.kgUsados").value(45));
        mvc.perform(get("/api/alumnos/" + beto.getId() + "/registros").header("Authorization", "Bearer " + tokenProfe))
                .andExpect(status().isNoContent());

        // Todo vacio: se borra.
        anotar(tokenAna, ep, 1, ",\"hecho\":false").andExpect(status().isNoContent());
        assertThat(registroRepository.count()).isZero();
    }

    @Test
    void noPuedeAnotarEnElPlanDeOtroNiDatosFueraDeRango() throws Exception {
        Planificacion deAna = plan(ana, "Fuerza", "ENVIADA", HOY.minusDays(1), 4);
        Planificacion deBeto = plan(beto, "Beto", "ENVIADA", HOY.minusDays(1), 4);
        Long ep = epId(deAna);

        anotar(tokenAna, epId(deBeto), 1, ",\"hecho\":true").andExpect(status().isNotFound());
        anotar(tokenAna, 999999L, 1, ",\"hecho\":true").andExpect(status().isNotFound());
        anotar(tokenAna, ep, 0, ",\"hecho\":true").andExpect(status().isBadRequest());
        anotar(tokenAna, ep, 5, ",\"hecho\":true").andExpect(status().isBadRequest());
        anotar(tokenAna, ep, 1, ",\"kgUsados\":-1").andExpect(status().isBadRequest());
        anotar(tokenAna, ep, 1, ",\"kgUsados\":10000").andExpect(status().isBadRequest());
        anotar(tokenAna, ep, 1, ",\"comentario\":\"" + "x".repeat(501) + "\"").andExpect(status().isBadRequest());
        assertThat(registroRepository.count()).isZero();
    }

    @Test
    void enUnPlanVencidoNoSePuedeAnotarNiEnUnoViejo() throws Exception {
        Planificacion vencido = plan(ana, "Vencido", "ENVIADA", HOY.minusDays(60), 4);
        anotar(tokenAna, epId(vencido), 4, ",\"hecho\":true").andExpect(status().isConflict());

        plan(ana, "Nuevo", "ENVIADA", HOY.minusDays(1), 4);
        // El viejo ya no es el que muestra la app: su ejercicio "no esta en tu plan".
        anotar(tokenAna, epId(vencido), 4, ",\"hecho\":true").andExpect(status().isNotFound());
    }

    @Test
    void suspendidoVeYAnota() throws Exception {
        ana.setEstado("SUSPENDIDO");
        alumnoRepository.save(ana);
        Planificacion p = plan(ana, "Fuerza", "ENVIADA", HOY.minusDays(1), 4);
        verPlan(tokenAna).andExpect(status().isOk());
        anotar(tokenAna, epId(p), 1, ",\"hecho\":true").andExpect(status().isOk());
    }

    // ---- cuota ----

    @Test
    void cuotaSinDatosPorVencerYVencida() throws Exception {
        mvc.perform(get("/api/alumno/me/cuota").header("Authorization", "Bearer " + tokenAna))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("SIN_DATOS"))
                .andExpect(jsonPath("$.monto").value(nullValue()));

        ana.setFechaVencimientoCuota(HOY.plusDays(3));
        alumnoRepository.save(ana);
        Pago pago = new Pago();
        pago.setAlumno(ana);
        pago.setMonto(new BigDecimal("25000.00"));
        pago.setFechaVencimiento(HOY.plusDays(3));
        pago.setEstado("PENDIENTE");
        pagoRepository.save(pago);
        mvc.perform(get("/api/alumno/me/cuota").header("Authorization", "Bearer " + tokenAna))
                .andExpect(jsonPath("$.estado").value("POR_VENCER"))
                .andExpect(jsonPath("$.diasRestantes").value(3))
                .andExpect(jsonPath("$.monto").value(25000))
                .andExpect(jsonPath("$.ultimosPagos.length()").value(0));

        for (int i = 1; i <= 4; i++) {
            Pago pagado = new Pago();
            pagado.setAlumno(ana);
            pagado.setMonto(new BigDecimal("20000.00"));
            pagado.setFechaVencimiento(HOY.minusMonths(i));
            pagado.setFechaPago(HOY.minusMonths(i).minusDays(2));
            pagado.setEstado("PAGADO");
            pagoRepository.save(pagado);
        }
        mvc.perform(get("/api/alumno/me/cuota").header("Authorization", "Bearer " + tokenAna))
                .andExpect(jsonPath("$.ultimosPagos.length()").value(3))
                .andExpect(jsonPath("$.ultimosPagos[0].fechaVencimiento").value(HOY.minusMonths(1).toString()));

        ana.setFechaVencimientoCuota(HOY.minusDays(1));
        alumnoRepository.save(ana);
        mvc.perform(get("/api/alumno/me/cuota").header("Authorization", "Bearer " + tokenAna))
                .andExpect(jsonPath("$.estado").value("VENCIDA"));

        ana.setFechaVencimientoCuota(HOY.plusDays(20));
        alumnoRepository.save(ana);
        mvc.perform(get("/api/alumno/me/cuota").header("Authorization", "Bearer " + tokenAna))
                .andExpect(jsonPath("$.estado").value("AL_DIA"));
    }

    // ---- seguridad ----

    @Test
    void cadaUnoEnLoSuyo() throws Exception {
        Planificacion p = plan(ana, "Fuerza", "ENVIADA", HOY.minusDays(1), 4);
        mvc.perform(get("/api/planificaciones/" + p.getId() + "/registros").header("Authorization", "Bearer " + tokenAna))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/alumno/me/plan").header("Authorization", "Bearer " + tokenProfe))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/alumnos/" + ana.getId() + "/registros").header("Authorization", "Bearer " + tokenAna))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/alumnos/999999/registros").header("Authorization", "Bearer " + tokenProfe))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/alumno/me/plan")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/planificaciones/999999/registros").header("Authorization", "Bearer " + tokenProfe))
                .andExpect(status().isNotFound());
    }
}
