package com.gaswater.gaswater.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import java.math.BigDecimal;

@Entity
@Table(name = "detalle_venta_credito")
@Getter
@Setter
@ToString
@EqualsAndHashCode(onlyExplicitlyIncluded = true)
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DetalleVentaCredito {

    @EqualsAndHashCode.Include
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "empresa_id", nullable = false)
    @ToString.Exclude
    private Empresa empresa;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "venta_credito_id", nullable = false)
    @NotNull(message = "La venta a crédito es obligatoria")
    private VentaCredito ventaCredito;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "producto_id", nullable = false)
    @NotNull(message = "El producto es obligatorio")
    private Producto producto;

    @NotNull(message = "La cantidad es obligatoria")
    @Min(value = 1, message = "La cantidad debe ser al menos 1")
    @Column(nullable = false)
    private Integer cantidad;

    @NotNull(message = "El precio unitario es obligatorio")
    @DecimalMin(value = "0.0", inclusive = false, message = "El precio debe ser mayor que 0")
    @Column(name = "precio_unitario", nullable = false, precision = 10, scale = 2)
    private BigDecimal precioUnitario;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal subtotal;

    @Builder.Default
    @Column(name = "entrega_envase_vacio", nullable = false)
    private Boolean entregaEnvaseVacio = true;

    @Builder.Default
    @Column(name = "precio_envase_aplicado", nullable = false, precision = 10, scale = 2)
    private BigDecimal precioEnvaseAplicado = BigDecimal.ZERO;

    @PrePersist
    @PreUpdate
    protected void calcularSubtotal() {
        if (cantidad != null && precioUnitario != null && precioEnvaseAplicado != null) {
            BigDecimal costoEnvase = Boolean.TRUE.equals(entregaEnvaseVacio)
                    ? BigDecimal.ZERO
                    : precioEnvaseAplicado;
            subtotal = precioUnitario.add(costoEnvase)
                    .multiply(BigDecimal.valueOf(cantidad));
        }
    }
}