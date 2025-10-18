#!/bin/bash

# Script de Limpieza para MegaBase Frontend
# Uso: ./cleanup-logs.sh

# Colores
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

log() { echo -e "${GREEN}[$(date +'%H:%M:%S')]${NC} $1"; }
info() { echo -e "${BLUE}[$(date +'%H:%M:%S')] INFO:${NC} $1"; }
warn() { echo -e "${YELLOW}[$(date +'%H:%M:%S')] WARNING:${NC} $1"; }

echo "🧹 Iniciando limpieza del sistema MegaBase Frontend..."
echo "=================================================="

# Limpiar logs de systemd
log "🗂️ Limpiando logs de systemd..."
before_size=$(journalctl --disk-usage | grep -o '[0-9.]*[A-Z]*' | head -1)
journalctl --vacuum-time=7d --unit=megabase-frontend
after_size=$(journalctl --disk-usage | grep -o '[0-9.]*[A-Z]*' | head -1)
info "Logs: $before_size → $after_size (últimos 7 días mantenidos)"

# Limpiar backups antiguos
log "📦 Limpiando backups antiguos..."
cd /opt/megabase/backups 2>/dev/null || { warn "Directorio de backups no encontrado"; exit 1; }

# Contar backups actuales
frontend_backups=$(ls -1 frontend_*.tar.gz 2>/dev/null | wc -l)
build_backups=$(ls -1 frontend_build_*.tar.gz 2>/dev/null | wc -l)
node_modules_backups=$(ls -1 frontend_node_modules_*.tar.gz 2>/dev/null | wc -l)

info "Backups encontrados:"
info "   Frontend: $frontend_backups"
info "   Build: $build_backups" 
info "   Node_modules: $node_modules_backups"

# Mantener últimos 10 backups de cada tipo
if [ "$frontend_backups" -gt 10 ]; then
    removed=$(ls -t frontend_*.tar.gz | tail -n +11 | wc -l)
    ls -t frontend_*.tar.gz | tail -n +11 | xargs rm -f 2>/dev/null
    log "✅ Eliminados $removed backups de frontend antiguos"
else
    info "✅ Backups de frontend: OK (menos de 10)"
fi

if [ "$build_backups" -gt 10 ]; then
    removed=$(ls -t frontend_build_*.tar.gz | tail -n +11 | wc -l)
    ls -t frontend_build_*.tar.gz | tail -n +11 | xargs rm -f 2>/dev/null
    log "✅ Eliminados $removed backups de build antiguos"
else
    info "✅ Backups de build: OK (menos de 10)"
fi

if [ "$node_modules_backups" -gt 5 ]; then
    removed=$(ls -t frontend_node_modules_*.tar.gz | tail -n +6 | wc -l)
    ls -t frontend_node_modules_*.tar.gz | tail -n +6 | xargs rm -f 2>/dev/null
    log "✅ Eliminados $removed backups de node_modules antiguos"
else
    info "✅ Backups de node_modules: OK (menos de 5)"
fi

# Limpiar builds y node_modules antiguos en el proyecto
log "🔨 Limpiando builds antiguos del proyecto..."
cd /opt/megabase/frontend

# Limpiar .next.old.*
old_builds=$(ls -1d .next.old.* 2>/dev/null | wc -l)
if [ "$old_builds" -gt 2 ]; then
    removed=$(ls -td .next.old.* | tail -n +3 | wc -l)
    ls -td .next.old.* | tail -n +3 | xargs rm -rf 2>/dev/null
    log "✅ Eliminados $removed builds antiguos (.next.old.*)"
else
    info "✅ Builds antiguos: OK (mantenidos últimos 2)"
fi

# Limpiar node_modules.old.*
old_modules=$(ls -1d node_modules.old.* 2>/dev/null | wc -l)
if [ "$old_modules" -gt 2 ]; then
    removed=$(ls -td node_modules.old.* | tail -n +3 | wc -l)
    ls -td node_modules.old.* | tail -n +3 | xargs rm -rf 2>/dev/null
    log "✅ Eliminados $removed node_modules antiguos"
else
    info "✅ Node_modules antiguos: OK (mantenidos últimos 2)"
fi

# Limpiar cache de npm si es muy grande
log "📚 Verificando cache de npm..."
npm_cache_size=$(du -sh ~/.npm 2>/dev/null | cut -f1 || echo "0")
info "Cache de npm: $npm_cache_size"

# Si el cache es mayor a 500MB, limpiarlo
cache_size_mb=$(du -sm ~/.npm 2>/dev/null | cut -f1 || echo "0")
if [ "$cache_size_mb" -gt 500 ]; then
    /usr/local/bin/npm22 cache clean --force 2>/dev/null || true
    new_cache_size=$(du -sh ~/.npm 2>/dev/null | cut -f1 || echo "0")
    log "✅ Cache de npm limpiado: $npm_cache_size → $new_cache_size"
fi

# Mostrar espacio liberado
log "💾 Verificando espacio en disco..."
disk_usage=$(df -h /opt/megabase | tail -1 | awk '{print "Usado: " $5 " | Disponible: " $4}')
info "$disk_usage"

# Limpiar logs de aplicación si existen
if [ -f "/var/log/megabase-frontend-monitor.log" ]; then
    log_size=$(du -sh /var/log/megabase-frontend-monitor.log | cut -f1)
    if [ -s /var/log/megabase-frontend-monitor.log ]; then
        tail -1000 /var/log/megabase-frontend-monitor.log > /tmp/monitor.log.tmp
        mv /tmp/monitor.log.tmp /var/log/megabase-frontend-monitor.log
        log "✅ Log de monitor truncado (mantenidas últimas 1000 líneas, era $log_size)"
    fi
fi

# Limpiar logs de cron si existen
if [ -f "/var/log/megabase-frontend-cron.log" ]; then
    cron_log_size=$(du -sh /var/log/megabase-frontend-cron.log | cut -f1)
    if [ -s /var/log/megabase-frontend-cron.log ]; then
        tail -500 /var/log/megabase-frontend-cron.log > /tmp/cron.log.tmp
        mv /tmp/cron.log.tmp /var/log/megabase-frontend-cron.log
        log "✅ Log de cron truncado (mantenidas últimas 500 líneas, era $cron_log_size)"
    fi
fi

log "🎯 Limpieza completada exitosamente"
info "💡 Próxima limpieza recomendada en 7 días"

# Mostrar resumen final
echo ""
echo "📊 Resumen final:"
cd /opt/megabase/backups 2>/dev/null
current_frontend=$(ls -1 frontend_*.tar.gz 2>/dev/null | wc -l)
current_build=$(ls -1 frontend_build_*.tar.gz 2>/dev/null | wc -l)
echo "   Backups frontend: $current_frontend"
echo "   Backups build: $current_build"
echo "   Logs systemd: Últimos 7 días"
echo "   Estado: ✅ Sistema limpio"
