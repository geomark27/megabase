package services

import (
	"context"
	"megabaseGo/internal/logger"
	"sync"
	"time"

	"github.com/sirupsen/logrus"
)

type SchedulerService struct {
	companyService *CompanyService
	ticker         *time.Ticker
	ctx            context.Context
	cancel         context.CancelFunc
	wg             sync.WaitGroup
	running        bool
	mu             sync.RWMutex
}

// NewSchedulerService crea una nueva instancia del servicio de programación
func NewSchedulerService() *SchedulerService {
	ctx, cancel := context.WithCancel(context.Background())

	return &SchedulerService{
		companyService: NewCompanyService(),
		ctx:            ctx,
		cancel:         cancel,
		running:        false,
	}
}

// Start inicia el scheduler y programa las tareas
func (s *SchedulerService) Start() {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.running {
		logger.Debug.Warn("Scheduler ya está ejecutándose")
		return
	}

	logger.Debug.Info("Iniciando scheduler de tareas")

	s.running = true
	s.wg.Add(1)

	go s.schedulerLoop()

	logger.Debug.Info("Scheduler iniciado exitosamente - sincronización programada para las 23:00 diarias")
}

// Stop detiene el scheduler
func (s *SchedulerService) Stop() {
	s.mu.Lock()
	defer s.mu.Unlock()

	if !s.running {
		logger.Debug.Warn("Scheduler ya está detenido")
		return
	}

	logger.Debug.Info("Deteniendo scheduler de tareas")

	s.cancel()
	s.running = false

	if s.ticker != nil {
		s.ticker.Stop()
	}

	s.wg.Wait()
	logger.Debug.Info("Scheduler detenido")
}

// schedulerLoop es el bucle principal del scheduler
func (s *SchedulerService) schedulerLoop() {
	defer s.wg.Done()

	// Calcular cuándo será la próxima ejecución a las 23:00
	nextExecution := s.calculateNextExecution()

	logger.Debug.WithFields(logrus.Fields{
		"next_execution": nextExecution,
	}).Info("Próxima ejecución programada")

	// Crear ticker que se active cada minuto para verificar la hora
	s.ticker = time.NewTicker(1 * time.Minute)
	defer s.ticker.Stop()

	for {
		select {
		case <-s.ctx.Done():
			logger.Debug.Info("Scheduler loop terminado por contexto cancelado")
			return
		case now := <-s.ticker.C:
			// Verificar si es hora de ejecutar la tarea (23:00)
			if s.shouldExecuteNow(now) {
				logger.Debug.WithField("execution_time", now).Info("Ejecutando tarea programada")
				go s.dailySyncJob()

				// Calcular la próxima ejecución (mañana a las 23:00)
				nextExecution = s.calculateNextExecution()
				logger.Debug.WithFields(logrus.Fields{
					"current_execution": now,
					"next_execution":    nextExecution,
				}).Info("Tarea ejecutada, próxima ejecución programada")
			}
		}
	}
}

// calculateNextExecution calcula cuándo será la próxima ejecución a las 23:00
func (s *SchedulerService) calculateNextExecution() time.Time {
	now := time.Now()
	today23 := time.Date(now.Year(), now.Month(), now.Day(), 23, 0, 0, 0, now.Location())

	// Si ya pasaron las 23:00 de hoy, programar para mañana
	if now.After(today23) {
		return today23.AddDate(0, 0, 1)
	}

	// Si aún no son las 23:00, programar para hoy
	return today23
}

// shouldExecuteNow verifica si es el momento de ejecutar la tarea (23:00)
func (s *SchedulerService) shouldExecuteNow(now time.Time) bool {
	// Ejecutar si son las 23:00 (con tolerancia de 1 minuto)
	return now.Hour() == 23 && now.Minute() == 0
}

// dailySyncJob es la tarea que se ejecuta diariamente a las 23:00
func (s *SchedulerService) dailySyncJob() {
	logger.Debug.WithFields(logrus.Fields{
		"job":       "daily_sync",
		"timestamp": time.Now(),
	}).Info("Iniciando sincronización diaria automática")

	startTime := time.Now()

	// Ejecutar sincronización de todas las companies activas
	result, err := s.companyService.SyncAllActiveCompanies()

	duration := time.Since(startTime)

	if err != nil {
		logger.Debug.WithFields(logrus.Fields{
			"job":      "daily_sync",
			"error":    err.Error(),
			"duration": duration,
		}).Error("Error en sincronización diaria")
		return
	}

	// Log de resultados
	logger.Debug.WithFields(logrus.Fields{
		"job":                  "daily_sync",
		"duration":             duration,
		"success":              result.Success,
		"total_companies":      result.TotalCompanies,
		"successful_companies": result.SuccessfulCompanies,
		"failed_companies":     result.TotalCompanies - result.SuccessfulCompanies,
		"overall_errors_count": len(result.OverallErrors),
	}).Info("Sincronización diaria completada")

	// Log detallado de errores si los hay
	if len(result.OverallErrors) > 0 {
		for i, error := range result.OverallErrors {
			logger.Debug.WithFields(logrus.Fields{
				"job":         "daily_sync",
				"error_index": i + 1,
				"error":       error,
			}).Error("Error específico en sincronización diaria")
		}
	}

	// Log de resultados por company
	for _, companyResult := range result.Results {
		logger.Debug.WithFields(logrus.Fields{
			"job":                 "daily_sync",
			"company_id":          companyResult.CompanyID,
			"success":             companyResult.Success,
			"processed_customers": companyResult.ProcessedCustomers,
			"processed_suppliers": companyResult.ProcessedSuppliers,
			"total_processed":     companyResult.TotalProcessed,
			"errors_count":        len(companyResult.Errors),
		}).Info("Resultado de sincronización por company")
	}
}

// ExecuteManualSync permite ejecutar una sincronización manual fuera del horario programado
func (s *SchedulerService) ExecuteManualSync() {
	logger.Debug.WithFields(logrus.Fields{
		"job":       "manual_sync",
		"timestamp": time.Now(),
	}).Info("Iniciando sincronización manual")

	// Ejecutar la misma lógica que la tarea diaria
	s.dailySyncJob()
}

// GetSchedulerStatus retorna el estado del scheduler
func (s *SchedulerService) GetSchedulerStatus() map[string]interface{} {
	s.mu.RLock()
	defer s.mu.RUnlock()

	nextExecution := s.calculateNextExecution()

	return map[string]interface{}{
		"running":        s.running,
		"next_execution": nextExecution,
		"current_time":   time.Now(),
		"location":       time.Local.String(),
	}
}
