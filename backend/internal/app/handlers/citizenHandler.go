package handlers

import (
	"errors"
	"fmt"
	"megabaseGo/internal/app/dto"
	"megabaseGo/internal/app/services"
	"megabaseGo/internal/logger"
	"mime/multipart"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/sirupsen/logrus"
	"github.com/xuri/excelize/v2"
	"gorm.io/gorm"
)

// CitizenHandler maneja todas las peticiones HTTP relacionadas con ciudadanos
type CitizenHandler struct {
	citizenService *services.CitizenService
}

// NewCitizenHandler crea una nueva instancia del handler
func NewCitizenHandler() *CitizenHandler {
	return &CitizenHandler{
		citizenService: services.NewCitizenService(),
	}
}

// handleError es una función helper para centralizar el manejo de errores de ciudadano.
// Determina el código de estado HTTP correcto y formatea la respuesta JSON.
func (h *CitizenHandler) handleError(c *gin.Context, err error, defaultMessage string, defaultStatus int) {
	statusCode := defaultStatus
	errorMessage := defaultMessage

	errStr := err.Error()

	if strings.Contains(errStr, "not found") {
		statusCode = http.StatusNotFound
		errorMessage = "Resource not found"
	} else if strings.Contains(errStr, "already exists") ||
		strings.Contains(errStr, "duplicate") ||
		strings.Contains(errStr, "ya esta registrado") ||
		strings.Contains(errStr, "requires") {
		statusCode = http.StatusConflict // <-- El código correcto para conflictos de datos.
		errorMessage = "Data validation error or conflict"
	}

	c.JSON(statusCode, gin.H{
		"error":   errorMessage,
		"details": errStr, // Siempre enviamos el error original y específico en 'details'.
	})
}

// GetAllCitizens maneja GET /citizens con filtros opcionales
func (h *CitizenHandler) GetAllCitizens(c *gin.Context) {
	var filters dto.CitizenSearchFilters

	if err := c.ShouldBindQuery(&filters); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid query parameters",
			"details": err.Error(),
		})
		return
	}

	// Establecer valores por defecto DESPUÉS del binding si no se proporcionaron
	if filters.Page == 0 {
		filters.Page = 1
	}
	if filters.PageSize == 0 {
		filters.PageSize = 10
	}

	// Log para debugging - verificar qué valores se están recibiendo
	// TODO: Remover estos logs después de debuggear
	fmt.Printf("DEBUG - Query params recibidos: page=%s, page_size=%s\n",
		c.Query("page"), c.Query("page_size"))
	fmt.Printf("DEBUG - Filters después del binding y defaults: Page=%d, PageSize=%d\n",
		filters.Page, filters.PageSize)

	citizens, totalCount, err := h.citizenService.GetAllCitizensWithTotal(&filters)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Failed to retrieve citizens",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success":     true,
		"data":        citizens,
		"count":       len(citizens), // Registros en esta página
		"total":       totalCount,    // Total de registros (filtrados)
		"page":        filters.Page,
		"page_size":   filters.PageSize,
		"total_pages": (totalCount + int64(filters.PageSize) - 1) / int64(filters.PageSize), // Cálculo de páginas totales
		"filters":     filters,
	})
}

// GetCitizenByID maneja GET /citizens/:id
func (h *CitizenHandler) GetCitizenByID(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.ParseUint(idStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid citizen ID",
			"details": "ID must be a positive number",
		})
		return
	}

	citizen, err := h.citizenService.GetCitizenByID(uint(id))
	if err != nil {
		h.handleError(c, err, "Failed to retrieve citizen", http.StatusInternalServerError)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    citizen,
	})
}

// GetCitizenByEmail maneja GET /citizens/email/:email
func (h *CitizenHandler) GetCitizenByEmail(c *gin.Context) {
	email := c.Param("email")

	if email == "" || !strings.Contains(email, "@") {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid email format",
			"details": "Please provide a valid email address",
		})
		return
	}

	citizen, err := h.citizenService.GetCitizenByEmail(email)
	if err != nil {
		h.handleError(c, err, "Failed to retrieve citizen by email", http.StatusInternalServerError)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    citizen,
	})
}

// GetCitizenByIdentification maneja GET /citizens/identification/:numero
func (h *CitizenHandler) GetCitizenByIdentification(c *gin.Context) {
	numero := c.Param("numero")

	if numero == "" || len(numero) < 10 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid identification number",
			"details": "Identification number must be at least 10 characters",
		})
		return
	}

	citizen, err := h.citizenService.GetCitizenByNumeroIdentificacion(numero)
	if err != nil {
		h.handleError(c, err, "Failed to retrieve citizen by identification", http.StatusInternalServerError)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    citizen,
	})
}

// GetCitizenByRazonSocial maneja GET /citizens/razon-social/:razon
func (h *CitizenHandler) GetCitizenByRazonSocial(c *gin.Context) {
	razonSocial := c.Param("razon")

	if razonSocial == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid razon social",
			"details": "Razon social cannot be empty",
		})
		return
	}

	citizen, err := h.citizenService.GetCitizenByRazonSocial(razonSocial)
	if err != nil {
		h.handleError(c, err, "Failed to retrieve citizen by razon social", http.StatusInternalServerError)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    citizen,
	})
}

// CreateCitizen maneja POST /citizens
func (h *CitizenHandler) CreateCitizen(c *gin.Context) {
	var req dto.CreateCitizenRequest

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request data",
			"details": err.Error(),
		})
		return
	}

	citizen, err := h.citizenService.CreateCitizen(&req)
	if err != nil {
		h.handleError(c, err, "Failed to create citizen", http.StatusInternalServerError)
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"message": "Citizen created successfully",
		"data":    citizen,
	})
}

// UpdateCitizen maneja PUT /citizens/:id
func (h *CitizenHandler) UpdateCitizen(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.ParseUint(idStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid citizen ID",
			"details": "ID must be a positive number",
		})
		return
	}

	var req dto.UpdateCitizenRequest

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request data",
			"details": err.Error(),
		})
		return
	}

	citizen, err := h.citizenService.UpdateCitizen(uint(id), &req)
	if err != nil {
		h.handleError(c, err, "Failed to update citizen", http.StatusInternalServerError)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Citizen updated successfully",
		"data":    citizen,
	})
}

// DeleteCitizen maneja DELETE /citizens/:id
func (h *CitizenHandler) DeleteCitizen(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.ParseUint(idStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid citizen ID",
			"details": "ID must be a positive number",
		})
		return
	}

	err = h.citizenService.DeleteCitizen(uint(id))
	if err != nil {
		h.handleError(c, err, "Failed to delete citizen", http.StatusInternalServerError)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Citizen deleted successfully",
	})
}

// ImportCitizens maneja POST /citizens/import
func (h *CitizenHandler) ImportCitizens(c *gin.Context) {
	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File is required", "details": err.Error()})
		return
	}
	summary, err := h.citizenService.ImportCitizensFromExcel(file)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to import citizens", "details": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "summary": summary})
}

// ImportCitizensAsync maneja POST /citizens/import-async
func (h *CitizenHandler) ImportCitizensAsync(c *gin.Context) {
	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File is required", "details": err.Error()})
		return
	}
	// Contar filas preliminarmente
	f, _ := file.Open()
	excelFile, _ := excelize.OpenReader(f)
	rows, _ := excelFile.GetRows("Sheet1")
	f.Close()
	totalRows := len(rows) - 1

	// Crear job
	jobResp, err := services.NewImportJobService().CreateImportJob(totalRows)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to start import job", "details": err.Error()})
		return
	}

	// Ejecutar import en background
	go func(jobID string, fileHeader *multipart.FileHeader) {
		execService := services.NewCitizenService()
		jobService := services.NewImportJobService()

		// Usar la nueva función con progreso incremental
		err := execService.ImportCitizensFromExcelWithProgress(fileHeader, jobID, jobService)
		if err != nil {
			// Reportar error genérico si la importación falla completamente
			jobService.FailImportJob(jobID, err)
		} else {
			// La función ya marca como completado internamente
			jobService.CompleteImportJob(jobID)
		}
	}(jobResp.JobID, file)

	c.JSON(http.StatusOK, gin.H{"success": true, "job_id": jobResp.JobID})
}

// GetImportStatus maneja GET /citizens/import-status/:job_id
func (h *CitizenHandler) GetImportStatus(c *gin.Context) {
	jobID := c.Param("job_id")

	logger.Debug.WithFields(logrus.Fields{
		"operation": "GetImportStatus",
		"job_id":    jobID,
	}).Info("Consultando estado de importación")

	progress, err := services.NewImportJobService().GetImportJobProgress(jobID)
	if err != nil {
		logger.Debug.WithFields(logrus.Fields{
			"operation": "GetImportStatus",
			"job_id":    jobID,
			"error":     err.Error(),
		}).Error("Job not found")
		c.JSON(http.StatusNotFound, gin.H{"error": "Job not found", "details": err.Error()})
		return
	}

	logger.Debug.WithFields(logrus.Fields{
		"operation": "GetImportStatus",
		"job_id":    jobID,
		"progress":  progress,
	}).Info("Estado de importación encontrado")

	c.JSON(http.StatusOK, gin.H{"success": true, "progress": progress})
}

// --- ENDPOINTS DE VERIFICACIÓN ---

// CheckIdentificationAvailability maneja GET /citizens/check/identification/:numero
func (h *CitizenHandler) CheckIdentificationAvailability(c *gin.Context) {
	numero := c.Param("numero")

	if numero == "" || len(numero) < 10 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid identification number",
		})
		return
	}

	_, err := h.citizenService.GetCitizenByNumeroIdentificacion(numero)
	available := err != nil && strings.Contains(err.Error(), "not found")

	c.JSON(http.StatusOK, gin.H{
		"available": available,
		"numero":    numero,
	})
}

// CheckEmailAvailability maneja GET /citizens/check/email/:email
func (h *CitizenHandler) CheckEmailAvailability(c *gin.Context) {
    email := c.Param("email")

    if email == "" || !strings.Contains(email, "@") {
        c.JSON(http.StatusBadRequest, gin.H{
            "error": "Invalid email format",
        })
        return
    }

    _, err := h.citizenService.GetCitizenByEmail(email)
    
    var available bool
    if err != nil {
        // Si es error de "no encontrado", está disponible
        if errors.Is(err, gorm.ErrRecordNotFound) || strings.Contains(err.Error(), "ciudadano no encontrado") {
            available = true
        } else {
            // Si es otro tipo de error, devolver error 500
            c.JSON(http.StatusInternalServerError, gin.H{
                "error": "Error checking email availability",
            })
            return
        }
    } else {
        // Si no hay error, significa que el email ya existe
        available = false
    }
    
    c.JSON(http.StatusOK, gin.H{
        "available": available,
        "email":     email,
    })
}

// CheckRazonSocialAvailability maneja GET /citizens/check/razon-social/:razon
func (h *CitizenHandler) CheckRazonSocialAvailability(c *gin.Context) {
	razonSocial := c.Param("razon")

	if razonSocial == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid razon social",
		})
		return
	}

	_, err := h.citizenService.GetCitizenByRazonSocial(razonSocial)
	available := err != nil && strings.Contains(err.Error(), "not found")

	c.JSON(http.StatusOK, gin.H{
		"available":    available,
		"razon_social": razonSocial,
	})
}
