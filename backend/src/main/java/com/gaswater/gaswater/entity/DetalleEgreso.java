package com.gaswater.gaswater.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import java.math.BigDecimal;

@Entity
@Table(name = "detalle_egresos")
@Getter
@Setter
@ToString
@EqualsAndHashCode(onlyExplicitlyIncluded = true)
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DetalleEgreso {

    @EqualsAndHashCode.Include
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "egreso_id", nullable = false)
    private Egreso egreso;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "producto_id", nullable = false)
    @NotNull(message = "El producto es obligatorio")
    private Producto producto;

    // Marca VACIO origen usada en compra multimarca (opcional).
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "producto_origen_id")
    private Producto productoOrigen;

    @NotNull(message = "La cantidad es obligatoria")
    @Min(value = 1, message = "La cantidad debe ser al menos 1")
    @Column(nullable = false)
    private Integer cantidad;

    @NotNull(message = "El precio unitario es obligatorio")
    @DecimalMin(value = "0.0", inclusive = true, message = "El precio unitario no puede ser negativo")
    @Column(name = "precio_unitario", nullable = false, precision = 10, scale = 2)
    private BigDecimal precioUnitario;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal subtotal;

    @Builder.Default
    @Column(name = "entrega_envase_vacio", nullable = false)
    private Boolean entregaEnvaseVacio = false;

    @Builder.Default
    @Column(name = "cantidad_canje", nullable = false)
    private Integer cantidadCanje = 0;

    @Builder.Default
    @Column(name = "precio_envase_aplicado", nullable = false, precision = 10, scale = 2)
    private BigDecimal precioEnvaseAplicado = BigDecimal.ZERO;

    @PrePersist
    @PreUpdate
    protected void calcularSubtotal() {
        if (cantidad != null && precioUnitario != null) {
            int sinCanje = cantidad - (cantidadCanje != null ? cantidadCanje : 0);
            BigDecimal costoEnvase = (precioEnvaseAplicado != null && sinCanje > 0)
                    ? precioEnvaseAplicado.multiply(BigDecimal.valueOf(sinCanje))
                    : BigDecimal.ZERO;
            subtotal = precioUnitario.multiply(BigDecimal.valueOf(cantidad)).add(costoEnvase);
        }
    }
}
