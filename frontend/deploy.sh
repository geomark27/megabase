#!/bin/bash

# Script de deploy para frontend Next.js con rollback automatico
# Hace backup completo del codigo fuente antes de compilar
# No hace git pull - solo compila y reinicia
# En caso de error ejecuta rollback automatico

FRONTEND_DIR="/opt/megabase/frontend"
SERVICE_NAME="megabase-frontend"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="/opt/megabase/backups"
DEPLOY_SUCCESS=false

# Configurar Node.js correcto usando NVM
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
nvm use 20.17.0

NODE_CMD="node"
NPM_CMD="npm"

# Verificar que Node.js está disponible
echo "Usando Node.js: $(node --version)"
echo "Usando npm: $(npm --version)"

# Funcion de rollback automatico
auto_rollback() {
    echo "ERROR DETECTADO - Iniciando rollback automatico..."
    
    # Detener servicio si esta corriendo
    systemctl stop "$SERVICE_NAME" 2>/dev/null || true
    sleep 2
    
    # Restaurar directorio desde backup
    if [ -f "$BACKUP_DIR/frontend_complete_$TIMESTAMP.tar.gz" ]; then
        echo "Restaurando desde backup: $TIMESTAMP"
        
        # Respaldar estado fallido
        mv "$FRONTEND_DIR" "$FRONTEND_DIR.failed.$TIMESTAMP" 2>/dev/null || true
        mkdir -p "$FRONTEND_DIR"
        
        # Restaurar backup
        tar -xzf "$BACKUP_DIR/frontend_complete_$TIMESTAMP.tar.gz" -C "$FRONTEND_DIR"
        cd "$FRONTEND_DIR"
        
        # Restaurar dependencias y build si existen
        if [ ! -d "node_modules" ]; then
            echo "Reinstalando dependencias..."
            $NPM_CMD install || echo "Warning: npm install fallo durante rollback"
        fi
        
        if [ ! -d ".next" ]; then
            echo "Recompilando aplicacion..."
            $NPM_CMD run build || echo "Warning: build fallo durante rollback"
        fi
        
        # Reiniciar servicio
        echo "Reiniciando servicio..."
        systemctl start "$SERVICE_NAME"
        sleep 3
        
        # Verificar que funciona
        if systemctl is-active --quiet "$SERVICE_NAME"; then
            echo "ROLLBACK COMPLETADO - Servicio restaurado"
            echo "Estado fallido respaldado en: $FRONTEND_DIR.failed.$TIMESTAMP"
        else
            echo "ERROR CRITICO: Rollback fallo - Intervencion manual requerida"
        fi
    else
        echo "ERROR CRITICO: No se encontro backup para rollback"
    fi
}

# Trap para ejecutar rollback en caso de error
trap 'if [ "$DEPLOY_SUCCESS" = false ]; then auto_rollback; fi' EXIT

echo "Iniciando deploy del frontend con rollback automatico..."

# Verificar que estamos en el directorio correcto
cd "$FRONTEND_DIR"

# Crear directorio de backups si no existe
mkdir -p "$BACKUP_DIR"

echo "Creando backup completo del codigo fuente..."
# Backup completo del codigo fuente
tar -czf "$BACKUP_DIR/frontend_complete_$TIMESTAMP.tar.gz" \
    --exclude='node_modules' \
    --exclude='.next' \
    --exclude='*.log' \
    --exclude='.git' \
    . || { echo "ERROR: Fallo al crear backup"; exit 1; }

echo "Backup creado: frontend_complete_$TIMESTAMP.tar.gz"

echo "Instalando dependencias..."
$NPM_CMD install || { echo "ERROR: Fallo npm install"; exit 1; }

echo "Compilando aplicacion..."
$NPM_CMD run build || { echo "ERROR: Fallo npm run build"; exit 1; }

echo "Reiniciando servicio..."
systemctl restart "$SERVICE_NAME" || { echo "ERROR: Fallo al reiniciar servicio"; exit 1; }

echo "Esperando que el servicio inicie..."
sleep 5

echo "Verificando estado del servicio..."
if ! systemctl is-active --quiet "$SERVICE_NAME"; then
    echo "ERROR: Servicio no esta activo"
    exit 1
fi

echo "Verificando conectividad..."
for i in {1..10}; do
    if curl -s http://localhost:4001 > /dev/null 2>&1; then
        echo "Servicio responde correctamente"
        break
    fi
    if [ $i -eq 10 ]; then
        echo "ERROR: Servicio no responde"
        exit 1
    fi
    sleep 2
done

# Si llegamos aqui, el deploy fue exitoso
DEPLOY_SUCCESS=true

echo "Deploy completado exitosamente!"
echo "Backup guardado en: $BACKUP_DIR/frontend_complete_$TIMESTAMP.tar.gz"
echo "Servicio funcionando en puerto 4001"
