package com.gaswater.gaswater.dto.prestamo;

import com.gaswater.gaswater.entity.enums.TipoEntidadPrestamo;
import com.gaswater.gaswater.entity.enums.TipoMovimientoPrestamo;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PrestamoEnvaseRequest {

    @NotNull(message = "El tipo de entidad es obligatorio")
    private TipoEntidadPrestamo tipoEntidad;

    @NotBlank(message = "El nombre de la entidad es obligatorio")
    @Size(max = 150, message = "El nombre no puede exceder 150 caracteres")
    private String nombreEntidad;

    @NotNull(message = "El producto es obligatorio")
    private Long productoId;

    @NotNull(message = "La cantidad es obligatoria")
    @Min(value = 1, message = "La cantidad debe ser al menos 1")
    private Integer cantidad;

    @NotNull(message = "El tipo de movimiento es obligatorio")
    private TipoMovimientoPrestamo tipoMovimiento;

    @Size(max = 400, message = "Las observaciones no pueden exceder 400 caracteres")
    private String observaciones;
}
