package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.cliente.ClienteRequest;
import com.gaswater.gaswater.dto.cliente.ClienteResponse;
import com.gaswater.gaswater.entity.Cliente;
import com.gaswater.gaswater.entity.Usuario;
import com.gaswater.gaswater.repository.ClienteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ClienteService {

    private final ClienteRepository clienteRepository;

    @Transactional
    public ClienteResponse crear(ClienteRequest request) {
        Long empresaId = getEmpresaId();
        if (request.getDni() != null && !request.getDni().isBlank()
                && clienteRepository.existsByDniAndEmpresaId(request.getDni(), empresaId)) {
            throw new IllegalArgumentException("Ya existe un cliente con el DNI: " + request.getDni());
        }

        if (request.getEmail() != null && clienteRepository.existsByEmailAndEmpresaId(request.getEmail(), empresaId)) {
            throw new IllegalArgumentException("Ya existe un cliente con el email: " + request.getEmail());
        }

        Usuario usuario = getUsuarioActual();
        Cliente cliente = Cliente.builder()
                .empresa(usuario.getEmpresa())
                .dni(request.getDni())
                .nombres(request.getNombres())
                .apellidoPaterno(request.getApellidoPaterno())
                .apellidoMaterno(request.getApellidoMaterno())
                .telefono(request.getTelefono())
                .direccion(request.getDireccion())
                .email(request.getEmail())
                .fechaNacimiento(request.getFechaNacimiento())
                .activo(true)
                .build();

        return mapToResponse(clienteRepository.save(cliente));
    }

    @Transactional(readOnly = true)
    public ClienteResponse obtenerPorId(Long id) {
        return mapToResponse(findClienteById(id));
    }

    @Transactional(readOnly = true)
    public List<ClienteResponse> obtenerTodos() {
        Long empresaId = getEmpresaId();
        return clienteRepository.findByEmpresaId(empresaId).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ClienteResponse> obtenerActivos() {
        Long empresaId = getEmpresaId();
        return clienteRepository.findByActivoTrueAndEmpresaId(empresaId).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ClienteResponse> buscar(String searchTerm) {
        Long empresaId = getEmpresaId();
        return clienteRepository.searchClientes(empresaId, searchTerm).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional
    public ClienteResponse actualizar(Long id, ClienteRequest request) {
        Long empresaId = getEmpresaId();
        Cliente cliente = findClienteById(id);

        if (request.getDni() != null && !request.getDni().isBlank()
                && !request.getDni().equals(cliente.getDni())
                && clienteRepository.existsByDniAndEmpresaId(request.getDni(), empresaId)) {
            throw new IllegalArgumentException("Ya existe un cliente con el DNI: " + request.getDni());
        }

        if (request.getEmail() != null && !request.getEmail().equals(cliente.getEmail())
                && clienteRepository.existsByEmailAndEmpresaId(request.getEmail(), empresaId)) {
            throw new IllegalArgumentException("Ya existe un cliente con el email: " + request.getEmail());
        }

        cliente.setNombres(request.getNombres());
        cliente.setApellidoPaterno(request.getApellidoPaterno());
        cliente.setApellidoMaterno(request.getApellidoMaterno());
        cliente.setTelefono(request.getTelefono());
        cliente.setDireccion(request.getDireccion());
        cliente.setEmail(request.getEmail());
        cliente.setFechaNacimiento(request.getFechaNacimiento());

        return mapToResponse(clienteRepository.save(cliente));
    }

    @Transactional
    public void eliminar(Long id) {
        Cliente cliente = findClienteById(id);
        cliente.setActivo(false);
        clienteRepository.save(cliente);
    }

    @Transactional
    public ClienteResponse cambiarEstado(Long id, boolean activo) {
        Cliente cliente = findClienteById(id);
        cliente.setActivo(activo);
        return mapToResponse(clienteRepository.save(cliente));
    }

    private Cliente findClienteById(Long id) {
        Long empresaId = getEmpresaId();
        return clienteRepository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new IllegalArgumentException("Cliente no encontrado con id: " + id));
    }

    private Usuario getUsuarioActual() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return (Usuario) auth.getPrincipal();
    }

    private Long getEmpresaId() {
        return getUsuarioActual().getEmpresa().getId();
    }

    private ClienteResponse mapToResponse(Cliente cliente) {
        return ClienteResponse.builder()
                .id(cliente.getId())
                .dni(cliente.getDni())
                .nombres(cliente.getNombres())
                .apellidoPaterno(cliente.getApellidoPaterno())
                .apellidoMaterno(cliente.getApellidoMaterno())
                .nombreCompleto(cliente.getNombreCompleto())
                .telefono(cliente.getTelefono())
                .direccion(cliente.getDireccion())
                .email(cliente.getEmail())
                .fechaNacimiento(cliente.getFechaNacimiento())
                .fechaRegistro(cliente.getFechaRegistro())
                .totalCompras(cliente.getTotalCompras())
                .activo(cliente.getActivo())
                .build();
    }
}
