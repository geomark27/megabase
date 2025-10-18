// src/types/company.ts

export interface CompanyFields {
    url?: string;
    tables?: string; // "customers,suppliers"
    database_type?: string; // "mysql", "postgresql", etc.
    extraction_config?: string;
    [key: string]: string | undefined; // Para campos dinámicos como "customers_fields", "suppliers_fields"
}

export interface Company {
    id: number;
    name: string;
    host: string;
    port: string;
    database: string;
    user: string;
    password: string;
    fields: CompanyFields;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface CreateCompanyRequest {
    name: string;
    host: string;
    port: string;
    database: string;
    user: string;
    password: string;
    fields: CompanyFields;
    is_active: boolean;
}

export interface UpdateCompanyRequest {
    name?: string;
    host?: string;
    port?: string;
    database?: string;
    user?: string;
    password?: string;
    fields?: CompanyFields;
    is_active?: boolean;
}

export interface CompanySearchFilters {
    name?: string;
    is_active?: boolean;
}

export interface CompanyResponse {
    success: boolean;
    data: Company | Company[];
    count?: number;
    filters?: CompanySearchFilters;
    message?: string;
}

// Tipos para la configuración dinámica de tablas
export interface TableConfig {
    name: string;
    fields: string[];
}

export interface DatabaseConfig {
    type: string;
    tables: TableConfig[];
}

// Tipos para sincronización asíncrona
export interface AsyncSyncJobResponse {
    job_id: string;
    company_id: number;
    status: 'pending' | 'running' | 'completed' | 'failed';
    message?: string;
}

export interface SyncJobProgress {
    job_id: string;
    company_id: number;
    status: 'pending' | 'running' | 'completed' | 'failed';
    total_records: number;
    processed_records: number;
    progress_percentage: number;
    current_batch: number;
    total_batches: number;
    elapsed_time: string;
    estimated_time_left: string;
    errors_count: number;
    errors?: string[];
    detailed_errors?: DetailedError[];
    error_summary?: ErrorSummary;
    started_at: string;
    completed_at?: string;
}

export interface BatchSyncJobResponse {
    job_id: string;
    total_companies: number;
    status: 'pending' | 'running' | 'completed' | 'failed';
    message?: string;
}

export interface BatchSyncJobProgress {
    job_id: string;
    total_companies: number;
    completed_companies: number;
    progress_percentage: number;
    current_company: string;
    current_company_id?: number;
    status: 'pending' | 'running' | 'completed' | 'failed';
    company_results: CompanySyncResult[];
    detailed_errors?: DetailedError[];
    error_summary?: ErrorSummary;
    started_at: string;
    completed_at?: string;
    total_records: number;
    total_processed_records: number;
}

export interface CompanySyncResult {
    company_id: number;
    company_name: string;
    status: 'pending' | 'running' | 'completed' | 'failed';
    progress_percentage: number;
    processed_records: number;
    total_records: number;
    errors_count: number;
    started_at: string;
    completed_at?: string;
}

// 🚀 NUEVOS TIPOS PARA SISTEMA DE ERRORES DETALLADOS
export interface DetailedError {
    record_index: number;
    contributor_type: string;
    identification_number?: string;
    company_name?: string;
    error_category: string;
    error_code?: string;
    error_message: string;
    is_critical: boolean;
    can_retry: boolean;
    timestamp: string;
    raw_data?: Record<string, any>;
}

export interface ErrorSummary {
    total_errors: number;
    critical_errors: number;
    validation_errors: number;
    api_errors: number;
    duplicate_errors: number;
    network_errors: number;
    data_format_errors: number;
    unknown_errors: number;
    errors_by_category: Record<string, number>;
    retryable_errors: number;
    non_retryable_errors: number;
}

export interface ErrorSummaryResponse {
    success: boolean;
    data: ErrorSummary;
}

export interface DetailedErrorsResponse {
    success: boolean;
    data: {
        total_errors: number;
        filtered_errors: number;
        errors: DetailedError[];
        filters_applied: {
            category: string;
            only_critical: boolean;
            only_retryable: boolean;
        };
    };
}
