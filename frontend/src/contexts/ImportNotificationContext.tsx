// src/contexts/ImportNotificationContext.tsx
'use client'

import React, { createContext, useContext, useState, useEffect } from 'react'
import { citizenService } from '@/services/citizenService'
import { ImportJobProgress } from '@/types/citizen'
import { toast } from 'sonner'

interface ImportJob {
  jobId: string
  fileName: string
  startTime: Date
}

interface ImportNotificationContextType {
  activeJobs: ImportJob[]
  addImportJob: (jobId: string, fileName: string) => void
  removeImportJob: (jobId: string) => void
  getJobProgress: (jobId: string) => Promise<ImportJobProgress | null>
  isJobActive: (jobId: string) => boolean
}

const ImportNotificationContext = createContext<ImportNotificationContextType | undefined>(undefined)

export function ImportNotificationProvider({ children }: { children: React.ReactNode }) {
  const [activeJobs, setActiveJobs] = useState<ImportJob[]>([])

  // Polling para todos los jobs activos
  useEffect(() => {
    if (activeJobs.length === 0) return

    const interval = setInterval(async () => {
      for (const job of activeJobs) {
        try {
          const response = await citizenService.getImportStatus(job.jobId)
          
          // Extraer datos del formato de respuesta del servicio
          const progressData = response.data
          
          // Verificar si el job completó
          if (progressData?.state === 'completed' || progressData?.state === 'failed') {
            if (progressData.state === 'completed') {
              toast.success(`✅ Importación completada: ${progressData.created_count || 0} ciudadanos creados`, {
                description: `Archivo: ${job.fileName}`,
                duration: 5000
              })
            } else {
              toast.error(`❌ Importación falló`, {
                description: `Archivo: ${job.fileName}`,
                duration: 5000
              })
            }
            
            // Remover job completado
            setActiveJobs(prev => prev.filter(j => j.jobId !== job.jobId))
          }
        } catch (error) {
          console.error(`Error polling job ${job.jobId}:`, error)
          // Remover job con error después de varios intentos fallidos
          setActiveJobs(prev => prev.filter(j => j.jobId !== job.jobId))
        }
      }
    }, 3000) // Polling cada 3 segundos

    return () => clearInterval(interval)
  }, [activeJobs])

  const addImportJob = (jobId: string, fileName: string) => {
    const newJob: ImportJob = {
      jobId,
      fileName,
      startTime: new Date()
    }
    
    setActiveJobs(prev => [...prev, newJob])
    
    toast.info(`🚀 Importación iniciada`, {
      description: `Archivo: ${fileName}`,
      duration: 3000
    })
  }

  const removeImportJob = (jobId: string) => {
    setActiveJobs(prev => prev.filter(job => job.jobId !== jobId))
  }

  const getJobProgress = async (jobId: string): Promise<ImportJobProgress | null> => {
    try {
      const response = await citizenService.getImportStatus(jobId)
      return response.data as ImportJobProgress
    } catch (error) {
      console.error(`Error getting progress for job ${jobId}:`, error)
      return null
    }
  }

  const isJobActive = (jobId: string): boolean => {
    return activeJobs.some(job => job.jobId === jobId)
  }

  return (
    <ImportNotificationContext.Provider value={{
      activeJobs,
      addImportJob,
      removeImportJob,
      getJobProgress,
      isJobActive
    }}>
      {children}
    </ImportNotificationContext.Provider>
  )
}

export function useImportNotificationContext() {
  const context = useContext(ImportNotificationContext)
  if (context === undefined) {
    throw new Error('useImportNotificationContext must be used within an ImportNotificationProvider')
  }
  return context
}
