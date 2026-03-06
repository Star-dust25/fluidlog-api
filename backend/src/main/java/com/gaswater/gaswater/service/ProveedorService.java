package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.proveedor.ProveedorRequest;
import com.gaswater.gaswater.dto.proveedor.ProveedorResponse;
import com.gaswater.gaswater.entity.Proveedor;
import com.gaswater.gaswater.repository.ProveedorRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ProveedorService {

    private final ProveedorRepository proveedorRepository;

    @Transactional(readOnly = true)
    public List<ProveedorResponse> listarTodos() {
        return proveedorRepository.findAll().stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProveedorResponse obtenerPorId(Long id) {
        return mapToResponse(findProveedorById(id));
    }

    @Transactional
    public ProveedorResponse crear(ProveedorRequest request) {
        String nombre = request.getNombre().trim();

        if (proveedorRepository.existsByNombreIgnoreCase(nombre)) {
            throw new IllegalArgumentException("Ya existe un proveedor con el nombre: " + nombre);
        }

        Proveedor proveedor = Proveedor.builder()
                .nombre(nombre)
                .telefono(request.getTelefono() != null ? request.getTelefono().trim() : null)
                .build();

        return mapToResponse(proveedorRepository.save(proveedor));
    }

    @Transactional
    public ProveedorResponse actualizar(Long id, ProveedorRequest request) {
        Proveedor proveedor = findProveedorById(id);
        String nombre = request.getNombre().trim();

        if (!nombre.equalsIgnoreCase(proveedor.getNombre())
                && proveedorRepository.existsByNombreIgnoreCase(nombre)) {
            throw new IllegalArgumentException("Ya existe un proveedor con el nombre: " + nombre);
        }

        proveedor.setNombre(nombre);
        proveedor.setTelefono(request.getTelefono() != null ? request.getTelefono().trim() : null);

        return mapToResponse(proveedorRepository.save(proveedor));
    }

    private Proveedor findProveedorById(Long id) {
        return proveedorRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Proveedor no encontrado con id: " + id));
    }

    private ProveedorResponse mapToResponse(Proveedor p) {
        return ProveedorResponse.builder()
                .id(p.getId())
                .nombre(p.getNombre())
                .telefono(p.getTelefono())
                .build();
    }
}
