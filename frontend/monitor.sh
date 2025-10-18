#!/bin/bash

# Script de Monitoreo para MegaBase Next.js Frontend
# Uso: ./monitor.sh [--continuous] [--alerts] [--export]

# Configuración
FRONTEND_DIR="/opt/megabase/frontend"
LOG_FILE="/var/log/megabase-frontend-monitor.log"
ALERT_THRESHOLD_CPU=80
ALERT_THRESHOLD_MEMORY=80
ALERT_THRESHOLD_RESPONSE_TIME=5000  # en ms

# Colores
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

log() { echo -e "${GREEN}[$(date +'%H:%M:%S')]${NC} $1"; }
warn() { echo -e "${YELLOW}[$(date +'%H:%M:%S')] WARNING:${NC} $1"; }
error() { echo -e "${RED}[$(date +'%H:%M:%S')] ERROR:${NC} $1"; }
info() { echo -e "${BLUE}[$(date +'%H:%M:%S')] INFO:${NC} $1"; }
header() { echo -e "${CYAN}=== $1 ===${NC}"; }

# Función para logging a archivo
log_to_file() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> $LOG_FILE
}

# Función para verificar servicio
check_service_status() {
    local status=$(systemctl is-active megabase-frontend 2>/dev/null)
    local enabled=$(systemctl is-enabled megabase-frontend 2>/dev/null)
    
    if [ "$status" = "active" ]; then
        echo -e "${GREEN}✅ Activo${NC}"
    else
        echo -e "${RED}❌ $status${NC}"
        log_to_file "ALERT: Servicio no activo - $status"
        return 1
    fi
    
    if [ "$enabled" = "enabled" ]; then
        echo -e "   Autostart: ${GREEN}✅ Habilitado${NC}"
    else
        echo -e "   Autostart: ${YELLOW}⚠️ $enabled${NC}"
    fi
    
    # Obtener PID y tiempo de ejecución
    local pid=$(systemctl show --property MainPID --value megabase-frontend)
    if [ "$pid" != "0" ] && [ ! -z "$pid" ]; then
        local uptime=$(ps -o etime= -p $pid 2>/dev/null | tr -d ' ')
        echo -e "   PID: $pid | Uptime: $uptime"
    fi
}

# Función para verificar conectividad
check_connectivity() {
    local start_time=$(date +%s%3N)
    
    # Test local
    if curl -s -m 5 http://localhost:4001 > /dev/null 2>&1; then
        local end_time=$(date +%s%3N)
        local response_time=$((end_time - start_time))
        
        if [ $response_time -gt $ALERT_THRESHOLD_RESPONSE_TIME ]; then
            echo -e "${YELLOW}⚠️ Lento (${response_time}ms)${NC}"
            log_to_file "ALERT: Respuesta lenta - ${response_time}ms"
        else
            echo -e "${GREEN}✅ OK (${response_time}ms)${NC}"
        fi
    else
        echo -e "${RED}❌ No responde${NC}"
        log_to_file "ALERT: Frontend no responde en localhost:4001"
        return 1
    fi
    
    # Test externo
    start_time=$(date +%s%3N)
    if curl -s -m 10 http://190.12.52.199:4001 > /dev/null 2>&1; then
        local end_time=$(date +%s%3N)
        local response_time=$((end_time - start_time))
        echo -e "   Externo: ${GREEN}✅ OK (${response_time}ms)${NC}"
    else
        echo -e "   Externo: ${YELLOW}⚠️ No responde${NC}"
    fi
}

# Función para verificar uso de recursos
check_resources() {
    # Obtener PIDs de procesos relacionados
    local pids=$(pgrep -f "next-server" 2>/dev/null | head -5)
    
    if [ -z "$pids" ]; then
        echo -e "${YELLOW}⚠️ No se encontraron procesos Next.js${NC}"
        return 1
    fi
    
    local total_cpu=0
    local total_memory=0
    local process_count=0
    
    for pid in $pids; do
        if [ -d "/proc/$pid" ]; then
            local cpu=$(ps -p $pid -o %cpu --no-headers 2>/dev/null | tr -d ' ')
            local memory=$(ps -p $pid -o %mem --no-headers 2>/dev/null | tr -d ' ')
            local memory_kb=$(ps -p $pid -o rss --no-headers 2>/dev/null | tr -d ' ')
            
            if [ ! -z "$cpu" ] && [ ! -z "$memory" ]; then
                total_cpu=$(echo "$total_cpu + $cpu" | bc -l 2>/dev/null || echo "0")
                total_memory=$(echo "$total_memory + $memory" | bc -l 2>/dev/null || echo "0")
                process_count=$((process_count + 1))
                
                echo "   PID $pid: CPU ${cpu}% | RAM ${memory}% ($(($memory_kb/1024))MB)"
            fi
        fi
    done
    
    if [ $process_count -gt 0 ]; then
        # Formatear totales
        total_cpu=${total_cpu%.*}
        total_memory=${total_memory%.*}
        
        # Verificar thresholds
        if [ ! -z "$total_cpu" ] && [ "$total_cpu" -gt "$ALERT_THRESHOLD_CPU" ]; then
            echo -e "${RED}⚠️ CPU Total: ${total_cpu}% (threshold: ${ALERT_THRESHOLD_CPU}%)${NC}"
            log_to_file "ALERT: Alto uso de CPU - ${total_cpu}%"
        else
            echo -e "${GREEN}✅ CPU Total: ${total_cpu}%${NC}"
        fi
        
        if [ ! -z "$total_memory" ] && [ "$total_memory" -gt "$ALERT_THRESHOLD_MEMORY" ]; then
            echo -e "${RED}⚠️ Memoria Total: ${total_memory}% (threshold: ${ALERT_THRESHOLD_MEMORY}%)${NC}"
            log_to_file "ALERT: Alto uso de memoria - ${total_memory}%"
        else
            echo -e "${GREEN}✅ Memoria Total: ${total_memory}%${NC}"
        fi
    fi
}

# Función para verificar puertos
check_ports() {
    if ss -tulpn | grep ":4001" > /dev/null; then
        local port_info=$(ss -tulpn | grep ":4001" | head -1)
        echo -e "${GREEN}✅ Puerto 4001 abierto${NC}"
        echo "   $port_info"
    else
        echo -e "${RED}❌ Puerto 4001 cerrado${NC}"
        log_to_file "ALERT: Puerto 4001 no está abierto"
        return 1
    fi
}

# Función para verificar logs recientes
check_logs() {
    local error_count=$(journalctl -u megabase-frontend -n 50 --no-pager --since "1 hour ago" | grep -i "error\|fatal\|exception" | wc -l)
    local warning_count=$(journalctl -u megabase-frontend -n 50 --no-pager --since "1 hour ago" | grep -i "warning\|warn" | wc -l)
    
    if [ "$error_count" -gt 0 ]; then
        echo -e "${RED}❌ $error_count errores en la última hora${NC}"
        log_to_file "ALERT: $error_count errores detectados en logs"
        
        # Mostrar últimos errores
        echo -e "${YELLOW}Últimos errores:${NC}"
        journalctl -u megabase-frontend -n 20 --no-pager --since "1 hour ago" | grep -i "error\|fatal\|exception" | tail -3
    else
        echo -e "${GREEN}✅ Sin errores en la última hora${NC}"
    fi
    
    if [ "$warning_count" -gt 5 ]; then
        echo -e "${YELLOW}⚠️ $warning_count warnings en la última hora${NC}"
    else
        echo -e "${GREEN}✅ $warning_count warnings en la última hora${NC}"
    fi
    
    # Verificar tamaño de logs
    local log_size=$(journalctl -u megabase-frontend --disk-usage 2>/dev/null | grep -o '[0-9.]*[A-Z]*' | head -1)
    if [ ! -z "$log_size" ]; then
        echo "   Tamaño de logs: $log_size"
    fi
}

# Función para verificar archivos críticos
check_files() {
    local files=(
        "/opt/megabase/frontend/package.json"
        "/opt/megabase/frontend/.env.production"
        "/opt/megabase/frontend/start-frontend.sh"
        "/opt/megabase/frontend/.next"
        "/opt/megabase/frontend/node_modules"
        "/etc/systemd/system/megabase-frontend.service"
        "/usr/local/bin/node22"
        "/usr/local/bin/npm22"
    )
    
    for file in "${files[@]}"; do
        if [ -e "$file" ]; then
            if [ -d "$file" ]; then
                local size=$(du -sh "$file" 2>/dev/null | cut -f1)
                echo -e "${GREEN}✅ $file${NC} (dir, $size)"
            else
                local size=$(ls -lh "$file" | awk '{print $5}')
                echo -e "${GREEN}✅ $file${NC} ($size)"
            fi
        else
            echo -e "${RED}❌ $file${NC} (no encontrado)"
            log_to_file "ALERT: Archivo crítico faltante - $file"
        fi
    done
}

# Función para health check de páginas
check_pages() {
    local pages=("" "/dashboard" "/citizens" "/companies" "/users")
    local success_count=0
    
    for page in "${pages[@]}"; do
        local url="http://localhost:4001$page"
        local start_time=$(date +%s%3N)
        local status=$(curl -s -o /dev/null -w "%{http_code}" -m 5 "$url" 2>/dev/null)
        local end_time=$(date +%s%3N)
        local response_time=$((end_time - start_time))
        
        if [ "$status" = "200" ]; then
            echo -e "${GREEN}✅ $page${NC} (${response_time}ms)"
            success_count=$((success_count + 1))
        elif [ "$status" = "401" ] || [ "$status" = "403" ]; then
            echo -e "${YELLOW}🔒 $page${NC} (Auth: $status)"
            success_count=$((success_count + 1))
        else
            echo -e "${RED}❌ $page${NC} (HTTP $status)"
            log_to_file "ALERT: Página $page no responde - HTTP $status"
        fi
    done
    
    echo "   Páginas OK: $success_count/${#pages[@]}"
}

# Función para verificar espacio en disco
check_disk_space() {
    local usage=$(df /opt/megabase | awk 'NR==2 {print $5}' | sed 's/%//')
    local available=$(df -h /opt/megabase | awk 'NR==2 {print $4}')
    
    if [ "$usage" -gt 90 ]; then
        echo -e "${RED}❌ Espacio crítico: ${usage}% usado${NC}"
        log_to_file "ALERT: Espacio en disco crítico - ${usage}% usado"
    elif [ "$usage" -gt 80 ]; then
        echo -e "${YELLOW}⚠️ Espacio bajo: ${usage}% usado${NC}"
    else
        echo -e "${GREEN}✅ Espacio OK: ${usage}% usado${NC}"
    fi
    
    echo "   Disponible: $available"
}

# Función principal de monitoreo
monitor_system() {
    clear
    echo -e "${CYAN}🔍 MegaBase Frontend Monitor - $(date)${NC}"
    echo ""
    
    header "Estado del Servicio"
    check_service_status
    echo ""
    
    header "Conectividad"
    check_connectivity
    echo ""
    
    header "Uso de Recursos"
    check_resources
    echo ""
    
    header "Puertos"
    check_ports
    echo ""
    
    header "Health Check de Páginas"
    check_pages
    echo ""
    
    header "Logs Recientes"
    check_logs
    echo ""
    
    header "Archivos Críticos"
    check_files
    echo ""
    
    header "Espacio en Disco"
    check_disk_space
    echo ""
    
    # Resumen general
    local overall_status="OK"
    if ! systemctl is-active --quiet megabase-frontend; then
        overall_status="CRITICAL"
    elif ! curl -s -m 5 http://localhost:4001 > /dev/null; then
        overall_status="WARNING"
    fi
    
    case $overall_status in
        "OK")
            echo -e "${GREEN}🎯 Estado General: ✅ SALUDABLE${NC}"
            ;;
        "WARNING")
            echo -e "${YELLOW}🎯 Estado General: ⚠️ ADVERTENCIAS${NC}"
            ;;
        "CRITICAL")
            echo -e "${RED}🎯 Estado General: ❌ CRÍTICO${NC}"
            ;;
    esac
    
    log_to_file "Monitor ejecutado - Estado: $overall_status"
}

# Función para monitoreo continuo
continuous_monitor() {
    echo "Iniciando monitoreo continuo (Ctrl+C para salir)..."
    while true; do
        monitor_system
        echo ""
        echo -e "${BLUE}Siguiente actualización en 30 segundos...${NC}"
        sleep 30
    done
}

# Función para exportar reporte
export_report() {
    local report_file="/tmp/megabase-frontend-report-$(date +%Y%m%d_%H%M%S).txt"
    
    echo "Generando reporte completo..."
    {
        echo "MegaBase Frontend System Report"
        echo "Generated: $(date)"
        echo "================================"
        echo ""
        
        echo "Service Status:"
        systemctl status megabase-frontend --no-pager || true
        echo ""
        
        echo "Process Information:"
        ps aux | grep -E "(next|node)" | grep -v grep || true
        echo ""
        
        echo "Port Information:"
        ss -tulpn | grep 4001 || true
        echo ""
        
        echo "Recent Logs (Last 100 lines):"
        journalctl -u megabase-frontend -n 100 --no-pager || true
        echo ""
        
        echo "System Resources:"
        free -h
        df -h /opt/megabase
        echo ""
        
        echo "Network Test:"
        curl -v http://localhost:4001 2>&1 | head -20 || true
        
    } > "$report_file"
    
    echo "Reporte generado: $report_file"
}

# Función para verificar dependencias
check_dependencies() {
    local deps=("curl" "systemctl" "journalctl" "ss" "bc")
    local missing=0
    
    for dep in "${deps[@]}"; do
        if ! command -v "$dep" > /dev/null; then
            error "Dependencia faltante: $dep"
            missing=1
        fi
    done
    
    return $missing
}

# Main
if ! check_dependencies; then
    exit 1
fi

case "$1" in
    "--continuous")
        continuous_monitor
        ;;
    "--export")
        export_report
        ;;
    "--help"|"-h")
        echo "MegaBase Frontend Monitor"
        echo ""
        echo "Uso: $0 [opciones]"
        echo ""
        echo "Opciones:"
        echo "  --continuous    Monitoreo continuo cada 30 segundos"
        echo "  --export        Generar reporte completo"
        echo "  --help          Mostrar esta ayuda"
        echo ""
        echo "Sin opciones: Ejecutar verificación única"
        ;;
    *)
        monitor_system
        ;;
esac
