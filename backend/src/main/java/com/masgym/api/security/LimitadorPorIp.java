package com.masgym.api.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Limite de intentos de login de alumno por IP (ademas del bloqueo por DNI), para que
 * no se puedan probar PINs de muchos DNI distintos desde el mismo lugar.
 * En memoria: alcanza para un solo backend; se reinicia si se reinicia el backend.
 */
@Component
public class LimitadorPorIp {

    static final int MAX_INTENTOS = 20;
    static final Duration VENTANA = Duration.ofMinutes(15);

    private final Map<String, Deque<Instant>> intentosPorIp = new ConcurrentHashMap<>();

    /** Anota un intento y devuelve false si esa IP ya paso el limite en la ventana. */
    public boolean permitir(HttpServletRequest request) {
        String ip = ipDe(request);
        Instant ahora = Instant.now();
        Deque<Instant> intentos = intentosPorIp.computeIfAbsent(ip, k -> new ArrayDeque<>());
        synchronized (intentos) {
            while (!intentos.isEmpty() && intentos.peekFirst().isBefore(ahora.minus(VENTANA))) {
                intentos.pollFirst();
            }
            if (intentos.size() >= MAX_INTENTOS) return false;
            intentos.addLast(ahora);
        }
        if (intentosPorIp.size() > 10_000) limpiar(ahora);
        return true;
    }

    /** Para los tests. */
    public void reiniciar() {
        intentosPorIp.clear();
    }

    private void limpiar(Instant ahora) {
        intentosPorIp.entrySet().removeIf(e -> {
            synchronized (e.getValue()) {
                Instant ultimo = e.getValue().peekLast();
                return ultimo == null || ultimo.isBefore(ahora.minus(VENTANA));
            }
        });
    }

    /**
     * En produccion el backend esta detras de Caddy, que agrega la IP real al final de
     * X-Forwarded-For. Se toma el ultimo valor (el que puso Caddy), no el primero, que
     * lo puede inventar el cliente.
     */
    static String ipDe(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            String[] partes = xff.split(",");
            return partes[partes.length - 1].trim();
        }
        return request.getRemoteAddr();
    }
}
