@echo off
echo ========================================
echo Sistema de Gestion de Agua y Gas
echo ========================================
echo.

echo [1/3] Verificando Java...
java -version
if %errorlevel% neq 0 (
    echo ERROR: Java no esta instalado o no esta en el PATH
    pause
    exit /b 1
)
echo.

echo [2/3] Verificando PostgreSQL...
psql --version
if %errorlevel% neq 0 (
    echo ADVERTENCIA: PostgreSQL no esta en el PATH
    echo Asegurate de que PostgreSQL este ejecutandose
)
echo.

echo [3/3] Iniciando aplicacion Spring Boot...
echo La aplicacion estara disponible en: http://localhost:8080
echo.
echo Usuarios predeterminados:
echo   Admin    - Username: admin     ^| Password: admin123
echo   Empleado - Username: empleado  ^| Password: empleado123
echo.
echo Presiona Ctrl+C para detener la aplicacion
echo.

cd backend
call mvnw.cmd spring-boot:run

pause
