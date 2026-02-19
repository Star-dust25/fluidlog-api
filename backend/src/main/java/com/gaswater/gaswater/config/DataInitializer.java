package com.gaswater.gaswater.config;

import com.gaswater.gaswater.entity.*;
import com.gaswater.gaswater.entity.enums.EstadoProducto;
import com.gaswater.gaswater.entity.enums.Rol;
import com.gaswater.gaswater.entity.enums.TipoProducto;
import com.gaswater.gaswater.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.time.LocalDate;

@Configuration
@RequiredArgsConstructor
@Slf4j
public class DataInitializer {

        private final PasswordEncoder passwordEncoder;
        private final AdminRepository adminRepository;
        private final EmpleadoRepository empleadoRepository;
        private final UsuarioRepository usuarioRepository;
        private final ProductoRepository productoRepository;

        @Bean
        public CommandLineRunner initData() {
                return args -> {
                        if (adminRepository.count() == 0) {
                                log.info("Inicializando datos de prueba...");

                                // Crear Admin
                                Admin admin = Admin.builder()
                                                .dni("12345678")
                                                .nombres("María")
                                                .apellidoPaterno("García")
                                                .apellidoMaterno("López")
                                                .telefono("987654321")
                                                .direccion("Av. Principal 123, Lima")
                                                .email("admin@gaswater.com")
                                                .fechaNacimiento(LocalDate.of(1980, 5, 15))
                                                .activo(true)
                                                .build();
                                admin = adminRepository.save(admin);

                                Usuario usuarioAdmin = Usuario.builder()
                                                .username("admin")
                                                .password(passwordEncoder.encode("admin123"))
                                                .rol(Rol.ADMIN)
                                                .persona(admin)
                                                .activo(true)
                                                .build();
                                usuarioRepository.save(usuarioAdmin);

                                log.info("Usuario Admin creado - Username: admin, Password: admin123");

                                // Crear Empleado
                                Empleado empleado = Empleado.builder()
                                                .dni("87654321")
                                                .nombres("Juan")
                                                .apellidoPaterno("Pérez")
                                                .apellidoMaterno("Sánchez")
                                                .telefono("912345678")
                                                .direccion("Jr. Los Olivos 456, Lima")
                                                .email("empleado@gaswater.com")
                                                .fechaNacimiento(LocalDate.of(1995, 8, 20))
                                                .sueldo(new BigDecimal("1500.00"))
                                                .activo(true)
                                                .build();
                                empleado = empleadoRepository.save(empleado);

                                Usuario usuarioEmpleado = Usuario.builder()
                                                .username("empleado")
                                                .password(passwordEncoder.encode("empleado123"))
                                                .rol(Rol.EMPLEADO)
                                                .persona(empleado)
                                                .activo(true)
                                                .build();
                                usuarioRepository.save(usuarioEmpleado);

                                log.info("Usuario Empleado creado - Username: empleado, Password: empleado123");

                                // Crear productos de ejemplo

                                Producto progas = Producto.builder()
                                                .nombre("Progas")
                                                .descripcion("Balón de gas Progas 10kg")
                                                .precio(new BigDecimal("45.00"))
                                                .tipo(TipoProducto.BALON_GAS)
                                                .estado(EstadoProducto.CARGA)
                                                .stockActual(13)
                                                .activo(true)
                                                .build();
                                productoRepository.save(progas);

                                Producto primax = Producto.builder()
                                                .nombre("Primax")
                                                .descripcion("Balón de gas Primax 10kg")
                                                .precio(new BigDecimal("46.00"))
                                                .tipo(TipoProducto.BALON_GAS)
                                                .estado(EstadoProducto.CARGA)
                                                .stockActual(6)
                                                .activo(true)
                                                .build();
                                productoRepository.save(primax);

                                Producto aguaSanLuis = Producto.builder()
                                                .nombre("San Luis 20L")
                                                .descripcion("Bidón de agua San Luis 20 litros")
                                                .precio(new BigDecimal("8.00"))
                                                .tipo(TipoProducto.BIDON_AGUA)
                                                .estado(EstadoProducto.VACIO)
                                                .stockActual(20)
                                                .activo(true)
                                                .build();
                                productoRepository.save(aguaSanLuis);

                                log.info("Productos iniciales creados:");
                                log.info("- HOY: Progas CARGA (93), Primax CARGA (6), San Luis 20L VACIO (50)");
                                log.info("- Para productos de otras fechas, ejecutar los INSERT SQL manualmente");
                                log.info("=".repeat(60));
                                log.info("DATOS DE PRUEBA INICIALIZADOS CORRECTAMENTE");
                                log.info("=".repeat(60));
                                log.info("Credenciales de acceso:");
                                log.info("ADMIN    - Username: admin     | Password: admin123");
                                log.info("EMPLEADO - Username: empleado  | Password: empleado123");
                                log.info("=".repeat(60));
                        }
                };
        }
}
