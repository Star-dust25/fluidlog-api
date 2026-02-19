# 💧 Sistema de Gestión de Agua y Gas

Sistema completo de inventario y ventas con backend Spring Boot y frontend React Native.

## 🏗️ Arquitectura

- **Backend**: Spring Boot 4.0.2 + PostgreSQL + JWT
- **Frontend**: React Native + Expo + NativeWind (Tailwind)
- **Autenticación**: JWT con roles (ADMIN/EMPLEADO)

## 🎨 Paleta de Colores

- **Primary**: `#315762` (Casal) - Azul verdoso oscuro
- **Secondary**: `#EFEFEF` (Gallery) - Gris muy claro

## 🚀 Instalación

### Backend

```bash
# 1. Navegar al directorio backend
cd backend

# 2. Configurar PostgreSQL
# Crear base de datos: gaswater_db
# Usuario: postgres
# Password: (tu password)
# Actualizar en: src/main/resources/application.properties

# 3. Instalar dependencias y ejecutar
./mvnw spring-boot:run

# El backend estará en: http://localhost:8080
```

### Frontend

```bash
# 1. Navegar al directorio frontend
cd frontend

# 2. Instalar dependencias
npm install

# 3. Instalar AsyncStorage (si no está)
npm install @react-native-async-storage/async-storage

# 4. Iniciar Expo
npm start

# 5. Escanear QR con Expo Go (móvil) o presionar 'w' para web
```

## 👥 Usuarios de Prueba

El sistema crea automáticamente estos usuarios:

| Usuario  | Contraseña  | Rol      |
| -------- | ----------- | -------- |
| admin    | admin123    | ADMIN    |
| empleado | empleado123 | EMPLEADO |

## 📱 Funcionalidades por Rol

### 👨‍💼 ADMIN

- ✅ Dashboard con estadísticas completas
- ✅ Gestión de productos
- ✅ Gestión de ventas
- ✅ Gestión de clientes
- ✅ Gestión de egresos
- ✅ Ver perfil y cerrar sesión

### 👷 EMPLEADO

- ✅ Dashboard con sus estadísticas
- ✅ Ver productos (solo lectura)
- ✅ Registrar ventas
- ✅ Ver perfil y cerrar sesión

## 📂 Estructura del Proyecto

```
Sistema_gestion_agua_gas/
├── backend/
│   ├── src/main/java/com/gaswater/gaswater/
│   │   ├── controller/      # Endpoints REST
│   │   ├── dto/             # Data Transfer Objects
│   │   ├── entity/          # Entidades JPA
│   │   ├── repository/      # Repositorios
│   │   ├── security/        # JWT + Spring Security
│   │   └── service/         # Lógica de negocio
│   └── src/main/resources/
│       └── application.properties
│
└── frontend/
    ├── app/
    │   ├── (auth)/          # Login
    │   ├── (admin)/         # Pantallas de admin
    │   └── (empleado)/      # Pantallas de empleado
    ├── components/
    │   ├── auth/            # Componentes de auth
    │   └── common/          # Componentes reutilizables
    ├── contexts/            # Context API
    └── constants/           # Constantes (API, colores)
```

## 🔌 API Endpoints

### Autenticación

- `POST /api/auth/login` - Iniciar sesión
- `POST /api/auth/register` - Registrar usuario

### Productos

- `GET /api/productos` - Listar productos
- `POST /api/productos` - Crear producto (ADMIN)
- `PUT /api/productos/{id}` - Actualizar producto (ADMIN)
- `DELETE /api/productos/{id}` - Eliminar producto (ADMIN)

### Ventas

- `GET /api/ventas` - Listar ventas
- `POST /api/ventas` - Registrar venta (ADMIN, EMPLEADO)
- `GET /api/ventas/{id}` - Ver detalle de venta

### Clientes

- `GET /api/clientes` - Listar clientes (ADMIN)
- `POST /api/clientes` - Crear cliente (ADMIN)
- `PUT /api/clientes/{id}` - Actualizar cliente (ADMIN)

### Egresos

- `GET /api/egresos` - Listar egresos (ADMIN)
- `POST /api/egresos` - Registrar egreso (ADMIN)

### Dashboard

- `GET /api/dashboard/admin` - Estadísticas admin (ADMIN)
- `GET /api/dashboard/empleado` - Estadísticas empleado (EMPLEADO)

## 🔐 Autenticación JWT

Todas las peticiones (excepto login) requieren el header:

```
Authorization: Bearer <token>
```

Ejemplo con fetch:

```typescript
fetch("http://localhost:8080/api/productos", {
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
});
```

## 🗄️ Base de Datos

Tablas creadas automáticamente:

- `personas` (herencia JOINED)
- `admins`, `empleados`, `clientes`
- `usuarios`
- `productos`
- `ventas`, `detalle_ventas`
- `egresos`

## 🛠️ Tecnologías

### Backend

- Java 21
- Spring Boot 4.0.2
- Spring Security + JWT
- PostgreSQL
- Hibernate/JPA
- Lombok
- Maven

### Frontend

- React Native
- Expo SDK 54
- TypeScript
- NativeWind (Tailwind CSS)
- Expo Router (navegación)
- AsyncStorage

## 📝 Notas de Desarrollo

- El backend usa `ddl-auto=update` para crear/actualizar tablas automáticamente
- Los passwords se encriptan con BCrypt
- Los tokens JWT expiran en 24 horas
- El frontend usa navegación protegida por rol
- Todos los componentes usan Tailwind CSS

## 🐛 Troubleshooting

### Backend no inicia

- Verificar que PostgreSQL esté corriendo
- Verificar credenciales en `application.properties`
- Verificar que el puerto 8080 no esté ocupado

### Frontend no conecta con backend

- En Android/iOS: Cambiar `localhost` por la IP de tu PC en `constants/api.ts`
- En Web: Funciona con `localhost`
- Verificar que el backend esté corriendo

### Error de CORS

- El backend permite CORS de `localhost:19006`, `localhost:8081`
- Agregar tu origen en `SecurityConfig.java` si usas otro

## 📚 Documentación Adicional

- Ver `ESTRUCTURA.md` en frontend para detalles de la estructura
- Ver `API_DOCUMENTATION.md` en backend para specs de la API
- Ver `README.md` en backend para configuración detallada

## 👨‍💻 Desarrollo

Desarrollado con ❤️ para gestión de inventario de agua y gas.

---

**¿Preguntas?** Abre un issue o contacta al desarrollador.
