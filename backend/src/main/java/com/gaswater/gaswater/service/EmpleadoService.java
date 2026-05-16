package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.empleado.EmpleadoRequest;
import com.gaswater.gaswater.dto.empleado.EmpleadoResponse;
import com.gaswater.gaswater.entity.Empleado;
import com.gaswater.gaswater.repository.EmpleadoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.util.List;
import com.gaswater.gaswater.repository.UsuarioRepository;

@Service
@RequiredArgsConstructor
public class EmpleadoService {

    private final EmpleadoRepository empleadoRepository;
    private final UsuarioRepository usuarioRepository;

    @Transactional
    public EmpleadoResponse crear(EmpleadoRequest request) {
        if (empleadoRepository.existsByDni(request.getDni())) {
            throw new IllegalArgumentException("Ya existe un empleado con el DNI: " + request.getDni());
        }

        if (request.getEmail() != null && empleadoRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("Ya existe un empleado con el email: " + request.getEmail());
        }

        Empleado empleado = Empleado.builder()
                .dni(request.getDni())
                .nombres(request.getNombres())
                .apellidoPaterno(request.getApellidoPaterno())
                .apellidoMaterno(request.getApellidoMaterno())
                .telefono(request.getTelefono())
                .direccion(request.getDireccion())
                .email(request.getEmail())
                .fechaNacimiento(request.getFechaNacimiento())
                .sueldo(request.getSueldo())
                .activo(true)
                .build();

        return mapToResponse(empleadoRepository.save(empleado));
    }

    @Transactional(readOnly = true)
    public EmpleadoResponse obtenerPorId(Long id) {
        return mapToResponse(findEmpleadoById(id));
    }

    @Transactional(readOnly = true)
    public List<EmpleadoResponse> obtenerTodos() {
        return empleadoRepository.findAll().stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<EmpleadoResponse> obtenerActivos() {
        return empleadoRepository.findByActivoTrue().stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<EmpleadoResponse> buscar(String searchTerm) {
        return empleadoRepository.searchEmpleados(searchTerm).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional
    public EmpleadoResponse actualizar(Long id, EmpleadoRequest request) {
        Empleado empleado = findEmpleadoById(id);

        if (!empleado.getDni().equals(request.getDni())
                && empleadoRepository.existsByDni(request.getDni())) {
            throw new IllegalArgumentException("Ya existe un empleado con el DNI: " + request.getDni());
        }

        if (request.getEmail() != null && !request.getEmail().equals(empleado.getEmail())
                && empleadoRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("Ya existe un empleado con el email: " + request.getEmail());
        }

        empleado.setDni(request.getDni());
        empleado.setNombres(request.getNombres());
        empleado.setApellidoPaterno(request.getApellidoPaterno());
        empleado.setApellidoMaterno(request.getApellidoMaterno());
        empleado.setTelefono(request.getTelefono());
        empleado.setDireccion(request.getDireccion());
        empleado.setEmail(request.getEmail());
        empleado.setFechaNacimiento(request.getFechaNacimiento());
        empleado.setSueldo(request.getSueldo());

        return mapToResponse(empleadoRepository.save(empleado));
    }

    @Transactional
    public void eliminar(Long id) {
        Empleado empleado = findEmpleadoById(id);
        empleado.setActivo(false);
        empleadoRepository.save(empleado);
    }

    @Transactional
    public EmpleadoResponse cambiarEstado(Long id, boolean activo) {
        Empleado empleado = findEmpleadoById(id);
        empleado.setActivo(activo);
        empleadoRepository.save(empleado);
        usuarioRepository.findByPersonaId(id).ifPresent(usuario -> {
            usuario.setActivo(activo);
            usuarioRepository.save(usuario);
        });

        return mapToResponse(empleado);
    }

    @Transactional
    public EmpleadoResponse actualizarSueldo(Long id, BigDecimal nuevoSueldo) {
        if (nuevoSueldo == null || nuevoSueldo.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("El sueldo debe ser mayor que 0");
        }

        Empleado empleado = findEmpleadoById(id);
        empleado.setSueldo(nuevoSueldo);
        return mapToResponse(empleadoRepository.save(empleado));
    }

    private Empleado findEmpleadoById(Long id) {
        return empleadoRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Empleado no encontrado con id: " + id));
    }

    private EmpleadoResponse mapToResponse(Empleado empleado) {
        return EmpleadoResponse.builder()
                .id(empleado.getId())
                .dni(empleado.getDni())
                .nombres(empleado.getNombres())
                .apellidoPaterno(empleado.getApellidoPaterno())
                .apellidoMaterno(empleado.getApellidoMaterno())
                .nombreCompleto(empleado.getNombreCompleto())
                .telefono(empleado.getTelefono())
                .direccion(empleado.getDireccion())
                .email(empleado.getEmail())
                .fechaNacimiento(empleado.getFechaNacimiento())
                .sueldo(empleado.getSueldo())
                .activo(empleado.getActivo())
                .build();
    }
}
