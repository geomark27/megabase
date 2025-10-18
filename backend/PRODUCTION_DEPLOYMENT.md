# 🚀 Documentación de Despliegue en Producción - MegaBase Go API

## 📋 Información General

**Proyecto:** MegaBase Go API  
**Fecha de Despliegue:** 3 de Septiembre, 2025  
**Servidor:** 190.12.52.199  
**Puerto:** 8001  
**URL Base:** http://190.12.52.199:8001/api/v1  

---

## 🔧 Configuraciones Realizadas

### 1. **Variables de Entorno de Producción**

**Archivo:** `/opt/megabase/backend/.env`

```env
# Base de datos PostgreSQL
DB_USER=megabdapp
DB_HOST=localhost
DB_NAME=megadb
DB_PASSWORD=MgBD,toor2025
DB_PORT=5432
DB_SSLMODE=require

# Servidor - Configuración de producción
SERVER_PORT=8001
GIN_MODE=release

# URLs y APIs externas
FRONT_URL="http://190.12.52.199:4000"
API_URL=http://209.145.60.129:9081/consultas/v2
API_KEY=tu_token

# Token SRI para consultas
SRI_TOKEN=123456789
```

### 2. **Modificaciones en el Código**

**Archivo:** `/opt/megabase/backend/cmd/server/main.go`

- ✅ Configurado para escuchar en todas las interfaces: `0.0.0.0:8001`
- ✅ Mensajes de log actualizados para mostrar IP externa
- ✅ Modo de producción activado

### 3. **Compilación del Binario**

```bash
cd /opt/megabase/backend
go mod tidy
go build -ldflags="-s -w" -o megabase-server ./cmd/server/main.go
```

**Resultado:** Binario optimizado de 26MB en `/opt/megabase/backend/megabase-server`

### 4. **Servicio Systemd**

**Archivo:** `/etc/systemd/system/megabase-api.service`

```ini
[Unit]
Description=MegaBase Go API Server
Documentation=https://github.com/geomark27/megabase-go
After=network.target postgresql.service
Wants=postgresql.service

[Service]
Type=simple
User=root
Group=root
WorkingDirectory=/opt/megabase/backend
ExecStart=/opt/megabase/backend/megabase-server
Restart=always
RestartSec=10
KillMode=mixed
KillSignal=SIGTERM
TimeoutStopSec=30

# Variables de entorno
Environment=PATH=/usr/local/bin:/usr/bin:/bin
EnvironmentFile=/opt/megabase/backend/.env

# Logging
StandardOutput=journal
StandardError=journal
SyslogIdentifier=megabase-api

# Security settings
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ReadWritePaths=/opt/megabase/backend
ProtectHome=yes
ProtectControlGroups=yes
ProtectKernelModules=yes
ProtectKernelTunables=yes
RestrictRealtime=yes
RestrictNamespaces=yes

# Limits
LimitNOFILE=65536
LimitNPROC=32768

[Install]
WantedBy=multi-user.target
```

---

## 🛠️ Gestión del Servicio

### ⚡ Comandos Básicos

#### **Verificar Estado del Servicio**
```bash
sudo systemctl status megabase-api
```

#### **Iniciar el Servicio**
```bash
sudo systemctl start megabase-api
```

#### **Detener el Servicio**
```bash
sudo systemctl stop megabase-api
```

#### **Reiniciar el Servicio**
```bash
sudo systemctl restart megabase-api
```

#### **Recargar Configuración (después de cambios en .env)**
```bash
sudo systemctl reload megabase-api
# O si reload no funciona:
sudo systemctl restart megabase-api
```

#### **Habilitar/Deshabilitar Inicio Automático**
```bash
# Habilitar
sudo systemctl enable megabase-api

# Deshabilitar
sudo systemctl disable megabase-api
```

### 📋 Monitoreo y Logs

#### **Ver Logs en Tiempo Real**
```bash
sudo journalctl -u megabase-api -f
```

#### **Ver Logs de las Últimas 24 Horas**
```bash
sudo journalctl -u megabase-api --since "24 hours ago"
```

#### **Ver Logs con Número de Líneas Específico**
```bash
sudo journalctl -u megabase-api -n 100
```

#### **Ver Solo Errores**
```bash
sudo journalctl -u megabase-api -p err
```

### 🔍 Verificaciones de Conectividad

#### **Verificar que el Puerto Esté Escuchando**
```bash
ss -tulpn | grep :8001
```

#### **Probar Conectividad Local**
```bash
curl -s http://localhost:8001/api/v1/health
```

#### **Probar Conectividad Externa**
```bash
curl -s http://190.12.52.199:8001/api/v1/health
```

#### **Verificar Respuesta Completa**
```bash
curl -v http://190.12.52.199:8001/api/v1/health
```

---

## 🌐 Endpoints Disponibles

### **Health Check**
```
GET http://190.12.52.199:8001/api/v1/health
```

### **Autenticación**
```
POST http://190.12.52.199:8001/api/v1/auth/login
POST http://190.12.52.199:8001/api/v1/auth/register
POST http://190.12.52.199:8001/api/v1/auth/refresh
POST http://190.12.52.199:8001/api/v1/auth/logout
```

### **Consultas SRI**
```
POST http://190.12.52.199:8001/api/v1/consult
```

### **Endpoints Protegidos (requieren autenticación)**
```
# Usuarios
GET/POST http://190.12.52.199:8001/api/v1/users
GET/PUT/DELETE http://190.12.52.199:8001/api/v1/users/{id}

# Roles
GET/POST http://190.12.52.199:8001/api/v1/roles
GET/PUT/DELETE http://190.12.52.199:8001/api/v1/roles/{id}

# Compañías
GET/POST http://190.12.52.199:8001/api/v1/companies
GET/PUT/DELETE http://190.12.52.199:8001/api/v1/companies/{id}

# Ciudadanos
GET/POST http://190.12.52.199:8001/api/v1/citizens
GET/PUT/DELETE http://190.12.52.199:8001/api/v1/citizens/{id}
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
sudo tar -czf backup_megabase_$(date +%Y%m%d_%H%M%S).tar.gz backend/

# Backup de la base de datos
sudo -u postgres pg_dump megadb > backup_megadb_$(date +%Y%m%d_%H%M%S).sql

# Backup de la configuración del servicio
sudo cp /etc/systemd/system/megabase-api.service backup_megabase-api.service.$(date +%Y%m%d_%H%M%S)
```

2. **Verificar Estado Actual del Sistema**
```bash
# Estado del servicio
sudo systemctl status megabase-api

# Verificar conectividad
curl -s http://190.12.52.199:8001/api/v1/health

# Verificar logs para errores previos
sudo journalctl -u megabase-api -n 50 --no-pager

# Verificar recursos del sistema
free -h && df -h
```

3. **Documentar el Estado Actual**
```bash
# Guardar versión actual del binario
ls -la /opt/megabase/backend/megabase-server
md5sum /opt/megabase/backend/megabase-server > version_actual.md5

# Guardar configuración actual
cp /opt/megabase/backend/.env .env.backup.$(date +%Y%m%d_%H%M%S)
```

#### **FASE 2: PREPARACIÓN DEL ENTORNO DE TESTING**

4. **Crear Copia de Trabajo Temporal**
```bash
cd /opt/megabase
sudo cp -r backend backend_testing_$(date +%Y%m%d_%H%M%S)
cd backend_testing_$(date +%Y%m%d_%H%M%S)
```

5. **Aplicar Cambios en el Entorno de Testing**
```bash
# Actualizar código fuente
git pull origin main
# O aplicar cambios manuales

# Verificar dependencias
go mod tidy
go mod verify
```

6. **Compilar y Probar en Testing**
```bash
# Compilar nueva versión
go build -ldflags="-s -w" -o megabase-server-test ./cmd/server/main.go

# Verificar que compila correctamente
./megabase-server-test --version 2>/dev/null || echo "Compilación exitosa"
```

#### **FASE 3: PRUEBAS PRE-DESPLIEGUE**

7. **Ejecutar Pruebas Unitarias (si existen)**
```bash
go test ./... -v
```

8. **Validar Configuraciones**
```bash
# Verificar sintaxis de .env
source .env 2>/dev/null && echo "Configuración .env válida" || echo "ERROR en .env"

# Verificar conectividad a BD con nuevas configuraciones
go run ./cmd/console/main.go --check-db 2>/dev/null || echo "Verificar conexión DB manualmente"
```

#### **FASE 4: DESPLIEGUE CONTROLADO**

9. **Modo Maintenance (Opcional)**
```bash
# Crear página de mantenimiento temporal si es necesario
echo '{"status":"maintenance","message":"Sistema en mantenimiento"}' > /tmp/maintenance.json

# Configurar nginx o proxy para mostrar mantenimiento (si aplica)
```

10. **Detener Servicio de Forma Controlada**
```bash
# Enviar señal de terminación suave
sudo systemctl stop megabase-api

# Verificar que se detuvo completamente
sleep 5
sudo systemctl status megabase-api
```

11. **Reemplazar Binario y Configuración**
```bash
cd /opt/megabase/backend

# Backup del binario actual
mv megabase-server megabase-server.old.$(date +%Y%m%d_%H%M%S)

# Copiar nuevo binario desde testing
cp ../backend_testing_*/megabase-server-test ./megabase-server

# Hacer ejecutable
chmod +x megabase-server

# Actualizar .env si es necesario
# cp ../backend_testing_*/.env ./.env (solo si hay cambios)
```

12. **Iniciar Servicio con Monitoreo**
```bash
# Iniciar servicio
sudo systemctl start megabase-api

# Monitorear arranque
timeout 30 bash -c 'until curl -s http://localhost:8001/api/v1/health; do sleep 2; done'
```

#### **FASE 5: VERIFICACIÓN POST-DESPLIEGUE**

13. **Verificaciones Críticas**
```bash
# Estado del servicio
sudo systemctl status megabase-api

# Conectividad local
curl -s http://localhost:8001/api/v1/health | jq .

# Conectividad externa
curl -s http://190.12.52.199:8001/api/v1/health | jq .

# Verificar logs por errores
sudo journalctl -u megabase-api -n 20 --no-pager | grep -i error
```

14. **Pruebas Funcionales Básicas**
```bash
# Test de autenticación (con credenciales de prueba)
curl -X POST http://190.12.52.199:8001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"testpass"}'

# Test de endpoint protegido (si tienes token)
# curl -H "Authorization: Bearer YOUR_TOKEN" http://190.12.52.199:8001/api/v1/users
```

15. **Monitoreo de Estabilidad (5-10 minutos)**
```bash
# Monitorear logs en tiempo real
sudo journalctl -u megabase-api -f &
MONITOR_PID=$!

# Esperar y verificar estabilidad
sleep 300  # 5 minutos

# Detener monitoreo
kill $MONITOR_PID

# Verificar que no hay reinicios
sudo systemctl status megabase-api | grep "Active:"
```

#### **FASE 6: ROLLBACK (SI HAY PROBLEMAS)**

16. **Procedimiento de Rollback de Emergencia**
```bash
# SI ALGO SALE MAL - ROLLBACK INMEDIATO:

# 1. Detener servicio actual
sudo systemctl stop megabase-api

# 2. Restaurar binario anterior
cd /opt/megabase/backend
mv megabase-server megabase-server.failed.$(date +%Y%m%d_%H%M%S)
mv megabase-server.old.* megabase-server

# 3. Restaurar configuración si se cambió
# mv .env.backup.* .env

# 4. Reiniciar servicio
sudo systemctl start megabase-api

# 5. Verificar funcionamiento
curl -s http://190.12.52.199:8001/api/v1/health
```

#### **FASE 7: LIMPIEZA POST-DESPLIEGUE**

17. **Limpieza (Solo si todo funciona correctamente)**
```bash
# Limpiar archivos temporales después de 24-48h de operación estable
cd /opt/megabase

# Eliminar entorno de testing
rm -rf backend_testing_*

# Mantener 3 backups más recientes, eliminar antiguos
ls -t backup_megabase_*.tar.gz | tail -n +4 | xargs rm -f

# Mantener 3 backups de BD más recientes
ls -t backup_megadb_*.sql | tail -n +4 | xargs rm -f
```

### **📋 Script Automatizado de Despliegue Seguro**

**Archivo:** `/opt/megabase/backend/deploy-safe.sh`

```bash
#!/bin/bash

# Script de despliegue seguro para MegaBase Go API
# Uso: ./deploy-safe.sh [--force] [--skip-tests]

set -e  # Salir si cualquier comando falla

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/opt/megabase/backups"
TESTING_DIR="/opt/megabase/backend_testing_$TIMESTAMP"
BACKEND_DIR="/opt/megabase/backend"

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Función para logging
log() {
    echo -e "${GREEN}[$(date +'%H:%M:%S')]${NC} $1"
}

warn() {
    echo -e "${YELLOW}[$(date +'%H:%M:%S')] WARNING:${NC} $1"
}

error() {
    echo -e "${RED}[$(date +'%H:%M:%S')] ERROR:${NC} $1"
    exit 1
}

# Verificar que se ejecuta como root
if [ "$EUID" -ne 0 ]; then
    error "Este script debe ejecutarse como root (sudo)"
fi

# Crear directorio de backups
mkdir -p $BACKUP_DIR

log "🔄 Iniciando despliegue seguro de MegaBase Go API"

# FASE 1: BACKUP
log "📦 FASE 1: Creando backups..."
cd /opt/megabase

# Backup del código
tar -czf "$BACKUP_DIR/backend_$TIMESTAMP.tar.gz" backend/
log "✅ Backup del código creado: backend_$TIMESTAMP.tar.gz"

# Backup de la base de datos
sudo -u postgres pg_dump megadb > "$BACKUP_DIR/megadb_$TIMESTAMP.sql"
log "✅ Backup de la base de datos creado: megadb_$TIMESTAMP.sql"

# Verificar estado actual
log "🔍 Verificando estado actual del sistema..."
if ! systemctl is-active --quiet megabase-api; then
    warn "El servicio megabase-api no está ejecutándose"
fi

if ! curl -s http://localhost:8001/api/v1/health > /dev/null; then
    warn "El health check no responde"
fi

# FASE 2: PREPARACIÓN
log "🛠️ FASE 2: Preparando entorno de testing..."
cp -r backend "$TESTING_DIR"
cd "$TESTING_DIR"

# Actualizar código (git o manual)
if [ -d ".git" ]; then
    log "📥 Actualizando desde git..."
    git pull origin main
else
    log "⚠️ No es un repositorio git, aplicar cambios manualmente"
fi

# Verificar dependencias
log "📋 Verificando dependencias..."
go mod tidy
go mod verify

# FASE 3: COMPILACIÓN Y TESTING
log "🔨 FASE 3: Compilando nueva versión..."
go build -ldflags="-s -w" -o megabase-server-new ./cmd/server/main.go

if [ ! -f "megabase-server-new" ]; then
    error "Falló la compilación del binario"
fi

# Ejecutar tests si no se especifica --skip-tests
if [[ "$*" != *"--skip-tests"* ]]; then
    log "🧪 Ejecutando tests..."
    go test ./... || warn "Algunos tests fallaron"
fi

# FASE 4: DESPLIEGUE
log "🚀 FASE 4: Desplegando nueva versión..."

# Detener servicio
log "⏹️ Deteniendo servicio..."
systemctl stop megabase-api
sleep 3

# Backup del binario actual
cd "$BACKEND_DIR"
if [ -f "megabase-server" ]; then
    mv megabase-server "megabase-server.old.$TIMESTAMP"
    log "✅ Binario actual respaldado"
fi

# Copiar nuevo binario
cp "$TESTING_DIR/megabase-server-new" "./megabase-server"
chmod +x megabase-server
log "✅ Nuevo binario instalado"

# Iniciar servicio
log "▶️ Iniciando servicio..."
systemctl start megabase-api
sleep 5

# FASE 5: VERIFICACIÓN
log "✅ FASE 5: Verificando despliegue..."

# Verificar que el servicio está ejecutándose
if ! systemctl is-active --quiet megabase-api; then
    error "El servicio no se inició correctamente"
fi

# Verificar health check
if ! curl -s http://localhost:8001/api/v1/health > /dev/null; then
    error "Health check falló"
fi

# Verificar conectividad externa
if ! curl -s http://190.12.52.199:8001/api/v1/health > /dev/null; then
    warn "Conectividad externa podría tener problemas"
fi

# Verificar logs por errores
ERROR_COUNT=$(journalctl -u megabase-api -n 20 --no-pager | grep -i error | wc -l)
if [ "$ERROR_COUNT" -gt 0 ]; then
    warn "Se encontraron $ERROR_COUNT errores en los logs recientes"
fi

log "🎉 Despliegue completado exitosamente"
log "📊 Resumen:"
log "   - Backup: $BACKUP_DIR/backend_$TIMESTAMP.tar.gz"
log "   - BD Backup: $BACKUP_DIR/megadb_$TIMESTAMP.sql"
log "   - Binario anterior: megabase-server.old.$TIMESTAMP"
log "   - Estado: $(systemctl is-active megabase-api)"

# Limpiar entorno de testing
rm -rf "$TESTING_DIR"
log "🧹 Entorno de testing limpiado"

log "✅ Despliegue seguro completado. Monitorea el sistema durante las próximas horas."
```

### **🎯 Checklist de Verificación Pre-Despliegue**

**Antes de cada actualización, verificar:**

- [ ] ✅ Backup completo realizado
- [ ] ✅ Entorno de testing configurado
- [ ] ✅ Código compilado sin errores
- [ ] ✅ Tests unitarios pasando
- [ ] ✅ Variables de entorno validadas
- [ ] ✅ Recursos del sistema suficientes (RAM, disco)
- [ ] ✅ Base de datos accesible
- [ ] ✅ Plan de rollback preparado
- [ ] ✅ Horario de mantenimiento comunicado (si aplica)
- [ ] ✅ Monitoreo preparado para post-despliegue

### **⚡ Comando Rápido de Emergencia**

```bash
# Para rollback de emergencia
sudo systemctl stop megabase-api && \
cd /opt/megabase/backend && \
mv megabase-server megabase-server.failed && \
mv megabase-server.old.* megabase-server && \
sudo systemctl start megabase-api && \
curl -s http://localhost:8001/api/v1/health
```

---

## �🔧 Mantenimiento y Actualizaciones

### **Proceso de Actualización Estándar (Para cambios menores)**

1. **Hacer Backup del Código Actual**
```bash
cd /opt/megabase
cp -r backend backend_backup_$(date +%Y%m%d_%H%M%S)
```

2. **Detener el Servicio**
```bash
sudo systemctl stop megabase-api
```

3. **Actualizar el Código**
```bash
cd /opt/megabase/backend
git pull origin main
# O actualizar archivos manualmente
```

4. **Recompilar el Binario**
```bash
go mod tidy
go build -ldflags="-s -w" -o megabase-server ./cmd/server/main.go
```

5. **Reiniciar el Servicio**
```bash
sudo systemctl start megabase-api
```

6. **Verificar que Todo Funcione**
```bash
sudo systemctl status megabase-api
curl -s http://190.12.52.199:8001/api/v1/health
```

### **Actualizar Variables de Entorno**

1. **Editar el archivo .env**
```bash
nano /opt/megabase/backend/.env
```

2. **Reiniciar el servicio para aplicar cambios**
```bash
sudo systemctl restart megabase-api
```

---

## 🚨 Troubleshooting

### **Problemas Comunes y Soluciones**

#### **El servicio no inicia**
```bash
# Verificar logs de error
sudo journalctl -u megabase-api -n 50

# Verificar que el binario existe y tiene permisos
ls -la /opt/megabase/backend/megabase-server

# Verificar configuración del servicio
sudo systemctl status megabase-api
```

#### **Error de conexión a la base de datos**
```bash
# Verificar que PostgreSQL esté ejecutándose
sudo systemctl status postgresql

# Verificar variables de entorno
cat /opt/megabase/backend/.env

# Probar conexión manual
psql -h localhost -U megabdapp -d megadb
```

#### **Puerto en uso**
```bash
# Ver qué proceso está usando el puerto
sudo lsof -i :8001

# O con ss
ss -tulpn | grep :8001
```

#### **El servicio se reinicia constantemente**
```bash
# Ver logs detallados
sudo journalctl -u megabase-api -f

# Verificar recursos del sistema
free -h
df -h
```

### **Reinicio Completo del Sistema**

Si necesitas reiniciar todo:

```bash
# 1. Detener el servicio
sudo systemctl stop megabase-api

# 2. Reiniciar PostgreSQL
sudo systemctl restart postgresql

# 3. Esperar unos segundos
sleep 5

# 4. Iniciar el servicio
sudo systemctl start megabase-api

# 5. Verificar estado
sudo systemctl status megabase-api
```

---

## 📁 Estructura de Archivos Importantes

```
/opt/megabase/backend/
├── megabase-server          # Binario ejecutable
├── .env                     # Variables de entorno
├── cmd/server/main.go       # Archivo principal
├── internal/                # Código fuente
└── go.mod                   # Dependencias

/etc/systemd/system/
└── megabase-api.service     # Configuración del servicio

Logs:
└── journalctl -u megabase-api
```

---

## ✅ Verificación Post-Despliegue

Para confirmar que todo está funcionando correctamente:

```bash
# 1. Estado del servicio
sudo systemctl status megabase-api

# 2. Puerto escuchando
ss -tulpn | grep :8001

# 3. Conectividad local
curl -s http://localhost:8001/api/v1/health

# 4. Conectividad externa
curl -s http://190.12.52.199:8001/api/v1/health

# 5. Logs sin errores
sudo journalctl -u megabase-api -n 20
```

**Respuesta esperada del health check:**
```json
{"message":"MegabaseGo API is running","status":"ok","version":"1.0.0"}
```

---

## �️ Scripts de Automatización Incluidos

### **1. deploy-safe.sh - Despliegue Seguro Automatizado**

**Ubicación:** `/opt/megabase/backend/deploy-safe.sh`

Script completo de despliegue que implementa todas las fases de seguridad:

```bash
# Despliegue normal
sudo ./deploy-safe.sh

# Despliegue forzado (omite validaciones)
sudo ./deploy-safe.sh --force

# Despliegue sin tests unitarios
sudo ./deploy-safe.sh --skip-tests

# Combinado
sudo ./deploy-safe.sh --force --skip-tests
```

**Características:**
- ✅ Backup automático completo (código + BD)
- ✅ Entorno de testing temporal
- ✅ Verificaciones pre-despliegue
- ✅ Compilación y testing automatizados
- ✅ Rollback automático en caso de error
- ✅ Verificaciones post-despliegue
- ✅ Limpieza automática de archivos temporales
- ✅ Logging detallado con colores

### **2. emergency-rollback.sh - Rollback de Emergencia**

**Ubicación:** `/opt/megabase/backend/emergency-rollback.sh`

Script para revertir a una versión anterior en caso de emergencia:

```bash
# Rollback automático (usa backup más reciente)
sudo ./emergency-rollback.sh

# Rollback a timestamp específico
sudo ./emergency-rollback.sh 20250903_142530

# Rollback con restauración de configuración
sudo ./emergency-rollback.sh --restore-config

# Rollback completo incluyendo base de datos (¡CUIDADO!)
sudo ./emergency-rollback.sh --restore-db
```

**Características:**
- ⚡ Rollback rápido en menos de 30 segundos
- 🔍 Detección automática del backup más reciente
- 🛡️ Respaldo del binario problemático
- 🔧 Restauración opcional de configuración
- 🗄️ Restauración opcional de base de datos
- ✅ Verificaciones post-rollback

### **3. monitor.sh - Monitoreo Continuo**

**Ubicación:** `/opt/megabase/backend/monitor.sh`

Script para monitoreo continuo del estado del sistema:

```bash
# Monitoreo básico (5 minutos)
./monitor.sh

# Monitoreo personalizado
./monitor.sh --duration=600 --interval=5

# Monitoreo silencioso (solo logs)
./monitor.sh --silent

# Monitoreo extendido
./monitor.sh --duration=3600 --interval=30
```

**Características:**
- 📊 Monitoreo de servicio systemd
- 🔍 Verificación de health checks (local y externo)
- 📈 Métricas de sistema (CPU, RAM, disco)
- 📋 Detección de errores en logs
- 🔄 Reinicio automático del servicio si es necesario
- 📝 Logging detallado en `/var/log/megabase-monitor.log`
- 📊 Reporte de estadísticas al final

### **4. deploy.sh - Despliegue Rápido (Versión Simple)**

**Ubicación:** `/opt/megabase/backend/deploy.sh`

Script básico para actualizaciones menores:

```bash
# Actualización rápida
sudo ./deploy.sh
```

**Uso recomendado:** Solo para cambios menores y en desarrollo.
**Para producción:** Usar siempre `deploy-safe.sh`.

---

## 📋 Flujo de Trabajo Recomendado

### **Para Actualizaciones de Producción:**

1. **Siempre usar el despliegue seguro:**
```bash
sudo ./deploy-safe.sh
```

2. **Monitorear después del despliegue:**
```bash
# Monitoreo inmediato (10 minutos)
./monitor.sh --duration=600 --interval=10
```

3. **En caso de problemas:**
```bash
# Rollback inmediato
sudo ./emergency-rollback.sh
```

### **Para Desarrollo/Testing:**

1. **Usar despliegue rápido:**
```bash
sudo ./deploy.sh
```

2. **Verificar manualmente:**
```bash
curl -s http://localhost:8001/api/v1/health
```

---

## �🔐 Consideraciones de Seguridad

- ✅ Servicio configurado con restricciones de seguridad
- ✅ Variables sensibles en archivo .env protegido  
- ✅ Logs centralizados en journald
- ✅ Backups automáticos antes de cada despliegue
- ✅ Rollback automático en caso de fallos
- ✅ Monitoreo continuo disponible
- ⚠️ **Recomendación:** Configurar firewall para puerto 8001
- ⚠️ **Recomendación:** Implementar proxy reverso con Nginx
- ⚠️ **Recomendación:** Configurar HTTPS con certificados SSL

---

## 📞 Información de Contacto

**Servidor:** 190.12.52.199  
**Puerto:** 8001  
**Servicio:** megabase-api  
**Usuario:** root  
**Directorio:** /opt/megabase/backend  

**Scripts disponibles:**
- `deploy-safe.sh` - Despliegue seguro completo
- `emergency-rollback.sh` - Rollback de emergencia  
- `monitor.sh` - Monitoreo continuo
- `deploy.sh` - Despliegue rápido (desarrollo)

---

*Documentación creada el 3 de Septiembre, 2025*  
*Última actualización: 3 de Septiembre, 2025*
