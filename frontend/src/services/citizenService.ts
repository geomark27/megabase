// src/services/citizenService.ts

import { api } from '@/lib/axios'
import { API_ENDPOINTS } from '@/config/api'
import {
    Citizen,
    CreateCitizenRequest,
    UpdateCitizenRequest,
    CitizenSearchFilters,
    CitizenListResponse,
    CitizenResponse,
    IdentificationAvailabilityResponse,
    EmailAvailabilityResponse,
    RazonSocialAvailabilityResponse,
} from '@/types/citizen'

/**
 * CitizenService - Servicio completo para gestión de ciudadanos/contribuyentes
 * ✅ CORREGIDO: Manejo consistente de respuestas del backend
 */
class CitizenService {

    // ========================================
    // OPERACIONES CRUD BÁSICAS
    // ========================================

    /**
     * Obtener lista de ciudadanos con filtros opcionales
     */
    async getAllCitizens(filters?: CitizenSearchFilters): Promise<CitizenListResponse> {
        try {
            const endpoint = filters
                ? API_ENDPOINTS.citizens.listWithFilters(filters)
                : API_ENDPOINTS.citizens.list

            const response = await api.get(endpoint)

            const normalizedResponse: CitizenListResponse = {
                success: response.data.success || true,
                message: response.data.message,
                data: response.data.data || [],
                count: response.data.total || response.data.count || 0, // Usar 'total' para el total de registros
                total: response.data.total || 0, // Total de registros (para paginación)
                page: response.data.page || 1,
                page_size: response.data.page_size || 25,
                total_pages: response.data.total_pages || 1,
                filters: response.data.filters
            }

            console.log('📋 Respuesta normalizada:', normalizedResponse)
            return normalizedResponse
        } catch (error) {
            console.error('❌ Error obteniendo ciudadanos:', error)
            throw this.handleApiError(error, 'Error al obtener la lista de ciudadanos')
        }
    }

    async getCitizenById(id: string | number): Promise<CitizenResponse> {
        try {
            const response = await api.get(API_ENDPOINTS.citizens.getById(id))
            return response.data
        } catch (error) {
            throw this.handleApiError(error, `No se pudo encontrar el ciudadano con ID ${id}`);
        }
    }

    async createCitizen(citizenData: CreateCitizenRequest): Promise<CitizenResponse> {
        try {
            const cleanedData = this.prepareCitizenData(citizenData)

            console.log('📝 Datos preparados para creación:', cleanedData)
            
            const response = await api.post(API_ENDPOINTS.citizens.create, cleanedData)
            return response.data
        } catch (error) {
            console.error('❌ Error creando ciudadano:', error)
            throw this.handleApiError(error, 'Error al crear el ciudadano')
        }
    }

    async updateCitizen(id: string | number, updateData: UpdateCitizenRequest): Promise<CitizenResponse> {
        try {
            const cleanedData = this.prepareCitizenData(updateData)
            console.log('📝 Datos preparados para actualización:', cleanedData)
            const response = await api.put(API_ENDPOINTS.citizens.updateById(id), cleanedData)
            return response.data
        } catch (error) {
            console.log(`❌ Error en updateCitizen:`, error);

            throw this.handleApiError(error, 'Error al actualizar el ciudadano')
        }
    }

    async deleteCitizen(id: string | number): Promise<{ success: boolean; message: string }> {
        try {
            const response = await api.delete(API_ENDPOINTS.citizens.deleteById(id))
            return response.data
        } catch (error) {
            console.error('❌ Error eliminando ciudadano:', error)
            throw this.handleApiError(error, `Error al eliminar el ciudadano con ID ${id}`)
        }
    }

    // ========================================
    // BÚSQUEDAS ESPECIALIZADAS
    // ========================================

    async getCitizenByIdentification(numero: string): Promise<CitizenResponse | null> {
        try {
            const response = await api.get(API_ENDPOINTS.citizens.getByIdentification(numero))
            return response.data
        } catch (error) {
            if (this.isNotFoundError(error)) {
                console.log('ℹ️ No se encontró ciudadano con identificación:', numero)
                return null
            }
            console.error('❌ Error buscando por identificación:', error)
            throw this.handleApiError(error, `Error al buscar ciudadano con identificación ${numero}`)
        }
    }

    async getCitizenByEmail(email: string): Promise<CitizenResponse | null> {
        try {
            const response = await api.get(API_ENDPOINTS.citizens.getByEmail(email))
            return response.data
        } catch (error) {
            if (this.isNotFoundError(error)) {
                console.log('ℹ️ No se encontró ciudadano con email:', email)
                return null
            }
            console.error('❌ Error buscando por email:', error)
            throw this.handleApiError(error, `Error al buscar ciudadano con email ${email}`)
        }
    }

    async getCitizenByRazonSocial(razonSocial: string): Promise<CitizenResponse | null> {
        try {
            const response = await api.get(API_ENDPOINTS.citizens.getByRazonSocial(razonSocial))
            return response.data
        } catch (error) {
            if (this.isNotFoundError(error)) {
                console.log('ℹ️ No se encontró ciudadano con razón social:', razonSocial)
                return null
            }
            console.error('❌ Error buscando por razón social:', error)
            throw this.handleApiError(error, `Error al buscar ciudadano con razón social ${razonSocial}`)
        }
    }

    // ========================================
    // VERIFICACIONES DE DISPONIBILIDAD
    // ========================================

    async checkIdentificationAvailability(numero: string): Promise<IdentificationAvailabilityResponse> {
        try {
            const response = await api.get(API_ENDPOINTS.citizens.checkIdentificationAvailable(numero))
            return response.data
        } catch (error) {
            console.error('❌ Error verificando disponibilidad de identificación:', error)
            return { available: false, numero: numero, error: 'Error al verificar disponibilidad' }
        }
    }

    async checkEmailAvailability(email: string): Promise<EmailAvailabilityResponse> {
        try {
            const response = await api.get(API_ENDPOINTS.citizens.checkEmailAvailable(email))
            return response.data
        } catch (error) {
            console.error('❌ Error verificando disponibilidad de email:', error)
            return { available: false, email: email, error: 'Error al verificar disponibilidad' }
        }
    }

    async checkRazonSocialAvailability(razonSocial: string): Promise<RazonSocialAvailabilityResponse> {
        try {
            console.log('🔍 Verificando disponibilidad de razón social:', razonSocial)
            const response = await api.get(API_ENDPOINTS.citizens.checkRazonSocialAvailable(razonSocial))
            return response.data
        } catch (error) {
            console.error('❌ Error verificando disponibilidad de razón social:', error)
            return { available: false, razon_social: razonSocial, error: 'Error al verificar disponibilidad' }
        }
    }

    // ========================================
    // MÉTODOS AUXILIARES PRIVADOS
    // ========================================

    /**
     * Prepara y limpia los datos antes de enviarlos al backend
     */
    private prepareCitizenData(data: CreateCitizenRequest | UpdateCitizenRequest): any {
        const cleanedData = { ...data }

        Object.keys(cleanedData).forEach(key => {
            const value = (cleanedData as any)[key]
            if (typeof value === 'string' && value.trim() === '') {
                if (this.isOptionalField(key)) {
                    (cleanedData as any)[key] = null
                }
            }
            if (typeof value === 'string') {
                (cleanedData as any)[key] = value.trim()
            }
        })

        if (cleanedData.fecha_nacimiento) {
            if (cleanedData.fecha_nacimiento instanceof Date) {
                cleanedData.fecha_nacimiento = cleanedData.fecha_nacimiento.toISOString()
            } else if (typeof cleanedData.fecha_nacimiento === 'string') {
                try {
                    const date = new Date(cleanedData.fecha_nacimiento)
                    if (!isNaN(date.getTime())) {
                        date.setUTCHours(12, 0, 0, 0)
                        cleanedData.fecha_nacimiento = date.toISOString()
                    }
                } catch (error) {
                    console.warn('Error parseando fecha:', cleanedData.fecha_nacimiento)
                    cleanedData.fecha_nacimiento = ''
                }
            }
        }

        if (!cleanedData.fecha_nacimiento) {
            cleanedData.fecha_nacimiento = ''
        }

        return cleanedData
    }

    private isOptionalField(fieldName: string): boolean {
        const optionalFields = [
            'nombre', 'fecha_nacimiento', 'nacionalidad', 'estado_civil', 'genero',
            'razon_social', 'nombre_comercial', 'tipo_empresa', 'representantes_legales',
            'agente_retencion', 'contribuyente_especial', 'motivo_cancelacion_suspension',
            'convencional'
        ]
        return optionalFields.includes(fieldName)
    }

    /**
     * ✅ VERSIÓN FINAL CORREGIDA Y SIMPLIFICADA
     * Maneja y normaliza los errores de la API para ser mostrados al usuario.
     * Siempre prioriza el mensaje detallado del backend.
     */
    private handleApiError(error: any, defaultMessage: string): Error {
        const resp = error.response?.data;

        // Prioridad #1: El campo 'details' de la respuesta del backend.
        // Es el mensaje más específico y útil que podemos obtener.
        if (resp?.details && typeof resp.details === 'string') {
            return new Error(resp.details);
        }

        // Prioridad #2: Un campo genérico 'message' en la respuesta.
        if (resp?.message && typeof resp.message === 'string') {
            return new Error(resp.message);
        }

        // Prioridad #3: Si el backend no envía un cuerpo de error legible pero el
        // navegador puede obtener un `statusText` (ej. 'Conflict', 'Not Found').
        if (error.response?.statusText && typeof error.response.statusText === 'string') {
            return new Error(error.response.statusText);
        }

        // Último recurso: Si todo lo demás falla, usamos el mensaje por defecto.
        return new Error(defaultMessage);
    }

    private isNotFoundError(error: any): boolean {
        return error.response?.status === 404
    }

    /**
     * Importar ciudadanos desde un archivo Excel
     */
    async importCitizens(file: File): Promise<{ success: boolean; summary: any }> {
        try {
            const formData = new FormData()
            formData.append('file', file)

            const response = await api.post(API_ENDPOINTS.citizens.import, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            })

            console.log('✅ Importación exitosa:', response.data)
            return response.data
        } catch (error) {
            console.error('❌ Error importando ciudadanos:', error)
            throw this.handleApiError(error, 'Error al importar ciudadanos')
        }
    }

    // ========================================
    // IMPORTACIÓN ASÍNCRONA
    // ========================================

    /**
     * Iniciar importación asíncrona de ciudadanos desde un archivo Excel
     */
    async importCitizensAsync(file: File): Promise<{ success: boolean; job_id: string }> {
        try {
            console.log('🚀 Iniciando importación asíncrona de ciudadanos:', file.name)
            
            const formData = new FormData()
            formData.append('file', file)

            const response = await api.post(API_ENDPOINTS.citizens.importAsync, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            })

            console.log('✅ Importación asíncrona iniciada:', response.data)
            return response.data
        } catch (error) {
            console.error('❌ Error iniciando importación asíncrona:', error)
            throw this.handleApiError(error, 'Error al iniciar la importación asíncrona')
        }
    }

    /**
     * Obtener estado de importación asíncrona
     */
    async getImportStatus(jobId: string): Promise<{ success: boolean; data: any }> {
        try {
            console.log('📊 Consultando estado de importación:', jobId)
            
            const response = await api.get(API_ENDPOINTS.citizens.importStatus(jobId))

            console.log('✅ Respuesta raw del backend:', response.data)
            
            // Normalizar la respuesta independientemente del formato que envíe el backend
            let normalizedResponse = {
                success: true,
                data: null
            }
            
            // Si el backend envía { success: true, progress: {...} }
            if (response.data && response.data.progress) {
                normalizedResponse.data = response.data.progress
            }
            // Si el backend envía { success: true, data: {...} }
            else if (response.data && response.data.data) {
                normalizedResponse.data = response.data.data
            }
            // Si el backend envía directamente los datos { job_id, state, ... }
            else if (response.data && (response.data.job_id || response.data.state)) {
                normalizedResponse.data = response.data
            }
            // Si nada de lo anterior funciona, usar response.data tal como viene
            else {
                normalizedResponse.data = response.data
            }
            
            console.log('✅ Respuesta normalizada:', normalizedResponse)
            return normalizedResponse
        } catch (error) {
            console.error('❌ Error consultando estado de importación:', error)
            throw this.handleApiError(error, 'Error al consultar el estado de la importación')
        }
    }
}

export const citizenService = new CitizenService()
export default CitizenService