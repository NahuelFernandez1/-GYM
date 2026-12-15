package com.masgym.api.util;

import java.net.URI;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Saca el ID de un video de YouTube de los links que cargan los profes
 * (watch?v=, youtu.be/, shorts/, embed/, live/). La app del alumno arma el
 * reproductor solo con el ID: nunca carga un link cualquiera.
 */
public final class YouTube {

    private static final Pattern ID = Pattern.compile("[A-Za-z0-9_-]{11}");
    private static final Set<String> HOSTS = Set.of(
            "youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com",
            "youtube-nocookie.com", "www.youtube-nocookie.com");
    private static final Set<String> PREFIJOS = Set.of("shorts", "embed", "live", "v");

    private YouTube() {}

    /** El ID de 11 caracteres, o null si el link no es de un video de YouTube. */
    public static String idDeVideo(String url) {
        if (url == null || url.isBlank()) return null;
        URI uri;
        try {
            String limpio = url.trim();
            if (!limpio.contains("://")) limpio = "https://" + limpio;
            uri = new URI(limpio);
        } catch (Exception e) {
            return null;
        }
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
        String path = uri.getPath() == null ? "" : uri.getPath();
        String[] partes = path.split("/");

        String candidato = null;
        if (host.equals("youtu.be") || host.equals("www.youtu.be")) {
            candidato = partes.length > 1 ? partes[1] : null;
        } else if (HOSTS.contains(host)) {
            if (path.equals("/watch")) {
                candidato = parametro(uri.getRawQuery(), "v");
            } else if (partes.length > 2 && PREFIJOS.contains(partes[1])) {
                candidato = partes[2];
            }
        }
        return candidato != null && ID.matcher(candidato).matches() ? candidato : null;
    }

    private static String parametro(String query, String nombre) {
        if (query == null) return null;
        for (String par : query.split("&")) {
            int igual = par.indexOf('=');
            if (igual > 0 && par.substring(0, igual).equals(nombre)) return par.substring(igual + 1);
        }
        return null;
    }
}
