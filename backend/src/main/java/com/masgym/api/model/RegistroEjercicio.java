package com.masgym.api.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Lo que el alumno anoto de un ejercicio de su plan en una semana: si lo hizo,
 * con cuantos kilos y un comentario para el profe. Uno por alumno, ejercicio y semana.
 * Si se borra el ejercicio del plan (o el alumno), sus registros se borran en la base.
 */
@Data
@Entity
@Table(
        name = "registros_ejercicio",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_registro_alumno_ep_semana",
                columnNames = {"alumno_id", "ejercicio_planificado_id", "numero_semana"}
        )
)
public class RegistroEjercicio {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "alumno_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Alumno alumno;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ejercicio_planificado_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private EjercicioPlanificado ejercicioPlanificado;

    @Column(nullable = false)
    private Integer numeroSemana;

    @Column(nullable = false)
    private boolean hecho = false;

    @Column(precision = 6, scale = 2)
    private BigDecimal kgUsados;

    @Column(length = 500)
    private String comentario;

    @Column(nullable = false)
    private LocalDateTime fechaActualizacion;

    @PrePersist
    @PreUpdate
    protected void alGuardar() {
        fechaActualizacion = LocalDateTime.now();
    }
}
