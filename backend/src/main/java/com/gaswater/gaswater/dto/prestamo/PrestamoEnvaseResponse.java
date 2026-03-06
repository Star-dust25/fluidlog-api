package com.gaswater.gaswater.dto.prestamo;

import com.gaswater.gaswater.entity.enums.EstadoPrestamo;
import com.gaswater.gaswater.entity.enums.TipoEntidadPrestamo;
import com.gaswater.gaswater.entity.enums.TipoMovimientoPrestamo;
import lombok.Builder;
import lombok.Value;
import java.time.LocalDateTime;

@Value
@Builder
public class PrestamoEnvaseResponse {

    Long id;
    TipoEntidadPrestamo tipoEntidad;
    String nombreEntidad;
    Long productoId;
    String productoNombre;
    String productoTipo;
    Integer cantidad;
    TipoMovimientoPrestamo tipoMovimiento;
    EstadoPrestamo estado;
    LocalDateTime fechaPrestamo;
    LocalDateTime fechaDevolucion;
    String observaciones;
    Long usuarioRegistroId;
    String usuarioRegistroNombre;
}
