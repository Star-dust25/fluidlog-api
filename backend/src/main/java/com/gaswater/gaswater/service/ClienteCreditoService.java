package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.clientecredito.ClienteCreditoRequest;
import com.gaswater.gaswater.dto.clientecredito.ClienteCreditoResponse;
import com.gaswater.gaswater.entity.ClienteCredito;
import com.gaswater.gaswater.repository.ClienteCreditoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ClienteCreditoService {

    private final ClienteCreditoRepository clienteCreditoRepository;

    @Transactional(readOnly = true)
    public List<ClienteCreditoResponse> listarActivos() {
        return clienteCreditoRepository.findByActivoTrue().stream()
                .map(this::convertirAResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ClienteCreditoResponse> listarTodos() {
        return clienteCreditoRepository.findAll().stream()
                .map(this::convertirAResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ClienteCreditoResponse obtenerPorId(Long id) {
        return convertirAResponse(findClienteCreditoById(id));
    }

    @Transactional
    public ClienteCreditoResponse crear(ClienteCreditoRequest request) {
        ClienteCredito cliente = ClienteCredito.builder()
                .nombre(request.getNombre())
                .telefono(request.getTelefono())
                .activo(true)
                .build();

        return convertirAResponse(clienteCreditoRepository.save(cliente));
    }

    @Transactional
    public ClienteCreditoResponse actualizar(Long id, ClienteCreditoRequest request) {
        ClienteCredito cliente = findClienteCreditoById(id);
        cliente.setNombre(request.getNombre());
        cliente.setTelefono(request.getTelefono());
        return convertirAResponse(clienteCreditoRepository.save(cliente));
    }

    @Transactional
    public void cambiarEstado(Long id, Boolean activo) {
        ClienteCredito cliente = findClienteCreditoById(id);
        cliente.setActivo(activo);
        clienteCreditoRepository.save(cliente);
    }

    @Transactional(readOnly = true)
    public List<ClienteCreditoResponse> buscar(String termino) {
        return clienteCreditoRepository
                .findByNombreContainingIgnoreCaseOrTelefonoContaining(termino, termino)
                .stream()
                .map(this::convertirAResponse)
                .toList();
    }

    private ClienteCredito findClienteCreditoById(Long id) {
        return clienteCreditoRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Cliente a crédito no encontrado con id: " + id));
    }

    private ClienteCreditoResponse convertirAResponse(ClienteCredito cliente) {
        return ClienteCreditoResponse.builder()
                .id(cliente.getId())
                .nombre(cliente.getNombre())
                .telefono(cliente.getTelefono())
                .activo(cliente.getActivo())
                .fechaRegistro(cliente.getFechaRegistro())
                .build();
    }
}