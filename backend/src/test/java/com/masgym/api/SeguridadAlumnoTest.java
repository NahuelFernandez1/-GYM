package com.masgym.api;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;
import com.masgym.api.model.Alumno;
import com.masgym.api.model.Rol;
import com.masgym.api.model.Usuario;
import com.masgym.api.repository.AlumnoRepository;
import com.masgym.api.repository.UsuarioRepository;
import com.masgym.api.security.JwtService;
import com.masgym.api.security.LimitadorPorIp;
import com.masgym.api.service.AccesoAlumnoService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Seguridad de la app del alumno: login con DNI + PIN, bloqueo por intentos, que el
 * alumno no salga de su espacio y que el panel siga siendo solo del personal.
 */
@SpringBootTest
@AutoConfigureMockMvc
class SeguridadAlumnoTest {

    @Autowired MockMvc mvc;
    @Autowired AlumnoRepository alumnoRepository;
    @Autowired UsuarioRepository usuarioRepository;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtService jwtService;
    @Autowired AccesoAlumnoService accesoAlumnoService;
    @Autowired LimitadorPorIp limitadorPorIp;

    private final ObjectMapper json = new ObjectMapper();

    private String tokenProfe;
    private Alumno ana;
    private Alumno beto;

    @BeforeEach
    void preparar() {
        limitadorPorIp.reiniciar();
        alumnoRepository.deleteAll();
        usuarioRepository.deleteAll();

        Usuario profe = new Usuario();
        profe.setNombre("Profe");
        profe.setEmail("profe@masgym.test");
        profe.setPasswordHash(passwordEncoder.encode("x"));
        profe.setRol(Rol.PROFESOR);
        usuarioRepository.save(profe);
        tokenProfe = jwtService.generarToken(profe.getEmail(), "PROFESOR");

        ana = alumnoRepository.save(alumno("Ana", "30111222"));
        beto = alumnoRepository.save(alumno("Beto", "30333444"));
    }

    private static Alumno alumno(String nombre, String dni) {
        Alumno a = new Alumno();
        a.setNombre(nombre);
        a.setApellido("Prueba");
        a.setDni(dni);
        a.setTelefono("1135765122");
        a.setEstado("ACTIVO");
        return a;
    }

    // ---- helpers ----

    private String darAcceso(Alumno a) throws Exception {
        MvcResult r = mvc.perform(post("/api/alumnos/" + a.getId() + "/acceso").header("Authorization", "Bearer " + tokenProfe))
                .andExpect(status().isOk())
                .andReturn();
        return json.readTree(r.getResponse().getContentAsString()).get("pin").asString();
    }

    private MvcResult login(String dni, String pin) throws Exception {
        return mvc.perform(post("/api/auth/alumno")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(new java.util.HashMap<>(java.util.Map.of("dni", dni, "pin", pin)))))
                .andReturn();
    }

    private String tokenDe(Alumno a, String pin) throws Exception {
        MvcResult r = login(a.getDni(), pin);
        assertThat(r.getResponse().getStatus()).isEqualTo(200);
        return json.readTree(r.getResponse().getContentAsString()).get("token").asString();
    }

    private static String error(MvcResult r) throws Exception {
        return new ObjectMapper().readTree(r.getResponse().getContentAsString()).get("error").asString();
    }

    // ---- login ----

    @Test
    void elAlumnoEntraConDniYPinYVeSoloSuPerfil() throws Exception {
        String pin = darAcceso(ana);
        assertThat(pin).matches("\\d{4}");
        String token = tokenDe(ana, pin);

        mvc.perform(get("/api/alumno/me/perfil").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Ana"))
                .andExpect(jsonPath("$.dniEnmascarado").value("*****222"));

        assertThat(alumnoRepository.findById(ana.getId()).orElseThrow().getUltimoIngresoApp()).isNotNull();
    }

    @Test
    void elDniSeAceptaConPuntos() throws Exception {
        String pin = darAcceso(ana);
        assertThat(login("30.111.222", pin).getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    void elMensajeDeErrorEsElMismoExistaONoElDni() throws Exception {
        String pin = darAcceso(ana);
        MvcResult pinMal = login(ana.getDni(), "9999".equals(pin) ? "8888" : "9999");
        MvcResult dniInexistente = login("99999999", "1234");
        assertThat(pinMal.getResponse().getStatus()).isEqualTo(401);
        assertThat(dniInexistente.getResponse().getStatus()).isEqualTo(401);
        assertThat(error(pinMal)).isEqualTo(error(dniInexistente)).isEqualTo(AccesoAlumnoService.MENSAJE_LOGIN_INVALIDO);
    }

    @Test
    void despuesDeCincoPinIncorrectosQuedaBloqueadoAunqueDespuesPongaElBueno() throws Exception {
        String pin = darAcceso(ana);
        String malo = pin.equals("0000") ? "1111" : "0000";
        for (int i = 0; i < 5; i++) {
            assertThat(login(ana.getDni(), malo).getResponse().getStatus()).isEqualTo(401);
        }
        MvcResult conElBueno = login(ana.getDni(), pin);
        assertThat(conElBueno.getResponse().getStatus()).isEqualTo(401);
        assertThat(error(conElBueno)).isEqualTo(AccesoAlumnoService.MENSAJE_LOGIN_INVALIDO);

        // Pasados los 15 minutos vuelve a poder entrar.
        Alumno bloqueada = alumnoRepository.findById(ana.getId()).orElseThrow();
        assertThat(bloqueada.getBloqueadoHasta()).isAfter(LocalDateTime.now().plusMinutes(14));
        bloqueada.setBloqueadoHasta(LocalDateTime.now().minusSeconds(1));
        alumnoRepository.save(bloqueada);
        assertThat(login(ana.getDni(), pin).getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    void resetearElPinDesbloqueaYCortaLasSesionesViejas() throws Exception {
        String pinViejo = darAcceso(ana);
        String tokenViejo = tokenDe(ana, pinViejo);

        MvcResult r = mvc.perform(post("/api/alumnos/" + ana.getId() + "/reset-pin").header("Authorization", "Bearer " + tokenProfe))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mensaje").value(org.hamcrest.Matchers.containsString("https://masgym.test/alumno")))
                .andReturn();
        String pinNuevo = json.readTree(r.getResponse().getContentAsString()).get("pin").asString();

        mvc.perform(get("/api/alumno/me/perfil").header("Authorization", "Bearer " + tokenViejo))
                .andExpect(status().isUnauthorized());
        assertThat(login(ana.getDni(), pinNuevo).getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    void sinAccesoODadoDeBajaNoEntra() throws Exception {
        String pin = darAcceso(ana);
        String token = tokenDe(ana, pin);

        mvc.perform(post("/api/alumnos/" + ana.getId() + "/acceso/quitar").header("Authorization", "Bearer " + tokenProfe))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/alumno/me/perfil").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
        assertThat(login(ana.getDni(), pin).getResponse().getStatus()).isEqualTo(401);

        String pinBeto = darAcceso(beto);
        Alumno b = alumnoRepository.findById(beto.getId()).orElseThrow();
        b.setEstado("INACTIVO");
        alumnoRepository.save(b);
        assertThat(login(beto.getDni(), pinBeto).getResponse().getStatus()).isEqualTo(401);

        b.setEstado("SUSPENDIDO");
        alumnoRepository.save(b);
        assertThat(login(beto.getDni(), pinBeto).getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    void limitaLosIntentosPorIp() throws Exception {
        for (int i = 0; i < 20; i++) login("1000000" + (i % 10), "1234");
        assertThat(login("30111222", "1234").getResponse().getStatus()).isEqualTo(429);
    }

    // ---- separacion alumno / panel ----

    @Test
    void elAlumnoNoPuedeUsarEndpointsDelPanel() throws Exception {
        String token = tokenDe(ana, darAcceso(ana));
        for (String url : new String[]{"/api/alumnos", "/api/alumnos/" + beto.getId(), "/api/planificaciones",
                "/api/pagos", "/api/usuarios", "/api/dashboard"}) {
            mvc.perform(get(url).header("Authorization", "Bearer " + token)).andExpect(status().isForbidden());
        }
        mvc.perform(post("/api/alumnos/" + beto.getId() + "/reset-pin").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void elPersonalNoEntraAlEspacioDelAlumnoYSinTokenNadie() throws Exception {
        mvc.perform(get("/api/alumno/me/perfil").header("Authorization", "Bearer " + tokenProfe))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/alumno/me/perfil")).andExpect(status().isUnauthorized());
    }

    @Test
    void cadaTokenVeSoloASuAlumno() throws Exception {
        String tokenAna = tokenDe(ana, darAcceso(ana));
        String tokenBeto = tokenDe(beto, darAcceso(beto));
        mvc.perform(get("/api/alumno/me/perfil").header("Authorization", "Bearer " + tokenAna))
                .andExpect(jsonPath("$.nombre").value("Ana"));
        mvc.perform(get("/api/alumno/me/perfil").header("Authorization", "Bearer " + tokenBeto))
                .andExpect(jsonPath("$.nombre").value("Beto"));
        // Un parametro con otro id no cambia nada: el alumno sale del token.
        mvc.perform(get("/api/alumno/me/perfil?alumnoId=" + beto.getId()).header("Authorization", "Bearer " + tokenAna))
                .andExpect(jsonPath("$.nombre").value("Ana"));
    }

    @Test
    void unTokenFirmadoConOtraClaveNoSirve() throws Exception {
        String falso = new JwtService("otra-clave-cualquiera-de-al-menos-32-bytes", 1000L, 1000L * 60 * 60)
                .generarTokenAlumno(ana.getId(), 1);
        darAcceso(ana);
        mvc.perform(get("/api/alumno/me/perfil").header("Authorization", "Bearer " + falso))
                .andExpect(status().isUnauthorized());
    }

    // ---- el panel no pisa ni expone los datos de acceso ----

    @Test
    void editarElAlumnoDesdeElPanelNoBorraElPinNiLoDevuelve() throws Exception {
        String pin = darAcceso(ana);

        MvcResult r = mvc.perform(get("/api/alumnos/" + ana.getId()).header("Authorization", "Bearer " + tokenProfe))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode alumno = json.readTree(r.getResponse().getContentAsString());
        assertThat(alumno.has("pinHash")).isFalse();
        assertThat(alumno.has("intentosFallidos")).isFalse();
        assertThat(alumno.get("accesoActivo").asBoolean()).isTrue();

        // El panel manda la ficha editada; ademas intenta (sin exito) cambiar campos de acceso.
        ((ObjectNode) alumno).put("telefono", "1144445555");
        ((ObjectNode) alumno).put("accesoActivo", false);
        ((ObjectNode) alumno).put("pinHash", "x");
        mvc.perform(put("/api/alumnos/" + ana.getId()).header("Authorization", "Bearer " + tokenProfe)
                        .contentType(MediaType.APPLICATION_JSON).content(alumno.toString()))
                .andExpect(status().isOk());

        Alumno guardada = alumnoRepository.findById(ana.getId()).orElseThrow();
        assertThat(guardada.getTelefono()).isEqualTo("1144445555");
        assertThat(guardada.isAccesoActivo()).isTrue();
        assertThat(login(ana.getDni(), pin).getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    void elAlumnoCambiaSuPinYLasOtrasSesionesSeCierran() throws Exception {
        String pin = darAcceso(ana);
        String otroCelular = tokenDe(ana, pin);
        String esteCelular = tokenDe(ana, pin);

        mvc.perform(put("/api/alumno/me/pin").header("Authorization", "Bearer " + esteCelular)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"pinActual\":\"" + pin + "\",\"pinNuevo\":\"12a4\"}"))
                .andExpect(status().isBadRequest());
        MvcResult r = mvc.perform(put("/api/alumno/me/pin").header("Authorization", "Bearer " + esteCelular)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"pinActual\":\"" + pin + "\",\"pinNuevo\":\"4821\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String tokenNuevo = json.readTree(r.getResponse().getContentAsString()).get("token").asString();

        mvc.perform(get("/api/alumno/me/perfil").header("Authorization", "Bearer " + otroCelular))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/alumno/me/perfil").header("Authorization", "Bearer " + tokenNuevo))
                .andExpect(status().isOk());
        assertThat(login(ana.getDni(), "4821").getResponse().getStatus()).isEqualTo(200);
    }
}
