package com.masgym.api.security;

/**
 * Quien hace el pedido cuando el token es de un alumno. Los endpoints /api/alumno/me/**
 * toman el alumno SIEMPRE de aca (via @AuthenticationPrincipal), nunca de la URL o el body.
 */
public record AlumnoPrincipal(Long alumnoId) {
}
