#!/bin/bash

# Script de limpieza para MegaBase Backend Go
# Uso: ./cleanup.sh

BACKUP_DIR="/opt/megabase/backups"

echo "Iniciando limpieza del sistema MegaBase Backend..."

# Limpiar logs de systemd
echo "Limpiando logs de systemd..."
before_size=$(journalctl --disk-usage | grep -o '[0-9.]*[A-Z]*' | head -1)
journalctl --vacuum-time=7d --unit=megabase-api
after_size=$(journalctl --disk-usage | grep -o '[0-9.]*[A-Z]*' | head -1)
echo "Logs: $before_size -> $after_size (últimos 7 días mantenidos)"

# Limpiar logs de aplicación
echo "Limpiando logs de aplicación..."
cd /opt/megabase/backend 2>/dev/null
if [ -f "debug.log" ]; then
    log_size_before=$(du -h debug.log | cut -f1)
    # Mantener solo las últimas 1000 líneas del log
    tail -n 1000 debug.log > debug.log.tmp && mv debug.log.tmp debug.log
    log_size_after=$(du -h debug.log | cut -f1)
    echo "debug.log: $log_size_before -> $log_size_after (últimas 1000 líneas)"
fi

# Limpiar archivos de log generales
rm -f /opt/megabase/backend/*.log.old 2>/dev/null || true
rm -f /opt/megabase/backend/tmp/*.log 2>/dev/null || true

# Limpiar backups antiguos
echo "Limpiando backups antiguos..."
cd "$BACKUP_DIR" 2>/dev/null || { echo "ERROR: Directorio de backups no encontrado"; exit 1; }

# Contar backups actuales (compatible con deploy.sh)
backend_backups=$(ls -1 backend_complete_*.tar.gz 2>/dev/null | wc -l)
rollback_backups=$(ls -1 backend_before_rollback_*.tar.gz 2>/dev/null | wc -l)

echo "Backups encontrados:"
echo "  Backend: $backend_backups"
echo "  Rollback: $rollback_backups"

# Mantener últimos 10 backups de backend
if [ "$backend_backups" -gt 10 ]; then
    removed=$(ls -t backend_complete_*.tar.gz | tail -n +11 | wc -l)
    ls -t backend_complete_*.tar.gz | tail -n +11 | xargs rm -f 2>/dev/null
    echo "Eliminados $removed backups de backend antiguos"
else
    echo "Backups de backend: OK (menos de 10)"
fi

# Mantener últimos 5 backups de rollback
if [ "$rollback_backups" -gt 5 ]; then
    removed=$(ls -t backend_before_rollback_*.tar.gz | tail -n +6 | wc -l)
    ls -t backend_before_rollback_*.tar.gz | tail -n +6 | xargs rm -f 2>/dev/null
    echo "Eliminados $removed backups de rollback antiguos"
else
    echo "Backups de rollback: OK (menos de 5)"
fi

# Limpiar estados fallidos antiguos (de rollback automático)
cd /opt/megabase 2>/dev/null
failed_dirs=$(ls -1d backend.failed.* 2>/dev/null | wc -l)
if [ "$failed_dirs" -gt 3 ]; then
    removed=$(ls -td backend.failed.* | tail -n +4 | wc -l)
    ls -td backend.failed.* | tail -n +4 | xargs rm -rf 2>/dev/null
    echo "Eliminados $removed directorios de estados fallidos"
else
    echo "Estados fallidos: OK (mantenidos últimos 3)"
fi

# Limpiar directorios de rollback antiguos
rollback_dirs=$(ls -1d backend.rollback.* 2>/dev/null | wc -l)
if [ "$rollback_dirs" -gt 3 ]; then
    removed=$(ls -td backend.rollback.* | tail -n +4 | wc -l)
    ls -td backend.rollback.* | tail -n +4 | xargs rm -rf 2>/dev/null
    echo "Eliminados $removed directorios de rollback antiguos"
else
    echo "Directorios rollback: OK (mantenidos últimos 3)"
fi

# Limpiar cache de Go si es muy grande
echo "Verificando cache de Go..."
if command -v go >/dev/null 2>&1; then
    cache_dir=$(go env GOCACHE 2>/dev/null || echo "$HOME/.cache/go-build")
    if [ -d "$cache_dir" ]; then
        cache_size_mb=$(du -sm "$cache_dir" 2>/dev/null | cut -f1 || echo "0")
        if [ "$cache_size_mb" -gt 1000 ]; then
            go clean -cache 2>/dev/null || true
            echo "Cache de Go limpiado (era ${cache_size_mb}MB)"
        else
            echo "Cache de Go: OK (${cache_size_mb}MB)"
        fi
    fi
fi

# Limpiar módulos de Go no utilizados
echo "Limpiando módulos de Go..."
cd /opt/megabase/backend 2>/dev/null
if [ -f "go.mod" ]; then
    modules_before=$(du -sm . 2>/dev/null | cut -f1 || echo "0")
    go mod tidy 2>/dev/null || true
    go clean -modcache 2>/dev/null || echo "Info: No se pudo limpiar modcache (normal si no hay permisos)"
    modules_after=$(du -sm . 2>/dev/null | cut -f1 || echo "0")
    echo "Módulos de Go: ${modules_before}MB -> ${modules_after}MB"
fi

# Limpiar archivos temporales
echo "Limpiando archivos temporales..."
cd /opt/megabase/backend 2>/dev/null
temp_files_removed=0
for pattern in "*.tmp" "*.temp" ".#*" "*~"; do
    files=$(find . -maxdepth 2 -name "$pattern" -type f 2>/dev/null | wc -l)
    if [ "$files" -gt 0 ]; then
        find . -maxdepth 2 -name "$pattern" -type f -delete 2>/dev/null || true
        temp_files_removed=$((temp_files_removed + files))
    fi
done
echo "Archivos temporales eliminados: $temp_files_removed"

# Mostrar espacio en disco
echo "Verificando espacio en disco..."
disk_usage=$(df -h /opt/megabase | tail -1 | awk '{print "Usado: " $5 " | Disponible: " $4}')
echo "$disk_usage"

echo "Limpieza completada exitosamente"

# Mostrar resumen final
echo ""
echo "Resumen final:"
cd "$BACKUP_DIR" 2>/dev/null
current_backend=$(ls -1 backend_complete_*.tar.gz 2>/dev/null | wc -l)
current_rollback=$(ls -1 backend_before_rollback_*.tar.gz 2>/dev/null | wc -l)
echo "  Backups backend: $current_backend"
echo "  Backups rollback: $current_rollback"
echo "  Logs systemd: Últimos 7 días"
echo "  Logs aplicación: Últimas 1000 líneas"
echo "  Estado: Sistema limpio"

# Verificar estado del servicio
if systemctl is-active --quiet megabase-api; then
    echo "  Servicio: Activo ✓"
else
    echo "  Servicio: Inactivo ⚠"
fi
