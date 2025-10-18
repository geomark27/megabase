#!/usr/bin/env bash

set -euo pipefail

# Obtener directorio del script y ubicarse allí
SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
cd "$SCRIPT_DIR"

# Definir directorio de backup
target_dir="backup"
mkdir -p "$target_dir"

# Timestamp para nombres de archivos
timestamp=$(date +"%Y%m%d_%H%M%S")

# Backup de backend
backend_src="backend"
backend_zip="$target_dir/backend_${timestamp}.zip"
zip -r "$backend_zip" "$backend_src"
echo "Backup de backend creado: $backend_zip"

# Backup de frontend excluyendo node_modules y .next
frontend_src="frontend"
frontend_zip="$target_dir/frontend_${timestamp}.zip"
zip -r "$frontend_zip" "$frontend_src" \
    -x "${frontend_src}/node_modules/*" "${frontend_src}/.next/*"
echo "Backup de frontend creado: $frontend_zip"
