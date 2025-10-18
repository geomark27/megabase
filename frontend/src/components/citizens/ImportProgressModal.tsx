// src/components/citizens/ImportProgressModal.tsx
'use client'

import { useState, useEffect } from 'react'
import { X, Upload, CheckCircle, AlertTriangle, FileSpreadsheet, Clock, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { citizenService } from '@/services/citizenService'
import { ImportJobProgress, ImportError } from '@/types/citizen'
import { toast } from 'sonner'

interface ImportProgressModalProps {
    jobId: string | null
    isOpen: boolean
    onClose: () => void
    onComplete?: (result: ImportJobProgress) => void
    fileName?: string
    allowBackgroundClose?: boolean // Nueva prop para permitir cerrar en background
}

export default function ImportProgressModal({ 
    jobId, 
    isOpen, 
    onClose, 
    onComplete,
    fileName = "archivo.xlsx",
    allowBackgroundClose = false
}: ImportProgressModalProps) {
    const [progress, setProgress] = useState<ImportJobProgress | null>(null)
    const [isPolling, setIsPolling] = useState(false)
    const [error, setError] = useState<string>('')

    // Resetear estado cuando se abre el modal
    useEffect(() => {
        if (isOpen && jobId) {
            console.log('🚀 Abriendo modal de progreso para job:', jobId)
            setProgress(null)
            setError('')
            setIsPolling(true)
            startPolling()
        } else {
            console.log('🔒 Cerrando modal de progreso')
            setIsPolling(false)
        }
    }, [isOpen, jobId])

    // Iniciar polling cuando se abre el modal
    const startPolling = () => {
        if (!jobId) return

        const pollInterval = setInterval(async () => {
            try {
                console.log('🔄 Consultando estado para job:', jobId)
                const response = await citizenService.getImportStatus(jobId)
                
                console.log('� RESPUESTA COMPLETA:', JSON.stringify(response, null, 2))
                
                // Simplificado: intentar extraer datos de cualquier manera posible
                let progressData = null
                const resp = response as any
                
                // Intentar múltiples rutas para obtener los datos
                if (resp?.data) {
                    progressData = resp.data
                } else if (resp?.progress) {
                    progressData = resp.progress
                } else if (resp?.job_id || resp?.state) {
                    progressData = resp
                } else {
                    // Si no hay datos, crear estructura mínima
                    progressData = {
                        job_id: jobId,
                        state: 'pending',
                        processed_rows: 0,
                        total_rows: 0,
                        created_count: 0,
                        errors: []
                    }
                    console.log('⚠️ Usando datos por defecto:', progressData)
                }
                
                // Asegurar campos mínimos necesarios
                progressData = {
                    job_id: progressData?.job_id || jobId,
                    state: progressData?.state || 'pending',
                    processed_rows: progressData?.processed_rows || 0,
                    total_rows: progressData?.total_rows || 0,
                    created_count: progressData?.created_count || 0,
                    errors: progressData?.errors || []
                }
                
                console.log('✅ Datos finales a usar:', progressData)

                setProgress(progressData)

                // Si el job está completado o falló, detener el polling
                if (progressData.state === 'completed' || progressData.state === 'failed') {
                    setIsPolling(false)
                    clearInterval(pollInterval)
                    
                    if (progressData.state === 'completed') {
                        toast.success(`Importación completada: ${progressData.created_count} ciudadanos creados`)
                        onComplete?.(progressData)
                    } else {
                        toast.error('La importación falló')
                    }
                }
            } catch (err) {
                console.error('❌ Error al consultar estado de importación:', err)
                
                // Manejo más específico de errores
                let errorMessage = 'Error al consultar el estado de la importación'
                
                if (err instanceof Error) {
                    errorMessage = err.message
                } else if (typeof err === 'string') {
                    errorMessage = err
                } else if (err && typeof err === 'object' && 'message' in err) {
                    errorMessage = (err as any).message
                }
                
                setError(errorMessage)
                setIsPolling(false)
                clearInterval(pollInterval)
                
                // Mostrar toast de error
                toast.error(`Error en importación: ${errorMessage}`)
            }
        }, 2000) // Polling cada 2 segundos

        // Limpiar interval al desmontar
        return () => clearInterval(pollInterval)
    }

    const handleClose = () => {
        setIsPolling(false)
        onClose()
    }

    if (!isOpen) return null

    const getProgressPercentage = () => {
        if (!progress || progress.total_rows === 0) return 0
        return Math.round((progress.processed_rows / progress.total_rows) * 100)
    }

    const getStateInfo = (state: string) => {
        switch (state) {
            case 'pending':
                return { icon: Clock, color: 'text-yellow-500', bgColor: 'bg-yellow-500/20', label: 'Preparando...' }
            case 'running':
                return { icon: Upload, color: 'text-blue-500', bgColor: 'bg-blue-500/20', label: 'Importando...' }
            case 'completed':
                return { icon: CheckCircle, color: 'text-green-500', bgColor: 'bg-green-500/20', label: 'Completado' }
            case 'failed':
                return { icon: AlertTriangle, color: 'text-red-500', bgColor: 'bg-red-500/20', label: 'Error' }
            default:
                return { icon: Clock, color: 'text-gray-500', bgColor: 'bg-gray-500/20', label: 'Desconocido' }
        }
    }

    const stateInfo = progress ? getStateInfo(progress.state) : getStateInfo('pending')
    const StateIcon = stateInfo.icon

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
                
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-border">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-green-500/20 to-emerald-600/20 rounded-xl flex items-center justify-center">
                            <FileSpreadsheet className="w-5 h-5 text-green-400" />
                        </div>
                        <div>
                            <h3 className="text-lg font-semibold text-foreground">Importación de Ciudadanos</h3>
                            <p className="text-sm text-muted-foreground">{fileName}</p>
                        </div>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleClose}
                        className="text-muted-foreground hover:text-foreground"
                    >
                        <X className="w-4 h-4" />
                    </Button>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                    
                    {/* Estado actual */}
                    <div className="flex items-center space-x-3">
                        <div className={`w-12 h-12 ${stateInfo.bgColor} rounded-xl flex items-center justify-center`}>
                            <StateIcon className={`w-6 h-6 ${stateInfo.color}`} />
                        </div>
                        <div>
                            <div className="text-lg font-semibold text-foreground">{stateInfo.label}</div>
                            <div className="text-sm text-muted-foreground">
                                {progress ? `Job ID: ${progress.job_id}` : `Job ID: ${jobId}`}
                            </div>
                        </div>
                    </div>

                    {/* Progreso */}
                    {progress && (
                        <div className="space-y-4">
                            
                            {/* Barra de progreso */}
                            <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Progreso</span>
                                    <span className="font-medium text-foreground">{getProgressPercentage()}%</span>
                                </div>
                                <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                                    <div 
                                        className="h-full bg-gradient-to-r from-green-500 to-emerald-600 transition-all duration-500 ease-out"
                                        style={{ width: `${getProgressPercentage()}%` }}
                                    />
                                </div>
                            </div>

                            {/* Estadísticas */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-background/50 rounded-xl p-4 border border-border/50">
                                    <div className="flex items-center space-x-2 mb-2">
                                        <Users className="w-4 h-4 text-blue-400" />
                                        <span className="text-sm font-medium text-foreground">Procesados</span>
                                    </div>
                                    <div className="text-2xl font-bold text-foreground">
                                        {progress.processed_rows.toLocaleString()}
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                        de {progress.total_rows.toLocaleString()} registros
                                    </div>
                                </div>

                                <div className="bg-background/50 rounded-xl p-4 border border-border/50">
                                    <div className="flex items-center space-x-2 mb-2">
                                        <CheckCircle className="w-4 h-4 text-green-400" />
                                        <span className="text-sm font-medium text-foreground">Creados</span>
                                    </div>
                                    <div className="text-2xl font-bold text-green-400">
                                        {progress.created_count.toLocaleString()}
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                        ciudadanos nuevos
                                    </div>
                                </div>
                            </div>

                            {/* Errores si los hay */}
                            {progress.errors && progress.errors.length > 0 && (
                                <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
                                    <div className="flex items-center space-x-2 mb-2">
                                        <AlertTriangle className="w-4 h-4 text-red-400" />
                                        <span className="text-sm font-medium text-red-400">
                                            {progress.errors.length} error(es) encontrado(s)
                                        </span>
                                    </div>
                                    <div className="space-y-1 max-h-32 overflow-y-auto">
                                        {progress.errors.slice(0, 3).map((error: ImportError, index: number) => (
                                            <div key={index} className="text-xs text-red-300">
                                                Fila {error.row}: {error.errors.join(', ')}
                                            </div>
                                        ))}
                                        {progress.errors.length > 3 && (
                                            <div className="text-xs text-red-400 font-medium">
                                                y {progress.errors.length - 3} errores más...
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Error de conexión */}
                    {error && (
                        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
                            <div className="flex items-center space-x-2">
                                <AlertTriangle className="w-4 h-4 text-red-400" />
                                <span className="text-sm text-red-400">{error}</span>
                            </div>
                        </div>
                    )}

                    {/* Loading inicial */}
                    {!progress && !error && (
                        <div className="text-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary/20 border-t-primary mx-auto mb-4"></div>
                            <p className="text-muted-foreground">Iniciando importación...</p>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="border-t border-border p-6 bg-background/50">
                    <div className="flex justify-between space-x-3">
                        {progress?.state === 'completed' || progress?.state === 'failed' ? (
                            <Button onClick={handleClose} className="w-full">
                                Cerrar
                            </Button>
                        ) : (
                            <>
                                {allowBackgroundClose && (
                                    <Button 
                                        variant="outline" 
                                        onClick={handleClose}
                                        className="flex-1"
                                    >
                                        Continuar en Background
                                    </Button>
                                )}
                                <Button 
                                    variant={allowBackgroundClose ? "destructive" : "outline"}
                                    onClick={handleClose}
                                    className={allowBackgroundClose ? "flex-1" : "w-full"}
                                >
                                    {allowBackgroundClose ? 'Cancelar' : 'Cerrar'}
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
