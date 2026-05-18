package com.gaswater.gaswater.entity;

import com.gaswater.gaswater.entity.enums.TipoEgreso;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "egresos")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Egreso {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "empresa_id", nullable = false)
    @ToString.Exclude
    private Empresa empresa;

    @NotNull(message = "La fecha de egreso es obligatoria")
    @Column(name = "fecha_egreso", nullable = false)
    private LocalDateTime fechaEgreso;

    /** Obligatorio solo para OTROS; opcional en los demás tipos. */
    @Column(nullable = true, length = 500)
    private String descripcion;

    /** Calculado automáticamente en COMPRA_PRODUCTOS; manual en los demás. */
    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal monto;

    @NotNull(message = "El tipo de egreso es obligatorio")
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private TipoEgreso tipo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuarioRegistro;

    /** Solo cuando tipo == COMPRA_PRODUCTOS. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "proveedor_id", nullable = true)
    private Proveedor proveedor;

    /** Solo cuando tipo == SUELDO_EMPLEADO. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "empleado_id", nullable = true)
    private Empleado empleado;

    /**
     * Detalles de productos solo cuando tipo == COMPRA_PRODUCTOS.
     * Permite registrar exactamente qué se compró al proveedor mayorista.
     */
    @OneToMany(mappedBy = "egreso", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<DetalleEgreso> detalles = new ArrayList<>();

    @PrePersist
    protected void onCreate() {
        if (fechaEgreso == null) {
            fechaEgreso = LocalDateTime.now(ZoneId.of("America/Lima"));
        }
    }

    public void addDetalle(DetalleEgreso detalle) {
        detalles.add(detalle);
        detalle.setEgreso(this);
    }
}
