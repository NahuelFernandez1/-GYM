package com.masgym.api.config;

/**
 * Textos de WhatsApp que se le mandan al alumno. Para cambiarlos, editar solo esto.
 * {nombre} = nombre del alumno, {pin} = PIN generado, {url} = APP_PUBLIC_URL.
 */
public final class MensajesWhatsApp {

    private MensajesWhatsApp() {}

    public static final String PRIMER_ACCESO = """
            ¡Hola {nombre}! 💪
            Ya podés ver tu rutina y tu cuota desde el celu:
            {url}/alumno/

            Entrás con tu DNI y este PIN: {pin}
            Después, si querés, lo cambiás desde tu perfil.

            Equipo +GYM""";

    public static final String PIN_NUEVO = """
            ¡Hola {nombre}! Te generamos un PIN nuevo para entrar a +GYM: {pin}
            Ingresá acá: {url}/alumno/""";

    public static String completar(String plantilla, String nombre, String pin, String url) {
        return plantilla
                .replace("{nombre}", nombre == null ? "" : nombre)
                .replace("{pin}", pin)
                .replace("{url}", url);
    }
}
