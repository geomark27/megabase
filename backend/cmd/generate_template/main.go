package main

import (
	"fmt"
	"log"

	"github.com/xuri/excelize/v2"
)

func main() {
	f := excelize.NewFile()
	sheet := "Sheet1"

	// Definir encabezados en orden
	headers := []string{
		"numero_identificacion", "tipo_identificacion", "email", "celular", "convencional",
		"direccion_principal", "pais", "provincia", "ciudad", "nombre",
		"fecha_nacimiento", "nacionalidad", "estado_civil", "genero", "razon_social",
		"nombre_comercial", "tipo_empresa",
		// Representante legal
		"rep_nombre", "rep_id",
		// Información tributaria
		"tipo_contribuyente", "estado_contribuyente", "regimen", "categoria", "obligado_contabilidad",
		"agente_retencion", "contribuyente_especial", "actividad_economica_principal",
		// Sucursal
		"sucursal_estado", "sucursal_matriz", "sucursal_direccion_completa", "sucursal_tipo_establecimiento", "sucursal_numero_establecimiento", "sucursal_nombre_fantasia_comercial",
		// Metadato adicional
		"motivo_cancelacion_suspension",
	}

	// Escribir encabezados
	for i, h := range headers {
		col, _ := excelize.ColumnNumberToName(i + 1)
		if err := f.SetCellValue(sheet, col+"1", h); err != nil {
			log.Fatalf("failed to set header: %v", err)
		}
	}

	// Filas de ejemplo: persona natural (2) y empresa (3)
	examples := [][]interface{}{{
		// Persona natural
		"0102030405", "05", "juan.perez@example.com", "0999000111", "",
		"Calle Falsa 123", "Ecuador", "Pichincha", "Quito", "Juan Pérez",
		"1990-05-15", "Ecuatoriano", "SOLTERO", "M", "",
		"", "",
		// Representante legal (none)
		"", "",
		// Tributaria
		"Contribuyente Especial", "ACTIVO", "Régimen General", "", "NO",
		"", "", "Servicios profesionales",
		// Sucursal (none)
		"", "", "", "", "", "",
		// Metadato adicional
		"",
	}, {
		// Empresa
		"1790012345001", "04", "contacto@empresa.com", "0999123456", "025123456",
		"Av. Principal 123", "Ecuador", "Pichincha", "Quito", "",
		"", "", "", "", "Empresa ABC",
		"ABC Comercial", "Sociedad Anónima",
		// Representante ejemplo
		"Juan Pérez", "0102030405",
		// Tributaria ejemplo
		"Contribuyente Especial", "ACTIVO", "Régimen General", "", "SI",
		"", "", "Venta de productos",
		// Sucursal ejemplo
		"ABIERTO", "", "GUAYAS/GUAYAQUIL/ROCAFUERTE/PEDRO CARBO 1021 Y COLON", "MAT", "001", "TECNO-OUTLET",
		// Metadato adicional
		"",
	}}

	// Escribir filas de ejemplo
	for rowIdx, example := range examples {
		row := rowIdx + 2
		for i, v := range example {
			col, _ := excelize.ColumnNumberToName(i + 1)
			cell := fmt.Sprintf("%s%d", col, row)
			if err := f.SetCellValue(sheet, cell, v); err != nil {
				log.Fatalf("failed to set example row %d: %v", row, err)
			}
		}
	}

	// Guardar archivo
	path := "templates/citizen_import_template.xlsx"
	if err := f.SaveAs(path); err != nil {
		log.Fatalf("failed to save file: %v", err)
	}
	log.Printf("Template generado en %s\n", path)
}
