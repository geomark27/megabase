package dto

import "megabaseGo/internal/models"

// CreateCompanyRequest estructura para crear una compañía
type CreateCompanyRequest struct {
	Name     string               `json:"name" binding:"required,max=100"`
	Host     string               `json:"host" binding:"required,max=100"`
	Database string               `json:"database" binding:"required,max=100"`
	User     string               `json:"user" binding:"required,max=100"`
	Password string               `json:"password" binding:"required,max=100"`
	Port     string               `json:"port" binding:"required,max=100"`
	Fields   models.CompanyFields `json:"fields,omitempty"`
	IsActive bool                 `json:"is_active"`
}

// UpdateCompanyRequest estructura para actualizar una compañía
type UpdateCompanyRequest struct {
	Name     *string              `json:"name,omitempty" binding:"omitempty,max=100"`
	Host     *string              `json:"host,omitempty" binding:"omitempty,max=100"`
	Database *string              `json:"database,omitempty" binding:"omitempty,max=100"`
	User     *string              `json:"user,omitempty" binding:"omitempty,max=100"`
	Password *string              `json:"password,omitempty" binding:"omitempty,max=100"`
	Port     *string              `json:"port,omitempty" binding:"omitempty,max=100"`
	Fields   models.CompanyFields `json:"fields,omitempty"`
	IsActive *bool                `json:"is_active,omitempty"`
}

// CompanyResponse estructura para responder datos de una compañía
type CompanyResponse struct {
	ID        uint                 `json:"id"`
	Name      string               `json:"name"`
	Host      string               `json:"host"`
	Database  string               `json:"database"`
	User      string               `json:"user"`
	Port      string               `json:"port"`
	Password  string               `json:"password"`
	Fields    models.CompanyFields `json:"fields,omitempty"`
	IsActive  bool                 `json:"is_active"`
	CreatedAt interface{}          `json:"created_at"`
	UpdatedAt interface{}          `json:"updated_at"`
}

type CompanySearchFilters struct {
	Name     *string `form:"name" binding:"omitempty,max=100"`
	IsActive *bool   `form:"is_active" binding:"omitempty,oneof=true false"`
}

type ExtractData struct {
	From                 string `json:"from"`
	Nombre               string `json:"nombre"`
	RazonSocial          string `json:"razon_social"`
	Email                string `json:"email"`
	Cedular              string `json:"celular"`
	NumeroIdentificacion string `json:"numero_identificacion"`
	DireccionPrincipal   string `json:"direccion_principal"`
}

// SyncResponse estructura para respuesta de sincronización de una company
type SyncResponse struct {
	CompanyID          uint     `json:"company_id"`
	Success            bool     `json:"success"`
	ProcessedCustomers int      `json:"processed_customers"`
	ProcessedSuppliers int      `json:"processed_suppliers"`
	TotalProcessed     int      `json:"total_processed"`
	Errors             []string `json:"errors,omitempty"`
}

// BatchSyncResponse estructura para respuesta de sincronización de múltiples companies
type BatchSyncResponse struct {
	Success             bool           `json:"success"`
	TotalCompanies      int            `json:"total_companies"`
	SuccessfulCompanies int            `json:"successful_companies"`
	Results             []SyncResponse `json:"results"`
	OverallErrors       []string       `json:"overall_errors,omitempty"`
}
