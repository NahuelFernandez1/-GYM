package com.masgym.api.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "alumnos")
public class Alumno {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "usuario_asignado_id")
    private Usuario usuarioAsignado;

    @Column(nullable = false)
    private String nombre;

    @Column(nullable = false)
    private String apellido;

    // Solo numeros (se normaliza al guardar). Es el usuario de la app del alumno.
    @Column(unique = true)
    private String dni;

    private String telefono;

    @Column(unique = true)
    private String email;

    private LocalDate fechaNacimiento;

    private String fotoUrl;

    @Column(nullable = false)
    private String estado; // ACTIVO, INACTIVO, SUSPENDIDO

    private LocalDate fechaVencimientoCuota;

    @Column(updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
    private String objetivos;

    private String notas;

    // ---- Acceso a la app del alumno ----
    // Los datos de acceso nunca se toman del JSON que manda el panel (READ_ONLY o
    // JsonIgnore): solo los cambian los endpoints de acceso y el login del alumno.

    /** BCrypt del PIN. Nunca se guarda ni se devuelve el PIN en texto plano. */
    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private String pinHash;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    @Column(nullable = false)
    private boolean accesoActivo = false;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private LocalDateTime ultimoIngresoApp;

    @JsonIgnore
    @Column(nullable = false)
    private int intentosFallidos = 0;

    @JsonIgnore
    private LocalDateTime bloqueadoHasta;

    /**
     * Va dentro del token del alumno. Se incrementa al generar o resetear el PIN y al
     * quitar el acceso: los tokens emitidos antes dejan de valer.
     */
    @JsonIgnore
    @Column(nullable = false)
    private int versionAcceso = 0;
}
