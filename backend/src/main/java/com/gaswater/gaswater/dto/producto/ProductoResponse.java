package com.gaswater.gaswater.dto.producto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.gaswater.gaswater.entity.enums.EstadoProducto;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductoResponse {

    private Long id;
    private String nombre;
    private String descripcion;
    private BigDecimal precio;
    private TipoProducto tipo;
    private EstadoProducto estado;
    private Integer stockActual;
    private Boolean activo;

    @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss")
    private LocalDateTime fechaIngreso;
}
