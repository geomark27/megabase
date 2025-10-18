package models

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"

	"gorm.io/gorm"
)

type Company struct {
	gorm.Model
	Name     string        `gorm:"size:100;not null" json:"name"`
	Host     string        `gorm:"size:100;not null" json:"host"`
	Port     string        `gorm:"size:100;not null" json:"port"`
	Database string        `gorm:"size:100;not null" json:"database"`
	User     string        `gorm:"size:100;not null" json:"user"`
	Password string        `gorm:"size:100;not null" json:"password"`
	Fields   CompanyFields `gorm:"type:json" json:"fields,omitempty"` // Campos adicionales opcionales
	IsActive bool          `gorm:"default:true" json:"is_active"`
}

// CompanyFields es un tipo personalizado para manejar JSON
type CompanyFields map[string]string

// Value implementa el driver.Valuer interface para GORM
func (cf CompanyFields) Value() (driver.Value, error) {
	if cf == nil {
		return nil, nil
	}
	return json.Marshal(cf)
}

// Scan implementa el sql.Scanner interface para GORM
func (cf *CompanyFields) Scan(value interface{}) error {
	if value == nil {
		*cf = make(CompanyFields)
		return nil
	}

	var bytes []byte
	switch v := value.(type) {
	case []byte:
		bytes = v
	case string:
		bytes = []byte(v)
	default:
		return fmt.Errorf("cannot scan %T into CompanyFields", value)
	}

	var result map[string]string
	if err := json.Unmarshal(bytes, &result); err != nil {
		return err
	}

	*cf = CompanyFields(result)
	return nil
}
