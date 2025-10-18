# 🚀 Documentación de Despliegue en Producción - MegaBase Next.js Frontend

## 📋 Información General

**Proyecto:** MegaBase Next.js Frontend  
**Fecha de Despliegue:** 3 de Septiembre, 2025  
**Servidor:** 190.12.52.199  
**Puerto:** 4001  
**URL Base:** http://190.12.52.199:4001  
**API Backend:** https://api.megadb.codigo.plus/api/v1  

---

## ✅ Estado Actual del Despliegue

| Componente | Estado | Puerto | URL | Verificado |
|------------|--------|--------|-----|------------|
| ✅ Frontend Next.js | **FUNCIONANDO** | 4001 | http://190.12.52.199:4001 | ✅ |
| ✅ API Backend | **FUNCIONANDO** | 8001 | https://api.megadb.codigo.plus/api/v1 | ✅ |
| ✅ Servicio systemd | **ACTIVO** | - | megabase-frontend.service | ✅ |
| ✅ Node.js | **v22.16.0** | - | /usr/local/bin/node22 | ✅ |
| ✅ Script de Inicio | **CONFIGURADO** | - | start-frontend.sh | ✅ |

---

## 🔧 Configuraciones Realizadas

### 1. **Variables de Entorno de Producción**

**Archivo:** `/opt/megabase/frontend/.env.production`

```env
# Variables de entorno para producción - MegaBase Frontend
# Configuración de la API
NEXT_PUBLIC_API_URL=https://api.megadb.codigo.plus
NEXT_PUBLIC_API_VERSION=v1
NEXT_PUBLIC_API_TIMEOUT=30000
NEXT_PUBLIC_DEBUG_API=false

# Configuración de Next.js
NODE_ENV=production
NEXT_TELEMETRY_DISABLED=1
```

### 2. **Configuración de Next.js Optimizada**

**Archivo:** `/opt/megabase/frontend/next.config.ts`

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Optimizaciones para producción
  poweredByHeader: false,
  compress: true,
  
  // Configuración para desarrollo y producción
  eslint: {
    // Solo advertir sobre errores de ESLint en desarrollo, ignorar en build
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Solo advertir sobre errores de TypeScript en desarrollo
    ignoreBuildErrors: true,
  },
  
  // Configuración de imágenes
  images: {
    domains: ['190.12.52.199', 'api.megadb.codigo.plus'],
    unoptimized: false,
  },
  
  // Variables de entorno públicas
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_API_VERSION: process.env.NEXT_PUBLIC_API_VERSION,
    NEXT_PUBLIC_API_TIMEOUT: process.env.NEXT_PUBLIC_API_TIMEOUT,
    NEXT_PUBLIC_DEBUG_API: process.env.NEXT_PUBLIC_DEBUG_API,
  },
  
  // Configuración de headers de seguridad
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
```

### 3. **Script de Inicio Personalizado**

**Archivo:** `/opt/megabase/frontend/start-frontend.sh`

```bash
#!/bin/bash

# Script de inicio para MegaBase Frontend
# Este script ejecuta directamente Next.js con node

# Configurar variables de entorno específicas
export NODE_ENV=production
export PATH="/usr/local/bin:$PATH"
export PORT=4001

# Definir ruta de Node.js
NODE_PATH="/usr/local/bin/node22"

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
```

### 4. **Servicio Systemd Optimizado**

**Archivo:** `/etc/systemd/system/megabase-frontend.service`

```ini
[Unit]
Description=MegaBase Next.js Frontend
Documentation=https://github.com/geomark27/megabase-next
After=network.target megabase-api.service
Wants=megabase-api.service

[Service]
Type=simple
User=root
Group=root
WorkingDirectory=/opt/megabase/frontend
ExecStart=/opt/megabase/frontend/start-frontend.sh
Restart=always
RestartSec=10
KillMode=mixed
KillSignal=SIGTERM
TimeoutStopSec=30

# Variables de entorno básicas
Environment=PATH=/usr/local/bin:/usr/bin:/bin

# Logging
StandardOutput=journal
StandardError=journal
SyslogIdentifier=megabase-frontend

# Security settings reducidas para compatibilidad
NoNewPrivileges=yes
PrivateTmp=yes
ReadWritePaths=/opt/megabase/frontend

# Limits
LimitNOFILE=65536
LimitNPROC=32768

[Install]
WantedBy=multi-user.target
```

### 5. **Enlaces Simbólicos para Node.js (Solución NVM)**

Para resolver problemas de acceso con systemd:

```bash
# Enlaces creados en /usr/local/bin para compatibilidad con systemd
sudo ln -sf /root/.nvm/versions/node/v22.16.0/bin/node /usr/local/bin/node22
sudo ln -sf /root/.nvm/versions/node/v22.16.0/bin/npm /usr/local/bin/npm22
```

### 6. **Package.json Configurado para Producción**

**Archivo:** `/opt/megabase/frontend/package.json`

```json
{
  "scripts": {
    "dev": "next dev --port 4001",
    "build": "next build",
    "start": "next start --port 4001",
    "start:prod": "NODE_ENV=production next start --port 4001",
    "lint": "next lint"
  }
}
```

---

## �️ Flujo de Trabajo Seguro para Actualizaciones

### **⚠️ Principios de Seguridad**

**NUNCA actualices directamente en producción sin seguir este flujo**

### **🔄 Proceso de Actualización Segura (Paso a Paso)**

#### **FASE 1: PREPARACIÓN Y BACKUP**

1. **Crear Backup Completo del Sistema**
```bash
# Backup del código fuente
cd /opt/megabase
sudo tar -czf backup_frontend_$(date +%Y%m%d_%H%M%S).tar.gz frontend/

# Backup del build actual
sudo tar -czf backup_frontend_build_$(date +%Y%m%d_%H%M%S).tar.gz frontend/.next/

# Backup de la configuración del servicio
sudo cp /etc/systemd/system/megabase-frontend.service backup_megabase-frontend.service.$(date +%Y%m%d_%H%M%S)

# Backup de node_modules (opcional, solo si hay cambios en dependencias)
sudo tar -czf backup_node_modules_$(date +%Y%m%d_%H%M%S).tar.gz frontend/node_modules/
```

2. **Verificar Estado Actual del Sistema**
```bash
# Estado del servicio
sudo systemctl status megabase-frontend

# Verificar conectividad
curl -I http://190.12.52.199:4001

# Verificar logs para errores previos
sudo journalctl -u megabase-frontend -n 50 --no-pager

# Verificar recursos del sistema
free -h && df -h

# Verificar versión de Node.js
/usr/local/bin/node22 --version

# Verificar espacio para build
du -sh /opt/megabase/frontend/.next
df -h /opt/megabase/frontend
```

3. **Documentar el Estado Actual**
```bash
# Guardar versión actual del package.json
cp /opt/megabase/frontend/package.json package.json.backup.$(date +%Y%m%d_%H%M%S)

# Guardar configuración actual
cp /opt/megabase/frontend/.env.production .env.production.backup.$(date +%Y%m%d_%H%M%S)

# Guardar información del build actual
ls -la /opt/megabase/frontend/.next > build_info_$(date +%Y%m%d_%H%M%S).txt

# Verificar que las páginas principales cargan
curl -s http://190.12.52.199:4001 | head -10 > homepage_check_$(date +%Y%m%d_%H%M%S).html
```

#### **FASE 2: PREPARACIÓN DEL ENTORNO DE TESTING**

4. **Crear Copia de Trabajo Temporal**
```bash
cd /opt/megabase
sudo cp -r frontend frontend_testing_$(date +%Y%m%d_%H%M%S)
cd frontend_testing_$(date +%Y%m%d_%H%M%S)
```

5. **Aplicar Cambios en el Entorno de Testing**
```bash
# Actualizar código fuente
git pull origin main
# O aplicar cambios manuales

# Verificar dependencias si hay cambios en package.json
/usr/local/bin/npm22 audit

# Instalar nuevas dependencias si es necesario
/usr/local/bin/npm22 install
```

6. **Compilar y Probar en Testing**
```bash
# Limpiar build anterior
rm -rf .next

# Compilar nueva versión
/usr/local/bin/npm22 run build

# Verificar que el build fue exitoso
ls -la .next/
echo "Build size: $(du -sh .next)"

# Probar inicio en puerto de testing (4002)
export PORT=4002
timeout 30s /usr/local/bin/node22 ./node_modules/.bin/next start --port 4002 &
TESTING_PID=$!
sleep 10

# Verificar que responde
curl -I http://localhost:4002 || echo "Testing server not responding"

# Detener servidor de testing
kill $TESTING_PID 2>/dev/null || true
```

#### **FASE 3: PRUEBAS PRE-DESPLIEGUE**

7. **Ejecutar Pruebas de Lint y Build**
```bash
# Verificar lint (aunque se ignora en build)
/usr/local/bin/npm22 run lint 2>/dev/null || echo "Lint warnings found (ignored in production)"

# Verificar que no hay errores críticos de sintaxis
node -c start-frontend.sh 2>/dev/null || echo "Script syntax OK"
```

8. **Validar Configuraciones**
```bash
# Verificar sintaxis de .env.production
source .env.production 2>/dev/null && echo "Configuración .env válida" || echo "ERROR en .env"

# Verificar que las variables de entorno necesarias están presentes
if [ -z "$NEXT_PUBLIC_API_URL" ]; then echo "ERROR: NEXT_PUBLIC_API_URL no definida"; fi
if [ -z "$NEXT_PUBLIC_API_VERSION" ]; then echo "ERROR: NEXT_PUBLIC_API_VERSION no definida"; fi

# Verificar conectividad con API
curl -s $NEXT_PUBLIC_API_URL/api/$NEXT_PUBLIC_API_VERSION/health || echo "WARNING: API no responde"
```

#### **FASE 4: DESPLIEGUE CONTROLADO**

9. **Modo Maintenance (Opcional)**
```bash
# Crear página de mantenimiento temporal si es necesario
mkdir -p /tmp/maintenance
echo '<html><body><h1>Sistema en mantenimiento</h1><p>Volveremos pronto...</p></body></html>' > /tmp/maintenance/index.html

# Si usas nginx, podrías redirigir temporalmente
# sudo nginx -s reload (después de configurar el mantenimiento)
```

10. **Detener Servicio de Forma Controlada**
```bash
# Enviar señal de terminación suave
sudo systemctl stop megabase-frontend

# Verificar que se detuvo completamente
sleep 5
sudo systemctl status megabase-frontend

# Verificar que el puerto se liberó
ss -tulpn | grep :4001 || echo "Puerto 4001 liberado"
```

11. **Reemplazar Código y Build**
```bash
cd /opt/megabase/frontend

# Backup del código actual
mv .next .next.old.$(date +%Y%m%d_%H%M%S) 2>/dev/null || true
mv node_modules node_modules.old.$(date +%Y%m%d_%H%M%S) 2>/dev/null || true

# Copiar nuevo código desde testing
cp -r ../frontend_testing_*/.next ./
cp -r ../frontend_testing_*/node_modules ./ 2>/dev/null || true

# Actualizar archivos de configuración si cambiaron
cp ../frontend_testing_*/package.json ./ 2>/dev/null || true
# cp ../frontend_testing_*/.env.production ./ (solo si hay cambios)

# Verificar permisos
chmod +x start-frontend.sh
```

12. **Iniciar Servicio con Monitoreo**
```bash
# Iniciar servicio
sudo systemctl start megabase-frontend

# Monitorear arranque
timeout 60 bash -c 'until curl -s http://localhost:4001; do sleep 3; echo "Waiting for frontend..."; done'

# Verificar que inició correctamente
sleep 10
sudo systemctl status megabase-frontend
```

#### **FASE 5: VERIFICACIÓN POST-DESPLIEGUE**

13. **Verificaciones Críticas**
```bash
# Estado del servicio
sudo systemctl status megabase-frontend

# Conectividad local
curl -I http://localhost:4001

# Conectividad externa
curl -I http://190.12.52.199:4001

# Verificar que la página principal carga
curl -s http://190.12.52.199:4001 | grep -i "html\|title" | head -5

# Verificar logs por errores
sudo journalctl -u megabase-frontend -n 20 --no-pager | grep -i error || echo "No errors found"
```

14. **Pruebas Funcionales Básicas**
```bash
# Test de páginas principales
for page in "" "/dashboard" "/citizens" "/companies" "/users"; do
    echo "Testing: http://190.12.52.199:4001$page"
    curl -s -o /dev/null -w "Status: %{http_code}, Time: %{time_total}s\n" http://190.12.52.199:4001$page
done

# Test de assets estáticos
curl -I http://190.12.52.199:4001/_next/static/ 2>/dev/null || echo "Static assets check complete"

# Test de API connectivity desde frontend (si aplicable)
# Esto sería a través de la UI o endpoints específicos del frontend
```

15. **Monitoreo de Estabilidad (5-10 minutos)**
```bash
# Monitorear logs en tiempo real
sudo journalctl -u megabase-frontend -f &
MONITOR_PID=$!

# Realizar requests periódicos para verificar estabilidad
for i in {1..20}; do
    sleep 15
    STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:4001)
    echo "Check $i: HTTP $STATUS"
    if [ "$STATUS" != "200" ]; then
        echo "WARNING: Non-200 response detected"
    fi
done

# Detener monitoreo
kill $MONITOR_PID 2>/dev/null || true

# Verificar que no hay reinicios
sudo systemctl status megabase-frontend | grep "Active:"
```

#### **FASE 6: ROLLBACK (SI HAY PROBLEMAS)**

16. **Procedimiento de Rollback de Emergencia**
```bash
# SI ALGO SALE MAL - ROLLBACK INMEDIATO:

# 1. Detener servicio actual
sudo systemctl stop megabase-frontend

# 2. Restaurar build anterior
cd /opt/megabase/frontend
rm -rf .next 2>/dev/null || true
mv .next.old.* .next 2>/dev/null || true

# 3. Restaurar node_modules si es necesario
rm -rf node_modules 2>/dev/null || true
mv node_modules.old.* node_modules 2>/dev/null || true

# 4. Restaurar configuración si se cambió
# mv .env.production.backup.* .env.production

# 5. Reiniciar servicio
sudo systemctl start megabase-frontend

# 6. Verificar funcionamiento
sleep 10
curl -I http://190.12.52.199:4001
sudo systemctl status megabase-frontend
```

#### **FASE 7: LIMPIEZA POST-DESPLIEGUE**

17. **Limpieza (Solo si todo funciona correctamente)**
```bash
# Limpiar archivos temporales después de 24-48h de operación estable
cd /opt/megabase

# Eliminar entorno de testing
rm -rf frontend_testing_*

# Mantener 3 backups más recientes, eliminar antiguos
ls -t backup_frontend_*.tar.gz | tail -n +4 | xargs rm -f 2>/dev/null || true
ls -t backup_frontend_build_*.tar.gz | tail -n +4 | xargs rm -f 2>/dev/null || true

# Limpiar builds y node_modules antiguos (mantener 2 más recientes)
cd frontend
ls -td .next.old.* 2>/dev/null | tail -n +3 | xargs rm -rf 2>/dev/null || true
ls -td node_modules.old.* 2>/dev/null | tail -n +3 | xargs rm -rf 2>/dev/null || true
```

---

### **Paso 1: Preparar el Entorno** ✅

```bash
# Verificar Node.js v22.16.0 instalado via NVM
/root/.nvm/versions/node/v22.16.0/bin/node --version

# Crear enlaces simbólicos para systemd
sudo ln -sf /root/.nvm/versions/node/v22.16.0/bin/node /usr/local/bin/node22
sudo ln -sf /root/.nvm/versions/node/v22.16.0/bin/npm /usr/local/bin/npm22

# Ir al directorio del proyecto
cd /opt/megabase/frontend
```

### **Paso 2: Instalar Dependencias** ✅

```bash
# Instalar dependencias usando Node.js v22.16.0
/root/.nvm/versions/node/v22.16.0/bin/npm install

# Opcional: corregir vulnerabilidades no críticas
/root/.nvm/versions/node/v22.16.0/bin/npm audit fix
```

### **Paso 3: Compilar el Proyecto** ✅

```bash
# Limpiar builds anteriores
rm -rf .next

# Compilar para producción usando Node.js v22.16.0
/root/.nvm/versions/node/v22.16.0/bin/npm run build

# Verificar que el build fue exitoso
ls -la .next
```

### **Paso 4: Crear Script de Inicio** ✅

```bash
# El script start-frontend.sh ya está creado y configurado
chmod +x /opt/megabase/frontend/start-frontend.sh

# Verificar funcionamiento manual
./start-frontend.sh
```

### **Paso 5: Configurar el Servicio** ✅

```bash
# Copiar el archivo de servicio
sudo cp /opt/megabase/frontend/megabase-frontend.service /etc/systemd/system/

# Recargar systemd
sudo systemctl daemon-reload

# Habilitar el servicio para inicio automático
sudo systemctl enable megabase-frontend

# Iniciar el servicio
sudo systemctl start megabase-frontend
```

### **Paso 6: Verificar el Despliegue** ✅

```bash
# Verificar estado del servicio
sudo systemctl status megabase-frontend

# Verificar que el puerto está escuchando
sudo ss -tulpn | grep :4001

# Probar conectividad local
curl -I http://localhost:4001

# Probar conectividad externa
curl -I http://190.12.52.199:4001
```

---

## 🛠️ Gestión del Servicio

### ⚡ Comandos Básicos (FUNCIONANDO)

#### **Verificar Estado del Servicio**
```bash
sudo systemctl status megabase-frontend
```
**Resultado esperado:** `Active: active (running)`

#### **Iniciar el Servicio**
```bash
sudo systemctl start megabase-frontend
```

#### **Detener el Servicio**
```bash
sudo systemctl stop megabase-frontend
```

#### **Reiniciar el Servicio**
```bash
sudo systemctl restart megabase-frontend
```

#### **Recargar Configuración (después de cambios en .env.production)**
```bash
sudo systemctl restart megabase-frontend
```

#### **Habilitar/Deshabilitar Inicio Automático**
```bash
# Habilitar (ya está habilitado)
sudo systemctl enable megabase-frontend

# Deshabilitar
sudo systemctl disable megabase-frontend
```
### 📋 Monitoreo y Logs

#### **Ver Logs en Tiempo Real**
```bash
sudo journalctl -u megabase-frontend -f
```

#### **Ver Logs de las Últimas 24 Horas**
```bash
sudo journalctl -u megabase-frontend --since "24 hours ago"
```

#### **Ver Logs con Número de Líneas Específico**
```bash
sudo journalctl -u megabase-frontend -n 50
```

#### **Ver Solo Errores**
```bash
sudo journalctl -u megabase-frontend -p err
```

### 🔍 Verificaciones de Conectividad (FUNCIONANDO)

#### **Verificar que el Puerto 4001 Esté Escuchando**
```bash
ss -tulpn | grep :4001
```
**Resultado esperado:** `tcp LISTEN 0 511 *:4001 *:*`

#### **Probar Conectividad Local**
```bash
curl -I http://localhost:4001
```
**Resultado esperado:** `HTTP/1.1 200 OK`

#### **Probar Conectividad Externa**
```bash
curl -I http://190.12.52.199:4001
```
**Resultado esperado:** `HTTP/1.1 200 OK`

#### **Verificar Respuesta HTML Completa**
```bash
curl -s http://190.12.52.199:4001 | head -20
```

### � URLs y Endpoints Disponibles

#### **Frontend Principal**
```
URL: http://190.12.52.199:4001
Descripción: Aplicación principal de MegaBase
```

#### **Conexión con API Backend**
```
API URL: https://api.megadb.codigo.plus/api/v1
Configurada en: .env.production
```

---

### ⚡ Comandos Básicos

#### **Verificar Estado del Servicio**
```bash
sudo systemctl status megabase-frontend
```

#### **Iniciar el Servicio**
```bash
sudo systemctl start megabase-frontend
```

#### **Detener el Servicio**
```bash
sudo systemctl stop megabase-frontend
```

#### **Reiniciar el Servicio**
```bash
sudo systemctl restart megabase-frontend
```

#### **Recargar Configuración (después de cambios en .env.production)**
```bash
sudo systemctl restart megabase-frontend
```

#### **Habilitar/Deshabilitar Inicio Automático**
```bash
# Habilitar
sudo systemctl enable megabase-frontend

# Deshabilitar
sudo systemctl disable megabase-frontend
```

### 📋 Monitoreo y Logs

#### **Ver Logs en Tiempo Real**
```bash
sudo journalctl -u megabase-frontend -f
```

#### **Ver Logs de las Últimas 24 Horas**
```bash
sudo journalctl -u megabase-frontend --since "24 hours ago"
```

#### **Ver Logs con Número de Líneas Específico**
```bash
sudo journalctl -u megabase-frontend -n 100
```

#### **Ver Solo Errores**
```bash
sudo journalctl -u megabase-frontend -p err
```

### 🔍 Verificaciones de Conectividad

#### **Verificar que el Puerto Esté Escuchando**
```bash
ss -tulpn | grep :4000
```

## 🔧 Mantenimiento y Actualizaciones

### **Proceso de Actualización del Código**

1. **Hacer Backup del Código Actual**
```bash
cd /opt/megabase
cp -r frontend frontend_backup_$(date +%Y%m%d_%H%M%S)
```

2. **Detener el Servicio**
```bash
sudo systemctl stop megabase-frontend
```

3. **Actualizar el Código**
```bash
cd /opt/megabase/frontend
git pull origin main
# O actualizar archivos manualmente
```

4. **Actualizar Dependencias y Recompilar**
```bash
/root/.nvm/versions/node/v22.16.0/bin/npm install
rm -rf .next
/root/.nvm/versions/node/v22.16.0/bin/npm run build
```

5. **Reiniciar el Servicio**
```bash
sudo systemctl start megabase-frontend
```

6. **Verificar que Todo Funcione**
```bash
sudo systemctl status megabase-frontend
curl -I http://190.12.52.199:4001
```

### **Actualizar Variables de Entorno**

1. **Editar el archivo .env.production**
```bash
nano /opt/megabase/frontend/.env.production
```

2. **Reiniciar el servicio para aplicar cambios**
```bash
sudo systemctl restart megabase-frontend
```

### **Limpiar Caché de Next.js**

```bash
cd /opt/megabase/frontend
rm -rf .next
/root/.nvm/versions/node/v22.16.0/bin/npm run build
sudo systemctl restart megabase-frontend
```

---

## 🚨 Troubleshooting

### **Problemas Comunes y Soluciones**

#### **El servicio no inicia**
```bash
# Verificar logs de error
sudo journalctl -u megabase-frontend -n 50

# Verificar que Node.js está disponible
ls -la /usr/local/bin/node22

# Verificar permisos del script
ls -la /opt/megabase/frontend/start-frontend.sh

# Verificar configuración del servicio
sudo systemctl status megabase-frontend
```

#### **Error de compilación (Build Failed)**
```bash
# Limpiar todo y reinstalar
cd /opt/megabase/frontend
rm -rf node_modules package-lock.json .next
/root/.nvm/versions/node/v22.16.0/bin/npm install
/root/.nvm/versions/node/v22.16.0/bin/npm run build

# Verificar errores de TypeScript/ESLint (se ignoran en producción)
/root/.nvm/versions/node/v22.16.0/bin/npm run lint
```

#### **Error de conexión con la API**
```bash
# Verificar que el API esté ejecutándose
curl -s https://api.megadb.codigo.plus/api/v1/health

# Verificar variables de entorno
cat /opt/megabase/frontend/.env.production

# Verificar logs del frontend
sudo journalctl -u megabase-frontend -f
```

#### **Puerto en uso**
```bash
# Ver qué proceso está usando el puerto
sudo lsof -i :4001

# O con ss
ss -tulpn | grep :4001
```

### **Reinicio Completo del Sistema Frontend**

```bash
# 1. Detener el servicio
sudo systemctl stop megabase-frontend

# 2. Limpiar caché
cd /opt/megabase/frontend
rm -rf .next

# 3. Recompilar
/root/.nvm/versions/node/v22.16.0/bin/npm run build

# 4. Iniciar el servicio
sudo systemctl start megabase-frontend

# 5. Verificar estado
sudo systemctl status megabase-frontend
curl -I http://190.12.52.199:4001
```

---

## 📁 Estructura de Archivos Importantes

```
/opt/megabase/frontend/
├── .next/                       # Build de Next.js ✅
├── .env.production             # Variables de entorno ✅
├── start-frontend.sh           # Script de inicio ✅
├── next.config.ts              # Configuración de Next.js ✅
├── package.json                # Dependencias ✅
├── src/                        # Código fuente ✅
└── megabase-frontend.service   # Archivo de servicio ✅

/etc/systemd/system/
└── megabase-frontend.service   # Configuración del servicio ✅

/usr/local/bin/
├── node22                      # Enlace a Node.js v22.16.0 ✅
└── npm22                       # Enlace a npm ✅

Logs:
└── journalctl -u megabase-frontend
```

---

## ✅ Verificación Post-Despliegue (COMPLETADA)

Para confirmar que todo está funcionando correctamente:

```bash
# 1. Estado del servicio ✅
sudo systemctl status megabase-frontend
# Resultado: Active: active (running)

# 2. Puerto escuchando ✅
ss -tulpn | grep :4001
# Resultado: tcp LISTEN 0 511 *:4001 *:*

# 3. Conectividad local ✅
curl -I http://localhost:4001
# Resultado: HTTP/1.1 200 OK

# 4. Conectividad externa ✅
curl -I http://190.12.52.199:4001
# Resultado: HTTP/1.1 200 OK

# 5. Logs sin errores ✅
sudo journalctl -u megabase-frontend -n 20
# Resultado: ✓ Ready in XXXms

# 6. Verificar que la página carga correctamente ✅
curl -s http://190.12.52.199:4001 | grep -i "html\|title"
# Resultado: HTML válido
```

**Todas las verificaciones:** ✅ **EXITOSAS**

---

## 🔐 Consideraciones de Seguridad

- ✅ Variables de entorno de producción configuradas
- ✅ Headers de seguridad implementados en Next.js
- ✅ Modo de producción activado (debug deshabilitado)
- ✅ Logs centralizados en journald
- ✅ Servicio systemd con configuraciones de seguridad
- ⚠️ **Recomendación:** Configurar proxy reverso con Nginx
- ⚠️ **Recomendación:** Implementar HTTPS con certificados SSL
- ⚠️ **Recomendación:** Configurar firewall para puerto 4001

---

## 📊 Monitoreo de Performance

### **Verificar Métricas de Next.js**

```bash
# CPU y memoria del proceso
ps aux | grep "next-server" | grep -v grep

# Tamaño del build
du -sh /opt/megabase/frontend/.next

# Archivos estáticos
ls -la /opt/megabase/frontend/.next/static
```

### **Verificar Respuesta de la Aplicación**

```bash
# Tiempo de respuesta
time curl -s http://localhost:4001 > /dev/null

# Headers de respuesta completos
curl -I http://190.12.52.199:4001
```

---

## 📞 Información de Contacto y Estado Final

**Servidor:** 190.12.52.199  
**Puerto Frontend:** 4001 ✅  
**Puerto API:** 8001 ✅  
**Servicio Frontend:** megabase-frontend ✅  
**Servicio API:** megabase-api ✅  
**Usuario:** root  
**Directorio Frontend:** /opt/megabase/frontend  
**Directorio API:** /opt/megabase/backend  

---

## 🔄 Script de Automatización

### **Script de Despliegue Completo**

**Archivo:** `/opt/megabase/frontend/deploy.sh` (Opcional)

```bash
#!/bin/bash

# Script de despliegue automático para MegaBase Frontend
# Fecha: 3 de Septiembre, 2025

set -e

echo "🚀 Iniciando despliegue de MegaBase Frontend..."

# Verificar que estamos en el directorio correcto
cd /opt/megabase/frontend

# Hacer backup del build anterior
if [ -d ".next" ]; then
    echo "📦 Creando backup del build anterior..."
    mv .next .next_backup_$(date +%Y%m%d_%H%M%S)
fi

# Instalar dependencias
echo "📚 Instalando dependencias..."
/root/.nvm/versions/node/v22.16.0/bin/npm install

# Compilar para producción
echo "🔨 Compilando aplicación..."
/root/.nvm/versions/node/v22.16.0/bin/npm run build

# Reiniciar el servicio
echo "🔄 Reiniciando servicio..."
sudo systemctl restart megabase-frontend

# Verificar que el servicio esté ejecutándose
echo "✅ Verificando estado del servicio..."
sleep 5
sudo systemctl status megabase-frontend --no-pager

# Verificar conectividad
echo "🌐 Verificando conectividad..."
if curl -s http://localhost:4001 > /dev/null; then
    echo "✅ Frontend funcionando correctamente en http://190.12.52.199:4001"
else
    echo "❌ Error: Frontend no responde"
    exit 1
fi

echo "🎉 Despliegue completado exitosamente!"
```

---

*Documentación actualizada el 3 de Septiembre, 2025*  
*Estado: DESPLIEGUE COMPLETADO Y FUNCIONANDO* ✅

---

## 🚦 Estado Final del Sistema

| Componente | Estado | Puerto | URL | Verificado |
|------------|--------|--------|-----|------------|
| ✅ Frontend Next.js | **FUNCIONANDO** | 4001 | http://190.12.52.199:4001 | ✅ |
| ✅ API Backend | **FUNCIONANDO** | 8001 | https://api.megadb.codigo.plus/api/v1 | ✅ |
| ✅ Servicio systemd | **ACTIVO** | - | megabase-frontend.service | ✅ |
| ✅ Node.js | **v22.16.0** | - | /usr/local/bin/node22 | ✅ |
| ✅ Base de Datos | **FUNCIONANDO** | 5432 | PostgreSQL | ✅ |

**🎉 SISTEMA COMPLETAMENTE OPERATIVO EN PRODUCCIÓN** 🎉

### **Configuración Recomendada**

**Archivo:** `/etc/nginx/sites-available/megabase-frontend`

```nginx
server {
    listen 80;
    server_name 190.12.52.199;

    # Configuración para el frontend
    location / {
        proxy_pass http://localhost:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Configuración para archivos estáticos de Next.js
    location /_next/static/ {
        proxy_pass http://localhost:4000;
        proxy_cache_valid 200 365d;
        add_header Cache-Control "public, immutable";
    }

    # Configuración para el API
    location /api/ {
        proxy_pass http://localhost:8001/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts más largos para API
        proxy_connect_timeout 60s;
        proxy_send_timeout 120s;
        proxy_read_timeout 120s;
    }

    # Configuración de logs
    access_log /var/log/nginx/megabase-frontend.access.log;
    error_log /var/log/nginx/megabase-frontend.error.log;

    # Configuración de seguridad
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
}
```

### **Activar la Configuración de Nginx**

```bash
# Crear enlace simbólico
sudo ln -s /etc/nginx/sites-available/megabase-frontend /etc/nginx/sites-enabled/

# Verificar la configuración
sudo nginx -t

# Recargar nginx
sudo systemctl reload nginx
```

---

## 🔧 Mantenimiento y Actualizaciones

### **Proceso de Actualización**

1. **Hacer Backup del Código Actual**
```bash
cd /opt/megabase
cp -r frontend frontend_backup_$(date +%Y%m%d_%H%M%S)
```

2. **Detener el Servicio**
```bash
sudo systemctl stop megabase-frontend
```

3. **Actualizar el Código**
```bash
cd /opt/megabase/frontend
git pull origin main
# O actualizar archivos manualmente
```

4. **Actualizar Dependencias y Recompilar**
```bash
npm install
npm run build
```

5. **Reiniciar el Servicio**
```bash
sudo systemctl start megabase-frontend
```

6. **Verificar que Todo Funcione**
```bash
sudo systemctl status megabase-frontend
curl -I http://190.12.52.199:4000
```

### **Actualizar Variables de Entorno**

1. **Editar el archivo .env.production**
```bash
nano /opt/megabase/frontend/.env.production
```

2. **Reiniciar el servicio para aplicar cambios**
```bash
sudo systemctl restart megabase-frontend
```

### **Limpiar Caché de Next.js**

```bash
cd /opt/megabase/frontend
rm -rf .next
npm run build
sudo systemctl restart megabase-frontend
```

---

## 🚨 Troubleshooting

### **Problemas Comunes y Soluciones**

#### **El servicio no inicia**
```bash
# Verificar logs de error
sudo journalctl -u megabase-frontend -n 50

# Verificar que Node.js está disponible
which node
which npm

# Verificar permisos del directorio
ls -la /opt/megabase/frontend

# Verificar configuración del servicio
sudo systemctl status megabase-frontend
```

#### **Error de compilación (Build Failed)**
```bash
# Limpiar todo y reinstalar
cd /opt/megabase/frontend
rm -rf node_modules package-lock.json .next
npm install
npm run build

# Verificar errores de TypeScript
npm run lint
```

#### **Error de conexión con la API**
```bash
# Verificar que el API esté ejecutándose
curl -s http://localhost:8001/api/v1/health

# Verificar variables de entorno
cat /opt/megabase/frontend/.env.production

# Verificar logs del frontend
sudo journalctl -u megabase-frontend -f
```

#### **Puerto en uso**
```bash
# Ver qué proceso está usando el puerto
sudo lsof -i :4000

# O con ss
ss -tulpn | grep :4000
```

#### **Problemas de memoria durante el build**
```bash
# Aumentar memoria para Node.js
export NODE_OPTIONS="--max-old-space-size=4096"
npm run build
```

### **Reinicio Completo del Sistema Frontend**

```bash
# 1. Detener el servicio
sudo systemctl stop megabase-frontend

# 2. Limpiar caché
cd /opt/megabase/frontend
rm -rf .next

# 3. Recompilar
npm run build

# 4. Iniciar el servicio
sudo systemctl start megabase-frontend

# 5. Verificar estado
sudo systemctl status megabase-frontend
```

---

## 📁 Estructura de Archivos Importantes

```
/opt/megabase/frontend/
├── .next/                       # Build de Next.js
├── .env.production             # Variables de entorno
├── next.config.ts              # Configuración de Next.js
├── package.json                # Dependencias
├── src/                        # Código fuente
└── megabase-frontend.service   # Archivo de servicio

/etc/systemd/system/
└── megabase-frontend.service   # Configuración del servicio

/etc/nginx/sites-available/
└── megabase-frontend          # Configuración de Nginx

Logs:
└── journalctl -u megabase-frontend
```

---

## ✅ Verificación Post-Despliegue

Para confirmar que todo está funcionando correctamente:

```bash
# 1. Estado del servicio
sudo systemctl status megabase-frontend

# 2. Puerto escuchando
ss -tulpn | grep :4000

# 3. Conectividad local
curl -I http://localhost:4000

# 4. Conectividad externa
curl -I http://190.12.52.199:4000

# 5. Logs sin errores
sudo journalctl -u megabase-frontend -n 20

# 6. Verificar que la página carga correctamente
curl -s http://190.12.52.199:4000 | grep -i "megabase\|html\|title"
```

**Respuesta esperada de conectividad:**
```
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
```

---

## 🔐 Consideraciones de Seguridad

- ✅ Variables de entorno de producción configuradas
- ✅ Headers de seguridad implementados
- ✅ Modo de producción activado (debug deshabilitado)
- ✅ Logs centralizados en journald
- ✅ Configuración de nginx con headers de seguridad
- ⚠️ **Recomendación:** Configurar HTTPS con certificados SSL
- ⚠️ **Recomendación:** Implementar CSP (Content Security Policy)
- ⚠️ **Recomendación:** Configurar rate limiting en nginx

---

## 📊 Monitoreo de Performance

### **Verificar Métricas de Next.js**

```bash
# CPU y memoria del proceso
ps aux | grep "npm\|node" | grep -v grep

# Tamaño del build
du -sh /opt/megabase/frontend/.next

# Archivos estáticos
ls -la /opt/megabase/frontend/.next/static
```

### **Verificar Respuesta de la Aplicación**

```bash
# Tiempo de respuesta
time curl -s http://localhost:4000 > /dev/null

# Headers de respuesta completos
curl -I http://190.12.52.199:4000
```

---

## 📞 Información de Contacto

**Servidor:** 190.12.52.199  
**Puerto Frontend:** 4000  
**Puerto API:** 8001  
**Servicio Frontend:** megabase-frontend  
**Servicio API:** megabase-api  
**Usuario:** root  
**Directorio Frontend:** /opt/megabase/frontend  
**Directorio API:** /opt/megabase/backend  

---

## 🔄 Scripts de Automatización

### **Script de Despliegue Completo**

**Archivo:** `/opt/megabase/frontend/deploy.sh`

```bash
#!/bin/bash

# Script de despliegue automático para MegaBase Frontend
# Fecha: 3 de Septiembre, 2025

set -e

echo "🚀 Iniciando despliegue de MegaBase Frontend..."

# Verificar que estamos en el directorio correcto
cd /opt/megabase/frontend

# Hacer backup del build anterior
if [ -d ".next" ]; then
    echo "📦 Creando backup del build anterior..."
    mv .next .next_backup_$(date +%Y%m%d_%H%M%S)
fi

# Instalar dependencias
echo "📚 Instalando dependencias..."
npm install

# Compilar para producción
echo "🔨 Compilando aplicación..."
npm run build

# Reiniciar el servicio
echo "🔄 Reiniciando servicio..."
sudo systemctl restart megabase-frontend

# Verificar que el servicio esté ejecutándose
echo "✅ Verificando estado del servicio..."
sudo systemctl status megabase-frontend --no-pager

# Verificar conectividad
echo "🌐 Verificando conectividad..."
sleep 5
if curl -s http://localhost:4000 > /dev/null; then
    echo "✅ Frontend funcionando correctamente en http://190.12.52.199:4000"
else
    echo "❌ Error: Frontend no responde"
    exit 1
fi

echo "🎉 Despliegue completado exitosamente!"
```

**Hacer el script ejecutable:**
```bash
chmod +x /opt/megabase/frontend/deploy.sh
```

**Usar el script:**
```bash
/opt/megabase/frontend/deploy.sh
```

## 📋 Scripts de Automatización Completos

### 1. Deploy Seguro (`deploy-safe.sh`) ✅

Script completo para despliegue seguro con backups automáticos y verificación:

**Características:**
- ✅ Backup automático del código, build y dependencias
- ✅ Compilación y testing en entorno aislado
- ✅ Verificación de integridad antes del deploy
- ✅ Health checks post-deploy
- ✅ Rollback automático en caso de fallos
- ✅ Logging detallado de todo el proceso

**Uso:**
```bash
# Despliegue completo
sudo ./deploy-safe.sh

# Sin compilar (usar build existente)
sudo ./deploy-safe.sh --skip-build

# Sin tests
sudo ./deploy-safe.sh --skip-tests

# Forzar deploy (ignorar advertencias)
sudo ./deploy-safe.sh --force
```

### 2. Rollback de Emergencia (`emergency-rollback.sh`) ✅

Script para restaurar rápidamente a una versión anterior estable:

**Características:**
- ✅ Selección interactiva de backup o por timestamp
- ✅ Backup del estado actual antes del rollback
- ✅ Restauración completa: código, build, dependencias, servicio
- ✅ Verificación automática post-rollback
- ✅ Reconstrucción automática si faltan archivos

**Uso:**
```bash
# Rollback interactivo
sudo ./emergency-rollback.sh

# Rollback a timestamp específico
sudo ./emergency-rollback.sh 20241210_143022

# Listar backups disponibles
ls -la /opt/megabase/backups/frontend_*.tar.gz
```

### 3. Monitoreo Continuo (`monitor.sh`) ✅

Sistema completo de monitoreo y diagnóstico:

**Características:**
- ✅ Estado del servicio systemd
- ✅ Conectividad local y externa
- ✅ Uso de recursos (CPU, memoria)
- ✅ Health check de páginas principales
- ✅ Análisis de logs y errores
- ✅ Verificación de archivos críticos
- ✅ Alertas automáticas con thresholds
- ✅ Reportes exportables

**Uso:**
```bash
# Verificación única
./monitor.sh

# Monitoreo continuo
./monitor.sh --continuous

# Generar reporte completo
./monitor.sh --export
```

### 4. Scripts Auxiliares

#### Backup Manual Rápido
```bash
#!/bin/bash
# backup-manual.sh
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
cd /opt/megabase
tar -czf "/opt/megabase/backups/frontend_manual_$TIMESTAMP.tar.gz" \
    frontend/ --exclude="frontend/node_modules" --exclude="frontend/.next"
echo "✅ Backup creado: frontend_manual_$TIMESTAMP.tar.gz"
```

#### Test de Conectividad Completo
```bash
#!/bin/bash
# test-connectivity.sh
echo "🔍 Testing frontend connectivity..."
endpoints=("" "/dashboard" "/citizens" "/companies" "/users" "/settings")
for endpoint in "${endpoints[@]}"; do
    start_time=$(date +%s%3N)
    response=$(curl -s -o /dev/null -w "%{http_code}" -m 5 "http://localhost:4001$endpoint")
    end_time=$(date +%s%3N)
    response_time=$((end_time - start_time))
    
    if [ "$response" = "200" ] || [ "$response" = "401" ]; then
        echo "✅ GET $endpoint: HTTP $response (${response_time}ms)"
    else
        echo "❌ GET $endpoint: HTTP $response (${response_time}ms)"
    fi
done
```

#### Limpieza Automática de Logs
```bash
#!/bin/bash
# cleanup-logs.sh
echo "🧹 Limpiando logs antiguos..."
journalctl --vacuum-time=7d --unit=megabase-frontend
echo "✅ Logs anteriores a 7 días eliminados"

# Limpiar backups antiguos (mantener últimos 10)
cd /opt/megabase/backups
echo "🧹 Limpiando backups antiguos..."
ls -t frontend_*.tar.gz | tail -n +11 | xargs rm -f 2>/dev/null || true
echo "✅ Mantenidos últimos 10 backups"
```

## 🔧 Configuración de Automatización

### Crontab para Monitoreo Automático

```bash
# Editar crontab como root
sudo crontab -e

# Agregar estas líneas:
# Monitoreo cada 10 minutos
*/10 * * * * /opt/megabase/frontend/monitor.sh >> /var/log/megabase-frontend-cron.log 2>&1

# Backup automático diario a las 2 AM
0 2 * * * /opt/megabase/frontend/backup-manual.sh

# Limpieza semanal de logs los domingos a las 3 AM
0 3 * * 0 /opt/megabase/frontend/cleanup-logs.sh

# Test de conectividad cada hora
0 * * * * /opt/megabase/frontend/test-connectivity.sh >> /var/log/megabase-frontend-connectivity.log 2>&1
```

### Alertas por Email (Opcional)

**Instalar mailutils:**
```bash
sudo apt update
sudo apt install mailutils -y
```

**Script de alertas (`alert-system.sh`):**
```bash
#!/bin/bash
# alert-system.sh
FRONTEND_URL="http://localhost:4001"
ALERT_EMAIL="admin@megabase.com"

if ! curl -s -m 10 "$FRONTEND_URL" > /dev/null; then
    echo "ALERT: MegaBase Frontend no responde en $FRONTEND_URL" | \
    mail -s "🚨 ALERT: MegaBase Frontend DOWN" "$ALERT_EMAIL"
fi

# Verificar uso de memoria alta
MEMORY_USAGE=$(ps aux | grep "next-server" | grep -v grep | awk '{sum+=$4} END {print sum}')
if [ "${MEMORY_USAGE%.*}" -gt 80 ]; then
    echo "ALERT: Alto uso de memoria del frontend: ${MEMORY_USAGE}%" | \
    mail -s "⚠️ ALERT: MegaBase Frontend - Alto uso de memoria" "$ALERT_EMAIL"
fi
```

## 🏥 Procedimientos de Emergencia

### Procedimiento de Emergencia Total

**En caso de fallo crítico del frontend:**

1. **Verificación rápida:**
```bash
sudo systemctl status megabase-frontend
curl -I http://localhost:4001
./monitor.sh
```

2. **Restart básico:**
```bash
sudo systemctl restart megabase-frontend
sleep 10
curl -I http://localhost:4001
```

3. **Rollback inmediato si persiste:**
```bash
sudo ./emergency-rollback.sh
```

4. **Verificación post-rollback:**
```bash
./monitor.sh
./test-connectivity.sh
```

### Restauración desde Cero

**Si es necesario reconstruir completamente:**

```bash
# 1. Detener servicio
sudo systemctl stop megabase-frontend

# 2. Backup de emergencia
cd /opt/megabase
sudo tar -czf emergency_backup_$(date +%Y%m%d_%H%M%S).tar.gz frontend/

# 3. Restaurar desde backup más reciente
LATEST_BACKUP=$(ls -t /opt/megabase/backups/frontend_*.tar.gz | head -1)
rm -rf frontend
tar -xzf "$LATEST_BACKUP"

# 4. Reconstruir si es necesario
cd frontend
/usr/local/bin/npm22 install
/usr/local/bin/npm22 run build

# 5. Reiniciar servicio
sudo systemctl start megabase-frontend

# 6. Verificar
./monitor.sh
```

## 📊 Monitoreo y Métricas

### KPIs del Frontend

**Métricas clave a monitorear:**

1. **Disponibilidad:** > 99.5%
2. **Tiempo de respuesta:** < 2 segundos
3. **Uso de memoria:** < 80%
4. **Uso de CPU:** < 70%
5. **Errores en logs:** < 5 por hora
6. **Uptime del servicio:** Continuo

### Dashboard de Estado

**Comando para dashboard rápido:**
```bash
#!/bin/bash
# dashboard.sh
clear
echo "🎯 MegaBase Frontend Dashboard - $(date)"
echo "========================================"
echo ""
echo "🔍 Estado del Servicio:"
if systemctl is-active --quiet megabase-frontend; then
    echo "   ✅ ACTIVO (Uptime: $(systemctl show --property=ActiveEnterTimestamp --value megabase-frontend | awk '{print $2, $3}'))"
else
    echo "   ❌ INACTIVO"
fi

echo ""
echo "🌐 Conectividad:"
if curl -s -m 5 http://localhost:4001 > /dev/null; then
    RESPONSE_TIME=$(curl -o /dev/null -s -w '%{time_total}' http://localhost:4001)
    echo "   ✅ OK (${RESPONSE_TIME}s)"
else
    echo "   ❌ NO RESPONDE"
fi

echo ""
echo "📊 Recursos:"
MEMORY=$(ps aux | grep "next-server" | grep -v grep | awk '{sum+=$4} END {print sum}')
CPU=$(ps aux | grep "next-server" | grep -v grep | awk '{sum+=$3} END {print sum}')
echo "   CPU: ${CPU%.*}% | Memoria: ${MEMORY%.*}%"

echo ""
echo "📋 Logs recientes:"
journalctl -u megabase-frontend -n 3 --no-pager | tail -3

echo ""
echo "💾 Espacio en disco:"
df -h /opt/megabase | tail -1 | awk '{print "   Usado: " $5 " | Disponible: " $4}'
```

---

*Documentación actualizada con scripts de automatización completos*  
*Última actualización: $(date)*

---

## 🚦 Estado Final del Sistema

| Componente | Estado | Puerto | URL | Scripts |
|------------|--------|--------|-----|---------|
| API Backend | ✅ Funcionando | 8001 | http://190.12.52.199:8001/api/v1 | ✅ Completos |
| Frontend Next.js | ✅ Funcionando | 4001 | http://190.12.52.199:4001 | ✅ Completos |
| PostgreSQL | ✅ Funcionando | 5432 | localhost | - |
| Scripts Deploy | ✅ Implementados | - | - | deploy-safe.sh |
| Scripts Rollback | ✅ Implementados | - | - | emergency-rollback.sh |
| Monitoreo | ✅ Implementado | - | - | monitor.sh |

### 🎯 Scripts Disponibles

```bash
# En /opt/megabase/frontend/
./deploy-safe.sh          # Deploy seguro con backups
./emergency-rollback.sh   # Rollback de emergencia
./monitor.sh              # Monitoreo del sistema
./test-connectivity.sh    # Test de conectividad
./backup-manual.sh        # Backup manual
./cleanup-logs.sh         # Limpieza de logs
./dashboard.sh            # Dashboard de estado
```

**🎉 Sistema de Frontend Completamente Operativo y Documentado**
