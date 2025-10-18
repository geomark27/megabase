package dto

import (
	"encoding/json"
	"strings"
	"time"
)

// NullableTime es un tipo personalizado que maneja fechas que pueden ser null o cadenas vacías
type NullableTime struct {
	Time  time.Time
	Valid bool
}

// UnmarshalJSON implementa json.Unmarshaler para manejar cadenas vacías y null
func (nt *NullableTime) UnmarshalJSON(data []byte) error {
	// Si es null o undefined
	if string(data) == "null" || string(data) == "undefined" {
		nt.Valid = false
		return nil
	}

	// Quitar comillas y espacios
	str := strings.Trim(string(data), `"`)
	str = strings.TrimSpace(str)

	// Si es cadena vacía
	if str == "" {
		nt.Valid = false
		return nil
	}

	// Intentar parsear la fecha
	parsedTime, err := time.Parse("2006-01-02T15:04:05Z07:00", str)
	if err != nil {
		// Intentar otros formatos comunes
		formats := []string{
			"2006-01-02T15:04:05Z",
			"2006-01-02T15:04:05",
			"2006-01-02",
			"2006/01/02",
			"02/01/2006",
		}

		for _, format := range formats {
			if parsedTime, err = time.Parse(format, str); err == nil {
				break
			}
		}

		if err != nil {
			nt.Valid = false
			return nil // No devolver error, simplemente marcar como inválido
		}
	}

	nt.Time = parsedTime
	nt.Valid = true
	return nil
}

// MarshalJSON implementa json.Marshaler
func (nt NullableTime) MarshalJSON() ([]byte, error) {
	if !nt.Valid {
		return []byte("null"), nil
	}
	return json.Marshal(nt.Time)
}

// ToTimePointer convierte a *time.Time para compatibilidad
func (nt *NullableTime) ToTimePointer() *time.Time {
	if !nt.Valid {
		return nil
	}
	return &nt.Time
}
