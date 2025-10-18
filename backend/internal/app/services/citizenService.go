package services

import (
	"errors"
	"fmt"
	"megabaseGo/internal/app/dto"
	"megabaseGo/internal/database"
	"megabaseGo/internal/logger"
	"megabaseGo/internal/models"
	"mime/multipart"
	"strings"
	"time"

	"github.com/go-playground/validator/v10"
	"github.com/sirupsen/logrus"
	"github.com/xuri/excelize/v2"
	"gorm.io/gorm"
)

// CitizenService maneja la lógica de negocio para ciudadanos/contribuyentes
// Piensa en este service como el "cerebro" que toma decisiones inteligentes
// sobre cómo manejar los datos de contribuyentes ecuatorianos
type CitizenService struct{}

// NewCitizenService crea una nueva instancia del servicio
func NewCitizenService() *CitizenService {
	return &CitizenService{}
}

// GetAllCitizens obtiene todos los ciudadanos con filtros opcionales
// Este método es inteligente - permite filtrar por múltiples criterios
func (s *CitizenService) GetAllCitizens(filters *dto.CitizenSearchFilters) ([]dto.CitizenResponse, error) {
	db := database.GetDB()
	var citizens []models.Citizen

	// Construir la query base
	query := db.Model(&models.Citizen{})

	// Establecer valores por defecto de paginación
	page := 1
	pageSize := 10

	// Aplicar filtros si están presentes
	// Esto es como construir una búsqueda personalizada paso a paso
	if filters != nil {
		// Usar valores de filtros si están presentes
		if filters.Page > 0 {
			page = filters.Page
		}
		if filters.PageSize > 0 {
			pageSize = filters.PageSize
		}

		// Filtro de búsqueda general - busca en múltiples campos
		if filters.Search != nil && *filters.Search != "" {
			searchTerm := "%" + *filters.Search + "%"
			query = query.Where(`
				numero_identificacion ILIKE ? OR 
				COALESCE(nombre, '') ILIKE ? OR 
				email ILIKE ? OR 
				COALESCE(razon_social, '') ILIKE ? OR
				COALESCE(nombre_comercial, '') ILIKE ?
			`, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm)
		}

		// Filtros específicos
		if filters.TipoIdentificacion != nil {
			query = query.Where("tipo_identificacion = ?", *filters.TipoIdentificacion)
		}
		if filters.EstadoContribuyente != nil {
			query = query.Where("estado_contribuyente = ?", *filters.EstadoContribuyente)
		}
		if filters.Regimen != nil {
			query = query.Where("regimen ILIKE ?", "%"+*filters.Regimen+"%")
		}
		if filters.Pais != nil {
			query = query.Where("pais ILIKE ?", "%"+*filters.Pais+"%")
		}
		if filters.Provincia != nil {
			query = query.Where("provincia ILIKE ?", "%"+*filters.Provincia+"%")
		}
		if filters.Ciudad != nil {
			query = query.Where("ciudad ILIKE ?", "%"+*filters.Ciudad+"%")
		}
		if filters.ObligadoContabilidad != nil {
			query = query.Where("obligado_contabilidad = ?", *filters.ObligadoContabilidad)
		}
	}

	// Aplicar paginación SIEMPRE (no solo cuando hay filtros)
	// Esto es importante para no sobrecargar el sistema con muchos resultados
	offset := (page - 1) * pageSize
	query = query.Offset(offset).Limit(pageSize)

	// Ejecutar la consulta
	if err := query.Find(&citizens).Error; err != nil {
		return nil, err
	}

	// Convertir a DTOs de respuesta
	var responses []dto.CitizenResponse
	for _, citizen := range citizens {
		responses = append(responses, *s.toCitizenResponse(&citizen))
	}

	return responses, nil
}

// GetAllCitizensWithTotal obtiene ciudadanos con información de paginación
func (s *CitizenService) GetAllCitizensWithTotal(filters *dto.CitizenSearchFilters) ([]dto.CitizenResponse, int64, error) {
	db := database.GetDB()
	var citizens []models.Citizen

	// Construir la query base para el conteo total
	baseQuery := db.Model(&models.Citizen{})

	// Establecer valores por defecto de paginación
	page := 1
	pageSize := 10

	// Aplicar filtros si están presentes
	if filters != nil {
		// Usar valores de filtros si están presentes
		if filters.Page > 0 {
			page = filters.Page
		}
		if filters.PageSize > 0 {
			pageSize = filters.PageSize
		}

		// Filtro de búsqueda general - busca en múltiples campos
		if filters.Search != nil && *filters.Search != "" {
			searchTerm := "%" + *filters.Search + "%"
			baseQuery = baseQuery.Where(`
				numero_identificacion ILIKE ? OR 
				COALESCE(nombre, '') ILIKE ? OR 
				email ILIKE ? OR 
				COALESCE(razon_social, '') ILIKE ? OR
				COALESCE(nombre_comercial, '') ILIKE ?
			`, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm)
		}

		// Filtros específicos
		if filters.TipoIdentificacion != nil {
			baseQuery = baseQuery.Where("tipo_identificacion = ?", *filters.TipoIdentificacion)
		}
		if filters.EstadoContribuyente != nil {
			baseQuery = baseQuery.Where("estado_contribuyente = ?", *filters.EstadoContribuyente)
		}
		if filters.Regimen != nil {
			baseQuery = baseQuery.Where("regimen ILIKE ?", "%"+*filters.Regimen+"%")
		}
		if filters.Pais != nil {
			baseQuery = baseQuery.Where("pais ILIKE ?", "%"+*filters.Pais+"%")
		}
		if filters.Provincia != nil {
			baseQuery = baseQuery.Where("provincia ILIKE ?", "%"+*filters.Provincia+"%")
		}
		if filters.Ciudad != nil {
			baseQuery = baseQuery.Where("ciudad ILIKE ?", "%"+*filters.Ciudad+"%")
		}
		if filters.ObligadoContabilidad != nil {
			baseQuery = baseQuery.Where("obligado_contabilidad = ?", *filters.ObligadoContabilidad)
		}
	}

	// Contar el total de registros (sin paginación)
	var totalCount int64
	if err := baseQuery.Count(&totalCount).Error; err != nil {
		return nil, 0, err
	}

	// Aplicar paginación a la query
	offset := (page - 1) * pageSize
	query := baseQuery.Offset(offset).Limit(pageSize)

	// Ejecutar la consulta con paginación
	if err := query.Find(&citizens).Error; err != nil {
		return nil, 0, err
	}

	// Convertir a DTOs de respuesta
	var responses []dto.CitizenResponse
	for _, citizen := range citizens {
		responses = append(responses, *s.toCitizenResponse(&citizen))
	}

	return responses, totalCount, nil
}

// GetCitizenByID obtiene un ciudadano por su ID
func (s *CitizenService) GetCitizenByID(id uint) (*dto.CitizenResponse, error) {
	db := database.GetDB()
	var citizen models.Citizen

	if err := db.First(&citizen, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("citizen not found")
		}
		return nil, err
	}

	return s.toCitizenResponse(&citizen), nil
}

// GetCitizenByEmail busca un ciudadano por email
// Email debe ser único en el sistema
func (s *CitizenService) GetCitizenByEmail(email string) (*dto.CitizenResponse, error) {
	db := database.GetDB()
	var citizen models.Citizen

	if err := db.Where("email = ?", email).First(&citizen).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("ciudadano no encontrado")
		}
		return nil, err
	}

	return s.toCitizenResponse(&citizen), nil
}

// GetCitizenByNumeroIdentificacion busca por número de identificación
// Este es el método más importante - la identificación fiscal es única por ley
func (s *CitizenService) GetCitizenByNumeroIdentificacion(numero string) (*dto.CitizenResponse, error) {
	db := database.GetDB()
	var citizen models.Citizen

	if err := db.Where("numero_identificacion = ?", numero).First(&citizen).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("citizen not found with this identification number")
		}
		return nil, err
	}

	return s.toCitizenResponse(&citizen), nil
}

// GetCitizenByRazonSocial busca empresas por razón social
// Solo aplica para empresas (RUC), no para personas naturales
func (s *CitizenService) GetCitizenByRazonSocial(razonSocial string) (*dto.CitizenResponse, error) {
	db := database.GetDB()
	var citizen models.Citizen

	if err := db.Where("razon_social = ?", razonSocial).First(&citizen).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("citizen not found with this razon social")
		}
		return nil, err
	}

	return s.toCitizenResponse(&citizen), nil
}

// CreateCitizen crea un nuevo ciudadano con todas las validaciones necesarias
// Este método usa transacciones para garantizar atomicidad (como DB::beginTransaction en Laravel)
func (s *CitizenService) CreateCitizen(req *dto.CreateCitizenRequest) (*dto.CitizenResponse, error) {
	db := database.GetDB()

	// Iniciar transacción (equivalente a DB::beginTransaction() en Laravel)
	tx := db.Begin()
	if tx.Error != nil {
		return nil, errors.New("failed to begin transaction")
	}

	// Defer para rollback automático en caso de panic (como try/catch en Laravel)
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
			panic(r) // Re-lanzar el panic después del rollback
		}
	}()

	// VALIDACIONES PRE-CREACIÓN (fuera de la transacción para mejor performance)
	// VALIDACIÓN 1: Verificar que el número de identificación no exista
	if err := s.validateUniqueNumeroIdentificacion(req.NumeroIdentificacion, 0); err != nil {
		tx.Rollback()
		return nil, err
	}

	// VALIDACIÓN 2: Verificar que el email no exista
	if err := s.validateUniqueEmail(req.Email, 0); err != nil {
		tx.Rollback()
		return nil, err
	}

	// VALIDACIÓN 3: Si es empresa, verificar que la razón social no exista
	if req.RazonSocial != nil && *req.RazonSocial != "" {
		if err := s.validateUniqueRazonSocial(*req.RazonSocial, 0); err != nil {
			tx.Rollback()
			return nil, err
		}
	}

	// VALIDACIÓN 3b: Si hay nombre comercial, verificar que no exista
	if req.NombreComercial != nil && *req.NombreComercial != "" {
		if err := s.validateUniqueNombreComercial(*req.NombreComercial, 0); err != nil {
			tx.Rollback()
			return nil, err
		}
	}

	// VALIDACIÓN 4: Verificar consistencia entre tipo de identificación y datos
	if err := s.validateCitizenDataConsistency(req); err != nil {
		tx.Rollback()
		return nil, err
	}

	// Crear el modelo desde el DTO
	citizen := s.createCitizenFromRequest(req)

	// OPERACIÓN PRINCIPAL: Guardar en base de datos dentro de la transacción
	if err := tx.Create(&citizen).Error; err != nil {
		// Rollback automático en caso de error (equivalente a DB::rollback() en Laravel)
		tx.Rollback()

		// Detectar violaciones de constraint únicas y devolver mensajes más claros
		errStr := err.Error()
		if strings.Contains(errStr, "duplicate key") || strings.Contains(errStr, "unique") || strings.Contains(errStr, "violates unique") {
			if strings.Contains(errStr, "idx_citizens_numero_identificacion") || strings.Contains(errStr, "numero_identificacion") {
				return nil, errors.New("identification number already exists")
			}
			if strings.Contains(errStr, "idx_citizens_nombre_comercial") || strings.Contains(errStr, "nombre_comercial") {
				return nil, errors.New("nombre_comercial already exists")
			}
			if strings.Contains(errStr, "idx_citizens_razon_social") || strings.Contains(errStr, "razon_social") {
				return nil, errors.New("razon_social already exists")
			}
			// Fallback: devolver el error original para mayor detalle
			return nil, errors.New(fmt.Sprintf("unique constraint violation: %s", errStr))
		}
		return nil, errors.New("failed to create citizen: " + errStr)
	}

	// VALIDACIONES POST-CREACIÓN (aquí es donde brilla la transacción)
	// Ejemplo: Verificar que se creó correctamente, validar reglas de negocio complejas, etc.
	// Si alguna de estas falla, el rollback es automático

	// Confirmar transacción (equivalente a DB::commit() en Laravel)
	if err := tx.Commit().Error; err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return s.toCitizenResponse(&citizen), nil
}

// UpdateCitizen actualiza un ciudadano existente
// Usa transacciones para garantizar atomicidad en las actualizaciones
func (s *CitizenService) UpdateCitizen(id uint, req *dto.UpdateCitizenRequest) (*dto.CitizenResponse, error) {
	db := database.GetDB()
	var citizen models.Citizen

	// Iniciar transacción (equivalente a DB::beginTransaction() en Laravel)
	tx := db.Begin()
	if tx.Error != nil {
		return nil, errors.New("failed to begin transaction")
	}

	// Defer para rollback automático en caso de panic
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
			panic(r)
		}
	}()

	// Obtener ciudadano existente dentro de la transacción
	if err := tx.First(&citizen, id).Error; err != nil {
		tx.Rollback()
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("citizen not found")
		}
		return nil, err
	}

	// Validar cambios únicos si se están modificando
	if req.NumeroIdentificacion != nil && *req.NumeroIdentificacion != citizen.NumeroIdentificacion {
		if err := s.validateUniqueNumeroIdentificacion(*req.NumeroIdentificacion, id); err != nil {
			tx.Rollback()
			return nil, err
		}
	}

	if req.Email != nil && *req.Email != citizen.Email {
		if err := s.validateUniqueEmail(*req.Email, id); err != nil {
			tx.Rollback()
			return nil, err
		}
	}

	if req.RazonSocial != nil && *req.RazonSocial != "" {
		// Comparar con el valor actual (que puede ser nil)
		currentRazonSocial := ""
		if citizen.RazonSocial != nil {
			currentRazonSocial = *citizen.RazonSocial
		}
		if *req.RazonSocial != currentRazonSocial {
			if err := s.validateUniqueRazonSocial(*req.RazonSocial, id); err != nil {
				tx.Rollback()
				return nil, err
			}
		}
	}

	// Aplicar cambios al modelo
	s.applyCitizenUpdates(&citizen, req)

	// Guardar cambios dentro de la transacción
	if err := tx.Save(&citizen).Error; err != nil {
		tx.Rollback()
		return nil, errors.New("failed to update citizen")
	}

	// Confirmar transacción (equivalente a DB::commit() en Laravel)
	if err := tx.Commit().Error; err != nil {
		return nil, errors.New("failed to commit transaction: " + err.Error())
	}

	return s.toCitizenResponse(&citizen), nil
}

// DeleteCitizen elimina un ciudadano (soft delete)
// Usa transacciones para garantizar atomicidad en la eliminación
func (s *CitizenService) DeleteCitizen(id uint) error {
	db := database.GetDB()

	// Iniciar transacción (equivalente a DB::beginTransaction() en Laravel)
	tx := db.Begin()
	if tx.Error != nil {
		return errors.New("failed to begin transaction")
	}

	// Defer para rollback automático en caso de panic
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
			panic(r)
		}
	}()

	// Verificar que el ciudadano existe dentro de la transacción
	var citizen models.Citizen
	if err := tx.First(&citizen, id).Error; err != nil {
		tx.Rollback()
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return errors.New("citizen not found")
		}
		return err
	}

	// Soft delete - GORM automáticamente maneja el DeletedAt
	if err := tx.Delete(&citizen).Error; err != nil {
		tx.Rollback()
		return err
	}

	// Confirmar transacción (equivalente a DB::commit() en Laravel)
	if err := tx.Commit().Error; err != nil {
		return errors.New("failed to commit transaction: " + err.Error())
	}

	return nil
}

// ImportCitizensFromExcel lee un archivo Excel y crea ciudadanos según cada fila.
func (s *CitizenService) ImportCitizensFromExcel(fileHeader *multipart.FileHeader) (dto.ImportSummary, error) {
	var summary dto.ImportSummary
	// Abrir archivo
	f, err := fileHeader.Open()
	if err != nil {
		return summary, err
	}
	defer f.Close()

	// Leer Excel
	excelFile, err := excelize.OpenReader(f)
	if err != nil {
		return summary, err
	}
	rows, err := excelFile.GetRows("Sheet1")
	if err != nil {
		return summary, err
	}

	// Total de filas (sin contar header)
	summary.TotalRows = len(rows) - 1

	// Validador
	validate := validator.New()

	// Iterar filas de datos
	for idx, row := range rows[1:] {
		rowNum := idx + 2

		// Validar que la fila no esté completamente vacía
		if len(row) == 0 || (len(row) > 0 && strings.TrimSpace(row[0]) == "") {
			logger.Debug.WithFields(logrus.Fields{
				"row":       rowNum,
				"operation": "ImportCitizensFromExcel",
				"status":    "skipped_empty_row",
			}).Info("Saltando fila vacía")
			continue
		}

		// Mapear columnas a DTO de creación
		var req dto.CreateCitizenRequest

		// Campos obligatorios con validación
		if len(row) > 0 && strings.TrimSpace(row[0]) != "" {
			req.NumeroIdentificacion = strings.TrimSpace(row[0])
		} else {
			summary.Errors = append(summary.Errors, dto.ImportError{
				Row:    rowNum,
				Errors: []string{"NumeroIdentificacion es obligatorio"},
			})
			continue
		}

		if len(row) > 1 && strings.TrimSpace(row[1]) != "" {
			tipoId := strings.TrimSpace(row[1])
			// Validar que sea un tipo válido
			if tipoId != "04" && tipoId != "05" && tipoId != "06" && tipoId != "07" {
				summary.Errors = append(summary.Errors, dto.ImportError{
					Row:    rowNum,
					Errors: []string{fmt.Sprintf("TipoIdentificacion inválido: %s. Debe ser 04, 05, 06 o 07", tipoId)},
				})
				continue
			}
			req.TipoIdentificacion = tipoId
		} else {
			summary.Errors = append(summary.Errors, dto.ImportError{
				Row:    rowNum,
				Errors: []string{"TipoIdentificacion es obligatorio"},
			})
			continue
		}

		if len(row) > 2 && strings.TrimSpace(row[2]) != "" {
			req.Email = strings.TrimSpace(row[2])
		} else {
			summary.Errors = append(summary.Errors, dto.ImportError{
				Row:    rowNum,
				Errors: []string{"Email es obligatorio"},
			})
			continue
		}

		// Campos opcionales con validación de cadenas vacías
		if len(row) > 3 && strings.TrimSpace(row[3]) != "" {
			req.Celular = strings.TrimSpace(row[3])
		}
		if len(row) > 4 && strings.TrimSpace(row[4]) != "" {
			req.Convencional = strings.TrimSpace(row[4])
		}
		if len(row) > 5 && strings.TrimSpace(row[5]) != "" {
			req.DireccionPrincipal = strings.TrimSpace(row[5])
		}
		if len(row) > 6 && strings.TrimSpace(row[6]) != "" {
			req.Pais = strings.TrimSpace(row[6])
		}
		if len(row) > 7 && strings.TrimSpace(row[7]) != "" {
			req.Provincia = strings.TrimSpace(row[7])
		}
		if len(row) > 8 && strings.TrimSpace(row[8]) != "" {
			req.Ciudad = strings.TrimSpace(row[8])
		}

		// Mapear resto de columnas según el formato del Excel
		// Columna 9: nombre
		if len(row) > 9 && strings.TrimSpace(row[9]) != "" {
			nombre := strings.TrimSpace(row[9])
			req.Nombre = &nombre
		}

		// Columna 10: fecha_nacimiento - por ahora como string, se puede parsear después
		// if len(row) > 10 && strings.TrimSpace(row[10]) != "" {
		//     // Aquí se podría parsear la fecha si es necesario
		// }

		// Columna 11: nacionalidad
		if len(row) > 11 && strings.TrimSpace(row[11]) != "" {
			nacionalidad := strings.TrimSpace(row[11])
			req.Nacionalidad = &nacionalidad
		}

		// Columna 12: estado_civil
		if len(row) > 12 && strings.TrimSpace(row[12]) != "" {
			estadoCivil := strings.TrimSpace(row[12])
			req.EstadoCivil = &estadoCivil
		}

		// Columna 13: genero
		if len(row) > 13 && strings.TrimSpace(row[13]) != "" {
			genero := strings.TrimSpace(row[13])
			req.Genero = &genero
		}

		// Columna 14: razon_social
		if len(row) > 14 && strings.TrimSpace(row[14]) != "" {
			razonSocial := strings.TrimSpace(row[14])
			req.RazonSocial = &razonSocial
		}

		// Columna 15: nombre_comercial
		if len(row) > 15 && strings.TrimSpace(row[15]) != "" {
			nombreComercial := strings.TrimSpace(row[15])
			req.NombreComercial = &nombreComercial
		}

		// Columna 16: tipo_empresa
		if len(row) > 16 && strings.TrimSpace(row[16]) != "" {
			tipoEmpresa := strings.TrimSpace(row[16])
			req.TipoEmpresa = &tipoEmpresa
		}

		// Columnas 17 y 18: representante legal (se agregará a JSON después)
		var repNombre, repId string
		if len(row) > 17 && strings.TrimSpace(row[17]) != "" {
			repNombre = strings.TrimSpace(row[17])
		}
		if len(row) > 18 && strings.TrimSpace(row[18]) != "" {
			repId = strings.TrimSpace(row[18])
		}

		// Si hay datos de representante legal, crear JSON
		if repNombre != "" || repId != "" {
			repJSON := fmt.Sprintf(`[{"nombre":"%s","identificacion":"%s"}]`, repNombre, repId)
			req.RepresentantesLegales = []byte(repJSON)
		}

		// Columna 19: tipo_contribuyente
		if len(row) > 19 && strings.TrimSpace(row[19]) != "" {
			req.TipoContribuyente = strings.TrimSpace(row[19])
		}

		// Columna 20: estado_contribuyente
		if len(row) > 20 && strings.TrimSpace(row[20]) != "" {
			req.EstadoContribuyente = strings.TrimSpace(row[20])
		}

		// Columna 21: regimen
		if len(row) > 21 && strings.TrimSpace(row[21]) != "" {
			req.Regimen = strings.TrimSpace(row[21])
		}

		// Columna 22: categoria
		if len(row) > 22 && strings.TrimSpace(row[22]) != "" {
			req.Categoria = strings.TrimSpace(row[22])
		}

		// Columna 23: obligado_contabilidad
		if len(row) > 23 && strings.TrimSpace(row[23]) != "" {
			req.ObligadoContabilidad = strings.TrimSpace(row[23])
		}

		// Columna 24: agente_retencion
		if len(row) > 24 && strings.TrimSpace(row[24]) != "" {
			agenteRetencion := strings.TrimSpace(row[24])
			req.AgenteRetencion = &agenteRetencion
		}

		// Columna 25: contribuyente_especial
		if len(row) > 25 && strings.TrimSpace(row[25]) != "" {
			contribuyenteEspecial := strings.TrimSpace(row[25])
			req.ContribuyenteEspecial = &contribuyenteEspecial
		}

		// Columna 26: actividad_economica_principal
		if len(row) > 26 && strings.TrimSpace(row[26]) != "" {
			req.ActividadEconomicaPrincipal = strings.TrimSpace(row[26])
		}

		// Mapear campos de sucursal si están presentes (columnas 27-33)
		var sucursalData map[string]string
		for i := 27; i <= 33; i++ {
			if len(row) > i && strings.TrimSpace(row[i]) != "" {
				if sucursalData == nil {
					sucursalData = make(map[string]string)
				}
				switch i {
				case 27:
					sucursalData["estado"] = strings.TrimSpace(row[i])
				case 28:
					sucursalData["matriz"] = strings.TrimSpace(row[i])
				case 29:
					sucursalData["direccion_completa"] = strings.TrimSpace(row[i])
				case 30:
					sucursalData["tipo_establecimiento"] = strings.TrimSpace(row[i])
				case 31:
					sucursalData["numero_establecimiento"] = strings.TrimSpace(row[i])
				case 32:
					sucursalData["nombre_fantasia_comercial"] = strings.TrimSpace(row[i])
				}
			}
		}

		// Si hay datos de sucursal, crear JSON válido
		if sucursalData != nil {
			sucursalJSON := "{"
			first := true
			for key, value := range sucursalData {
				if !first {
					sucursalJSON += ","
				}
				sucursalJSON += fmt.Sprintf(`"%s":"%s"`, key, value)
				first = false
			}
			sucursalJSON += "}"
			// Envolver en array como espera el modelo
			finalJSON := "[" + sucursalJSON + "]"
			req.Sucursales = []byte(finalJSON)
		}

		// Columna 33: motivo_cancelacion_suspension
		if len(row) > 33 && strings.TrimSpace(row[33]) != "" {
			req.MotivoCancelacionSuspension = strings.TrimSpace(row[33])
		}

		// Agregar campos mínimos obligatorios si no están presentes
		if req.TipoContribuyente == "" {
			req.TipoContribuyente = "CONTRIBUYENTE ORDINARIO"
		}
		if req.EstadoContribuyente == "" {
			req.EstadoContribuyente = "ACTIVO"
		}
		if req.Regimen == "" {
			req.Regimen = "GENERAL"
		}
		if req.ObligadoContabilidad == "" {
			req.ObligadoContabilidad = "NO"
		}
		if req.ActividadEconomicaPrincipal == "" {
			req.ActividadEconomicaPrincipal = "ACTIVIDAD NO ESPECIFICADA"
		}

		logger.Debug.WithFields(logrus.Fields{
			"row":       rowNum,
			"operation": "ImportCitizensFromExcel",
			"status":    "validating",
		}).Info("Validando fila")

		// Validar
		if err := validate.Struct(req); err != nil {
			if ves, ok := err.(validator.ValidationErrors); ok {
				var fieldErrs []string
				for _, fe := range ves {
					fieldErrs = append(fieldErrs, fmt.Sprintf("%s: %s", fe.Field(), fe.Tag()))
				}
				summary.Errors = append(summary.Errors, dto.ImportError{Row: rowNum, Errors: fieldErrs})
				logger.Debug.WithFields(logrus.Fields{
					"row":       rowNum,
					"operation": "ImportCitizensFromExcel",
					"status":    "validation_failed",
					"errors":    fieldErrs,
				}).Error("Validación fallida")
				continue
			}
		}

		// Verificar si ya existe el número de identificación
		existingCount, err := s.checkExistingCitizen(req.NumeroIdentificacion)
		if err != nil {
			summary.Errors = append(summary.Errors, dto.ImportError{Row: rowNum, Errors: []string{fmt.Sprintf("Error verificando duplicados: %s", err.Error())}})
			logger.Debug.WithFields(logrus.Fields{
				"row":       rowNum,
				"operation": "ImportCitizensFromExcel",
				"status":    "duplicate_check_failed",
				"error":     err.Error(),
			}).Error("Error verificando duplicados")
			continue
		}

		if existingCount > 0 {
			summary.Errors = append(summary.Errors, dto.ImportError{Row: rowNum, Errors: []string{fmt.Sprintf("Ya existe un ciudadano con número de identificación: %s", req.NumeroIdentificacion)}})
			logger.Debug.WithFields(logrus.Fields{
				"row":       rowNum,
				"operation": "ImportCitizensFromExcel",
				"status":    "duplicate_found",
				"numero":    req.NumeroIdentificacion,
			}).Info("Registro duplicado encontrado")
			continue
		}

		// Verificar si ya existe el nombre comercial (si aplica)
		if req.NombreComercial != nil && *req.NombreComercial != "" {
			existingNameCount, err := s.checkExistingNombreComercial(*req.NombreComercial)
			if err != nil {
				summary.Errors = append(summary.Errors, dto.ImportError{Row: rowNum, Errors: []string{fmt.Sprintf("Error verificando nombre_comercial: %s", err.Error())}})
				logger.Debug.WithFields(logrus.Fields{
					"row":       rowNum,
					"operation": "ImportCitizensFromExcel",
					"status":    "duplicate_check_failed",
					"error":     err.Error(),
				}).Error("Error verificando duplicados nombre_comercial")
				continue
			}

			if existingNameCount > 0 {
				summary.Errors = append(summary.Errors, dto.ImportError{Row: rowNum, Errors: []string{fmt.Sprintf("Ya existe un registro con nombre_comercial: %s", *req.NombreComercial)}})
				logger.Debug.WithFields(logrus.Fields{
					"row":              rowNum,
					"operation":        "ImportCitizensFromExcel",
					"status":           "duplicate_found",
					"nombre_comercial": *req.NombreComercial,
				}).Info("Registro duplicado encontrado por nombre_comercial")
				continue
			}
		}

		logger.Debug.WithFields(logrus.Fields{
			"row":       rowNum,
			"operation": "ImportCitizensFromExcel",
			"status":    "creating",
		}).Info("Creando registro")

		// Crear registro
		if _, err := s.CreateCitizen(&req); err != nil {
			summary.Errors = append(summary.Errors, dto.ImportError{Row: rowNum, Errors: []string{err.Error()}})
			logger.Debug.WithFields(logrus.Fields{
				"row":       rowNum,
				"operation": "ImportCitizensFromExcel",
				"status":    "creation_failed",
				"error":     err.Error(),
			}).Error("Error al crear registro")
			continue
		}

		summary.CreatedCount++
		logger.Debug.WithFields(logrus.Fields{
			"row":       rowNum,
			"operation": "ImportCitizensFromExcel",
			"status":    "created",
		}).Info("Registro creado exitosamente")
	}
	return summary, nil
}

// --- MÉTODOS DE VALIDACIÓN PRIVADOS ---

// validateUniqueNumeroIdentificacion verifica que el número de identificación sea único
// Permite que una persona tenga tanto cédula (0953331675) como RUC (0953331675001)
// ya que son registros fiscales diferentes para propósitos distintos
func (s *CitizenService) validateUniqueNumeroIdentificacion(numero string, excludeID uint) error {
	db := database.GetDB()
	var count int64

	// Validación simple: solo verificar que el número exacto no exista
	query := db.Model(&models.Citizen{}).Where("numero_identificacion = ?", numero)
	if excludeID > 0 {
		query = query.Where("id != ?", excludeID)
	}

	if err := query.Count(&count).Error; err != nil {
		return errors.New("error validating identification number")
	}

	if count > 0 {
		return errors.New("identification number already exists")
	}

	return nil
} // validateUniqueEmail verifica que el email sea único
func (s *CitizenService) validateUniqueEmail(email string, excludeID uint) error {
	db := database.GetDB()
	var count int64

	query := db.Model(&models.Citizen{}).Where("email = ?", email)
	if excludeID > 0 {
		query = query.Where("id != ?", excludeID)
	}

	if err := query.Count(&count).Error; err != nil {
		return errors.New("error validating email")
	}

	if count > 0 {
		return errors.New("Email ya esta registrado")
	}

	return nil
}

// validateUniqueRazonSocial verifica que la razón social sea única
func (s *CitizenService) validateUniqueRazonSocial(razonSocial string, excludeID uint) error {
	db := database.GetDB()
	var count int64

	query := db.Model(&models.Citizen{}).Where("razon_social = ?", razonSocial)
	if excludeID > 0 {
		query = query.Where("id != ?", excludeID)
	}

	if err := query.Count(&count).Error; err != nil {
		return errors.New("error validating razon social")
	}

	if count > 0 {
		return errors.New("razon social already exists")
	}

	return nil
}

// validateUniqueNombreComercial verifica que el nombre comercial sea único
func (s *CitizenService) validateUniqueNombreComercial(nombreComercial string, excludeID uint) error {
	db := database.GetDB()
	var count int64

	query := db.Model(&models.Citizen{}).Where("nombre_comercial = ?", nombreComercial)
	if excludeID > 0 {
		query = query.Where("id != ?", excludeID)
	}

	if err := query.Count(&count).Error; err != nil {
		return errors.New("error validating nombre comercial")
	}

	if count > 0 {
		return errors.New("nombre_comercial already exists")
	}

	return nil
}

// checkExistingCitizen verifica si ya existe un ciudadano con el número de identificación dado
func (s *CitizenService) checkExistingCitizen(numeroIdentificacion string) (int64, error) {
	db := database.GetDB()
	var count int64

	if err := db.Model(&models.Citizen{}).Where("numero_identificacion = ?", numeroIdentificacion).Count(&count).Error; err != nil {
		return 0, fmt.Errorf("error verificando ciudadano existente: %w", err)
	}

	return count, nil
}

// checkExistingNombreComercial verifica si ya existe un registro con el nombre_comercial dado
func (s *CitizenService) checkExistingNombreComercial(nombreComercial string) (int64, error) {
	db := database.GetDB()
	var count int64

	if err := db.Model(&models.Citizen{}).Where("nombre_comercial = ?", nombreComercial).Count(&count).Error; err != nil {
		return 0, fmt.Errorf("error verificando nombre_comercial existente: %w", err)
	}

	return count, nil
}

// validateCitizenDataConsistency verifica que los datos sean consistentes
// Por ejemplo: si es RUC (04) debe tener razón social, si es cédula (05) debe tener nombre
func (s *CitizenService) validateCitizenDataConsistency(req *dto.CreateCitizenRequest) error {
	switch req.TipoIdentificacion {
	case "04": // RUC - debe ser empresa
		if req.RazonSocial == nil || *req.RazonSocial == "" {
			return errors.New("RUC requires razon_social")
		}
	case "05", "06": // Cédula o Pasaporte - debe ser persona natural
		if req.Nombre == nil || *req.Nombre == "" {
			return errors.New("natural person requires nombre")
		}
	}
	return nil
}

// --- MÉTODOS DE CONVERSIÓN PRIVADOS ---

// createCitizenFromRequest convierte un DTO de creación a modelo
func (s *CitizenService) createCitizenFromRequest(req *dto.CreateCitizenRequest) models.Citizen {
	return models.Citizen{
		// Identificación
		NumeroIdentificacion: req.NumeroIdentificacion,
		TipoIdentificacion:   req.TipoIdentificacion,

		// Contacto
		Email:              req.Email,
		Celular:            req.Celular,
		Convencional:       req.Convencional,
		DireccionPrincipal: req.DireccionPrincipal,
		Pais:               req.Pais,
		Provincia:          req.Provincia,
		Ciudad:             req.Ciudad,

		// Persona Natural
		Nombre:          req.Nombre,
		FechaNacimiento: convertNullableTimeToPointer(req.FechaNacimiento),
		Nacionalidad:    req.Nacionalidad,
		EstadoCivil:     req.EstadoCivil,
		Genero:          req.Genero,

		// Empresa
		RazonSocial:           req.RazonSocial,
		NombreComercial:       req.NombreComercial,
		TipoEmpresa:           req.TipoEmpresa,
		RepresentantesLegales: req.RepresentantesLegales,

		// Tributario
		TipoContribuyente:           req.TipoContribuyente,
		EstadoContribuyente:         req.EstadoContribuyente,
		Regimen:                     req.Regimen,
		Categoria:                   req.Categoria,
		ObligadoContabilidad:        req.ObligadoContabilidad,
		AgenteRetencion:             req.AgenteRetencion,
		ContribuyenteEspecial:       req.ContribuyenteEspecial,
		ActividadEconomicaPrincipal: req.ActividadEconomicaPrincipal,
		Sucursales:                  req.Sucursales,

		// Metadatos
		MotivoCancelacionSuspension: req.MotivoCancelacionSuspension,
	}
}

// applyCitizenUpdates aplica actualizaciones parciales al modelo
func (s *CitizenService) applyCitizenUpdates(citizen *models.Citizen, req *dto.UpdateCitizenRequest) {
	// Solo actualizar campos que no son nulos en el request
	if req.NumeroIdentificacion != nil {
		citizen.NumeroIdentificacion = *req.NumeroIdentificacion
	}
	if req.TipoIdentificacion != nil {
		citizen.TipoIdentificacion = *req.TipoIdentificacion
	}
	if req.Email != nil {
		citizen.Email = *req.Email
	}
	if req.Celular != nil {
		citizen.Celular = *req.Celular
	}
	if req.Convencional != nil {
		citizen.Convencional = *req.Convencional
	}
	if req.DireccionPrincipal != nil {
		citizen.DireccionPrincipal = *req.DireccionPrincipal
	}
	if req.Pais != nil {
		citizen.Pais = *req.Pais
	}
	if req.Provincia != nil {
		citizen.Provincia = *req.Provincia
	}
	if req.Ciudad != nil {
		citizen.Ciudad = *req.Ciudad
	}

	// Persona Natural
	if req.Nombre != nil {
		citizen.Nombre = req.Nombre
	}
	if req.FechaNacimiento != nil {
		citizen.FechaNacimiento = convertNullableTimeToPointer(req.FechaNacimiento)
	}
	if req.Nacionalidad != nil {
		citizen.Nacionalidad = req.Nacionalidad
	}
	if req.EstadoCivil != nil {
		citizen.EstadoCivil = req.EstadoCivil
	}
	if req.Genero != nil {
		citizen.Genero = req.Genero
	}

	// Empresa
	if req.RazonSocial != nil {
		citizen.RazonSocial = req.RazonSocial
	}
	if req.NombreComercial != nil {
		citizen.NombreComercial = req.NombreComercial
	}
	if req.TipoEmpresa != nil {
		citizen.TipoEmpresa = req.TipoEmpresa
	}
	if req.RepresentantesLegales != nil {
		citizen.RepresentantesLegales = req.RepresentantesLegales
	}

	// Tributario - Solo actualizar si el valor no es una cadena vacía
	if req.TipoContribuyente != nil && *req.TipoContribuyente != "" {
		citizen.TipoContribuyente = *req.TipoContribuyente
	}
	if req.EstadoContribuyente != nil && *req.EstadoContribuyente != "" {
		citizen.EstadoContribuyente = *req.EstadoContribuyente
	}
	if req.Regimen != nil && *req.Regimen != "" {
		citizen.Regimen = *req.Regimen
	}
	if req.Categoria != nil && *req.Categoria != "" {
		citizen.Categoria = *req.Categoria
	}
	if req.ObligadoContabilidad != nil && *req.ObligadoContabilidad != "" {
		citizen.ObligadoContabilidad = *req.ObligadoContabilidad
	}
	if req.AgenteRetencion != nil {
		citizen.AgenteRetencion = req.AgenteRetencion
	}
	if req.ContribuyenteEspecial != nil {
		citizen.ContribuyenteEspecial = req.ContribuyenteEspecial
	}
	if req.ActividadEconomicaPrincipal != nil && *req.ActividadEconomicaPrincipal != "" {
		citizen.ActividadEconomicaPrincipal = *req.ActividadEconomicaPrincipal
	}
	if req.Sucursales != nil {
		citizen.Sucursales = req.Sucursales
	}

	// Metadatos
	if req.MotivoCancelacionSuspension != nil && *req.MotivoCancelacionSuspension != "" {
		citizen.MotivoCancelacionSuspension = *req.MotivoCancelacionSuspension
	}
}

// toCitizenResponse convierte un modelo a DTO de respuesta
func (s *CitizenService) toCitizenResponse(citizen *models.Citizen) *dto.CitizenResponse {
	response := &dto.CitizenResponse{
		ID: citizen.ID,

		// Identificación
		NumeroIdentificacion: citizen.NumeroIdentificacion,
		TipoIdentificacion:   citizen.TipoIdentificacion,

		// Contacto
		Email:              citizen.Email,
		Celular:            citizen.Celular,
		Convencional:       citizen.Convencional,
		DireccionPrincipal: citizen.DireccionPrincipal,
		Pais:               citizen.Pais,
		Provincia:          citizen.Provincia,
		Ciudad:             citizen.Ciudad,

		// Persona Natural
		Nombre:          citizen.Nombre,
		FechaNacimiento: citizen.FechaNacimiento,
		Nacionalidad:    citizen.Nacionalidad,
		EstadoCivil:     citizen.EstadoCivil,
		Genero:          citizen.Genero,

		// Empresa
		RazonSocial:           citizen.RazonSocial,
		NombreComercial:       citizen.NombreComercial,
		TipoEmpresa:           citizen.TipoEmpresa,
		RepresentantesLegales: citizen.RepresentantesLegales,

		// Tributario
		TipoContribuyente:           citizen.TipoContribuyente,
		EstadoContribuyente:         citizen.EstadoContribuyente,
		Regimen:                     citizen.Regimen,
		Categoria:                   citizen.Categoria,
		ObligadoContabilidad:        citizen.ObligadoContabilidad,
		AgenteRetencion:             citizen.AgenteRetencion,
		ContribuyenteEspecial:       citizen.ContribuyenteEspecial,
		ActividadEconomicaPrincipal: citizen.ActividadEconomicaPrincipal,
		Sucursales:                  citizen.Sucursales,

		// Metadatos
		MotivoCancelacionSuspension: citizen.MotivoCancelacionSuspension,
		CreatedAt:                   citizen.CreatedAt,
		UpdatedAt:                   citizen.UpdatedAt,
	}

	// Calcular edad si hay fecha de nacimiento
	if citizen.FechaNacimiento != nil {
		age := calculateAge(*citizen.FechaNacimiento)
		response.Edad = &age
	}

	return response
}

// calculateAge calcula la edad basada en la fecha de nacimiento
func calculateAge(birthDate time.Time) int {
	now := time.Now()
	age := now.Year() - birthDate.Year()

	// Ajustar si aún no ha cumplido años este año
	if now.YearDay() < birthDate.YearDay() {
		age--
	}

	return age
}

func (s *CitizenService) ValidateDNI(numeroIdentificacion string) (string, error) {
	return numeroIdentificacion, nil
}

// ImportCitizensFromExcelWithProgress lee un archivo Excel y crea ciudadanos con reporte de progreso incremental
func (s *CitizenService) ImportCitizensFromExcelWithProgress(fileHeader *multipart.FileHeader, jobID string, jobService *ImportJobService) error {
	// Abrir archivo
	f, err := fileHeader.Open()
	if err != nil {
		return err
	}
	defer f.Close()

	// Leer Excel
	excelFile, err := excelize.OpenReader(f)
	if err != nil {
		return err
	}
	rows, err := excelFile.GetRows("Sheet1")
	if err != nil {
		return err
	}

	// Total de filas (sin contar header)
	totalRows := len(rows) - 1
	processedRows := 0
	createdCount := 0
	var importErrors []dto.ImportError

	// Validador
	validate := validator.New()

	logger.Debug.WithFields(logrus.Fields{
		"operation":  "ImportCitizensFromExcelWithProgress",
		"job_id":     jobID,
		"total_rows": totalRows,
	}).Info("Iniciando importación con progreso incremental")

	// Iterar filas de datos con reporte de progreso cada 10 registros o al final
	for idx, row := range rows[1:] {
		rowNum := idx + 2

		// Validar que la fila no esté completamente vacía
		if len(row) == 0 || (len(row) > 0 && strings.TrimSpace(row[0]) == "") {
			processedRows++
			continue
		}

		// Mapear columnas a DTO de creación
		var req dto.CreateCitizenRequest

		// Campos obligatorios con validación
		if len(row) > 0 && strings.TrimSpace(row[0]) != "" {
			req.NumeroIdentificacion = strings.TrimSpace(row[0])
		} else {
			importErrors = append(importErrors, dto.ImportError{
				Row:    rowNum,
				Errors: []string{"Número de identificación es requerido"},
			})
			processedRows++
			continue
		}

		// Tipo de identificación (obligatorio)
		if len(row) > 1 && strings.TrimSpace(row[1]) != "" {
			req.TipoIdentificacion = strings.TrimSpace(row[1])
		} else {
			importErrors = append(importErrors, dto.ImportError{
				Row:    rowNum,
				Errors: []string{"Tipo de identificación es requerido"},
			})
			processedRows++
			continue
		}

		// Email (obligatorio)
		if len(row) > 2 && strings.TrimSpace(row[2]) != "" {
			req.Email = strings.TrimSpace(row[2])
		} else {
			importErrors = append(importErrors, dto.ImportError{
				Row:    rowNum,
				Errors: []string{"Email es requerido"},
			})
			processedRows++
			continue
		}

		// Campos opcionales
		if len(row) > 3 && strings.TrimSpace(row[3]) != "" {
			razonSocial := strings.TrimSpace(row[3])
			req.RazonSocial = &razonSocial
		}
		if len(row) > 4 && strings.TrimSpace(row[4]) != "" {
			nombreComercial := strings.TrimSpace(row[4])
			req.NombreComercial = &nombreComercial
		}
		if len(row) > 5 && strings.TrimSpace(row[5]) != "" {
			nombre := strings.TrimSpace(row[5])
			req.Nombre = &nombre
		}

		// Agregar campos adicionales requeridos con valores por defecto
		req.TipoContribuyente = "PERSONA_NATURAL"
		req.EstadoContribuyente = "ACTIVO"
		req.Regimen = "GENERAL"
		req.ObligadoContabilidad = "NO"
		req.ActividadEconomicaPrincipal = "Actividad no especificada"

		// Validar DTO
		if err := validate.Struct(&req); err != nil {
			var fieldErrs []string
			for _, err := range err.(validator.ValidationErrors) {
				fieldErrs = append(fieldErrs, fmt.Sprintf("Field '%s' failed validation: %s", err.Field(), err.Tag()))
			}
			importErrors = append(importErrors, dto.ImportError{Row: rowNum, Errors: fieldErrs})
			processedRows++
			continue
		}

		// Verificar duplicados
		existingCount, err := s.checkExistingCitizen(req.NumeroIdentificacion)
		if err != nil {
			importErrors = append(importErrors, dto.ImportError{Row: rowNum, Errors: []string{fmt.Sprintf("Error verificando duplicados: %s", err.Error())}})
			processedRows++
			continue
		}

		if existingCount > 0 {
			importErrors = append(importErrors, dto.ImportError{Row: rowNum, Errors: []string{fmt.Sprintf("Ya existe un ciudadano con número de identificación: %s", req.NumeroIdentificacion)}})
			processedRows++
			continue
		}

		// Verificar nombre comercial si existe
		if req.NombreComercial != nil && *req.NombreComercial != "" {
			existingNombreComercialCount, err := s.checkExistingNombreComercial(*req.NombreComercial)
			if err != nil {
				importErrors = append(importErrors, dto.ImportError{Row: rowNum, Errors: []string{fmt.Sprintf("Error verificando nombre_comercial: %s", err.Error())}})
				processedRows++
				continue
			}

			if existingNombreComercialCount > 0 {
				importErrors = append(importErrors, dto.ImportError{Row: rowNum, Errors: []string{fmt.Sprintf("Ya existe un registro con nombre_comercial: %s", *req.NombreComercial)}})
				processedRows++
				continue
			}
		}

		// Crear ciudadano
		_, err = s.CreateCitizen(&req)
		if err != nil {
			importErrors = append(importErrors, dto.ImportError{Row: rowNum, Errors: []string{err.Error()}})
		} else {
			createdCount++
		}

		processedRows++

		// Reportar progreso cada 10 registros o al final
		if processedRows%10 == 0 || processedRows == totalRows {
			err := jobService.UpdateImportProgress(jobID, processedRows, createdCount, importErrors)
			if err != nil {
				logger.Debug.WithFields(logrus.Fields{
					"operation":      "ImportCitizensFromExcelWithProgress",
					"job_id":         jobID,
					"processed_rows": processedRows,
					"error":          err.Error(),
				}).Error("Error actualizando progreso")
			} else {
				logger.Debug.WithFields(logrus.Fields{
					"operation":      "ImportCitizensFromExcelWithProgress",
					"job_id":         jobID,
					"processed_rows": processedRows,
					"created_count":  createdCount,
					"errors_count":   len(importErrors),
				}).Info("Progreso actualizado")
			}
		}
	}

	logger.Debug.WithFields(logrus.Fields{
		"operation":      "ImportCitizensFromExcelWithProgress",
		"job_id":         jobID,
		"total_rows":     totalRows,
		"processed_rows": processedRows,
		"created_count":  createdCount,
		"errors_count":   len(importErrors),
	}).Info("Importación con progreso completada")

	return nil
}

// convertNullableTimeToPointer convierte un *NullableTime a *time.Time
func convertNullableTimeToPointer(nt *dto.NullableTime) *time.Time {
	if nt == nil || !nt.Valid {
		return nil
	}
	return &nt.Time
}
