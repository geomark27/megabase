# 🚀 MegaBase Frontend - Sistema de Despliegue y Operaciones

Sistema completo de despliegue, monitoreo y operaciones para el frontend Next.js de MegaBase.

## 📋 Estado del Sistema

| Componente | Estado | Puerto | URL |
|------------|--------|--------|-----|
| **Frontend Next.js** | ✅ **Funcionando** | **4001** | http://190.12.52.199:4001 |
| API Backend | ✅ Funcionando | 8001 | http://190.12.52.199:8001/api/v1 |
| PostgreSQL | ✅ Funcionando | 5432 | localhost |

## 🛠️ Scripts de Automatización Disponibles

### Scripts Principales

| Script | Propósito | Uso |
|--------|-----------|-----|
| `deploy-safe.sh` | Deploy seguro con backups | `sudo ./deploy-safe.sh` |
| `emergency-rollback.sh` | Rollback de emergencia | `sudo ./emergency-rollback.sh` |
| `monitor.sh` | Monitoreo del sistema | `./monitor.sh` |
| `dashboard.sh` | Dashboard de estado | `./dashboard.sh` |

### Scripts Auxiliares

| Script | Propósito | Uso |
|--------|-----------|-----|
| `backup-manual.sh` | Backup manual | `./backup-manual.sh` |
| `test-connectivity.sh` | Test de conectividad | `./test-connectivity.sh` |
| `cleanup-logs.sh` | Limpieza del sistema | `./cleanup-logs.sh` |
| `start-frontend.sh` | Script de inicio | `./start-frontend.sh` |

## 🚀 Comandos de Uso Rápido

### Operaciones Básicas
```bash
# Ver estado general
./dashboard.sh

# Monitoreo continuo
./monitor.sh --continuous

# Test de conectividad
./test-connectivity.sh

# Backup manual
./backup-manual.sh
```

### Operaciones de Deploy
```bash
# Deploy seguro completo
sudo ./deploy-safe.sh

# Deploy sin compilar (usar build existente)
sudo ./deploy-safe.sh --skip-build

# Deploy sin tests
sudo ./deploy-safe.sh --skip-tests
```

### Operaciones de Emergencia
```bash
# Rollback de emergencia (interactivo)
sudo ./emergency-rollback.sh

# Rollback a timestamp específico
sudo ./emergency-rollback.sh 20250903_165851

# Restart rápido del servicio
sudo systemctl restart megabase-frontend
```

### Monitoreo y Diagnóstico
```bash
# Dashboard con auto-refresh
./dashboard.sh --refresh

# Monitoreo continuo
./monitor.sh --continuous

# Exportar reporte completo
./monitor.sh --export

# Ver logs en tiempo real
journalctl -u megabase-frontend -f
```

### Limpieza y Mantenimiento
```bash
# Limpieza completa del sistema
./cleanup-logs.sh

# Listar backups disponibles
ls -la /opt/megabase/backups/frontend_*.tar.gz

# Ver estado del servicio
sudo systemctl status megabase-frontend
```

## 📁 Estructura de Archivos

```
/opt/megabase/frontend/
├── 📄 DEPLOYMENT_DOCUMENTATION.md    # Documentación completa
├── 🔧 Scripts de Automatización:
│   ├── deploy-safe.sh                # Deploy seguro
│   ├── emergency-rollback.sh         # Rollback de emergencia
│   ├── monitor.sh                    # Monitoreo del sistema
│   ├── dashboard.sh                  # Dashboard de estado
│   ├── backup-manual.sh              # Backup manual
│   ├── test-connectivity.sh          # Test de conectividad
│   ├── cleanup-logs.sh               # Limpieza del sistema
│   └── start-frontend.sh             # Script de inicio
├── ⚙️ Configuración:
│   ├── .env.production               # Variables de entorno
│   ├── next.config.ts                # Configuración Next.js
│   ├── package.json                  # Dependencias y scripts
│   └── megabase-frontend.service     # Servicio systemd
└── 📁 Aplicación Next.js:
    ├── src/                          # Código fuente
    ├── .next/                        # Build de producción
    └── node_modules/                 # Dependencias
```

## 🔄 Flujo de Trabajo Recomendado

### Deploy Normal
1. **Verificar estado:** `./dashboard.sh`
2. **Deploy seguro:** `sudo ./deploy-safe.sh`
3. **Verificar resultado:** `./test-connectivity.sh`
4. **Monitorear:** `./monitor.sh`

### En Caso de Problemas
1. **Diagnóstico:** `./dashboard.sh`
2. **Logs:** `journalctl -u megabase-frontend -f`
3. **Restart:** `sudo systemctl restart megabase-frontend`
4. **Si persiste:** `sudo ./emergency-rollback.sh`

### Mantenimiento Regular
1. **Backup:** `./backup-manual.sh` (diario)
2. **Limpieza:** `./cleanup-logs.sh` (semanal)
3. **Monitoreo:** `./monitor.sh` (según necesidad)

## 🚨 Procedimientos de Emergencia

### Sistema No Responde
```bash
# 1. Verificar estado
sudo systemctl status megabase-frontend

# 2. Intentar restart
sudo systemctl restart megabase-frontend

# 3. Verificar conectividad
./test-connectivity.sh

# 4. Si falla, rollback
sudo ./emergency-rollback.sh
```

### Alto Uso de Recursos
```bash
# 1. Ver dashboard
./dashboard.sh

# 2. Monitoreo detallado
./monitor.sh

# 3. Ver procesos
ps aux | grep next-server

# 4. Restart si es necesario
sudo systemctl restart megabase-frontend
```

### Logs con Errores
```bash
# 1. Ver logs recientes
journalctl -u megabase-frontend -n 50

# 2. Buscar errores específicos
journalctl -u megabase-frontend | grep -i error

# 3. Limpiar logs si es necesario
./cleanup-logs.sh
```

## 📊 Métricas y Alertas

### KPIs del Sistema
- **Disponibilidad:** > 99.5%
- **Tiempo de respuesta:** < 2 segundos
- **Uso de memoria:** < 80%
- **Uso de CPU:** < 70%
- **Errores:** < 5 por hora

### Configuración de Alertas Automáticas
```bash
# Editar crontab para monitoreo automático
sudo crontab -e

# Agregar estas líneas:
*/10 * * * * /opt/megabase/frontend/monitor.sh >> /var/log/megabase-frontend-cron.log 2>&1
0 2 * * * /opt/megabase/frontend/backup-manual.sh
0 3 * * 0 /opt/megabase/frontend/cleanup-logs.sh
```

## 🎯 Información Técnica

### Configuración del Sistema
- **Node.js:** v22.16.0 (via NVM)
- **Next.js:** v15.3.4
- **Puerto:** 4001
- **Servicio:** megabase-frontend.service
- **Usuario:** root
- **Autostart:** ✅ Habilitado

### URLs y Endpoints
- **Frontend:** http://190.12.52.199:4001
- **API Backend:** http://190.12.52.199:8001/api/v1
- **Health Check:** http://localhost:4001

### Directorios Importantes
- **Aplicación:** `/opt/megabase/frontend/`
- **Backups:** `/opt/megabase/backups/`
- **Logs:** `journalctl -u megabase-frontend`
- **Servicio:** `/etc/systemd/system/megabase-frontend.service`

---

## 📞 Contacto y Soporte

Para reportar problemas o solicitar mejoras, documentar en:
- **Logs del sistema:** `/var/log/megabase-frontend-*.log`
- **Estado actual:** `./dashboard.sh`
- **Información técnica:** `./monitor.sh --export`

---

*Documentación generada automáticamente*  
*Última actualización: $(date)*  
*Sistema: MegaBase Frontend v1.0*

---

**🎉 ¡Sistema Frontend Completamente Operativo!** ✅
