package handlers

import (
	"megabaseGo/internal/app/services"
	"net/http"

	"github.com/gin-gonic/gin"
)

type SchedulerHandler struct {
	schedulerService *services.SchedulerService
}

// NewSchedulerHandler crea una nueva instancia del handler
func NewSchedulerHandler() *SchedulerHandler {
	return &SchedulerHandler{
		schedulerService: services.NewSchedulerService(),
	}
}

// StartScheduler inicia el scheduler de tareas programadas
func (h *SchedulerHandler) StartScheduler(c *gin.Context) {
	h.schedulerService.Start()

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Scheduler iniciado exitosamente",
		"data":    h.schedulerService.GetSchedulerStatus(),
	})
}

// StopScheduler detiene el scheduler de tareas programadas
func (h *SchedulerHandler) StopScheduler(c *gin.Context) {
	h.schedulerService.Stop()

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Scheduler detenido exitosamente",
		"data":    h.schedulerService.GetSchedulerStatus(),
	})
}

// GetSchedulerStatus obtiene el estado actual del scheduler
func (h *SchedulerHandler) GetSchedulerStatus(c *gin.Context) {
	status := h.schedulerService.GetSchedulerStatus()

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    status,
	})
}

// ExecuteManualSync ejecuta una sincronización manual inmediata
func (h *SchedulerHandler) ExecuteManualSync(c *gin.Context) {
	// Ejecutar sincronización en background
	go h.schedulerService.ExecuteManualSync()

	c.JSON(http.StatusAccepted, gin.H{
		"success": true,
		"message": "Sincronización manual iniciada en segundo plano",
		"data": gin.H{
			"status": "running",
			"note":   "La sincronización se está ejecutando en background. Revisa los logs para ver el progreso.",
		},
	})
}
