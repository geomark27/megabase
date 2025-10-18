package main

import (
	"context" // Necesario para el apagado grácil del servidor
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"megabaseGo/internal/app/services"
	"megabaseGo/internal/config"
	"megabaseGo/internal/database"
	"megabaseGo/internal/models"
	"megabaseGo/internal/routes"

	"github.com/gin-gonic/gin"
)

//==================================================================
//  FUNCIÓN PRINCIPAL DE LA APLICACIÓN
//==================================================================

func main() {
	log.Println("🚀 Iniciando MegabaseGo API Server...")
	log.Println("⚡ Arquitectura: Handler + Service + Scheduler automático")

	// 1. Cargar configuración desde variables de entorno
	cfg := config.LoadConfig()
	log.Printf("📊 Configuración cargada - Puerto: %s", cfg.ServerPort)

	// 2. Conectar a la base de datos
	db, err := database.InitDB(cfg)
	if err != nil {
		log.Fatalf("❌ Error conectando a la base de datos: %v", err)
	}
	defer database.CloseDB()
	log.Println("✅ Conexión a la base de datos establecida")
	// Auto-migrar ImportJob para crear tabla import_jobs si no existe
	if err := db.AutoMigrate(&models.ImportJob{}); err != nil {
		log.Fatalf("❌ Error auto-migrating ImportJob: %v", err)
	}
	log.Println("📦 Auto-migrated ImportJob table")

	// 3. Configurar modo de Gin (desarrollo o producción)
	if os.Getenv("GIN_MODE") == "release" {
		gin.SetMode(gin.ReleaseMode)
		log.Println("🏭 Modo de producción activado")
	} else {
		log.Println("🔧 Modo de desarrollo activado")
	}

	// 4. Inicializar todas las rutas de la API
	router := routes.Setup()
	log.Println("🛣️  Rutas configuradas")

	// 5. Inicializar y arrancar el scheduler automáticamente para sincronización diaria
	schedulerService := services.NewSchedulerService()
	schedulerService.Start()
	log.Println("⏰ Scheduler de sincronización iniciado - próxima ejecución a las 23:00")

	// 6. Configurar el servidor HTTP con timeouts
	server := &http.Server{
		Addr:           "0.0.0.0:" + cfg.ServerPort, // Escuchar en todas las interfaces
		Handler:        router,
		ReadTimeout:    30 * time.Second,
		WriteTimeout:   30 * time.Second,
		IdleTimeout:    120 * time.Second,
		MaxHeaderBytes: 1 << 20, // 1 MB
	}

	// 7. Canal para manejar señales de apagado del sistema operativo (Ctrl+C)
	quitServer := make(chan os.Signal, 1)
	signal.Notify(quitServer, syscall.SIGINT, syscall.SIGTERM)

	// 8. Iniciar el servidor HTTP en su propia goroutine para no bloquear
	// el listener de señales de apagado.
	go func() {
		log.Printf("🌐 Servidor iniciado en http://0.0.0.0:%s", cfg.ServerPort)
		log.Printf("🔗 Acceso externo disponible en: http://190.12.52.199:%s", cfg.ServerPort)

		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("❌ Error iniciando el servidor: %v", err)
		}
	}()

	// 9. Bloquear la ejecución aquí hasta que se reciba una señal de apagado.
	<-quitServer
	log.Println("🛑 Recibida señal de terminación, iniciando apagado grácil...")

	// 10. Iniciar proceso de apagado grácil (graceful shutdown)
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	// Detener el scheduler de sincronización primero
	log.Println("🔄 Deteniendo scheduler de sincronización...")
	schedulerService.Stop()

	// Apagamos el servidor HTTP, dándole tiempo para que las peticiones activas terminen.
	log.Println("🔄 Cerrando conexiones HTTP activas...")
	if err := server.Shutdown(ctx); err != nil {
		log.Fatalf("❌ Error en el apagado del servidor: %v", err)
	}

	// Pequeño margen para asegurar que todos los logs se muestren correctamente.
	time.Sleep(1 * time.Second)

	log.Println("✅ Servidor y scheduler cerrados correctamente")
	log.Println("👋 ¡Hasta luego!")
}
