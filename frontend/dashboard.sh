#!/bin/bash

# Dashboard de Estado para MegaBase Frontend
# Uso: ./dashboard.sh [--refresh] [--compact]

# Configuración
REFRESH_INTERVAL=10

# Colores
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

show_dashboard() {
    clear
    
    # Header
    echo -e "${CYAN}${BOLD}╔══════════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${CYAN}${BOLD}║                    🎯 MegaBase Frontend Dashboard                ║${NC}"
    echo -e "${CYAN}${BOLD}║                        $(date '+%Y-%m-%d %H:%M:%S')                        ║${NC}"
    echo -e "${CYAN}${BOLD}╚══════════════════════════════════════════════════════════════════╝${NC}"
    echo ""
    
    # Estado del Servicio
    echo -e "${BOLD}🔍 ESTADO DEL SERVICIO${NC}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    if systemctl is-active --quiet megabase-frontend; then
        uptime=$(systemctl show --property=ActiveEnterTimestamp --value megabase-frontend 2>/dev/null | awk '{print $2, $3}' || echo "N/A")
        echo -e "   Estado: ${GREEN}✅ ACTIVO${NC}"
        echo -e "   Inicio: ${uptime}"
        
        # PID y memoria
        pid=$(systemctl show --property MainPID --value megabase-frontend)
        if [ "$pid" != "0" ] && [ ! -z "$pid" ]; then
            process_uptime=$(ps -o etime= -p $pid 2>/dev/null | tr -d ' ' || echo "N/A")
            echo -e "   PID: $pid | Runtime: $process_uptime"
        fi
    else
        echo -e "   Estado: ${RED}❌ INACTIVO${NC}"
        echo -e "   Última falla: $(systemctl show --property=StatusText --value megabase-frontend 2>/dev/null || echo 'N/A')"
    fi
    
    # Autostart
    if systemctl is-enabled --quiet megabase-frontend; then
        echo -e "   Autostart: ${GREEN}✅ Habilitado${NC}"
    else
        echo -e "   Autostart: ${YELLOW}⚠️ Deshabilitado${NC}"
    fi
    
    echo ""
    
    # Conectividad
    echo -e "${BOLD}🌐 CONECTIVIDAD${NC}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    # Test local
    start_time=$(date +%s%3N)
    if curl -s -m 5 http://localhost:4001 > /dev/null 2>&1; then
        end_time=$(date +%s%3N)
        response_time=$((end_time - start_time))
        
        if [ $response_time -gt 3000 ]; then
            echo -e "   Local: ${YELLOW}⚠️ LENTO (${response_time}ms)${NC}"
        else
            echo -e "   Local: ${GREEN}✅ OK (${response_time}ms)${NC}"
        fi
    else
        echo -e "   Local: ${RED}❌ NO RESPONDE${NC}"
    fi
    
    # Test externo
    start_time=$(date +%s%3N)
    if curl -s -m 10 http://190.12.52.199:4001 > /dev/null 2>&1; then
        end_time=$(date +%s%3N)
        response_time=$((end_time - start_time))
        echo -e "   Externo: ${GREEN}✅ OK (${response_time}ms)${NC}"
    else
        echo -e "   Externo: ${YELLOW}⚠️ NO RESPONDE${NC}"
    fi
    
    # Puerto
    if ss -tulpn | grep ":4001" > /dev/null; then
        echo -e "   Puerto 4001: ${GREEN}✅ ABIERTO${NC}"
    else
        echo -e "   Puerto 4001: ${RED}❌ CERRADO${NC}"
    fi
    
    echo ""
    
    # Recursos del Sistema
    echo -e "${BOLD}📊 RECURSOS DEL SISTEMA${NC}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    # Procesos Next.js
    pids=$(pgrep -f "next-server" 2>/dev/null | head -5)
    if [ ! -z "$pids" ]; then
        total_cpu=0
        total_memory=0
        total_memory_mb=0
        process_count=0
        
        for pid in $pids; do
            if [ -d "/proc/$pid" ]; then
                cpu=$(ps -p $pid -o %cpu --no-headers 2>/dev/null | tr -d ' ')
                memory=$(ps -p $pid -o %mem --no-headers 2>/dev/null | tr -d ' ')
                memory_kb=$(ps -p $pid -o rss --no-headers 2>/dev/null | tr -d ' ')
                
                if [ ! -z "$cpu" ] && [ ! -z "$memory" ]; then
                    total_cpu=$(echo "$total_cpu + $cpu" | bc -l 2>/dev/null || echo "$total_cpu")
                    total_memory=$(echo "$total_memory + $memory" | bc -l 2>/dev/null || echo "$total_memory")
                    total_memory_mb=$((total_memory_mb + memory_kb/1024))
                    process_count=$((process_count + 1))
                fi
            fi
        done
        
        if [ $process_count -gt 0 ]; then
            cpu_int=${total_cpu%.*}
            memory_int=${total_memory%.*}
            
            # CPU
            if [ ! -z "$cpu_int" ] && [ "$cpu_int" -gt 80 ]; then
                echo -e "   CPU: ${RED}⚠️ ${cpu_int}%${NC} (${process_count} procesos)"
            elif [ ! -z "$cpu_int" ] && [ "$cpu_int" -gt 50 ]; then
                echo -e "   CPU: ${YELLOW}⚠️ ${cpu_int}%${NC} (${process_count} procesos)"
            else
                echo -e "   CPU: ${GREEN}✅ ${cpu_int}%${NC} (${process_count} procesos)"
            fi
            
            # Memoria
            if [ ! -z "$memory_int" ] && [ "$memory_int" -gt 80 ]; then
                echo -e "   Memoria: ${RED}⚠️ ${memory_int}%${NC} (${total_memory_mb}MB)"
            elif [ ! -z "$memory_int" ] && [ "$memory_int" -gt 60 ]; then
                echo -e "   Memoria: ${YELLOW}⚠️ ${memory_int}%${NC} (${total_memory_mb}MB)"
            else
                echo -e "   Memoria: ${GREEN}✅ ${memory_int}%${NC} (${total_memory_mb}MB)"
            fi
        else
            echo -e "   Estado: ${YELLOW}⚠️ No se encontraron procesos Next.js${NC}"
        fi
    else
        echo -e "   Estado: ${RED}❌ No se encontraron procesos Next.js${NC}"
    fi
    
    # Espacio en disco
    disk_usage=$(df /opt/megabase | awk 'NR==2 {print $5}' | sed 's/%//')
    disk_available=$(df -h /opt/megabase | awk 'NR==2 {print $4}')
    
    if [ "$disk_usage" -gt 90 ]; then
        echo -e "   Disco: ${RED}❌ ${disk_usage}%${NC} usado (${disk_available} libre)"
    elif [ "$disk_usage" -gt 80 ]; then
        echo -e "   Disco: ${YELLOW}⚠️ ${disk_usage}%${NC} usado (${disk_available} libre)"
    else
        echo -e "   Disco: ${GREEN}✅ ${disk_usage}%${NC} usado (${disk_available} libre)"
    fi
    
    echo ""
    
    # Health Check de Páginas
    echo -e "${BOLD}🏥 HEALTH CHECK${NC}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    pages=("" "/dashboard" "/citizens" "/companies")
    success_count=0
    
    for page in "${pages[@]}"; do
        url="http://localhost:4001$page"
        status=$(curl -s -o /dev/null -w "%{http_code}" -m 3 "$url" 2>/dev/null || echo "000")
        
        if [ "$status" = "200" ]; then
            echo -e "   ${page:-'/'}": "${GREEN}✅ OK${NC}"
            success_count=$((success_count + 1))
        elif [ "$status" = "401" ] || [ "$status" = "403" ]; then
            echo -e "   ${page:-'/'}": "${YELLOW}🔒 Auth${NC}"
            success_count=$((success_count + 1))
        else
            echo -e "   ${page:-'/'}": "${RED}❌ HTTP $status${NC}"
        fi
    done
    
    echo -e "   Éxito: ${success_count}/${#pages[@]} páginas"
    
    echo ""
    
    # Logs Recientes
    echo -e "${BOLD}📋 LOGS RECIENTES${NC}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    error_count=$(journalctl -u megabase-frontend -n 50 --no-pager --since "1 hour ago" 2>/dev/null | grep -i "error\|fatal" | wc -l)
    warning_count=$(journalctl -u megabase-frontend -n 50 --no-pager --since "1 hour ago" 2>/dev/null | grep -i "warning\|warn" | wc -l)
    
    if [ "$error_count" -gt 0 ]; then
        echo -e "   Errores (1h): ${RED}❌ $error_count${NC}"
    else
        echo -e "   Errores (1h): ${GREEN}✅ 0${NC}"
    fi
    
    if [ "$warning_count" -gt 10 ]; then
        echo -e "   Warnings (1h): ${YELLOW}⚠️ $warning_count${NC}"
    else
        echo -e "   Warnings (1h): ${GREEN}✅ $warning_count${NC}"
    fi
    
    # Últimas líneas de log (sin errores)
    echo -e "   ${BLUE}Últimas entradas:${NC}"
    journalctl -u megabase-frontend -n 2 --no-pager --output=short 2>/dev/null | sed 's/^/     /' || echo "     No disponible"
    
    echo ""
    
    # Estado General
    echo -e "${BOLD}🎯 ESTADO GENERAL${NC}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    # Determinar estado general
    overall_status="OK"
    if ! systemctl is-active --quiet megabase-frontend; then
        overall_status="CRITICAL"
    elif ! curl -s -m 5 http://localhost:4001 > /dev/null; then
        overall_status="CRITICAL"
    elif [ "$error_count" -gt 5 ] || [ "$disk_usage" -gt 90 ]; then
        overall_status="WARNING"
    elif [ "$success_count" -lt 3 ]; then
        overall_status="WARNING"
    fi
    
    case $overall_status in
        "OK")
            echo -e "   ${GREEN}${BOLD}✅ SISTEMA SALUDABLE${NC}"
            ;;
        "WARNING")
            echo -e "   ${YELLOW}${BOLD}⚠️ REQUIERE ATENCIÓN${NC}"
            ;;
        "CRITICAL")
            echo -e "   ${RED}${BOLD}❌ ESTADO CRÍTICO${NC}"
            ;;
    esac
    
    echo ""
    echo -e "${BLUE}💡 Comandos útiles:${NC}"
    echo "   sudo systemctl restart megabase-frontend"
    echo "   ./monitor.sh --continuous"
    echo "   ./emergency-rollback.sh"
    echo "   journalctl -u megabase-frontend -f"
    
    if [[ "$1" == "--refresh" ]]; then
        echo ""
        echo -e "${CYAN}🔄 Actualizando en ${REFRESH_INTERVAL}s... (Ctrl+C para salir)${NC}"
    fi
}

# Main
case "$1" in
    "--refresh")
        while true; do
            show_dashboard --refresh
            sleep $REFRESH_INTERVAL
        done
        ;;
    "--compact")
        # Versión compacta (sin logs detallados)
        show_dashboard | head -40
        ;;
    "--help"|"-h")
        echo "MegaBase Frontend Dashboard"
        echo ""
        echo "Uso: $0 [opciones]"
        echo ""
        echo "Opciones:"
        echo "  --refresh     Dashboard con auto-refresh cada ${REFRESH_INTERVAL}s"
        echo "  --compact     Versión compacta"
        echo "  --help        Mostrar esta ayuda"
        echo ""
        ;;
    *)
        show_dashboard
        ;;
esac
