// src/services/companyService.ts

import { api } from '@/lib/axios';
import {
    Company,
    CreateCompanyRequest,
    UpdateCompanyRequest,
    CompanySearchFilters,
    CompanyResponse,
    AsyncSyncJobResponse,
    SyncJobProgress,
    BatchSyncJobResponse,
    BatchSyncJobProgress,
    ErrorSummaryResponse,
    DetailedErrorsResponse
} from '@/types/company';

export const companyService = {
    // Obtener todas las companies
    async getCompanies(filters?: CompanySearchFilters): Promise<Company[]> {
        try {
            const params = new URLSearchParams();
            if (filters?.name) params.append('name', filters.name);
            if (filters?.is_active !== undefined) params.append('is_active', filters.is_active.toString());

            const response = await api.get<CompanyResponse>(`/companies?${params.toString()}`);

            if (response.data.success && Array.isArray(response.data.data)) {
                return response.data.data;
            }
            return [];
        } catch (error) {
            console.error('Error fetching companies:', error);
            throw error;
        }
    },

    // Obtener una company por ID
    async getCompanyById(id: number): Promise<Company> {
        try {
            const response = await api.get<CompanyResponse>(`/companies/${id}`);

            if (response.data.success && !Array.isArray(response.data.data)) {
                return response.data.data;
            }
            throw new Error('Company not found');
        } catch (error) {
            console.error(`Error fetching company ${id}:`, error);
            throw error;
        }
    },

    // Crear una nueva company
    async createCompany(data: CreateCompanyRequest): Promise<Company> {
        try {
            const response = await api.post<CompanyResponse>('/companies', data);

            if (response.data.success && !Array.isArray(response.data.data)) {
                return response.data.data;
            }
            throw new Error('Failed to create company');
        } catch (error) {
            console.error('Error creating company:', error);
            throw error;
        }
    },

    // Actualizar una company
    async updateCompany(id: number, data: UpdateCompanyRequest): Promise<Company> {
        try {
            const response = await api.put<CompanyResponse>(`/companies/${id}`, data);

            if (response.data.success && !Array.isArray(response.data.data)) {
                return response.data.data;
            }
            throw new Error('Failed to update company');
        } catch (error) {
            console.error(`Error updating company ${id}:`, error);
            throw error;
        }
    },

    // Eliminar una company
    async deleteCompany(id: number): Promise<void> {
        try {
            const response = await api.delete<CompanyResponse>(`/companies/${id}`);

            if (!response.data.success) {
                throw new Error('Failed to delete company');
            }
        } catch (error) {
            console.error(`Error deleting company ${id}:`, error);
            throw error;
        }
    },

    // Probar conexión de una company
    async testConnection(id: number): Promise<void> {
        console.log(`🧪 Iniciando test de conexión para empresa ${id}...`);
        
        try {
            const response = await api.post<CompanyResponse>(`/companies/${id}/test-connection`);

            console.log(`✅ Respuesta de test de conexión:`, response.status, response.data);

            if (!response.data.success) {
                throw new Error('Connection test failed');
            }
        } catch (error: any) {
            console.error(`❌ Error detallado en test de conexión para empresa ${id}:`, {
                message: error.message,
                code: error.code,
                status: error.response?.status,
                statusText: error.response?.statusText,
                data: error.response?.data,
                isNetworkError: error.request && !error.response,
                isTimeoutError: error.code === 'ECONNABORTED',
                url: error.config?.url,
                fullError: error
            });
            
            // Manejo específico de diferentes tipos de error para test de conexión
            if (error.code === 'ECONNABORTED') {
                throw new Error(`⏱️ El test de conexión excedió el tiempo límite. Verifique la conectividad con la base de datos.`);
            } else if (error.response?.status === 500) {
                const serverMessage = error.response?.data?.message || error.response?.data?.error || 'Error interno del servidor';
                throw new Error(`🔥 Error del servidor al probar conexión: ${serverMessage}`);
            } else if (error.response?.status === 404) {
                throw new Error(`🔍 Empresa con ID ${id} no encontrada para test de conexión.`);
            } else if (error.response?.data?.message) {
                throw new Error(`📋 Error en conexión de BD: ${error.response.data.message}`);
            } else if (error.request && !error.response) {
                throw new Error(`🌐 Sin respuesta del servidor. Verifique que el backend esté ejecutándose.`);
            } else {
                throw new Error(`❓ Error desconocido en test: ${error.message}`);
            }
        }
    },

    // Extraer datos de una company
    async extractData(id: number): Promise<any> {
        try {
            const response = await api.post<CompanyResponse>(`/companies/${id}/extract-data`);

            if (response.data.success) {
                return response.data.data;
            }
            throw new Error('Failed to extract data');
        } catch (error) {
            console.error(`Error extracting data for company ${id}:`, error);
            throw error;
        }
    },

    // Sincronizar contribuyentes de una company (Asíncrono)
    async syncContributors(id: number): Promise<AsyncSyncJobResponse> {
        console.log(`🔄 Iniciando sincronización asíncrona para empresa ${id}...`);
        
        try {
            const response = await api.post<{ success: boolean; data: AsyncSyncJobResponse }>(`/companies/${id}/sync`);

            console.log(`✅ Respuesta de sincronización asíncrona:`, response.status, response.data);

            if (response.data.success) {
                return response.data.data;
            }
            throw new Error('Failed to start sync');
        } catch (error: any) {
            console.error(`❌ Error iniciando sincronización para empresa ${id}:`, error);
            
            if (error.response?.status === 404) {
                throw new Error(`🔍 Empresa con ID ${id} no encontrada.`);
            } else if (error.response?.data?.message) {
                throw new Error(`📋 Error API: ${error.response.data.message}`);
            } else if (error.request && !error.response) {
                throw new Error(`🌐 Sin respuesta del servidor. Verifique que el backend esté ejecutándose.`);
            } else {
                throw new Error(`❓ Error iniciando sincronización: ${error.message}`);
            }
        }
    },

    // Obtener progreso de sincronización de una company
    async getSyncProgress(jobId: string): Promise<SyncJobProgress> {
        try {
            const response = await api.get<{ success: boolean; data: SyncJobProgress }>(`/companies/sync-status/${jobId}`);

            if (response.data.success) {
                return response.data.data;
            }
            throw new Error('Failed to get sync progress');
        } catch (error: any) {
            console.error(`❌ Error obteniendo progreso de sincronización ${jobId}:`, error);
            
            if (error.response?.status === 404) {
                throw new Error('Job de sincronización no encontrado');
            } else {
                throw new Error(`Error consultando progreso: ${error.message}`);
            }
        }
    },

    // Sincronizar todas las companies activas (Asíncrono)
    async syncAllActiveCompanies(): Promise<BatchSyncJobResponse> {
        console.log(`🔄 Iniciando sincronización asíncrona de todas las empresas activas...`);
        
        try {
            const response = await api.post<{ success: boolean; data: BatchSyncJobResponse }>('/companies/sync-all');

            console.log(`✅ Respuesta de sincronización masiva asíncrona:`, response.status, response.data);

            if (response.data.success) {
                return response.data.data;
            }
            throw new Error('Failed to start batch sync');
        } catch (error: any) {
            console.error('Error iniciando sincronización masiva:', error);
            
            if (error.response?.data?.message) {
                throw new Error(error.response.data.message);
            } else if (error.request && !error.response) {
                throw new Error('🌐 Sin respuesta del servidor. Verifique su conexión a internet.');
            } else {
                throw new Error(`Error iniciando sincronización masiva: ${error.message}`);
            }
        }
    },

    // Obtener progreso de sincronización de todas las companies
    async getBatchSyncProgress(jobId: string): Promise<BatchSyncJobProgress> {
        try {
            const response = await api.get<{ success: boolean; data: BatchSyncJobProgress }>(`/companies/batch-sync-status/${jobId}`);

            if (response.data.success) {
                return response.data.data;
            }
            throw new Error('Failed to get batch sync progress');
        } catch (error: any) {
            console.error(`❌ Error obteniendo progreso de sincronización masiva ${jobId}:`, error);
            
            if (error.response?.status === 404) {
                throw new Error('Job de sincronización masiva no encontrado');
            } else {
                throw new Error(`Error consultando progreso masivo: ${error.message}`);
            }
        }
    },

    // 🚀 NUEVOS MÉTODOS PARA SISTEMA DE ERRORES DETALLADOS

    // Obtener resumen estadístico de errores
    async getErrorSummary(jobId: string): Promise<ErrorSummaryResponse> {
        try {
            const response = await api.get<ErrorSummaryResponse>(`/companies/error-summary/${jobId}`);
            
            if (response.data.success) {
                return response.data;
            }
            throw new Error('Failed to get error summary');
        } catch (error: any) {
            console.error(`❌ Error obteniendo resumen de errores ${jobId}:`, error);
            
            if (error.response?.status === 404) {
                throw new Error('Job no encontrado o sin errores registrados');
            }
            throw new Error(`Error consultando resumen de errores: ${error.message}`);
        }
    },

    // Obtener lista detallada de errores con filtros opcionales
    async getDetailedErrors(
        jobId: string, 
        filters?: {
            category?: string;
            critical?: boolean;
            retryable?: boolean;
        }
    ): Promise<DetailedErrorsResponse> {
        try {
            const params = new URLSearchParams();
            if (filters?.category) params.append('category', filters.category);
            if (filters?.critical !== undefined) params.append('critical', filters.critical.toString());
            if (filters?.retryable !== undefined) params.append('retryable', filters.retryable.toString());

            const response = await api.get<DetailedErrorsResponse>(`/companies/detailed-errors/${jobId}?${params.toString()}`);
            
            if (response.data.success) {
                return response.data;
            }
            throw new Error('Failed to get detailed errors');
        } catch (error: any) {
            console.error(`❌ Error obteniendo errores detallados ${jobId}:`, error);
            
            if (error.response?.status === 404) {
                throw new Error('Job no encontrado o sin errores registrados');
            }
            throw new Error(`Error consultando errores detallados: ${error.message}`);
        }
    }
};
