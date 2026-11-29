package com.masgym.api.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Optional;

/**
 * Tokens de dos tipos, firmados con la misma clave:
 * - Personal (ADMIN, DUENO, PROFESOR): subject = email del usuario.
 * - Alumno: subject = "alumno:{id}", rol ALUMNO y la version de acceso del alumno
 *   (claim "va"), para poder invalidarlos al resetear el PIN o quitar el acceso.
 */
@Component
public class JwtService {

    public static final String ROL_ALUMNO = "ALUMNO";
    private static final String PREFIJO_ALUMNO = "alumno:";
    private static final String CLAIM_ROL = "rol";
    private static final String CLAIM_VERSION_ACCESO = "va";

    private final SecretKey key;
    private final long expirationMs;
    private final long expirationAlumnoMs;

    public JwtService(
            @Value("${security.jwt.secret}") String secret,
            @Value("${security.jwt.expiration-ms:86400000}") long expirationMs,
            @Value("${security.jwt.expiration-alumno-ms:7776000000}") long expirationAlumnoMs
    ) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
        this.expirationAlumnoMs = expirationAlumnoMs;
    }

    /** Token del personal. */
    public String generarToken(String email, String rol) {
        return construir(email, rol, null, expirationMs);
    }

    /** Token del alumno (90 dias por defecto). */
    public String generarTokenAlumno(Long alumnoId, int versionAcceso) {
        return construir(PREFIJO_ALUMNO + alumnoId, ROL_ALUMNO, versionAcceso, expirationAlumnoMs);
    }

    private String construir(String subject, String rol, Integer versionAcceso, long duracionMs) {
        Date ahora = new Date();
        var builder = Jwts.builder()
                .subject(subject)
                .claim(CLAIM_ROL, rol)
                .issuedAt(ahora)
                .expiration(new Date(ahora.getTime() + duracionMs));
        if (versionAcceso != null) builder.claim(CLAIM_VERSION_ACCESO, versionAcceso);
        return builder.signWith(key).compact();
    }

    /** Claims de un token valido y no vencido; vacio si la firma o el formato no sirven. */
    public Optional<Claims> leer(String token) {
        try {
            Claims claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
            return claims.getExpiration().after(new Date()) ? Optional.of(claims) : Optional.empty();
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    public static String rol(Claims claims) {
        return claims.get(CLAIM_ROL, String.class);
    }

    public static boolean esAlumno(Claims claims) {
        return ROL_ALUMNO.equals(rol(claims)) && claims.getSubject() != null
                && claims.getSubject().startsWith(PREFIJO_ALUMNO);
    }

    /** Id del alumno de un token de alumno; vacio si el subject no tiene el formato esperado. */
    public static Optional<Long> alumnoId(Claims claims) {
        try {
            return Optional.of(Long.parseLong(claims.getSubject().substring(PREFIJO_ALUMNO.length())));
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    public static Integer versionAcceso(Claims claims) {
        return claims.get(CLAIM_VERSION_ACCESO, Integer.class);
    }
}
