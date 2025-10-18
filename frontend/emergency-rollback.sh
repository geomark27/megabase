#!/bin/bash

# Script de Rollback de Emergencia para MegaBase Next.js Frontend
# Uso: ./emergency-rollback.sh [TIMESTAMP]

set -e

# Configuración
BACKUP_DIR="/opt/megabase/backups"
FRONTEND_DIR="/opt/megabase/frontend"

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log() { echo -e "${GREEN}[$(date +'%H:%M:%S')]${NC} $1"; }
warn() { echo -e "${YELLOW}[$(date +'%H:%M:%S')] WARNING:${NC} $1"; }
error() { echo -e "${RED}[$(date +'%H:%M:%S')] ERROR:${NC} $1"; exit 1; }
info() { echo -e "${BLUE}[$(date +'%H:%M:%S')] INFO:${NC} $1"; }

# Verificar que se ejecuta como root
if [ "$EUID" -ne 0 ]; then
    error "Este script debe ejecutarse como root (sudo)"
fi

log "🚨 INICIANDO ROLLBACK DE EMERGENCIA"

# Función para seleccionar backup
select_backup() {
    if [ ! -z "$1" ]; then
        TIMESTAMP="$1"
        return
    fi
    
    echo "Backups disponibles:"
    ls -la "$BACKUP_DIR"/frontend_*.tar.gz | awk '{print $9}' | sed 's/.*frontend_//' | sed 's/.tar.gz//' | sort -r | head -10 | nl
    
    echo -n "Seleccionar backup (número o timestamp): "
    read selection
    
    if [[ "$selection" =~ ^[0-9]+$ ]]; then
        TIMESTAMP=$(ls -la "$BACKUP_DIR"/frontend_*.tar.gz | awk '{print $9}' | sed 's/.*frontend_//' | sed 's/.tar.gz//' | sort -r | head -10 | sed -n "${selection}p")
    else
        TIMESTAMP="$selection"
    fi
}

# Seleccionar backup
select_backup $1

if [ -z "$TIMESTAMP" ]; then
    error "No se seleccionó un timestamp válido"
fi

# Verificar que el backup existe
BACKUP_FILE="$BACKUP_DIR/frontend_$TIMESTAMP.tar.gz"
BUILD_BACKUP_FILE="$BACKUP_DIR/frontend_build_$TIMESTAMP.tar.gz"
SERVICE_BACKUP_FILE="$BACKUP_DIR/megabase-frontend.service.$TIMESTAMP"

if [ ! -f "$BACKUP_FILE" ]; then
    error "Backup no encontrado: $BACKUP_FILE"
fi

log "📦 Usando backup: $TIMESTAMP"
info "Archivo: $BACKUP_FILE"

# Confirmar rollback
echo -e "${RED}⚠️  ADVERTENCIA: Este proceso detendrá el servicio y restaurará el estado anterior${NC}"
echo -n "¿Continuar con el rollback? (y/N): "
read confirm

if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
    log "Rollback cancelado"
    exit 0
fi

# Crear backup del estado actual antes del rollback
CURRENT_TIMESTAMP=$(date +%Y%m%d_%H%M%S)
log "📦 Creando backup del estado actual..."
cd /opt/megabase
tar -czf "$BACKUP_DIR/frontend_before_rollback_$CURRENT_TIMESTAMP.tar.gz" frontend/ --exclude="frontend/node_modules" --exclude="frontend/.next"

# Detener servicio
log "⏹️ Deteniendo servicio..."
systemctl stop megabase-frontend
sleep 3

# Verificar que el puerto se liberó
timeout 30 bash -c 'while ss -tulpn | grep :4001 > /dev/null; do sleep 1; done' || warn "Puerto 4001 sigue en uso"

# Crear backup del directorio actual por seguridad
cd /opt/megabase
mv frontend "frontend.rollback.$CURRENT_TIMESTAMP" 2>/dev/null || true

# Restaurar desde backup
log "📥 Restaurando código desde backup..."
tar -xzf "$BACKUP_FILE" -C /opt/megabase/

# Restaurar build si existe
if [ -f "$BUILD_BACKUP_FILE" ]; then
    log "📥 Restaurando build desde backup..."
    cd "$FRONTEND_DIR"
    tar -xzf "$BUILD_BACKUP_FILE"
else
    warn "No se encontró backup del build - será necesario recompilar"
fi

# Restaurar node_modules si existe
NODE_MODULES_BACKUP="$BACKUP_DIR/frontend_node_modules_$TIMESTAMP.tar.gz"
if [ -f "$NODE_MODULES_BACKUP" ]; then
    log "📥 Restaurando node_modules desde backup..."
    cd "$FRONTEND_DIR"
    tar -xzf "$NODE_MODULES_BACKUP"
else
    warn "No se encontró backup de node_modules - será necesario reinstalar"
fi

# Restaurar servicio systemd si existe
if [ -f "$SERVICE_BACKUP_FILE" ]; then
    log "📥 Restaurando configuración de systemd..."
    cp "$SERVICE_BACKUP_FILE" /etc/systemd/system/megabase-frontend.service
    systemctl daemon-reload
fi

# Verificar integridad básica
cd "$FRONTEND_DIR"

if [ ! -f "package.json" ]; then
    error "package.json no encontrado después del rollback"
fi

if [ ! -f "start-frontend.sh" ]; then
    warn "start-frontend.sh no encontrado - creando uno básico..."
    cat > start-frontend.sh << 'EOF'
#!/bin/bash
source ~/.nvm/nvm.sh
cd /opt/megabase/frontend
npm start
EOF
fi

# Asegurar permisos
chmod +x start-frontend.sh
chown -R root:root . 2>/dev/null || true

# Si no hay build o node_modules, intentar instalar y compilar
if [ ! -d ".next" ] || [ ! -d "node_modules" ]; then
    warn "Build o node_modules faltantes - intentando restaurar..."
    
    if [ ! -d "node_modules" ]; then
        log "📚 Instalando dependencias..."
        /usr/local/bin/npm22 install || warn "Falló la instalación de dependencias"
    fi
    
    if [ ! -d ".next" ]; then
        log "🔨 Compilando aplicación..."
        NODE_ENV=production /usr/local/bin/npm22 run build || warn "Falló la compilación"
    fi
fi

# Intentar iniciar servicio
log "▶️ Iniciando servicio..."
systemctl start megabase-frontend
sleep 5

# Verificar que el servicio se inició
if ! systemctl is-active --quiet megabase-frontend; then
    error "El servicio no se inició después del rollback"
fi

# Verificar conectividad
log "✅ Verificando conectividad..."
timeout 60 bash -c 'until curl -s http://localhost:4001 > /dev/null; do sleep 3; echo "Waiting..."; done' || error "El servicio no responde después del rollback"

# Health checks básicos
HEALTH_CHECKS=0
TOTAL_CHECKS=3

for page in "" "/dashboard" "/citizens"; do
    STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:4001$page 2>/dev/null || echo "000")
    if [ "$STATUS" == "200" ]; then
        HEALTH_CHECKS=$((HEALTH_CHECKS + 1))
        info "✅ Página $page: OK"
    else
        warn "⚠️ Página $page: HTTP $STATUS"
    fi
done

# Verificar logs por errores
ERROR_COUNT=$(journalctl -u megabase-frontend -n 20 --no-pager | grep -i "error\|fatal" | wc -l)
if [ "$ERROR_COUNT" -gt 5 ]; then
    warn "Se encontraron $ERROR_COUNT errores en los logs recientes"
fi

# Resultado del rollback
if [ "$HEALTH_CHECKS" -ge 2 ]; then
    log "✅ ROLLBACK COMPLETADO EXITOSAMENTE"
    log "📊 Estado del sistema:"
    log "   - Servicio: $(systemctl is-active megabase-frontend)"
    log "   - Health checks: $HEALTH_CHECKS/$TOTAL_CHECKS"
    log "   - Backup restaurado: $TIMESTAMP"
    log "   - Estado actual respaldado en: frontend.rollback.$CURRENT_TIMESTAMP"
    log "💡 Monitorea el sistema: ./monitor.sh"
else
    warn "⚠️ ROLLBACK COMPLETADO CON ADVERTENCIAS"
    warn "Health checks: $HEALTH_CHECKS/$TOTAL_CHECKS pasaron"
    warn "Revisar logs: journalctl -u megabase-frontend -f"
fi

# Limpiar backups antiguos (opcional)
log "🧹 Limpiando backups antiguos (manteniendo últimos 10)..."
cd "$BACKUP_DIR"
ls -t frontend_*.tar.gz | tail -n +11 | xargs rm -f 2>/dev/null || true
ls -t frontend_build_*.tar.gz | tail -n +11 | xargs rm -f 2>/dev/null || true

log "🎯 Rollback completado. Verificar funcionalidad completa del sistema."
