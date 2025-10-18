package models

import (
	"time"
)

// ImportJob representa el estado de un proceso de importación de ciudadanos.
// JobID es un UUID generado, actúa como clave primaria.
type ImportJob struct {
	JobID         string    `gorm:"primaryKey;type:char(36)" json:"job_id"`
	State         string    `gorm:"type:varchar(20)" json:"state"` // pending, running, completed, failed
	TotalRows     int       `json:"total_rows"`
	ProcessedRows int       `json:"processed_rows"`
	CreatedCount  int       `json:"created_count"`
	Errors        string    `gorm:"type:json" json:"errors"` // JSON array de errors por fila
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}
