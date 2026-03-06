package com.gaswater.gaswater.entity;

import com.gaswater.gaswater.entity.enums.TipoEgreso;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "egresos")
@Getter
@Setter
@ToString
@EqualsAndHashCode(onlyExplicitlyIncluded = true)
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Egreso {

    @EqualsAndHashCode.Include
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "fecha_egreso", nullable = false)
    private LocalDateTime fechaEgreso;

    @Column(length = 500)
    private String descripcion;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal monto;

    @NotNull(message = "El tipo de egreso es obligatorio")
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private TipoEgreso tipo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuarioRegistro;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "proveedor_id")
    private Proveedor proveedor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "empleado_id")
    private Empleado empleado;

    @OneToMany(mappedBy = "egreso", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<DetalleEgreso> detalles = new ArrayList<>();

    @PrePersist
    protected void onCreate() {
        if (fechaEgreso == null) {
            fechaEgreso = LocalDateTime.now();
        }
    }

    public void addDetalle(DetalleEgreso detalle) {
        detalles.add(detalle);
        detalle.setEgreso(this);
    }
}
