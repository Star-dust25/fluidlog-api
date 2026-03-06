package com.gaswater.gaswater.dto.producto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.gaswater.gaswater.entity.enums.EstadoProducto;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import lombok.Builder;
import lombok.Value;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Value
@Builder
public class ProductoResponse {

    Long id;
    String nombre;
    String descripcion;
    BigDecimal precio;
    TipoProducto tipo;
    EstadoProducto estado;
    Integer stockActual;
    Boolean activo;

    @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss")
    LocalDateTime fechaIngreso;
}
