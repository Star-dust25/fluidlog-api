package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.clientecredito.ClienteCreditoRequest;
import com.gaswater.gaswater.dto.clientecredito.ClienteCreditoResponse;
import com.gaswater.gaswater.entity.ClienteCredito;
import com.gaswater.gaswater.repository.ClienteCreditoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ClienteCreditoService {

    private final ClienteCreditoRepository clienteCreditoRepository;

    public List<ClienteCreditoResponse> listarActivos() {
        return clienteCreditoRepository.findByActivoTrue().stream()
                .map(this::convertirAResponse)
                .collect(Collectors.toList());
    }

    public List<ClienteCreditoResponse> listarTodos() {
        return clienteCreditoRepository.findAll().stream()
                .map(this::convertirAResponse)
                .collect(Collectors.toList());
    }

    public ClienteCreditoResponse obtenerPorId(Long id) {
        ClienteCredito cliente = clienteCreditoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Cliente a crédito no encontrado con id: " + id));
        return convertirAResponse(cliente);
    }

    @Transactional
    public ClienteCreditoResponse crear(ClienteCreditoRequest request) {
        ClienteCredito cliente = ClienteCredito.builder()
                .nombre(request.getNombre())
                .telefono(request.getTelefono())
                .activo(true)
                .build();

        ClienteCredito guardado = clienteCreditoRepository.save(cliente);
        return convertirAResponse(guardado);
    }

    @Transactional
    public ClienteCreditoResponse actualizar(Long id, ClienteCreditoRequest request) {
        ClienteCredito cliente = clienteCreditoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Cliente a crédito no encontrado con id: " + id));

        cliente.setNombre(request.getNombre());
        cliente.setTelefono(request.getTelefono());

        ClienteCredito actualizado = clienteCreditoRepository.save(cliente);
        return convertirAResponse(actualizado);
    }

    @Transactional
    public void cambiarEstado(Long id, Boolean activo) {
        ClienteCredito cliente = clienteCreditoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Cliente a crédito no encontrado con id: " + id));
        cliente.setActivo(activo);
        clienteCreditoRepository.save(cliente);
    }

    public List<ClienteCreditoResponse> buscar(String termino) {
        return clienteCreditoRepository
                .findByNombreContainingIgnoreCaseOrTelefonoContaining(termino, termino)
                .stream()
                .map(this::convertirAResponse)
                .collect(Collectors.toList());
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
