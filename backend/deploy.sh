#!/bin/bash

# Script de deploy para backend Go con rollback automático
# Hace backup completo del código fuente antes de compilar
# No hace git pull - solo compila y reinicia
# En caso de error ejecuta rollback automático

BACKEND_DIR="/opt/megabase/backend"
SERVICE_NAME="megabase-api"
BINARY_NAME="megabase-server"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="/opt/megabase/backups"
DEPLOY_SUCCESS=false

# Función de rollback automático
auto_rollback() {
    echo "ERROR DETECTADO - Iniciando rollback automático..."
    
    # Detener servicio si está corriendo
    systemctl stop "$SERVICE_NAME" 2>/dev/null || true
    sleep 2
    
    # Restaurar directorio desde backup
    if [ -f "$BACKUP_DIR/backend_complete_$TIMESTAMP.tar.gz" ]; then
        echo "Restaurando desde backup: $TIMESTAMP"
        
        # Respaldar estado fallido
        mv "$BACKEND_DIR" "$BACKEND_DIR.failed.$TIMESTAMP" 2>/dev/null || true
        mkdir -p "$BACKEND_DIR"
        
        # Restaurar backup
        tar -xzf "$BACKUP_DIR/backend_complete_$TIMESTAMP.tar.gz" -C "$BACKEND_DIR"
        cd "$BACKEND_DIR"
        
        # Restaurar permisos del binario
        if [ -f "$BINARY_NAME" ]; then
            chmod +x "$BINARY_NAME"
        else
            echo "Warning: Binario no encontrado en backup, intentando recompilar..."
            go mod tidy && go build -ldflags="-s -w" -o "$BINARY_NAME" ./cmd/server/main.go
            chmod +x "$BINARY_NAME" || echo "Warning: Compilación falló durante rollback"
        fi
        
        # Reiniciar servicio
        echo "Reiniciando servicio..."
        systemctl start "$SERVICE_NAME"
        sleep 3
        
        # Verificar que funciona
        if systemctl is-active --quiet "$SERVICE_NAME"; then
            echo "ROLLBACK COMPLETADO - Servicio restaurado"
            echo "Estado fallido respaldado en: $BACKEND_DIR.failed.$TIMESTAMP"
        else
            echo "ERROR CRÍTICO: Rollback falló - Intervención manual requerida"
        fi
    else
        echo "ERROR CRÍTICO: No se encontró backup para rollback"
    fi
}

# Trap para ejecutar rollback en caso de error
trap 'if [ "$DEPLOY_SUCCESS" = false ]; then auto_rollback; fi' EXIT

echo "Iniciando deploy del backend Go con rollback automático..."

# Verificar que estamos en el directorio correcto
cd "$BACKEND_DIR"

# Crear directorio de backups si no existe
mkdir -p "$BACKUP_DIR"

echo "Creando backup completo del código fuente..."
# Backup completo del código fuente (excluyendo archivos innecesarios)
tar -czf "$BACKUP_DIR/backend_complete_$TIMESTAMP.tar.gz" \
    --exclude='debug.log' \
    --exclude='*.log' \
    --exclude='.git' \
    --exclude='tmp/*' \
    . || { echo "ERROR: Falló al crear backup"; exit 1; }

echo "Backup creado: backend_complete_$TIMESTAMP.tar.gz"

echo "Actualizando dependencias de Go..."
go mod tidy || { echo "ERROR: Falló go mod tidy"; exit 1; }

echo "Compilando aplicación Go..."
go build -ldflags="-s -w" -o "$BINARY_NAME" ./cmd/server/main.go || { echo "ERROR: Falló la compilación"; exit 1; }

echo "Configurando permisos del binario..."
chmod +x "$BINARY_NAME"

echo "Reiniciando servicio..."
systemctl restart "$SERVICE_NAME" || { echo "ERROR: Falló al reiniciar servicio"; exit 1; }

echo "Esperando que el servicio inicie..."
sleep 5

echo "Verificando estado del servicio..."
if ! systemctl is-active --quiet "$SERVICE_NAME"; then
    echo "ERROR: Servicio no está activo"
    exit 1
fi

echo "Verificando conectividad..."
# Intentar conectar al puerto del API (ajustar según tu configuración)
API_PORT=$(grep -o 'SERVER_PORT=[0-9]*' .env 2>/dev/null | cut -d'=' -f2 || echo "8001")
for i in {1..10}; do
    if curl -s "http://localhost:$API_PORT/health" > /dev/null 2>&1 || \
       curl -s "http://localhost:$API_PORT/" > /dev/null 2>&1 || \
       nc -z localhost "$API_PORT" 2>/dev/null; then
        echo "Servicio responde correctamente en puerto $API_PORT"
        break
    fi
    if [ $i -eq 10 ]; then
        echo "ERROR: Servicio no responde en puerto $API_PORT"
        exit 1
    fi
    sleep 2
done

# Si llegamos aquí, el deploy fue exitoso
DEPLOY_SUCCESS=true

echo "Deploy completado exitosamente!"
echo "Backup guardado en: $BACKUP_DIR/backend_complete_$TIMESTAMP.tar.gz"
echo "Servicio funcionando en puerto $API_PORT"
echo "Binario: $BACKEND_DIR/$BINARY_NAME"

# Mostrar información del binario
if [ -f "$BINARY_NAME" ]; then
    binary_size=$(du -h "$BINARY_NAME" | cut -f1)
    echo "Tamaño del binario: $binary_size"
fi
