package services

import (
	"fmt"
	"megabaseGo/internal/app/dto"
	app_errors "megabaseGo/internal/app/errors"
	"megabaseGo/internal/database"
	"megabaseGo/internal/logger"
	"megabaseGo/internal/models"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/sirupsen/logrus"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

type CompanyService struct {
	db *gorm.DB
}

func NewCompanyService() *CompanyService {
	return &CompanyService{
		db: database.GetDB(),
	}
}

func (s *CompanyService) validateUniqueName(name string, excludeID uint) error {
	var existingCompany models.Company
	query := s.db.Model(&models.Company{}).Where("name = ?", name)
	if excludeID > 0 {
		query = query.Where("id != ?", excludeID)
	}
	err := query.First(&existingCompany).Error

	if err == nil {
		// Encontramos una compañía, así que devolvemos nuestro error de conflicto tipado.
		return app_errors.NewConflictError(fmt.Sprintf("company name '%s' already exists", name))
	}
	if err != gorm.ErrRecordNotFound {
		// Error inesperado de la base de datos.
		return err
	}
	// gorm.ErrRecordNotFound significa que el nombre está libre, así que no hay error.
	return nil
}

func (s *CompanyService) CreateCompany(req *dto.CreateCompanyRequest) (*dto.CompanyResponse, error) {
	if err := s.validateUniqueName(req.Name, 0); err != nil {
		return nil, err
	}
	company := models.Company{
		Name:     req.Name,
		Host:     req.Host,
		Database: req.Database,
		User:     req.User,
		Password: req.Password,
		Port:     req.Port,
		Fields:   req.Fields,
		IsActive: req.IsActive,
	}
	if err := s.db.Create(&company).Error; err != nil {
		return nil, err
	}
	return toCompanyResponse(&company), nil
}

func (s *CompanyService) GetCompanyByID(id uint) (*dto.CompanyResponse, error) {
	var company models.Company
	if err := s.db.First(&company, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			// Devolvemos nuestro error Not Found tipado.
			return nil, app_errors.NewNotFoundError("company", id)
		}
		return nil, err
	}
	return toCompanyResponse(&company), nil
}

func (s *CompanyService) UpdateCompany(id uint, req *dto.UpdateCompanyRequest) (*dto.CompanyResponse, error) {
	var company models.Company
	if err := s.db.First(&company, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, app_errors.NewNotFoundError("company", id)
		}
		return nil, err
	}
	if req.Name != nil && *req.Name != company.Name {
		if err := s.validateUniqueName(*req.Name, id); err != nil {
			return nil, err
		}
		company.Name = *req.Name
	}
	if req.Host != nil {
		company.Host = *req.Host
	}
	if req.Database != nil {
		company.Database = *req.Database
	}
	if req.User != nil {
		company.User = *req.User
	}
	if req.Password != nil && *req.Password != "" {
		company.Password = *req.Password
	}
	if req.Fields != nil && len(req.Fields) > 0 {
		company.Fields = req.Fields
	}
	if req.IsActive != nil {
		company.IsActive = *req.IsActive
	}
	if req.Port != nil {
		company.Port = *req.Port
	}

	if err := s.db.Save(&company).Error; err != nil {
		return nil, err
	}
	return toCompanyResponse(&company), nil
}

func (s *CompanyService) DeleteCompany(id uint) error {
	var company models.Company
	if err := s.db.First(&company, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return app_errors.NewNotFoundError("company", id)
		}
		return err
	}
	if err := s.db.Delete(&models.Company{}, id).Error; err != nil {
		return err
	}
	return nil
}

func (s *CompanyService) GetCompanies(filters *dto.CompanySearchFilters) ([]dto.CompanyResponse, error) {
	var companies []models.Company
	query := s.db.Model(&models.Company{})
	if filters.Name != nil && *filters.Name != "" {
		query = query.Where("name ILIKE ?", "%"+*filters.Name+"%")
	}
	if filters.IsActive != nil {
		query = query.Where("is_active = ?", *filters.IsActive)
	}
	if err := query.Find(&companies).Error; err != nil {
		return nil, err
	}
	resp := make([]dto.CompanyResponse, 0)
	for _, c := range companies {
		resp = append(resp, *toCompanyResponse(&c))
	}
	return resp, nil
}

// TestConnection verifica si las credenciales de la compañía permiten conectarse a la base de datos externa
func (s *CompanyService) TestConnection(id uint) error {
	// Obtener configuración de la compañía
	var company models.Company
	if err := s.db.First(&company, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return app_errors.NewNotFoundError("company", id)
		}
		return err
	}

	// Determinar tipo de base de datos
	dbType := "mysql"
	if val, ok := company.Fields["database_type"]; ok && val != "" {
		dbType = val
	}

	// Formar DSN y abrir conexión
	var dbConn *gorm.DB
	var err error
	switch dbType {
	case "mysql":
		// Importar driver gorm.io/driver/mysql
		dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local", company.User, company.Password, company.Host, company.Port, company.Database)
		dbConn, err = gorm.Open(mysql.Open(dsn), &gorm.Config{})
	default:
		return fmt.Errorf("unsupported database type '%s'", dbType)
	}
	if err != nil {
		return err
	}

	// Hacer ping a la base de datos
	sqlDB, err := dbConn.DB()
	if err != nil {
		return err
	}
	if err := sqlDB.Ping(); err != nil {
		return err
	}

	return nil
}

// ExtractData extrae datos de las tablas configuradas en la compañía
func (s *CompanyService) ExtractData(id uint) (map[string]interface{}, error) {
	// Obtener configuración de la compañía
	var company models.Company
	if err := s.db.First(&company, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, app_errors.NewNotFoundError("company", id)
		}
		return nil, err
	}

	// Determinar tipo de base de datos
	dbType := "mysql"
	if val, ok := company.Fields["database_type"]; ok && val != "" {
		dbType = val
	}

	// Formar DSN y abrir conexión
	var dbConn *gorm.DB
	var err error
	switch dbType {
	case "mysql":
		dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
			company.User, company.Password, company.Host, company.Port, company.Database)
		dbConn, err = gorm.Open(mysql.Open(dsn), &gorm.Config{})
	default:
		return nil, fmt.Errorf("unsupported database type '%s'", dbType)
	}

	if err != nil {
		return nil, err
	}

	// Obtener configuración de extracción
	tables, ok := company.Fields["tables"]
	if !ok || tables == "" {
		return nil, fmt.Errorf("no tables configured for extraction")
	}

	result := make(map[string]interface{})

	// Procesar cada tabla
	for _, tableName := range strings.Split(tables, ",") {
		tableName = strings.TrimSpace(tableName)

		// Obtener campos para esta tabla
		fieldsKey := tableName + "_fields"
		fields, ok := company.Fields[fieldsKey]
		if !ok || fields == "" {
			continue // Skip si no hay campos configurados para esta tabla
		}

		// Extraer datos de la tabla
		var tableData []map[string]interface{}
		selectedFields := strings.Join(strings.Split(fields, ","), ", ")

		query := fmt.Sprintf("SELECT %s FROM %s", selectedFields, tableName)
		if err := dbConn.Raw(query).Scan(&tableData).Error; err != nil {
			return nil, fmt.Errorf("error extracting data from table %s: %v", tableName, err)
		}

		result[tableName] = tableData
	}

	return result, nil
}

func toCompanyResponse(company *models.Company) *dto.CompanyResponse {
	return &dto.CompanyResponse{
		ID:        company.ID,
		Name:      company.Name,
		Host:      company.Host,
		Database:  company.Database,
		User:      company.User,
		Port:      company.Port,
		Password:  company.Password,
		Fields:    company.Fields,
		IsActive:  company.IsActive,
		CreatedAt: company.CreatedAt,
		UpdatedAt: company.UpdatedAt,
	}
}

// SyncContributorsAsync inicia sincronización asíncrona de una empresa
func (s *CompanyService) SyncContributorsAsync(companyID uint) (*dto.AsyncSyncJobResponse, error) {
	jobService := GetJobService()

	// Crear job
	jobResponse := jobService.CreateSyncJob(companyID)

	// Ejecutar en background
	go func() {
		jobID := jobResponse.JobID

		// Ejecutar sincronización
		result, err := s.syncContributorsWithProgress(companyID, jobID)

		if err != nil {
			jobService.FailSyncJob(jobID, err)
		} else {
			jobService.CompleteSyncJob(jobID, result)
		}
	}()

	return jobResponse, nil
}

// SyncAllActiveCompaniesAsync inicia sincronización asíncrona de todas las empresas
func (s *CompanyService) SyncAllActiveCompaniesAsync() (*dto.BatchSyncJobResponse, error) {
	// Obtener todas las companies activas
	var companies []models.Company
	if err := s.db.Where("is_active = ?", true).Find(&companies).Error; err != nil {
		return nil, fmt.Errorf("error fetching active companies: %w", err)
	}

	jobService := GetJobService()

	// Crear batch job
	batchResponse := jobService.CreateBatchSyncJob(len(companies))

	// Ejecutar en background
	go func() {
		jobID := batchResponse.JobID

		// Marcar como iniciado
		jobService.StartBatchSyncJob(jobID)

		// Procesar cada company
		for i, company := range companies {
			// Actualizar empresa actual
			jobService.UpdateBatchSyncJobProgress(jobID, func(job *dto.BatchSyncJobProgress) {
				job.CurrentCompany = company.Name
			})

			// Crear job individual para esta empresa
			companyJobResponse := jobService.CreateSyncJob(company.ID)
			companyJobID := companyJobResponse.JobID

			// Sincronizar esta empresa
			_, err := s.syncContributorsWithProgress(company.ID, companyJobID)

			// Obtener progreso de la empresa individual
			companyProgress, _ := jobService.GetSyncJobProgress(companyJobID)

			// Actualizar batch job
			jobService.UpdateBatchSyncJobProgress(jobID, func(job *dto.BatchSyncJobProgress) {
				job.CompletedCompanies = i + 1

				// Agregar resultado de esta empresa
				if companyProgress != nil {
					job.CompanyResults = append(job.CompanyResults, *companyProgress)
				}

				if err != nil {
					errorMsg := fmt.Sprintf("Company '%s' (ID: %d) sync failed: %v", company.Name, company.ID, err)
					job.OverallErrors = append(job.OverallErrors, errorMsg)
				}
			})
		}

		// Marcar batch como completado
		jobService.CompleteBatchSyncJob(jobID)
	}()

	return batchResponse, nil
}

// syncContributorsWithProgress ejecuta sincronización con reporte de progreso
func (s *CompanyService) syncContributorsWithProgress(companyID uint, jobID string) (*dto.SyncResponse, error) {
	jobService := GetJobService()

	logger.Debug.WithFields(logrus.Fields{
		"company_id": companyID,
		"job_id":     jobID,
		"operation":  "sync_contributors_with_progress",
	}).Info("Iniciando sincronización con progreso trackeable")

	startTime := time.Now()

	// 1. Extraer datos de la company
	extractedData, err := s.ExtractData(companyID)
	if err != nil {
		return nil, fmt.Errorf("error extracting data: %w", err)
	}

	// 2. Calcular total de registros
	totalCustomers := 0
	totalSuppliers := 0

	if extractedData["customers"] != nil {
		if customers, ok := extractedData["customers"].([]map[string]interface{}); ok {
			totalCustomers = len(customers)
		}
	}

	if extractedData["suppliers"] != nil {
		if suppliers, ok := extractedData["suppliers"].([]map[string]interface{}); ok {
			totalSuppliers = len(suppliers)
		}
	}

	totalRecords := totalCustomers + totalSuppliers

	// Iniciar job con total de registros inicial
	jobService.StartSyncJob(jobID, totalRecords)

	// 3. Configuración
	token := os.Getenv("SRI_TOKEN")
	if token == "" {
		token = "123456789"
	}

	var syncResults dto.SyncResponse
	syncResults.CompanyID = companyID
	syncResults.ProcessedCustomers = 0
	syncResults.ProcessedSuppliers = 0
	syncResults.Errors = []string{}

	// 4. Calcular el total real después de filtrar duplicados
	var actualTotalRecords int = 0

	// Pre-filtrar customers para obtener el total real
	if extractedData["customers"] != nil {
		if customers, ok := extractedData["customers"].([]map[string]interface{}); ok {
			uniqueCustomers := s.filterUniqueContributors(customers, "customer")
			actualTotalRecords += len(uniqueCustomers)
		}
	}

	// Pre-filtrar suppliers para obtener el total real
	if extractedData["suppliers"] != nil {
		if suppliers, ok := extractedData["suppliers"].([]map[string]interface{}); ok {
			uniqueSuppliers := s.filterUniqueContributors(suppliers, "supplier")
			actualTotalRecords += len(uniqueSuppliers)
		}
	}

	// Actualizar el job con el total real después de filtrar duplicados
	jobService.UpdateSyncJobProgress(jobID, func(job *dto.SyncJobProgress) {
		job.TotalRecords = actualTotalRecords
		logger.Debug.WithFields(logrus.Fields{
			"company_id":         companyID,
			"job_id":             jobID,
			"original_total":     totalRecords,
			"actual_total":       actualTotalRecords,
			"duplicates_removed": totalRecords - actualTotalRecords,
		}).Info("Total de registros actualizado después de filtrar duplicados")
	})

	// 5. Procesar customers en lotes optimizados con progreso
	if extractedData["customers"] != nil {
		customers, ok := extractedData["customers"].([]map[string]interface{})
		if ok {
			logger.Debug.WithFields(logrus.Fields{
				"company_id":      companyID,
				"job_id":          jobID,
				"total_customers": len(customers),
			}).Info("Iniciando procesamiento optimizado de customers")

			processed, errors := s.processContributorsInBatchesWithProgress(customers, token, "customer", companyID, jobID)
			syncResults.ProcessedCustomers = processed
			syncResults.Errors = append(syncResults.Errors, errors...)
		}
	}

	// 6. Procesar suppliers en lotes optimizados con progreso
	if extractedData["suppliers"] != nil {
		suppliers, ok := extractedData["suppliers"].([]map[string]interface{})
		if ok {
			logger.Debug.WithFields(logrus.Fields{
				"company_id":      companyID,
				"job_id":          jobID,
				"total_suppliers": len(suppliers),
			}).Info("Iniciando procesamiento optimizado de suppliers")

			processed, errors := s.processContributorsInBatchesWithProgress(suppliers, token, "supplier", companyID, jobID)
			syncResults.ProcessedSuppliers = processed
			syncResults.Errors = append(syncResults.Errors, errors...)
		}
	}

	syncResults.Success = len(syncResults.Errors) == 0
	syncResults.TotalProcessed = syncResults.ProcessedCustomers + syncResults.ProcessedSuppliers

	duration := time.Since(startTime)
	logger.Debug.WithFields(logrus.Fields{
		"company_id":          companyID,
		"job_id":              jobID,
		"success":             syncResults.Success,
		"processed_customers": syncResults.ProcessedCustomers,
		"processed_suppliers": syncResults.ProcessedSuppliers,
		"total_processed":     syncResults.TotalProcessed,
		"errors_count":        len(syncResults.Errors),
		"duration":            duration,
		"avg_time_per_record": duration / time.Duration(max(syncResults.TotalProcessed, 1)),
	}).Info("Sincronización con progreso completada")

	return &syncResults, nil
}

// SyncContributors extrae datos y sincroniza con SRI usando técnicas optimizadas (mantener para compatibilidad)
func (s *CompanyService) SyncContributors(companyID uint) (*dto.SyncResponse, error) {
	logger.Debug.WithFields(logrus.Fields{
		"company_id": companyID,
		"operation":  "sync_contributors_optimized",
	}).Info("Iniciando sincronización optimizada de contribuyentes")

	startTime := time.Now()

	// 1. Extraer datos de la company
	extractedData, err := s.ExtractData(companyID)
	if err != nil {
		return nil, fmt.Errorf("error extracting data: %w", err)
	}

	// 2. Configuración
	token := os.Getenv("SRI_TOKEN")
	if token == "" {
		token = "123456789"
	}

	var syncResults dto.SyncResponse
	syncResults.CompanyID = companyID
	syncResults.ProcessedCustomers = 0
	syncResults.ProcessedSuppliers = 0
	syncResults.Errors = []string{}

	// 3. Procesar customers en lotes optimizados
	if extractedData["customers"] != nil {
		customers, ok := extractedData["customers"].([]map[string]interface{})
		if ok {
			logger.Debug.WithFields(logrus.Fields{
				"company_id":      companyID,
				"total_customers": len(customers),
			}).Info("Iniciando procesamiento optimizado de customers")

			processed, errors := s.processContributorsInBatches(customers, token, "customer", companyID)
			syncResults.ProcessedCustomers = processed
			syncResults.Errors = append(syncResults.Errors, errors...)
		}
	}

	// 4. Procesar suppliers en lotes optimizados
	if extractedData["suppliers"] != nil {
		suppliers, ok := extractedData["suppliers"].([]map[string]interface{})
		if ok {
			logger.Debug.WithFields(logrus.Fields{
				"company_id":      companyID,
				"total_suppliers": len(suppliers),
			}).Info("Iniciando procesamiento optimizado de suppliers")

			processed, errors := s.processContributorsInBatches(suppliers, token, "supplier", companyID)
			syncResults.ProcessedSuppliers = processed
			syncResults.Errors = append(syncResults.Errors, errors...)
		}
	}

	syncResults.Success = len(syncResults.Errors) == 0
	syncResults.TotalProcessed = syncResults.ProcessedCustomers + syncResults.ProcessedSuppliers

	duration := time.Since(startTime)
	logger.Debug.WithFields(logrus.Fields{
		"company_id":          companyID,
		"success":             syncResults.Success,
		"processed_customers": syncResults.ProcessedCustomers,
		"processed_suppliers": syncResults.ProcessedSuppliers,
		"total_processed":     syncResults.TotalProcessed,
		"errors_count":        len(syncResults.Errors),
		"duration":            duration,
		"avg_time_per_record": duration / time.Duration(max(syncResults.TotalProcessed, 1)),
	}).Info("Sincronización optimizada completada")

	return &syncResults, nil
}

// processContributorsInBatches procesa contribuyentes en lotes con optimizaciones
func (s *CompanyService) processContributorsInBatches(contributors []map[string]interface{}, token, contributorType string, companyID uint) (int, []string) {
	// Configuración de lotes
	batchSize := 50
	pauseBetweenBatches := 1 * time.Second
	concurrency := 5 // Procesar hasta 3 registros en paralelo por lote

	totalProcessed := 0
	var allErrors []string
	var mu sync.Mutex

	// Filtrar contribuyentes únicos para evitar duplicados
	uniqueContributors := s.filterUniqueContributors(contributors, contributorType)

	logger.Debug.WithFields(logrus.Fields{
		"company_id":         companyID,
		"contributor_type":   contributorType,
		"original_count":     len(contributors),
		"unique_count":       len(uniqueContributors),
		"duplicates_removed": len(contributors) - len(uniqueContributors),
	}).Info("Contribuyentes filtrados por unicidad")

	// Procesar en lotes
	for i := 0; i < len(uniqueContributors); i += batchSize {
		end := i + batchSize
		if end > len(uniqueContributors) {
			end = len(uniqueContributors)
		}

		batch := uniqueContributors[i:end]
		batchNumber := (i / batchSize) + 1
		totalBatches := (len(uniqueContributors) + batchSize - 1) / batchSize

		logger.Debug.WithFields(logrus.Fields{
			"company_id":       companyID,
			"contributor_type": contributorType,
			"batch_number":     batchNumber,
			"total_batches":    totalBatches,
			"batch_size":       len(batch),
			"batch_start":      i + 1,
			"batch_end":        end,
		}).Info("Procesando lote de contribuyentes")

		// Procesar lote con concurrencia limitada
		batchProcessed, batchErrors := s.processBatchConcurrently(batch, token, contributorType, companyID, concurrency, i)

		mu.Lock()
		totalProcessed += batchProcessed
		allErrors = append(allErrors, batchErrors...)
		mu.Unlock()

		// Pausa entre lotes (excepto el último)
		if end < len(uniqueContributors) {
			logger.Debug.WithFields(logrus.Fields{
				"company_id":       companyID,
				"contributor_type": contributorType,
				"pause_seconds":    pauseBetweenBatches.Seconds(),
				"next_batch":       batchNumber + 1,
			}).Info("Pausa entre lotes para evitar saturar la API")
			time.Sleep(pauseBetweenBatches)
		}
	}

	return totalProcessed, allErrors
}

// processContributorsInBatchesWithProgress procesa contribuyentes en lotes con reporte de progreso
func (s *CompanyService) processContributorsInBatchesWithProgress(contributors []map[string]interface{}, token, contributorType string, companyID uint, jobID string) (int, []string) {
	jobService := GetJobService()

	// Configuración de lotes
	batchSize := 50
	pauseBetweenBatches := 1 * time.Second
	concurrency := 5 // Procesar hasta 5 registros en paralelo por lote

	totalProcessed := 0
	var allErrors []string
	var mu sync.Mutex

	// Filtrar contribuyentes únicos para evitar duplicados
	uniqueContributors := s.filterUniqueContributors(contributors, contributorType)

	logger.Debug.WithFields(logrus.Fields{
		"company_id":         companyID,
		"job_id":             jobID,
		"contributor_type":   contributorType,
		"original_count":     len(contributors),
		"unique_count":       len(uniqueContributors),
		"duplicates_removed": len(contributors) - len(uniqueContributors),
	}).Info("Contribuyentes filtrados por unicidad con progreso")

	totalBatches := (len(uniqueContributors) + batchSize - 1) / batchSize

	// Procesar en lotes
	for i := 0; i < len(uniqueContributors); i += batchSize {
		end := i + batchSize
		if end > len(uniqueContributors) {
			end = len(uniqueContributors)
		}

		batch := uniqueContributors[i:end]
		batchNumber := (i / batchSize) + 1

		// Actualizar progreso del job
		jobService.UpdateSyncJobProgress(jobID, func(job *dto.SyncJobProgress) {
			job.CurrentBatch = batchNumber
			job.TotalBatches = totalBatches
		})

		logger.Debug.WithFields(logrus.Fields{
			"company_id":       companyID,
			"job_id":           jobID,
			"contributor_type": contributorType,
			"batch_number":     batchNumber,
			"total_batches":    totalBatches,
			"batch_size":       len(batch),
			"batch_start":      i + 1,
			"batch_end":        end,
		}).Info("Procesando lote de contribuyentes con progreso")

		// Procesar lote con concurrencia limitada
		batchProcessed, batchErrors := s.processBatchConcurrentlyWithProgress(batch, token, contributorType, companyID, concurrency, i, jobID)

		mu.Lock()
		totalProcessed += batchProcessed
		allErrors = append(allErrors, batchErrors...)

		// Actualizar progreso después de cada lote
		jobService.UpdateSyncJobProgress(jobID, func(job *dto.SyncJobProgress) {
			if contributorType == "customer" {
				job.ProcessedCustomers = totalProcessed
			} else if contributorType == "supplier" {
				job.ProcessedSuppliers = totalProcessed
			}
			job.ProcessedRecords = job.ProcessedCustomers + job.ProcessedSuppliers
			job.ErrorsCount = len(allErrors)
			job.Errors = allErrors
		})
		mu.Unlock()

		// Pausa entre lotes (excepto el último)
		if end < len(uniqueContributors) {
			logger.Debug.WithFields(logrus.Fields{
				"company_id":       companyID,
				"job_id":           jobID,
				"contributor_type": contributorType,
				"pause_seconds":    pauseBetweenBatches.Seconds(),
				"next_batch":       batchNumber + 1,
			}).Info("Pausa entre lotes para evitar saturar la API")
			time.Sleep(pauseBetweenBatches)
		}
	}

	return totalProcessed, allErrors
}

// filterUniqueContributors filtra contribuyentes únicos por número de identificación
func (s *CompanyService) filterUniqueContributors(contributors []map[string]interface{}, contributorType string) []map[string]interface{} {
	seen := make(map[string]bool)
	var unique []map[string]interface{}

	for _, contributor := range contributors {
		var numeroIdentificacion string
		if val, exists := contributor["tax_no"]; exists && val != nil {
			numeroIdentificacion = fmt.Sprintf("%v", val)
		} else if val, exists := contributor["vat_number"]; exists && val != nil {
			numeroIdentificacion = fmt.Sprintf("%v", val)
		}

		numeroIdentificacion = strings.TrimSpace(numeroIdentificacion)
		if numeroIdentificacion != "" && !seen[numeroIdentificacion] {
			seen[numeroIdentificacion] = true
			unique = append(unique, contributor)
		}
	}

	return unique
}

// processBatchConcurrently procesa un lote con concurrencia limitada
func (s *CompanyService) processBatchConcurrently(batch []map[string]interface{}, token, contributorType string, companyID uint, concurrency, batchOffset int) (int, []string) {
	semaphore := make(chan struct{}, concurrency)
	var wg sync.WaitGroup
	var mu sync.Mutex

	processed := 0
	var errors []string

	for j, contributor := range batch {
		wg.Add(1)
		go func(index int, contrib map[string]interface{}) {
			defer wg.Done()

			// Adquirir semáforo
			semaphore <- struct{}{}
			defer func() { <-semaphore }()

			contributorIndex := batchOffset + index + 1

			logger.Debug.WithFields(logrus.Fields{
				"company_id":        companyID,
				"contributor_type":  contributorType,
				"contributor_index": contributorIndex,
			}).Debug("Procesando contribuyente en paralelo")

			if err := s.processContributorOptimized(contrib, token, contributorType); err != nil {
				mu.Lock()
				errorMsg := fmt.Sprintf("%s error (index %d): %v", contributorType, contributorIndex, err)
				errors = append(errors, errorMsg)
				logger.Debug.WithFields(logrus.Fields{
					"company_id":        companyID,
					"contributor_type":  contributorType,
					"contributor_index": contributorIndex,
					"error":             err.Error(),
				}).Error("Error procesando contribuyente")
				mu.Unlock()
			} else {
				mu.Lock()
				processed++
				mu.Unlock()
				logger.Debug.WithFields(logrus.Fields{
					"company_id":        companyID,
					"contributor_type":  contributorType,
					"contributor_index": contributorIndex,
				}).Info("Contribuyente procesado exitosamente")
			}
		}(j, contributor)
	}

	wg.Wait()
	return processed, errors
}

// processBatchConcurrentlyWithProgress procesa un lote con concurrencia limitada y reporte de progreso
func (s *CompanyService) processBatchConcurrentlyWithProgress(batch []map[string]interface{}, token, contributorType string, companyID uint, concurrency, batchOffset int, jobID string) (int, []string) {
	semaphore := make(chan struct{}, concurrency)
	var wg sync.WaitGroup
	var mu sync.Mutex
	jobService := GetJobService()

	processed := 0
	var errors []string
	var detailedErrors []dto.DetailedError

	for j, contributor := range batch {
		wg.Add(1)
		go func(index int, contrib map[string]interface{}) {
			defer wg.Done()

			// Adquirir semáforo
			semaphore <- struct{}{}
			defer func() { <-semaphore }()

			contributorIndex := batchOffset + index + 1

			logger.Debug.WithFields(logrus.Fields{
				"company_id":        companyID,
				"job_id":            jobID,
				"contributor_type":  contributorType,
				"contributor_index": contributorIndex,
			}).Debug("Procesando contribuyente en paralelo con progreso")

			if err := s.processContributorOptimized(contrib, token, contributorType); err != nil {
				mu.Lock()
				errorMsg := fmt.Sprintf("%s error (index %d): %v", contributorType, contributorIndex, err)
				errors = append(errors, errorMsg)

				// Crear error detallado
				detailedError := s.categorizeError(contributorIndex, contributorType, contrib, err)
				detailedErrors = append(detailedErrors, detailedError)

				logger.Debug.WithFields(logrus.Fields{
					"company_id":        companyID,
					"job_id":            jobID,
					"contributor_type":  contributorType,
					"contributor_index": contributorIndex,
					"error":             err.Error(),
					"error_category":    detailedError.ErrorCategory,
					"is_critical":       detailedError.IsCritical,
					"can_retry":         detailedError.CanRetry,
				}).Error("Error procesando contribuyente con progreso")
				mu.Unlock()
			} else {
				mu.Lock()
				processed++
				mu.Unlock()
				logger.Debug.WithFields(logrus.Fields{
					"company_id":        companyID,
					"job_id":            jobID,
					"contributor_type":  contributorType,
					"contributor_index": contributorIndex,
				}).Info("Contribuyente procesado exitosamente con progreso")
			}
		}(j, contributor)
	}

	wg.Wait()

	// Agregar errores detallados al job si hay alguno
	if len(detailedErrors) > 0 {
		jobService.AddDetailedErrors(jobID, detailedErrors)
	}

	return processed, errors
}

// categorizeError categoriza un error y crea un DetailedError
func (s *CompanyService) categorizeError(recordIndex int, contributorType string, contributor map[string]interface{}, err error) dto.DetailedError {
	errorMsg := err.Error()

	// Extraer información del contribuyente
	var identificationNumber, companyName string
	if val, exists := contributor["tax_no"]; exists && val != nil {
		identificationNumber = fmt.Sprintf("%v", val)
	} else if val, exists := contributor["vat_number"]; exists && val != nil {
		identificationNumber = fmt.Sprintf("%v", val)
	}

	if val, exists := contributor["name"]; exists && val != nil {
		companyName = fmt.Sprintf("%v", val)
	} else if val, exists := contributor["company_name"]; exists && val != nil {
		companyName = fmt.Sprintf("%v", val)
	}

	// Categorizar el error basado en el mensaje
	var category, code string
	var isCritical, canRetry bool

	switch {
	// Errores de validación
	case strings.Contains(errorMsg, "no identification number") ||
		strings.Contains(errorMsg, "empty identification number") ||
		strings.Contains(errorMsg, "invalid identification"):
		category = dto.ErrorCategoryValidation
		code = "INVALID_ID"
		isCritical = false
		canRetry = false

	// Errores de formato de datos
	case strings.Contains(errorMsg, "invalid format") ||
		strings.Contains(errorMsg, "parsing") ||
		strings.Contains(errorMsg, "unmarshal"):
		category = dto.ErrorCategoryDataFormat
		code = "FORMAT_ERROR"
		isCritical = false
		canRetry = false

	// Errores de API/SRI
	case strings.Contains(errorMsg, "404") ||
		strings.Contains(errorMsg, "not found") ||
		strings.Contains(errorMsg, "status code: 404"):
		category = dto.ErrorCategoryAPI
		code = "NOT_FOUND_IN_SRI"
		isCritical = false
		canRetry = true

	case strings.Contains(errorMsg, "429") ||
		strings.Contains(errorMsg, "rate limit") ||
		strings.Contains(errorMsg, "too many requests"):
		category = dto.ErrorCategoryAPI
		code = "RATE_LIMIT"
		isCritical = false
		canRetry = true

	case strings.Contains(errorMsg, "500") ||
		strings.Contains(errorMsg, "internal server error"):
		category = dto.ErrorCategoryAPI
		code = "SERVER_ERROR"
		isCritical = true
		canRetry = true

	case strings.Contains(errorMsg, "401") ||
		strings.Contains(errorMsg, "unauthorized") ||
		strings.Contains(errorMsg, "forbidden"):
		category = dto.ErrorCategoryPermissions
		code = "AUTH_ERROR"
		isCritical = true
		canRetry = false

	// Errores de red
	case strings.Contains(errorMsg, "timeout") ||
		strings.Contains(errorMsg, "context deadline exceeded"):
		category = dto.ErrorCategoryTimeout
		code = "TIMEOUT"
		isCritical = false
		canRetry = true

	case strings.Contains(errorMsg, "connection") ||
		strings.Contains(errorMsg, "network") ||
		strings.Contains(errorMsg, "dial"):
		category = dto.ErrorCategoryNetwork
		code = "NETWORK_ERROR"
		isCritical = false
		canRetry = true

	// Errores de base de datos
	case strings.Contains(errorMsg, "duplicate") ||
		strings.Contains(errorMsg, "already exists"):
		category = dto.ErrorCategoryDuplicate
		code = "DUPLICATE_RECORD"
		isCritical = false
		canRetry = false

	case strings.Contains(errorMsg, "database") ||
		strings.Contains(errorMsg, "sql") ||
		strings.Contains(errorMsg, "gorm"):
		category = dto.ErrorCategoryDatabase
		code = "DB_ERROR"
		isCritical = true
		canRetry = true

	// Error desconocido
	default:
		category = dto.ErrorCategoryUnknown
		code = "UNKNOWN_ERROR"
		isCritical = true
		canRetry = true
	}

	// Crear copia segura de rawData sin datos sensibles
	safeRawData := make(map[string]interface{})
	for key, value := range contributor {
		// Excluir campos potencialmente sensibles
		if key != "password" && key != "token" && key != "secret" {
			safeRawData[key] = value
		}
	}

	return dto.CreateDetailedError(
		recordIndex,
		contributorType,
		identificationNumber,
		companyName,
		category,
		code,
		errorMsg,
		isCritical,
		canRetry,
		safeRawData,
	)
}

// processContributorOptimized procesa un contribuyente con optimizaciones
func (s *CompanyService) processContributorOptimized(contributor map[string]interface{}, token, contributorType string) error {
	// Extraer número de identificación
	var numeroIdentificacion string
	if val, exists := contributor["tax_no"]; exists && val != nil {
		numeroIdentificacion = fmt.Sprintf("%v", val)
	} else if val, exists := contributor["vat_number"]; exists && val != nil {
		numeroIdentificacion = fmt.Sprintf("%v", val)
	} else {
		return fmt.Errorf("no identification number found for %s", contributorType)
	}

	numeroIdentificacion = strings.TrimSpace(numeroIdentificacion)
	if numeroIdentificacion == "" {
		return fmt.Errorf("empty identification number for %s", contributorType)
	}

	// Validar formato básico
	if !isValidIdentificationFormat(numeroIdentificacion) {
		return fmt.Errorf("invalid identification format '%s' for %s", numeroIdentificacion, contributorType)
	}

	// Verificar si ya existe en la base de datos para evitar consultas innecesarias
	if exists, err := s.citizenExists(numeroIdentificacion); err != nil {
		logger.Debug.WithFields(logrus.Fields{
			"numero_identificacion": numeroIdentificacion,
			"error":                 err.Error(),
		}).Warn("Error verificando existencia de citizen")
	} else if exists {
		// Solo actualizar campos adicionales si ya existe
		if err := s.updateCitizenExtraFields(numeroIdentificacion, contributor); err != nil {
			logger.Debug.WithFields(logrus.Fields{
				"numero_identificacion": numeroIdentificacion,
				"error":                 err.Error(),
			}).Warn("Error actualizando campos adicionales de citizen existente")
		}
		return nil // Citizen ya existe, no necesita consulta SRI
	}

	// Consultar SRI solo si no existe
	consultService := &ConsultService{}
	consultRequest := &dto.ConsultRequest{
		NumeroIdentificacion: numeroIdentificacion,
		Token:                token,
	}

	_, err := consultService.GetCitizenByNumeroIdentificacion(consultRequest)
	if err != nil {
		return fmt.Errorf("SRI consultation failed for %s '%s': %w", contributorType, numeroIdentificacion, err)
	}

	// Actualizar campos adicionales
	if err := s.updateCitizenExtraFields(numeroIdentificacion, contributor); err != nil {
		logger.Debug.WithFields(logrus.Fields{
			"numero_identificacion": numeroIdentificacion,
			"error":                 err.Error(),
		}).Warn("Error actualizando campos adicionales")
	}

	return nil
}

// citizenExists verifica si un citizen ya existe en la base de datos
func (s *CompanyService) citizenExists(numeroIdentificacion string) (bool, error) {
	var count int64

	err := s.db.Model(&models.Citizen{}).
		Where("numero_identificacion = ?", numeroIdentificacion).
		Count(&count).Error

	return count > 0, err
}

// updateCitizenExtraFields actualiza email y celular si vienen en los datos extraídos
func (s *CompanyService) updateCitizenExtraFields(numeroIdentificacion string, data map[string]interface{}) error {
	var updates = make(map[string]interface{})

	// Extraer email si existe
	if email, exists := data["email"]; exists && email != nil && email != "" {
		updates["email"] = fmt.Sprintf("%v", email)
	}

	// Extraer celular si existe
	if phone, exists := data["phone_number"]; exists && phone != nil && phone != "" {
		updates["celular"] = fmt.Sprintf("%v", phone)
	}

	// Si no hay updates, retornar
	if len(updates) == 0 {
		return nil
	}

	// Actualizar en base de datos
	return s.db.Model(&models.Citizen{}).
		Where("numero_identificacion = ?", numeroIdentificacion).
		Updates(updates).Error
}

// isValidIdentificationFormat valida formato básico de identificación ecuatoriana
func isValidIdentificationFormat(id string) bool {
	// Solo dígitos, 10 o 13 caracteres
	if len(id) != 10 && len(id) != 13 {
		return false
	}

	// Verificar que solo contenga dígitos
	for _, char := range id {
		if char < '0' || char > '9' {
			return false
		}
	}

	return true
}

// helper function
func max(a, b int) int {
	if a > b {
		return a
	}
	return b
}

// SyncAllActiveCompanies sincroniza todas las companies activas
func (s *CompanyService) SyncAllActiveCompanies() (*dto.BatchSyncResponse, error) {
	// Obtener todas las companies activas
	var companies []models.Company
	if err := s.db.Where("is_active = ?", true).Find(&companies).Error; err != nil {
		return nil, fmt.Errorf("error fetching active companies: %w", err)
	}

	var batchResult dto.BatchSyncResponse
	batchResult.TotalCompanies = len(companies)
	batchResult.Results = make([]dto.SyncResponse, 0, len(companies))
	batchResult.OverallErrors = []string{}

	// Sincronizar cada company
	for _, company := range companies {
		syncResult, err := s.SyncContributors(company.ID)
		if err != nil {
			errorMsg := fmt.Sprintf("Company '%s' (ID: %d) sync failed: %v", company.Name, company.ID, err)
			batchResult.OverallErrors = append(batchResult.OverallErrors, errorMsg)

			// Crear resultado de error para esta company
			failedResult := dto.SyncResponse{
				CompanyID:          company.ID,
				Success:            false,
				ProcessedCustomers: 0,
				ProcessedSuppliers: 0,
				TotalProcessed:     0,
				Errors:             []string{err.Error()},
			}
			batchResult.Results = append(batchResult.Results, failedResult)
		} else {
			batchResult.Results = append(batchResult.Results, *syncResult)
			if syncResult.Success {
				batchResult.SuccessfulCompanies++
			}
		}
	}

	batchResult.Success = len(batchResult.OverallErrors) == 0

	return &batchResult, nil
}
