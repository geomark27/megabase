package dto

// AsyncImportJobResponse se retorna al iniciar la importación asíncrona
// conteniendo el identificador único del job.
type AsyncImportJobResponse struct {
	JobID string `json:"job_id"`
}

// ImportJobProgress representa el estado actual de un job de importación.
type ImportJobProgress struct {
	JobID         string        `json:"job_id"`
	State         string        `json:"state"` // pending, running, completed, failed
	TotalRows     int           `json:"total_rows"`
	ProcessedRows int           `json:"processed_rows"`
	CreatedCount  int           `json:"created_count"`
	Errors        []ImportError `json:"errors"` // Errores detallados por fila
}
