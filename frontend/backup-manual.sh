#!/bin/bash

# Script de Backup Manual para MegaBase Frontend
# Uso: ./backup-manual.sh

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/opt/megabase/backups"

# Colores
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

log() { echo -e "${GREEN}[$(date +'%H:%M:%S')]${NC} $1"; }
info() { echo -e "${BLUE}[$(date +'%H:%M:%S')] INFO:${NC} $1"; }

# Crear directorio de backups si no existe
mkdir -p $BACKUP_DIR

log "📦 Iniciando backup manual del frontend..."

cd /opt/megabase

# Backup del código
tar -czf "$BACKUP_DIR/frontend_manual_$TIMESTAMP.tar.gz" \
    frontend/ --exclude="frontend/node_modules" --exclude="frontend/.next"
log "✅ Backup del código creado: frontend_manual_$TIMESTAMP.tar.gz"

# Backup del build si existe
if [ -d "frontend/.next" ]; then
    tar -czf "$BACKUP_DIR/frontend_build_manual_$TIMESTAMP.tar.gz" frontend/.next/
    log "✅ Backup del build creado: frontend_build_manual_$TIMESTAMP.tar.gz"
fi

# Backup de node_modules si existe
if [ -d "frontend/node_modules" ]; then
    tar -czf "$BACKUP_DIR/frontend_node_modules_manual_$TIMESTAMP.tar.gz" frontend/node_modules/
    log "✅ Backup de node_modules creado: frontend_node_modules_manual_$TIMESTAMP.tar.gz"
fi

# Mostrar tamaños
info "📊 Tamaños de backups:"
ls -lh "$BACKUP_DIR"/*manual_$TIMESTAMP.tar.gz 2>/dev/null | awk '{print "   " $9 " - " $5}'

log "✅ Backup manual completado - Timestamp: $TIMESTAMP"
