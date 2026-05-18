package com.gaswater.gaswater.service;

import com.gaswater.gaswater.dto.auth.AuthResponse;
import com.gaswater.gaswater.dto.auth.LoginRequest;
import com.gaswater.gaswater.dto.auth.RegisterRequest;
import com.gaswater.gaswater.entity.Admin;
import com.gaswater.gaswater.entity.Empresa;
import com.gaswater.gaswater.entity.Empleado;
import com.gaswater.gaswater.entity.Persona;
import com.gaswater.gaswater.entity.Usuario;
import com.gaswater.gaswater.entity.enums.Rol;
import com.gaswater.gaswater.repository.EmpresaRepository;
import com.gaswater.gaswater.repository.UsuarioRepository;
import com.gaswater.gaswater.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UsuarioRepository usuarioRepository;
    private final EmpresaRepository empresaRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (usuarioRepository.existsByUsername(request.getUsername())) {
            throw new IllegalArgumentException("El username ya existe");
        }

        Empresa empresa;
        if (request.getRol() == Rol.ADMIN) {
            String nombreEmpresa = request.getEmpresaNombre();
            if (nombreEmpresa == null || nombreEmpresa.isBlank()) {
                nombreEmpresa = "Empresa de " + request.getNombres() + " " + request.getApellidoPaterno();
            }
            empresa = empresaRepository.save(Empresa.builder()
                    .nombre(nombreEmpresa.trim())
                    .activo(true)
                    .build());
        } else {
            if (request.getEmpresaId() == null) {
                throw new IllegalArgumentException("Debe indicar la empresaId para registrar un empleado");
            }
            empresa = empresaRepository.findById(request.getEmpresaId())
                    .orElseThrow(() -> new IllegalArgumentException(
                            "Empresa no encontrada con id: " + request.getEmpresaId()));
        }

        Persona persona;
        if (request.getRol() == Rol.ADMIN) {
            persona = Admin.builder()
                    .empresa(empresa)
                    .nombres(request.getNombres())
                    .apellidoPaterno(request.getApellidoPaterno())
                    .apellidoMaterno(request.getApellidoMaterno())
                    .dni(request.getDni())
                    .telefono(request.getTelefono())
                    .direccion(request.getDireccion())
                    .email(request.getEmail())
                    .activo(true)
                    .build();
        } else {
            persona = Empleado.builder()
                    .empresa(empresa)
                    .nombres(request.getNombres())
                    .apellidoPaterno(request.getApellidoPaterno())
                    .apellidoMaterno(request.getApellidoMaterno())
                    .dni(request.getDni())
                    .telefono(request.getTelefono())
                    .direccion(request.getDireccion())
                    .email(request.getEmail())
                    .activo(true)
                    .sueldo(java.math.BigDecimal.ZERO)
                    .build();
        }

        Usuario usuario = Usuario.builder()
                .username(request.getUsername())
                .password(passwordEncoder.encode(request.getPassword()))
                .rol(request.getRol())
                .empresa(empresa)
                .persona(persona)
                .activo(true)
                .build();

        usuario = usuarioRepository.save(usuario);

        return buildAuthResponse(usuario, jwtService.generateToken(usuario));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        Usuario usuario = usuarioRepository.findByUsername(request.getUsername())
                .orElseThrow(() -> new UsernameNotFoundException("Usuario no encontrado"));

        if (!usuario.getActivo()) {
            throw new IllegalArgumentException("Tu cuenta está desactivada. Contacta al administrador.");
        }

        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.getUsername(),
                        request.getPassword()));

        return buildAuthResponse(usuario, jwtService.generateToken(usuario));
    }

    private AuthResponse buildAuthResponse(Usuario usuario, String token) {
        return AuthResponse.builder()
                .token(token)
                .usuarioId(usuario.getId())
                .username(usuario.getUsername())
                .rol(usuario.getRol())
                .personaId(usuario.getPersona().getId())
                .nombreCompleto(usuario.getPersona().getNombreCompleto())
                .empresaId(usuario.getEmpresa().getId())
                .build();
    }
}
