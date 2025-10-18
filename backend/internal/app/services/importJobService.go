package services

import (
	"encoding/json"
	"fmt"
	"megabaseGo/internal/app/dto"
	"megabaseGo/internal/database"
	"megabaseGo/internal/models"

	"github.com/google/uuid"
)

// ImportJobService maneja la persistencia y el progreso de jobs de importación
// de ciudadanos desde Excel.
type ImportJobService struct{}

// NewImportJobService crea una instancia de ImportJobService.
func NewImportJobService() *ImportJobService {
	return &ImportJobService{}
}

// CreateImportJob inicia un nuevo job en estado "pending".
func (s *ImportJobService) CreateImportJob(totalRows int) (*dto.AsyncImportJobResponse, error) {
	jobID	:= uuid.New().String()
	job		:= models.ImportJob{
		JobID:         	jobID,
		State:         	"pending",
		TotalRows:		totalRows,
		ProcessedRows:	0,
		CreatedCount:  	0,
		Errors:        	"[]",
	}
	db := database.GetDB()
	if err := db.Create(&job).Error; err != nil {
		return nil, err
	}
	return &dto.AsyncImportJobResponse{JobID: jobID}, nil
}

// UpdateImportProgress actualiza el progreso del job (running).
func (s *ImportJobService) UpdateImportProgress(jobID string, processed, created int, errs []dto.ImportError) error {
	db := database.GetDB()
	errJSON, _ := json.Marshal(errs)
	updates := map[string]interface{}{
		"state":          "running",
		"processed_rows": processed,
		"created_count":  created,
		"errors":         string(errJSON),
	}
	return db.Model(&models.ImportJob{}).Where("job_id = ?", jobID).Updates(updates).Error
}

// CompleteImportJob marca el job como completed.
func (s *ImportJobService) CompleteImportJob(jobID string) error {
	return database.GetDB().Model(&models.ImportJob{}).
		Where("job_id = ?", jobID).
		Update("state", "completed").Error
}

// FailImportJob marca el job como failed y registra un error.
func (s *ImportJobService) FailImportJob(jobID string, errMsg error) error {
	return database.GetDB().Model(&models.ImportJob{}).
		Where("job_id = ?", jobID).
		Updates(map[string]interface{}{
			"state":  "failed",
			"errors": fmt.Sprintf("[{\"error\":\"%v\"}]", errMsg),
		}).Error
}

// GetImportJobProgress retorna el estado actual del job.
func (s *ImportJobService) GetImportJobProgress(jobID string) (*dto.ImportJobProgress, error) {
	var job models.ImportJob
	if err := database.GetDB().First(&job, "job_id = ?", jobID).Error; err != nil {
		return nil, err
	}
	var errs []dto.ImportError
	if err := json.Unmarshal([]byte(job.Errors), &errs); err != nil {
		errs = []dto.ImportError{}
	}
	return &dto.ImportJobProgress{
		JobID:         job.JobID,
		State:         job.State,
		TotalRows:     job.TotalRows,
		ProcessedRows: job.ProcessedRows,
		CreatedCount:  job.CreatedCount,
		Errors:        errs,
	}, nil
}
