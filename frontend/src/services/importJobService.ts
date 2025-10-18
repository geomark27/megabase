// src/services/importJobService.ts

import { api } from '@/lib/axios'
import { API_ENDPOINTS } from '@/config/api'
import { ImportJobProgress, AsyncImportJobResponse, ImportStatusResponse } from '@/types/citizen'

/**
 * ImportJobService - Servicio para gestionar jobs de importación de ciudadanos
 */
class ImportJobService {

    /**
     * Iniciar una importación asíncrona
     */
    async startImport(file: File): Promise<AsyncImportJobResponse> {
        try {
            console.log('🚀 Iniciando importación asíncrona:', file.name)
            
            const formData = new FormData()
            formData.append('file', file)

            const response = await api.post<AsyncImportJobResponse>(API_ENDPOINTS.citizens.importAsync, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            })

            console.log('✅ Job de importación creado:', response.data)
            return response.data
        } catch (error) {
            console.error('❌ Error iniciando importación:', error)
            throw error
        }
    }

    /**
     * Obtener el estado de un job de importación con manejo robusto de formatos
     */
    async getJobStatus(jobId: string): Promise<ImportJobProgress> {
        try {
            console.log('📊 Consultando estado del job:', jobId)
            
            const response = await api.get<any>(API_ENDPOINTS.citizens.importStatus(jobId))
            
            console.log('✅ Respuesta raw del backend:', response.data)
            
            let progressData = null
            
            // Extraer datos según el formato de respuesta
            if (response.data && response.data.success && response.data.data) {
                // Formato: { success: true, data: { job_id, state, ... } }
                progressData = response.data.data
            } else if (response.data && response.data.progress) {
                // Formato: { success: true, progress: { job_id, state, ... } }
                progressData = response.data.progress
            } else if (response.data && (response.data.job_id || response.data.state)) {
                // Formato directo: { job_id, state, ... }
                progressData = response.data
            } else {
                console.error('🚨 Formato de respuesta no reconocido:', response.data)
                throw new Error('Formato de respuesta inválido del servidor')
            }
            
            // Normalizar campos obligatorios según el tipo ImportJobProgress
            const normalizedProgress: ImportJobProgress = {
                job_id: progressData.job_id || jobId,
                state: progressData.state || 'pending',
                processed_rows: progressData.processed_rows || 0,
                total_rows: progressData.total_rows || 0,
                created_count: progressData.created_count || 0,
                errors: progressData.errors || []
            }
            
            console.log('✅ Progreso normalizado:', normalizedProgress)
            return normalizedProgress
        } catch (error) {
            console.error('❌ Error consultando estado del job:', error)
            throw error
        }
    }

    /**
     * Polling para monitorear un job hasta completarse
     */
    async monitorJob(
        jobId: string, 
        onProgress: (progress: ImportJobProgress) => void,
        intervalMs: number = 2000
    ): Promise<ImportJobProgress> {
        return new Promise((resolve, reject) => {
            const interval = setInterval(async () => {
                try {
                    const progress = await this.getJobStatus(jobId)
                    onProgress(progress)

                    // Si el job terminó (exitoso o con error), resolver
                    if (progress.state === 'completed' || progress.state === 'failed') {
                        clearInterval(interval)
                        resolve(progress)
                    }
                } catch (error) {
                    clearInterval(interval)
                    reject(error)
                }
            }, intervalMs)
        })
    }
}

export const importJobService = new ImportJobService()
export default ImportJobService
