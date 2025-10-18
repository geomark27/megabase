package dto

import "time"

// JobStatus representa el estado de un job
type JobStatus string

const (
	JobStatusPending   JobStatus = "pending"
	JobStatusRunning   JobStatus = "running"
	JobStatusCompleted JobStatus = "completed"
	JobStatusFailed    JobStatus = "failed"
	JobStatusCancelled JobStatus = "cancelled"
)

// AsyncSyncJobResponse respuesta cuando se inicia un job asíncrono
type AsyncSyncJobResponse struct {
	JobID     string    `json:"job_id"`
	CompanyID uint      `json:"company_id"`
	Status    JobStatus `json:"status"`
	Message   string    `json:"message"`
	CreatedAt time.Time `json:"created_at"`
}

// SyncJobProgress progreso de un job de sincronización
type SyncJobProgress struct {
	JobID              string          `json:"job_id"`
	CompanyID          uint            `json:"company_id"`
	Status             JobStatus       `json:"status"`
	TotalRecords       int             `json:"total_records"`
	ProcessedRecords   int             `json:"processed_records"`
	ProcessedCustomers int             `json:"processed_customers"`
	ProcessedSuppliers int             `json:"processed_suppliers"`
	ProgressPercentage float64         `json:"progress_percentage"`
	CurrentBatch       int             `json:"current_batch"`
	TotalBatches       int             `json:"total_batches"`
	ElapsedTime        string          `json:"elapsed_time"`
	EstimatedTimeLeft  string          `json:"estimated_time_left"`
	ErrorsCount        int             `json:"errors_count"`
	Errors             []string        `json:"errors,omitempty"`
	DetailedErrors     []DetailedError `json:"detailed_errors,omitempty"`
	ErrorSummary       ErrorSummary    `json:"error_summary"`
	StartedAt          time.Time       `json:"started_at"`
	CompletedAt        *time.Time      `json:"completed_at,omitempty"`
	LastUpdated        time.Time       `json:"last_updated"`
}

// DetailedError información detallada de cada error
type DetailedError struct {
	RecordIndex          int                    `json:"record_index"`
	ContributorType      string                 `json:"contributor_type"`
	IdentificationNumber string                 `json:"identification_number,omitempty"`
	CompanyName          string                 `json:"company_name,omitempty"`
	ErrorCategory        string                 `json:"error_category"`
	ErrorCode            string                 `json:"error_code,omitempty"`
	ErrorMessage         string                 `json:"error_message"`
	IsCritical           bool                   `json:"is_critical"`
	CanRetry             bool                   `json:"can_retry"`
	Timestamp            time.Time              `json:"timestamp"`
	RawData              map[string]interface{} `json:"raw_data,omitempty"`
}

// ErrorSummary resumen de errores por categoría
type ErrorSummary struct {
	TotalErrors        int            `json:"total_errors"`
	CriticalErrors     int            `json:"critical_errors"`
	ValidationErrors   int            `json:"validation_errors"`
	APIErrors          int            `json:"api_errors"`
	DuplicateErrors    int            `json:"duplicate_errors"`
	NetworkErrors      int            `json:"network_errors"`
	DataFormatErrors   int            `json:"data_format_errors"`
	UnknownErrors      int            `json:"unknown_errors"`
	ErrorsByCategory   map[string]int `json:"errors_by_category"`
	RetryableErrors    int            `json:"retryable_errors"`
	NonRetryableErrors int            `json:"non_retryable_errors"`
}

// ErrorCategories constantes para categorías de errores
const (
	ErrorCategoryValidation  = "validation"
	ErrorCategoryAPI         = "api"
	ErrorCategoryDuplicate   = "duplicate"
	ErrorCategoryNetwork     = "network"
	ErrorCategoryDataFormat  = "data_format"
	ErrorCategoryDatabase    = "database"
	ErrorCategoryPermissions = "permissions"
	ErrorCategoryTimeout     = "timeout"
	ErrorCategoryUnknown     = "unknown"
)

// CreateDetailedError crea un error detallado
func CreateDetailedError(recordIndex int, contributorType, identificationNumber, companyName, category, code, message string, isCritical, canRetry bool, rawData map[string]interface{}) DetailedError {
	return DetailedError{
		RecordIndex:          recordIndex,
		ContributorType:      contributorType,
		IdentificationNumber: identificationNumber,
		CompanyName:          companyName,
		ErrorCategory:        category,
		ErrorCode:            code,
		ErrorMessage:         message,
		IsCritical:           isCritical,
		CanRetry:             canRetry,
		Timestamp:            time.Now(),
		RawData:              rawData,
	}
}

// UpdateErrorSummary actualiza el resumen de errores
func (es *ErrorSummary) UpdateErrorSummary(detailedErrors []DetailedError) {
	es.TotalErrors = len(detailedErrors)
	es.ErrorsByCategory = make(map[string]int)

	// Resetear contadores
	es.CriticalErrors = 0
	es.ValidationErrors = 0
	es.APIErrors = 0
	es.DuplicateErrors = 0
	es.NetworkErrors = 0
	es.DataFormatErrors = 0
	es.UnknownErrors = 0
	es.RetryableErrors = 0
	es.NonRetryableErrors = 0

	for _, err := range detailedErrors {
		// Contar por categoría
		es.ErrorsByCategory[err.ErrorCategory]++

		// Contadores específicos
		switch err.ErrorCategory {
		case ErrorCategoryValidation:
			es.ValidationErrors++
		case ErrorCategoryAPI:
			es.APIErrors++
		case ErrorCategoryDuplicate:
			es.DuplicateErrors++
		case ErrorCategoryNetwork:
			es.NetworkErrors++
		case ErrorCategoryDataFormat:
			es.DataFormatErrors++
		default:
			es.UnknownErrors++
		}

		// Contadores de criticidad
		if err.IsCritical {
			es.CriticalErrors++
		}

		// Contadores de retry
		if err.CanRetry {
			es.RetryableErrors++
		} else {
			es.NonRetryableErrors++
		}
	}
}

// SyncJobRequest request para iniciar sincronización asíncrona
type SyncJobRequest struct {
	CompanyID uint `json:"company_id" binding:"required"`
}

// BatchSyncJobResponse respuesta para sincronización de múltiples companies
type BatchSyncJobResponse struct {
	JobID          string    `json:"job_id"`
	TotalCompanies int       `json:"total_companies"`
	Status         JobStatus `json:"status"`
	Message        string    `json:"message"`
	CreatedAt      time.Time `json:"created_at"`
}

// BatchSyncJobProgress progreso de sincronización por lotes
type BatchSyncJobProgress struct {
	JobID              string            `json:"job_id"`
	Status             JobStatus         `json:"status"`
	TotalCompanies     int               `json:"total_companies"`
	CompletedCompanies int               `json:"completed_companies"`
	ProgressPercentage float64           `json:"progress_percentage"`
	CurrentCompany     string            `json:"current_company,omitempty"`
	ElapsedTime        string            `json:"elapsed_time"`
	EstimatedTimeLeft  string            `json:"estimated_time_left"`
	CompanyResults     []SyncJobProgress `json:"company_results,omitempty"`
	OverallErrors      []string          `json:"overall_errors,omitempty"`
	DetailedErrors     []DetailedError   `json:"detailed_errors,omitempty"`
	ErrorSummary       ErrorSummary      `json:"error_summary"`
	StartedAt          time.Time         `json:"started_at"`
	CompletedAt        *time.Time        `json:"completed_at,omitempty"`
	LastUpdated        time.Time         `json:"last_updated"`
}
