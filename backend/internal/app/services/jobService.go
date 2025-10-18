package services

import (
	"fmt"
	"megabaseGo/internal/app/dto"
	"sync"
	"time"

	"github.com/google/uuid"
)

// JobService maneja jobs asíncronos en memoria
type JobService struct {
	jobs      map[string]*dto.SyncJobProgress
	batchJobs map[string]*dto.BatchSyncJobProgress
	mu        sync.RWMutex
}

var (
	jobServiceInstance *JobService
	jobServiceOnce     sync.Once
)

// GetJobService retorna la instancia singleton del servicio
func GetJobService() *JobService {
	jobServiceOnce.Do(func() {
		jobServiceInstance = &JobService{
			jobs:      make(map[string]*dto.SyncJobProgress),
			batchJobs: make(map[string]*dto.BatchSyncJobProgress),
		}
	})
	return jobServiceInstance
}

// CreateSyncJob crea un nuevo job de sincronización
func (js *JobService) CreateSyncJob(companyID uint) *dto.AsyncSyncJobResponse {
	js.mu.Lock()
	defer js.mu.Unlock()

	jobID	:= uuid.New().String()
	now 	:= time.Now()

	// Crear progreso inicial
	progress := &dto.SyncJobProgress{
		JobID:              jobID,
		CompanyID:          companyID,
		Status:             dto.JobStatusPending,
		TotalRecords:       0,
		ProcessedRecords:   0,
		ProcessedCustomers: 0,
		ProcessedSuppliers: 0,
		ProgressPercentage: 0.0,
		CurrentBatch:       0,
		TotalBatches:       0,
		ElapsedTime:        "0s",
		EstimatedTimeLeft:  "calculating...",
		ErrorsCount:        0,
		Errors:             []string{},
		DetailedErrors:     []dto.DetailedError{},
		ErrorSummary:       dto.ErrorSummary{},
		StartedAt:          now,
		LastUpdated:        now,
	}

	js.jobs[jobID] = progress

	return &dto.AsyncSyncJobResponse{
		JobID:     jobID,
		CompanyID: companyID,
		Status:    dto.JobStatusPending,
		Message:   "Sync job created and queued for processing",
		CreatedAt: now,
	}
}

// CreateBatchSyncJob crea un nuevo job para sincronización de múltiples empresas
func (js *JobService) CreateBatchSyncJob(totalCompanies int) *dto.BatchSyncJobResponse {
	js.mu.Lock()
	defer js.mu.Unlock()

	jobID := uuid.New().String()
	now := time.Now()

	// Crear progreso inicial
	progress := &dto.BatchSyncJobProgress{
		JobID:              jobID,
		Status:             dto.JobStatusPending,
		TotalCompanies:     totalCompanies,
		CompletedCompanies: 0,
		ProgressPercentage: 0.0,
		CurrentCompany:     "",
		ElapsedTime:        "0s",
		EstimatedTimeLeft:  "calculating...",
		CompanyResults:     []dto.SyncJobProgress{},
		OverallErrors:      []string{},
		StartedAt:          now,
		LastUpdated:        now,
	}

	js.batchJobs[jobID] = progress

	return &dto.BatchSyncJobResponse{
		JobID:          jobID,
		TotalCompanies: totalCompanies,
		Status:         dto.JobStatusPending,
		Message:        fmt.Sprintf("Batch sync job created for %d companies", totalCompanies),
		CreatedAt:      now,
	}
}

// GetSyncJobProgress obtiene el progreso de un job individual
func (js *JobService) GetSyncJobProgress(jobID string) (*dto.SyncJobProgress, error) {
	js.mu.RLock()
	defer js.mu.RUnlock()

	job, exists := js.jobs[jobID]
	if !exists {
		return nil, fmt.Errorf("job not found: %s", jobID)
	}

	// Actualizar tiempo transcurrido
	job.ElapsedTime = time.Since(job.StartedAt).Round(time.Second).String()
	job.LastUpdated = time.Now()

	return job, nil
}

// GetBatchSyncJobProgress obtiene el progreso de un job por lotes
func (js *JobService) GetBatchSyncJobProgress(jobID string) (*dto.BatchSyncJobProgress, error) {
	js.mu.RLock()
	defer js.mu.RUnlock()

	job, exists := js.batchJobs[jobID]
	if !exists {
		return nil, fmt.Errorf("batch job not found: %s", jobID)
	}

	// Actualizar tiempo transcurrido
	job.ElapsedTime = time.Since(job.StartedAt).Round(time.Second).String()
	job.LastUpdated = time.Now()

	return job, nil
}

// UpdateSyncJobProgress actualiza el progreso de un job
func (js *JobService) UpdateSyncJobProgress(jobID string, updateFunc func(*dto.SyncJobProgress)) error {
	js.mu.Lock()
	defer js.mu.Unlock()

	job, exists := js.jobs[jobID]
	if !exists {
		return fmt.Errorf("job not found: %s", jobID)
	}

	updateFunc(job)
	job.LastUpdated = time.Now()

	// Calcular porcentaje de progreso
	if job.TotalRecords > 0 {
		job.ProgressPercentage = float64(job.ProcessedRecords) / float64(job.TotalRecords) * 100
	}

	// Calcular tiempo estimado restante
	if job.ProcessedRecords > 0 && job.ProgressPercentage > 0 {
		elapsed := time.Since(job.StartedAt)
		estimatedTotal := elapsed * time.Duration(100/job.ProgressPercentage)
		remaining := estimatedTotal - elapsed
		if remaining > 0 {
			job.EstimatedTimeLeft = remaining.Round(time.Second).String()
		} else {
			job.EstimatedTimeLeft = "completing..."
		}
	}

	return nil
}

// UpdateBatchSyncJobProgress actualiza el progreso de un job por lotes
func (js *JobService) UpdateBatchSyncJobProgress(jobID string, updateFunc func(*dto.BatchSyncJobProgress)) error {
	js.mu.Lock()
	defer js.mu.Unlock()

	job, exists := js.batchJobs[jobID]
	if !exists {
		return fmt.Errorf("batch job not found: %s", jobID)
	}

	updateFunc(job)
	job.LastUpdated = time.Now()

	// Calcular porcentaje de progreso
	if job.TotalCompanies > 0 {
		job.ProgressPercentage = float64(job.CompletedCompanies) / float64(job.TotalCompanies) * 100
	}

	// Calcular tiempo estimado restante
	if job.CompletedCompanies > 0 && job.ProgressPercentage > 0 {
		elapsed := time.Since(job.StartedAt)
		estimatedTotal := elapsed * time.Duration(100/job.ProgressPercentage)
		remaining := estimatedTotal - elapsed
		if remaining > 0 {
			job.EstimatedTimeLeft = remaining.Round(time.Second).String()
		} else {
			job.EstimatedTimeLeft = "completing..."
		}
	}

	return nil
}

// CompleteSyncJob marca un job como completado
func (js *JobService) CompleteSyncJob(jobID string, result *dto.SyncResponse) error {
	return js.UpdateSyncJobProgress(jobID, func(job *dto.SyncJobProgress) {
		job.Status = dto.JobStatusCompleted
		job.ProcessedCustomers = result.ProcessedCustomers
		job.ProcessedSuppliers = result.ProcessedSuppliers
		job.ProcessedRecords = result.TotalProcessed
		job.ErrorsCount = len(result.Errors)
		job.Errors = result.Errors
		job.ProgressPercentage = 100.0
		job.EstimatedTimeLeft = "completed"
		now := time.Now()
		job.CompletedAt = &now
	})
}

// FailSyncJob marca un job como fallido
func (js *JobService) FailSyncJob(jobID string, err error) error {
	return js.UpdateSyncJobProgress(jobID, func(job *dto.SyncJobProgress) {
		job.Status = dto.JobStatusFailed
		job.Errors = append(job.Errors, err.Error())
		job.ErrorsCount = len(job.Errors)
		job.EstimatedTimeLeft = "failed"
		now := time.Now()
		job.CompletedAt = &now
	})
}

// CompleteBatchSyncJob marca un job por lotes como completado
func (js *JobService) CompleteBatchSyncJob(jobID string) error {
	return js.UpdateBatchSyncJobProgress(jobID, func(job *dto.BatchSyncJobProgress) {
		job.Status = dto.JobStatusCompleted
		job.ProgressPercentage = 100.0
		job.EstimatedTimeLeft = "completed"
		job.CurrentCompany = ""
		now := time.Now()
		job.CompletedAt = &now
	})
}

// StartSyncJob marca un job como iniciado
func (js *JobService) StartSyncJob(jobID string, totalRecords int) error {
	return js.UpdateSyncJobProgress(jobID, func(job *dto.SyncJobProgress) {
		job.Status = dto.JobStatusRunning
		job.TotalRecords = totalRecords
		job.StartedAt = time.Now()
	})
}

// StartBatchSyncJob marca un job por lotes como iniciado
func (js *JobService) StartBatchSyncJob(jobID string) error {
	return js.UpdateBatchSyncJobProgress(jobID, func(job *dto.BatchSyncJobProgress) {
		job.Status = dto.JobStatusRunning
		job.StartedAt = time.Now()
	})
}

// AddDetailedError agrega un error detallado al job
func (js *JobService) AddDetailedError(jobID string, detailedError dto.DetailedError) error {
	return js.UpdateSyncJobProgress(jobID, func(job *dto.SyncJobProgress) {
		job.DetailedErrors = append(job.DetailedErrors, detailedError)
		job.Errors = append(job.Errors, detailedError.ErrorMessage)
		job.ErrorsCount = len(job.DetailedErrors)

		// Actualizar resumen de errores
		job.ErrorSummary.UpdateErrorSummary(job.DetailedErrors)
	})
}

// AddDetailedErrors agrega múltiples errores detallados al job
func (js *JobService) AddDetailedErrors(jobID string, detailedErrors []dto.DetailedError) error {
	return js.UpdateSyncJobProgress(jobID, func(job *dto.SyncJobProgress) {
		job.DetailedErrors = append(job.DetailedErrors, detailedErrors...)

		// Agregar mensajes simples también
		for _, err := range detailedErrors {
			job.Errors = append(job.Errors, err.ErrorMessage)
		}

		job.ErrorsCount = len(job.DetailedErrors)

		// Actualizar resumen de errores
		job.ErrorSummary.UpdateErrorSummary(job.DetailedErrors)
	})
}

// GetErrorSummary obtiene un resumen de errores para un job
func (js *JobService) GetErrorSummary(jobID string) (*dto.ErrorSummary, error) {
	js.mu.RLock()
	defer js.mu.RUnlock()

	// Debug: Mostrar todos los jobs disponibles
	fmt.Printf("DEBUG - Jobs disponibles en memoria: %d\n", len(js.jobs))
	for id, job := range js.jobs {
		fmt.Printf("DEBUG - Job ID: %s, Status: %s, TotalErrors: %d\n",
			id, job.Status, job.ErrorSummary.TotalErrors)
	}

	job, exists := js.jobs[jobID]
	if !exists {
		return nil, fmt.Errorf("job not found: %s", jobID)
	}

	return &job.ErrorSummary, nil
}

// GetDetailedErrors obtiene todos los errores detallados para un job
func (js *JobService) GetDetailedErrors(jobID string) ([]dto.DetailedError, error) {
	js.mu.RLock()
	defer js.mu.RUnlock()

	job, exists := js.jobs[jobID]
	if !exists {
		return nil, fmt.Errorf("job not found: %s", jobID)
	}

	return job.DetailedErrors, nil
}
