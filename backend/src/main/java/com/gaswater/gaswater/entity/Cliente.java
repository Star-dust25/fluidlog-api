package com.gaswater.gaswater.entity;

import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;


@Entity
@Table(name = "clientes")
@Getter
@Setter
@ToString
@EqualsAndHashCode(callSuper = false)
@NoArgsConstructor
@SuperBuilder
public class Cliente extends Persona {

    @Column(name = "fecha_registro", nullable = false)
    private LocalDateTime fechaRegistro;

    @Builder.Default
    @Column(name = "total_compras", precision = 10, scale = 2)
    private BigDecimal totalCompras = BigDecimal.ZERO;

    @PrePersist
    protected void onCreate() {
        fechaRegistro = LocalDateTime.now(ZoneId.of("America/Lima"));
    }

}