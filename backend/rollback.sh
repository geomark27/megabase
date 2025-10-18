#!/bin/bash

# Script de rollback de emergencia para backend Go
# Uso: ./rollback.sh [TIMESTAMP]
# Compatible con backups creados por deploy.sh

set -e

BACKUP_DIR="/opt/megabase/backups"
BACKEND_DIR="/opt/megabase/backend"
SERVICE_NAME="megabase-api"
BINARY_NAME="megabase-server"

echo "Iniciando rollback de emergencia..."

# Verificar que se ejecuta como root
if [ "$EUID" -ne 0 ]; then
    echo "ERROR: Este script debe ejecutarse como root"
    exit 1
fi

# Función para seleccionar backup
select_backup() {
    if [ ! -z "$1" ]; then
        TIMESTAMP="$1"
        return
    fi
    
    echo "Backups disponibles:"
    ls -la "$BACKUP_DIR"/backend_complete_*.tar.gz 2>/dev/null | awk '{print $9}' | sed 's/.*backend_complete_//' | sed 's/.tar.gz//' | sort -r | head -10 | nl
    
    echo -n "Seleccionar backup (número o timestamp): "
    read selection
    
    if [[ "$selection" =~ ^[0-9]+$ ]]; then
        TIMESTAMP=$(ls -la "$BACKUP_DIR"/backend_complete_*.tar.gz 2>/dev/null | awk '{print $9}' | sed 's/.*backend_complete_//' | sed 's/.tar.gz//' | sort -r | head -10 | sed -n "${selection}p")
    else
        TIMESTAMP="$selection"
    fi
}

# Seleccionar backup
select_backup $1

if [ -z "$TIMESTAMP" ]; then
    echo "ERROR: No se seleccionó un timestamp válido"
    exit 1
fi

# Verificar que el backup existe
BACKUP_FILE="$BACKUP_DIR/backend_complete_$TIMESTAMP.tar.gz"

if [ ! -f "$BACKUP_FILE" ]; then
    echo "ERROR: Backup no encontrado: $BACKUP_FILE"
    exit 1
fi

echo "Usando backup: $TIMESTAMP"
echo "Archivo: $BACKUP_FILE"

# Confirmar rollback
echo "ADVERTENCIA: Este proceso detendrá el servicio y restaurará el estado anterior"
echo -n "Continuar con el rollback? (y/N): "
read confirm

if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
    echo "Rollback cancelado"
    exit 0
fi

# Crear backup del estado actual antes del rollback
CURRENT_TIMESTAMP=$(date +%Y%m%d_%H%M%S)
echo "Creando backup del estado actual antes del rollback..."
cd /opt/megabase
tar -czf "$BACKUP_DIR/backend_before_rollback_$CURRENT_TIMESTAMP.tar.gz" \
    --exclude='backend/debug.log' \
    --exclude='backend/*.log' \
    --exclude='backend/.git' \
    --exclude='backend/tmp/*' \
    backend/

# Detener servicio
echo "Deteniendo servicio..."
systemctl stop "$SERVICE_NAME"
sleep 3

# Crear backup del directorio actual
echo "Respaldando directorio actual..."
mv "$BACKEND_DIR" "$BACKEND_DIR.rollback.$CURRENT_TIMESTAMP" 2>/dev/null || true

# Crear directorio backend
mkdir -p "$BACKEND_DIR"

# Restaurar desde backup
echo "Restaurando código desde backup..."
tar -xzf "$BACKUP_FILE" -C "$BACKEND_DIR"

# Ir al directorio backend
cd "$BACKEND_DIR"

# Verificar integridad básica
if [ ! -f "go.mod" ]; then
    echo "ERROR: go.mod no encontrado después del rollback"
    exit 1
fi

# Asegurar permisos
chmod +x "$BINARY_NAME" 2>/dev/null || true
chown -R root:root . 2>/dev/null || true

# Verificar/recompilar binario si es necesario
if [ ! -f "$BINARY_NAME" ] || [ ! -x "$BINARY_NAME" ]; then
    echo "Binario no encontrado o sin permisos, recompilando..."
    go mod tidy
    go build -ldflags="-s -w" -o "$BINARY_NAME" ./cmd/server/main.go
    chmod +x "$BINARY_NAME"
fi

# Iniciar servicio
echo "Iniciando servicio..."
systemctl start "$SERVICE_NAME"
sleep 5

# Verificar que el servicio se inició
if ! systemctl is-active --quiet "$SERVICE_NAME"; then
    echo "ERROR: El servicio no se inició después del rollback"
    exit 1
fi

# Verificar conectividad
echo "Verificando conectividad..."
API_PORT=$(grep -o 'SERVER_PORT=[0-9]*' .env 2>/dev/null | cut -d'=' -f2 || echo "8001")

for i in {1..20}; do
    if curl -s "http://localhost:$API_PORT/health" > /dev/null 2>&1 || \
       curl -s "http://localhost:$API_PORT/" > /dev/null 2>&1 || \
       nc -z localhost "$API_PORT" 2>/dev/null; then
        echo "Servicio responde correctamente en puerto $API_PORT"
        break
    fi
    if [ $i -eq 20 ]; then
        echo "ERROR: El servicio no responde después del rollback"
        exit 1
    fi
    sleep 3
done

echo "ROLLBACK COMPLETADO EXITOSAMENTE"
echo "Estado del sistema:"
echo "  - Servicio: $(systemctl is-active $SERVICE_NAME)"
echo "  - Backup restaurado: $TIMESTAMP"
echo "  - Estado anterior respaldado en: $BACKEND_DIR.rollback.$CURRENT_TIMESTAMP"
echo "  - Backup pre-rollback: backend_before_rollback_$CURRENT_TIMESTAMP.tar.gz"

# Mostrar información del binario
if [ -f "$BINARY_NAME" ]; then
    binary_size=$(du -h "$BINARY_NAME" | cut -f1)
    echo "  - Binario: $binary_size"
fi

echo "Rollback completado. Verificar funcionalidad del sistema."
