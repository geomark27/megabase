#!/bin/bash

# Script de Test de Conectividad para MegaBase Frontend
# Uso: ./test-connectivity.sh

# Colores
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

log() { echo -e "${GREEN}[$(date +'%H:%M:%S')]${NC} $1"; }
error() { echo -e "${RED}[$(date +'%H:%M:%S')] ERROR:${NC} $1"; }
warn() { echo -e "${YELLOW}[$(date +'%H:%M:%S')] WARNING:${NC} $1"; }

echo "🔍 Testing MegaBase Frontend Connectivity..."
echo "============================================"

# Definir endpoints a testear
endpoints=("" "/dashboard" "/citizens" "/companies" "/users" "/settings")
base_url="http://localhost:4001"
success_count=0
total_tests=${#endpoints[@]}

for endpoint in "${endpoints[@]}"; do
    url="$base_url$endpoint"
    start_time=$(date +%s%3N)
    
    response=$(curl -s -o /dev/null -w "%{http_code}" -m 5 "$url" 2>/dev/null)
    
    end_time=$(date +%s%3N)
    response_time=$((end_time - start_time))
    
    case $response in
        "200")
            log "✅ GET $endpoint: HTTP $response (${response_time}ms)"
            success_count=$((success_count + 1))
            ;;
        "401"|"403")
            log "🔒 GET $endpoint: HTTP $response - Auth required (${response_time}ms)"
            success_count=$((success_count + 1))
            ;;
        "404")
            warn "❓ GET $endpoint: HTTP $response - Not found (${response_time}ms)"
            ;;
        "500"|"502"|"503")
            error "💥 GET $endpoint: HTTP $response - Server error (${response_time}ms)"
            ;;
        "000")
            error "🔌 GET $endpoint: Connection failed (timeout/unreachable)"
            ;;
        *)
            warn "❓ GET $endpoint: HTTP $response (${response_time}ms)"
            ;;
    esac
done

echo ""
echo "📊 Resumen de Conectividad:"
echo "   Tests exitosos: $success_count/$total_tests"
echo "   Porcentaje: $(( success_count * 100 / total_tests ))%"

# Test de conectividad externa
echo ""
echo "🌐 Testing conectividad externa..."
external_url="http://190.12.52.199:4001"
start_time=$(date +%s%3N)
external_response=$(curl -s -o /dev/null -w "%{http_code}" -m 10 "$external_url" 2>/dev/null)
end_time=$(date +%s%3N)
external_time=$((end_time - start_time))

case $external_response in
    "200"|"401"|"403")
        log "✅ Externo: HTTP $external_response (${external_time}ms)"
        ;;
    *)
        warn "⚠️ Externo: HTTP $external_response (${external_time}ms) - Verificar firewall/proxy"
        ;;
esac

# Verificar servicio
echo ""
echo "🔧 Estado del servicio:"
if systemctl is-active --quiet megabase-frontend; then
    log "✅ Servicio megabase-frontend activo"
    uptime=$(systemctl show --property=ActiveEnterTimestamp --value megabase-frontend)
    echo "   Inicio: $uptime"
else
    error "❌ Servicio megabase-frontend no activo"
fi

# Verificar puerto
echo ""
echo "🔌 Estado del puerto:"
if ss -tulpn | grep ":4001" > /dev/null; then
    log "✅ Puerto 4001 abierto"
    ss -tulpn | grep ":4001" | head -1 | awk '{print "   " $0}'
else
    error "❌ Puerto 4001 cerrado"
fi

echo ""
if [ "$success_count" -eq "$total_tests" ] && [ "$external_response" = "200" ]; then
    log "🎯 Conectividad: ✅ EXCELENTE"
elif [ "$success_count" -gt $((total_tests / 2)) ]; then
    warn "🎯 Conectividad: ⚠️ PARCIAL"
else
    error "🎯 Conectividad: ❌ CRÍTICA"
fi
