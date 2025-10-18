package handlers

import (
	"errors"
	"fmt"
	"megabaseGo/internal/app/dto"
	app_errors "megabaseGo/internal/app/errors"
	"megabaseGo/internal/app/services"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type CompanyHandler struct {
	svc *services.CompanyService
}

func NewCompanyHandler() *CompanyHandler {
	return &CompanyHandler{
		svc: services.NewCompanyService(),
	}
}

func (h *CompanyHandler) handleError(c *gin.Context, err error) {
	var conflictErr *app_errors.ErrConflict

	if errors.As(err, &conflictErr) {
		c.JSON(http.StatusConflict, gin.H{
			"error":   "Data conflict",
			"details": conflictErr.Error(),
		})
		return
	}

	if errors.Is(err, app_errors.ErrNotFound) {
		c.JSON(http.StatusNotFound, gin.H{
			"error":   "Resource not found",
			"details": err.Error(),
		})
		return
	}

	// Si no es ninguno de los anteriores, es un error genérico del servidor.
	c.JSON(http.StatusInternalServerError, gin.H{
		"error":   "Internal server error",
		"details": err.Error(),
	})
}

// --- El resto de los handlers usan la nueva función handleError ---

func (h *CompanyHandler) CreateCompany(c *gin.Context) {
	var req dto.CreateCompanyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request data", "details": err.Error()})
		return
	}
	company, err := h.svc.CreateCompany(&req)
	if err != nil {
		h.handleError(c, err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": company})
}

func (h *CompanyHandler) GetCompanyByID(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID format"})
		return
	}
	company, err := h.svc.GetCompanyByID(uint(id))
	if err != nil {
		h.handleError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": company})
}

func (h *CompanyHandler) UpdateCompany(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID format"})
		return
	}
	var req dto.UpdateCompanyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request data", "details": err.Error()})
		return
	}
	company, err := h.svc.UpdateCompany(uint(id), &req)
	if err != nil {
		h.handleError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": company})
}

func (h *CompanyHandler) DeleteCompany(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID format"})
		return
	}
	err = h.svc.DeleteCompany(uint(id))
	if err != nil {
		h.handleError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Company deleted successfully"})
}

func (h *CompanyHandler) GetCompanies(c *gin.Context) {
	var filters dto.CompanySearchFilters
	if err := c.ShouldBindQuery(&filters); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid query parameters", "details": err.Error()})
		return
	}
	companies, err := h.svc.GetCompanies(&filters)
	if err != nil {
		h.handleError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    companies,
		"count":   len(companies),
		"filters": filters,
	})
}

func (h *CompanyHandler) ExtractData(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID format"})
		return
	}

	// Llamar al servicio para extraer datos
	data, err := h.svc.ExtractData(uint(id))
	if err != nil {
		h.handleError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    data,
		"message": "Data extracted successfully",
	})
}

// TestConnection intenta conectarse a la base de datos externa de la compañía
func (h *CompanyHandler) TestConnection(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID format"})
		return
	}
	// Llamar al servicio para probar la conexión
	if err := h.svc.TestConnection(uint(id)); err != nil {
		h.handleError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Connection successful"})
}

// SyncContributors sincroniza customers y suppliers de una company con SRI para alimentar citizen
func (h *CompanyHandler) SyncContributors(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID format"})
		return
	}

	// Ejecutar sincronización asíncrona
	result, err := h.svc.SyncContributorsAsync(uint(id))
	if err != nil {
		h.handleError(c, err)
		return
	}

	c.JSON(http.StatusAccepted, gin.H{
		"success": true,
		"data":    result,
		"message": "Sync job started successfully. Use job_id to check progress.",
	})
}

func (h *CompanyHandler) SyncAllActiveCompanies(c *gin.Context) {
	// Ejecutar sincronización asíncrona en lote
	result, err := h.svc.SyncAllActiveCompaniesAsync()
	if err != nil {
		h.handleError(c, err)
		return
	}

	c.JSON(http.StatusAccepted, gin.H{
		"success": true,
		"data":    result,
		"message": "Batch sync job started successfully. Use job_id to check progress.",
	})
}

// GetSyncStatus obtiene el estado de un job de sincronización
func (h *CompanyHandler) GetSyncStatus(c *gin.Context) {
	jobID := c.Param("job_id")
	if jobID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "job_id is required"})
		return
	}

	jobService := services.GetJobService()
	progress, err := jobService.GetSyncJobProgress(jobID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error":   "Job not found",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    progress,
		"message": "Job progress retrieved successfully",
	})
}

// GetBatchSyncStatus obtiene el estado de un job de sincronización por lotes
func (h *CompanyHandler) GetBatchSyncStatus(c *gin.Context) {
	jobID := c.Param("job_id")
	if jobID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "job_id is required"})
		return
	}

	jobService := services.GetJobService()
	progress, err := jobService.GetBatchSyncJobProgress(jobID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error":   "Batch job not found",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    progress,
		"message": "Batch job progress retrieved successfully",
	})
}

// GetAsyncInfo proporciona información sobre el sistema de sincronización asíncrono
func (h *CompanyHandler) GetAsyncInfo(c *gin.Context) {
	info := map[string]interface{}{
		"async_sync_system": map[string]interface{}{
			"description": "Sistema de sincronización asíncrono optimizado",
			"features": []string{
				"Procesamiento en background",
				"Seguimiento de progreso en tiempo real",
				"Manejo de grandes volúmenes (miles de registros)",
				"Tolerancia a fallos y recuperación",
				"Métricas de rendimiento",
			},
			"endpoints": map[string]interface{}{
				"start_single_sync": map[string]string{
					"method":      "POST",
					"url":         "/api/v1/companies/:id/sync",
					"description": "Inicia sincronización asíncrona de una empresa",
					"returns":     "job_id para trackear progreso",
				},
				"start_batch_sync": map[string]string{
					"method":      "POST",
					"url":         "/api/v1/companies/sync-all",
					"description": "Inicia sincronización asíncrona de todas las empresas",
					"returns":     "batch_job_id para trackear progreso",
				},
				"check_single_progress": map[string]string{
					"method":      "GET",
					"url":         "/api/v1/companies/sync-status/:job_id",
					"description": "Consulta progreso de sincronización individual",
					"returns":     "progreso detallado con porcentajes",
				},
				"check_batch_progress": map[string]string{
					"method":      "GET",
					"url":         "/api/v1/companies/batch-sync-status/:job_id",
					"description": "Consulta progreso de sincronización por lotes",
					"returns":     "progreso de todas las empresas",
				},
			},
			"example_workflow": []map[string]string{
				{
					"step":   "1",
					"action": "POST /companies/123/sync",
					"result": "Retorna job_id inmediatamente (no bloquea)",
				},
				{
					"step":   "2",
					"action": "GET /companies/sync-status/{job_id}",
					"result": "Consulta progreso: 25%, 50%, 75%, 100%",
				},
				{
					"step":   "3",
					"action": "Frontend actualiza barra de progreso",
					"result": "Usuario ve avance en tiempo real",
				},
			},
		},
		"performance": map[string]interface{}{
			"batch_size":            25,
			"concurrency":           3,
			"pause_between_batches": "3 seconds",
			"estimated_time": map[string]string{
				"100_records":  "~45 seconds",
				"1000_records": "~5-7 minutes",
				"3000_records": "~15-20 minutes",
			},
		},
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    info,
		"message": "Async sync system information",
	})
}

// GetErrorSummary obtiene un resumen de errores para un job de sincronización
func (h *CompanyHandler) GetErrorSummary(c *gin.Context) {
	jobID := c.Param("job_id")
	if jobID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "job_id is required",
		})
		return
	}

	jobService := services.GetJobService()

	// Debug: Verificar si el job existe
	fmt.Printf("DEBUG - Buscando job ID: %s\n", jobID)

	errorSummary, err := jobService.GetErrorSummary(jobID)
	if err != nil {
		fmt.Printf("DEBUG - Job no encontrado: %s, error: %v\n", jobID, err)

		// Devolver un resumen vacío en lugar de error 404 para jobs no encontrados
		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"data": &dto.ErrorSummary{
				TotalErrors:        0,
				CriticalErrors:     0,
				ValidationErrors:   0,
				APIErrors:          0,
				DuplicateErrors:    0,
				NetworkErrors:      0,
				DataFormatErrors:   0,
				UnknownErrors:      0,
				ErrorsByCategory:   make(map[string]int),
				RetryableErrors:    0,
				NonRetryableErrors: 0,
			},
			"message": "Job not found or completed - returning empty summary",
			"job_id":  jobID,
		})
		return
	}

	fmt.Printf("DEBUG - Job encontrado, total errores: %d\n", errorSummary.TotalErrors)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    errorSummary,
		"message": "Error summary retrieved successfully",
	})
}

// GetDetailedErrors obtiene errores detallados para un job de sincronización
func (h *CompanyHandler) GetDetailedErrors(c *gin.Context) {
	jobID := c.Param("job_id")
	if jobID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "job_id is required",
		})
		return
	}

	// Parámetros opcionales para filtrado
	category := c.Query("category")
	onlyCritical := c.Query("critical") == "true"
	onlyRetryable := c.Query("retryable") == "true"

	jobService := services.GetJobService()
	detailedErrors, err := jobService.GetDetailedErrors(jobID)
	if err != nil {
		// Devolver una lista vacía en lugar de error 404 para jobs no encontrados
		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"data": map[string]interface{}{
				"total_errors":    0,
				"filtered_errors": 0,
				"errors":          []dto.DetailedError{},
				"filters_applied": map[string]interface{}{
					"category":       category,
					"only_critical":  onlyCritical,
					"only_retryable": onlyRetryable,
				},
			},
			"message": "Job not found or completed - returning empty errors",
			"job_id":  jobID,
		})
		return
	}

	// Aplicar filtros si se especifican
	var filteredErrors []dto.DetailedError
	for _, detailedError := range detailedErrors {
		if category != "" && detailedError.ErrorCategory != category {
			continue
		}
		if onlyCritical && !detailedError.IsCritical {
			continue
		}
		if onlyRetryable && !detailedError.CanRetry {
			continue
		}
		filteredErrors = append(filteredErrors, detailedError)
	}

	response := map[string]interface{}{
		"total_errors":    len(detailedErrors),
		"filtered_errors": len(filteredErrors),
		"errors":          filteredErrors,
		"filters_applied": map[string]interface{}{
			"category":       category,
			"only_critical":  onlyCritical,
			"only_retryable": onlyRetryable,
		},
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    response,
		"message": "Detailed errors retrieved successfully",
	})
}
