#!/bin/bash

# Script de inicio para MegaBase Frontend
# Este script ejecuta directamente Next.js con node

# Configurar variables de entorno específicas
export NODE_ENV=production
export PATH="/usr/local/bin:$PATH"
export PORT=4001

# Función para detectar Node.js
detect_node() {
    # Cargar NVM si está disponible
    if [ -f "/root/.nvm/nvm.sh" ]; then
        source /root/.nvm/nvm.sh
        # Usar Node.js v20 si está disponible
        if nvm list | grep -q "v20"; then
            nvm use v20 >/dev/null 2>&1 || true
        fi
    fi
    
    # Detectar Node.js disponible
    if command -v node >/dev/null 2>&1; then
        NODE_PATH=$(which node)
    else
        echo "Error: Node.js no encontrado"
        exit 1
    fi
}

# Detectar Node.js
detect_node

# Cargar variables de entorno del archivo
if [ -f "/opt/megabase/frontend/.env.production" ]; then
    set -a
    source /opt/megabase/frontend/.env.production
    set +a
fi

# Cambiar al directorio del proyecto
cd /opt/megabase/frontend

# Verificar que Node.js está disponible
if [ ! -f "$NODE_PATH" ]; then
    echo "Error: Node.js no encontrado en $NODE_PATH"
    exit 1
fi

# Mostrar información de versiones
echo "Node.js version: $($NODE_PATH --version)"
echo "Starting MegaBase Frontend on port $PORT..."

# Ejecutar Next.js directamente
exec $NODE_PATH ./node_modules/.bin/next start --port $PORT
