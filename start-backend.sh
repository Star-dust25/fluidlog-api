#!/bin/bash

echo "========================================"
echo "Sistema de Gestión de Agua y Gas"
echo "========================================"
echo ""

echo "[1/3] Verificando Java..."
if ! command -v java &> /dev/null; then
    echo "ERROR: Java no está instalado"
    exit 1
fi
java -version
echo ""

echo "[2/3] Verificando PostgreSQL..."
if ! command -v psql &> /dev/null; then
    echo "ADVERTENCIA: PostgreSQL no está en el PATH"
    echo "Asegúrate de que PostgreSQL esté ejecutándose"
fi
echo ""

echo "[3/3] Iniciando aplicación Spring Boot..."
echo "La aplicación estará disponible en: http://localhost:8080"
echo ""
echo "Usuarios predeterminados:"
echo "  Admin    - Username: admin     | Password: admin123"
echo "  Empleado - Username: empleado  | Password: empleado123"
echo ""
echo "Presiona Ctrl+C para detener la aplicación"
echo ""

cd backend
./mvnw spring-boot:run
