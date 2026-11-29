package com.masgym.api.security;

import com.masgym.api.model.Alumno;
import com.masgym.api.repository.AlumnoRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Lee el token y arma la autenticacion del pedido. Si el token no sirve, el pedido
 * sigue sin autenticar y SecurityConfig responde 401/403.
 */
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;
    private final AlumnoRepository alumnoRepository;

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")
                && SecurityContextHolder.getContext().getAuthentication() == null) {
            jwtService.leer(header.substring(7)).ifPresent(claims -> {
                UsernamePasswordAuthenticationToken auth = JwtService.esAlumno(claims)
                        ? autenticarAlumno(claims)
                        : autenticarPersonal(claims);
                if (auth != null) {
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                }
            });
        }
        filterChain.doFilter(request, response);
    }

    /**
     * El alumno tiene que seguir existiendo, con acceso activo, no estar INACTIVO y la
     * version de acceso del token tiene que ser la actual (si se reseteo el PIN o se
     * quito el acceso, los tokens viejos dejan de valer).
     */
    private UsernamePasswordAuthenticationToken autenticarAlumno(Claims claims) {
        Long id = JwtService.alumnoId(claims).orElse(null);
        Integer version = JwtService.versionAcceso(claims);
        if (id == null || version == null) return null;

        Alumno alumno = alumnoRepository.findById(id).orElse(null);
        if (alumno == null || !alumno.isAccesoActivo() || "INACTIVO".equals(alumno.getEstado())
                || alumno.getVersionAcceso() != version) {
            return null;
        }
        return new UsernamePasswordAuthenticationToken(
                new AlumnoPrincipal(id), null, List.of(new SimpleGrantedAuthority("ROLE_" + JwtService.ROL_ALUMNO)));
    }

    /** Personal: el subject es el email; tiene que existir y estar activo. */
    private UsernamePasswordAuthenticationToken autenticarPersonal(Claims claims) {
        if (JwtService.ROL_ALUMNO.equals(JwtService.rol(claims))) return null;
        try {
            UserDetails userDetails = userDetailsService.loadUserByUsername(claims.getSubject());
            if (!userDetails.isEnabled()) return null;
            return new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
        } catch (UsernameNotFoundException e) {
            return null;
        }
    }
}
