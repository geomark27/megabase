package routes

import (
	"megabaseGo/internal/app/handlers"
	"megabaseGo/internal/app/middleware"
	"os"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

// Setup configura todas las rutas de la aplicación
func Setup() *gin.Engine {
	// Crear router con configuración por defecto
	router := gin.Default()

	// ---- INICIO DEL AJUSTE ----

	// Configurar CORS de forma específica para permitir credenciales (cookies)
	config := cors.DefaultConfig()
	// 1. Permitir explícitamente el origen de tu frontend y la IP del servidor
	frontURL := os.Getenv("FRONT_URL")
	if frontURL == "" {
		frontURL = "http://localhost:4001"
	}
	// Permitir múltiples orígenes incluida la IP del servidor
	config.AllowOrigins = []string{
		frontURL,
		"http://localhost:4000",
		"http://localhost:4001",
		"http://190.12.52.199:4000",
		"http://190.12.52.199:4001",
		"https://megadb.codigo.plus",
		"http://190.12.52.199:8001", // Para testing con Postman desde la misma IP
	}
	// 2. Permitir que el navegador envíe y reciba cookies
	config.AllowCredentials = true
	config.AllowMethods = []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"}
	config.AllowHeaders = []string{"Origin", "Content-Type", "Accept", "Authorization"}
	router.Use(cors.New(config))

	// ---- FIN DEL AJUSTE ----

	// Middleware de logging
	router.Use(gin.Logger())
	router.Use(gin.Recovery())

	// Ruta de health check
	router.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status":  "ok",
			"message": "MegabaseGo API is running",
			"version": "1.0.0",
		})
	})

	// Inicializar handlers y middleware
	userHandler := handlers.NewUserHandler()
	roleHandler := handlers.NewRoleHandler()
	authHandler := handlers.NewAuthHandler()
	authMiddleware := middleware.NewAuthMiddleware()

	// Grupo de rutas API v1
	v1 := router.Group("/api/v1")
	{
		v1.GET("/health", func(c *gin.Context) {
			c.JSON(200, gin.H{
				"status":  "ok",
				"message": "MegabaseGo API is running",
				"version": "1.0.0",
			})
		})

		// Rutas públicas de autenticación
		auth := v1.Group("/auth")
		{
			auth.POST("/login", authHandler.Login)
			auth.POST("/register", authHandler.Register)
			auth.POST("/refresh", authHandler.RefreshToken)
			auth.POST("/logout", authHandler.Logout)
		}

		consultHandler := handlers.NewConsultHandler()
		v1.POST("/consult", consultHandler.Consultar)

		// Rutas protegidas (requieren autenticación)
		protected := v1.Group("/")
		protected.Use(authMiddleware.RequireAuth())
		{
			// Profile endpoints
			protected.GET("/profile", authHandler.GetProfile)
			protected.POST("/change-password", authHandler.ChangePassword)
			protected.GET("/check-auth", authHandler.CheckAuth)

			// Rutas para roles (requiere autenticación)
			roles := protected.Group("/roles")
			{
				roles.POST("", roleHandler.CreateRole)
				roles.GET("", roleHandler.GetRoles)
				roles.GET("/:id", roleHandler.GetRole)
				roles.PUT("/:id", roleHandler.UpdateRole)
				roles.DELETE("/:id", roleHandler.DeleteRole)
			}

			// Rutas para usuarios (requiere autenticación)
			users := protected.Group("/users")
			{
				users.POST("", userHandler.CreateUser)
				users.GET("", userHandler.GetUsers)
				users.GET("/:id", userHandler.GetUser)
				users.PUT("/:id", userHandler.UpdateUser)
				users.DELETE("/:id", userHandler.DeleteUser)
				users.GET("/check-username", userHandler.CheckUsernameAvailability)
				users.GET("/check-email", userHandler.CheckEmailAvailability)
			}

			// Grupo de rutas para ciudadanos
			citizens := protected.Group("/citizens")
			{
				citizenHandler := handlers.NewCitizenHandler()

				// CRUD básico
				citizens.GET("", citizenHandler.GetAllCitizens)
				citizens.POST("", citizenHandler.CreateCitizen)
				citizens.GET("/:id", citizenHandler.GetCitizenByID)
				citizens.PUT("/:id", citizenHandler.UpdateCitizen)
				citizens.DELETE("/:id", citizenHandler.DeleteCitizen)
				// Importar desde Excel
				citizens.POST("/import", citizenHandler.ImportCitizens)

				// Búsquedas específicas
				citizens.GET("/email/:email", citizenHandler.GetCitizenByEmail)
				citizens.GET("/identification/:numero", citizenHandler.GetCitizenByIdentification)
				citizens.GET("/razon-social/:razon", citizenHandler.GetCitizenByRazonSocial)

				// Verificaciones de disponibilidad
				citizens.GET("/check/identification/:numero", citizenHandler.CheckIdentificationAvailability)
				citizens.GET("/check/email/:email", citizenHandler.CheckEmailAvailability)
				citizens.GET("/check/razon-social/:razon", citizenHandler.CheckRazonSocialAvailability)

				// Importación asíncrona desde Excel
				citizens.POST("/import-async", citizenHandler.ImportCitizensAsync)
				// Consulta de estado de importación
				citizens.GET("/import-status/:job_id", citizenHandler.GetImportStatus)
			}

			// Grupo de rutas para compañías
			companies := protected.Group("/companies")
			{
				companyHandler := handlers.NewCompanyHandler()
				companies.POST("", companyHandler.CreateCompany)
				companies.GET("", companyHandler.GetCompanies)
				companies.GET("/:id", companyHandler.GetCompanyByID)
				companies.PUT("/:id", companyHandler.UpdateCompany)
				companies.DELETE("/:id", companyHandler.DeleteCompany)

				// Ruta para probar la conexión de la compañía
				companies.POST("/:id/test-connection", companyHandler.TestConnection)

				// Ruta para extraer datos de la compañía
				companies.POST("/:id/extract-data", companyHandler.ExtractData)

				// Rutas para sincronización con SRI (asíncrona y optimizada por defecto)
				companies.POST("/:id/sync", companyHandler.SyncContributors)
				companies.POST("/sync-all", companyHandler.SyncAllActiveCompanies)

				// Rutas para consultar estado de sincronización
				companies.GET("/sync-status/:job_id", companyHandler.GetSyncStatus)
				companies.GET("/batch-sync-status/:job_id", companyHandler.GetBatchSyncStatus)
				companies.GET("/async-info", companyHandler.GetAsyncInfo)

				// Rutas para análisis detallado de errores
				companies.GET("/error-summary/:job_id", companyHandler.GetErrorSummary)
				companies.GET("/detailed-errors/:job_id", companyHandler.GetDetailedErrors)
			}

			// Grupo de rutas para scheduler/tareas programadas
			scheduler := protected.Group("/scheduler")
			{
				schedulerHandler := handlers.NewSchedulerHandler()
				scheduler.POST("/start", schedulerHandler.StartScheduler)
				scheduler.POST("/stop", schedulerHandler.StopScheduler)
				scheduler.GET("/status", schedulerHandler.GetSchedulerStatus)
				scheduler.POST("/manual-sync", schedulerHandler.ExecuteManualSync)
			}
		}

		// Ruta de información de la API (pública)
		v1.GET("/info", func(c *gin.Context) {
			c.JSON(200, gin.H{
				"api_version": "1.0.0",
				"project":     "MegabaseGo",
				"architecture": gin.H{
					"pattern":     "Handler + Service (Simplified) + JWT Auth",
					"description": "Clean architecture with JWT authentication for rapid development",
				},
				"endpoints": gin.H{
					"auth": gin.H{
						"login":    "POST /api/v1/auth/login",
						"register": "POST /api/v1/auth/register",
						"refresh":  "POST /api/v1/auth/refresh",
						"logout":   "POST /api/v1/auth/logout",
						"profile":  "GET /api/v1/profile (protected)",
						"check":    "GET /api/v1/check-auth (protected)",
						"password": "POST /api/v1/change-password (protected)",
					},
					"roles": gin.H{
						"create": "POST /api/v1/roles (protected)",
						"list":   "GET /api/v1/roles (protected)",
						"get":    "GET /api/v1/roles/:id (protected)",
						"update": "PUT /api/v1/roles/:id (protected)",
						"delete": "DELETE /api/v1/roles/:id (protected)",
					},
					"users": gin.H{
						"create": "POST /api/v1/users (protected)",
						"list":   "GET /api/v1/users (protected)",
						"get":    "GET /api/v1/users/:id (protected)",
						"update": "PUT /api/v1/users/:id (protected)",
						"delete": "DELETE /api/v1/users/:id (protected)",
					},
				},
				"authentication": gin.H{
					"type":   "JWT Bearer Token",
					"header": "Authorization: Bearer <token>",
					"note":   "Include access token in Authorization header for protected routes",
				},
				"query_params": gin.H{
					"roles": gin.H{
						"include_inactive": "bool - Include inactive roles",
					},
					"users": gin.H{
						"include_inactive": "bool - Include inactive users",
						"role_id":          "int - Filter by role ID",
					},
				},
			})
		})
	}

	return router
}
