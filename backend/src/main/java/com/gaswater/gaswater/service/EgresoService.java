package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.egreso.EgresoRequest;
import com.gaswater.gaswater.dto.egreso.EgresoResponse;
import com.gaswater.gaswater.entity.Egreso;
import com.gaswater.gaswater.entity.Usuario;
import com.gaswater.gaswater.entity.enums.TipoEgreso;
import com.gaswater.gaswater.repository.EgresoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class EgresoService {

    private final EgresoRepository egresoRepository;

    @Transactional
    public EgresoResponse crear(EgresoRequest request) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        Usuario usuario = (Usuario) authentication.getPrincipal();

        Egreso egreso = Egreso.builder()
                .fechaEgreso(request.getFechaEgreso() != null ? request.getFechaEgreso() : LocalDateTime.now())
                .descripcion(request.getDescripcion())
                .monto(request.getMonto())
                .tipo(request.getTipo())
                .usuarioRegistro(usuario)
                .build();

        egreso = egresoRepository.save(egreso);
        return mapToResponse(egreso);
    }

    @Transactional(readOnly = true)
    public EgresoResponse obtenerPorId(Long id) {
        Egreso egreso = egresoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Egreso no encontrado con id: " + id));
        return mapToResponse(egreso);
    }

    @Transactional(readOnly = true)
    public List<EgresoResponse> obtenerTodos() {
        return egresoRepository.findAll().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<EgresoResponse> obtenerPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
        return egresoRepository.findEgresosPorPeriodo(inicio, fin).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<EgresoResponse> obtenerPorTipo(TipoEgreso tipo) {
        return egresoRepository.findByTipo(tipo).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public BigDecimal obtenerTotalPorPeriodo(LocalDateTime inicio, LocalDateTime fin) {
        BigDecimal total = egresoRepository.getTotalEgresosPorPeriodo(inicio, fin);
        return total != null ? total : BigDecimal.ZERO;
    }

    @Transactional(readOnly = true)
    public BigDecimal obtenerTotalPorTipoYPeriodo(TipoEgreso tipo, LocalDateTime inicio, LocalDateTime fin) {
        BigDecimal total = egresoRepository.getTotalEgresosByTipoYPeriodo(tipo, inicio, fin);
        return total != null ? total : BigDecimal.ZERO;
    }

    @Transactional
    public void eliminar(Long id) {
        if (!egresoRepository.existsById(id)) {
            throw new RuntimeException("Egreso no encontrado con id: " + id);
        }
        egresoRepository.deleteById(id);
    }

    private EgresoResponse mapToResponse(Egreso egreso) {
        return EgresoResponse.builder()
                .id(egreso.getId())
                .fechaEgreso(egreso.getFechaEgreso())
                .descripcion(egreso.getDescripcion())
                .monto(egreso.getMonto())
                .tipo(egreso.getTipo())
                .usuarioRegistroId(egreso.getUsuarioRegistro().getId())
                .usuarioRegistroNombre(egreso.getUsuarioRegistro().getPersona().getNombreCompleto())
                .build();
    }
}
