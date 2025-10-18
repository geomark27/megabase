// src/components/companies/SyncProgressModal.tsx
'use client'

import { useState, useEffect, useRef } from 'react'
import { 
    X, 
    Clock, 
    CheckCircle, 
    AlertCircle, 
    Loader2,
    TrendingUp,
    Database,
    Users,
    Building2
} from 'lucide-react'
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Progress } from "../ui/progress"
import { Badge } from "@/components/ui/badge"
import { companyService } from '@/services/companyService'
import { SyncJobProgress, BatchSyncJobProgress } from '@/types/company'

interface SyncProgressModalProps {
    isOpen: boolean
    onClose: () => void
    jobId: string
    isBatch?: boolean
    companyName?: string
}

export default function SyncProgressModal({ 
    isOpen, 
    onClose, 
    jobId, 
    isBatch = false,
    companyName 
}: SyncProgressModalProps) {
    const [progress, setProgress] = useState<SyncJobProgress | BatchSyncJobProgress | null>(null)
    const [isCompleted, setIsCompleted] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const intervalRef = useRef<NodeJS.Timeout | null>(null)
    const [shouldPoll, setShouldPoll] = useState(true)

    // Función para consultar el progreso
    const checkProgress = async () => {
        try {
            let progressData
            if (isBatch) {
                progressData = await companyService.getBatchSyncProgress(jobId)
            } else {
                progressData = await companyService.getSyncProgress(jobId)
            }
            
            setProgress(progressData)
            setError(null)

            // Verificar si está completado o falló
            if (progressData.status === 'completed' || progressData.status === 'failed') {
                setIsCompleted(true)
                setShouldPoll(false)
            }
        } catch (err: any) {
            console.error('Error consultando progreso:', err)
            setError(err.message || 'Error consultando progreso')
            
            // Si el job no se encuentra, probablemente ya completó
            if (err.message?.includes('no encontrado')) {
                setIsCompleted(true)
                setShouldPoll(false)
            }
        }
    }

    // Iniciar polling cuando se abre el modal
    useEffect(() => {
        if (isOpen && jobId && shouldPoll) {
            // Consultar inmediatamente
            checkProgress()
            
            // Consultar cada 3 segundos
            intervalRef.current = setInterval(checkProgress, 3000)
        }

        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current)
                intervalRef.current = null
            }
        }
    }, [isOpen, jobId, shouldPoll])

    // Limpiar interval cuando se cierra
    useEffect(() => {
        if (!isOpen) {
            setShouldPoll(true)
            setIsCompleted(false)
            setError(null)
            setProgress(null)
        }
    }, [isOpen])

    const handleClose = () => {
        setShouldPoll(false)
        if (intervalRef.current) {
            clearInterval(intervalRef.current)
            intervalRef.current = null
        }
        onClose()
    }

    const getStatusIcon = () => {
        if (error) return <AlertCircle className="h-5 w-5 text-red-500" />
        if (isCompleted) return <CheckCircle className="h-5 w-5 text-green-500" />
        return <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
    }

    const getStatusText = () => {
        if (error) return 'Error'
        if (isCompleted) return 'Completado'
        if (progress?.status === 'running') return 'Ejecutándose'
        if (progress?.status === 'pending') return 'Iniciando'
        return 'Preparando'
    }

    const formatTime = (timeStr: string) => {
        if (!timeStr) return '-'
        // El backend retorna formato como "2m30s"
        return timeStr
    }

    const renderIndividualProgress = (progress: SyncJobProgress) => (
        <div className="space-y-6">
            {/* Header con información general */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    {getStatusIcon()}
                    <div>
                        <h3 className="font-semibold text-lg">
                            {companyName || `Empresa ID: ${progress.company_id}`}
                        </h3>
                        <p className="text-sm text-gray-600">{getStatusText()}</p>
                    </div>
                </div>
                <Badge variant={progress.status === 'completed' ? 'default' : progress.status === 'failed' ? 'destructive' : 'secondary'}>
                    {progress.status}
                </Badge>
            </div>

            {/* Barra de progreso principal */}
            <div className="space-y-2">
                <div className="flex justify-between text-sm">
                    <span>Progreso general</span>
                    <span className="font-medium">{progress.progress_percentage.toFixed(1)}%</span>
                </div>
                <Progress value={progress.progress_percentage} className="h-3" />
            </div>

            {/* Estadísticas detalladas */}
            <div className="grid grid-cols-2 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                    <div className="flex items-center gap-2 text-blue-700 mb-1">
                        <Users className="h-4 w-4" />
                        <span className="text-sm font-medium">Registros</span>
                    </div>
                    <p className="text-lg font-bold text-blue-900">
                        {progress.processed_records.toLocaleString()} / {progress.total_records.toLocaleString()}
                    </p>
                </div>

                <div className="bg-green-50 p-4 rounded-lg">
                    <div className="flex items-center gap-2 text-green-700 mb-1">
                        <Database className="h-4 w-4" />
                        <span className="text-sm font-medium">Lotes</span>
                    </div>
                    <p className="text-lg font-bold text-green-900">
                        {progress.current_batch} / {progress.total_batches}
                    </p>
                </div>

                <div className="bg-orange-50 p-4 rounded-lg">
                    <div className="flex items-center gap-2 text-orange-700 mb-1">
                        <Clock className="h-4 w-4" />
                        <span className="text-sm font-medium">Tiempo transcurrido</span>
                    </div>
                    <p className="text-lg font-bold text-orange-900">
                        {formatTime(progress.elapsed_time)}
                    </p>
                </div>

                <div className="bg-purple-50 p-4 rounded-lg">
                    <div className="flex items-center gap-2 text-purple-700 mb-1">
                        <TrendingUp className="h-4 w-4" />
                        <span className="text-sm font-medium">Tiempo restante</span>
                    </div>
                    <p className="text-lg font-bold text-purple-900">
                        {formatTime(progress.estimated_time_left)}
                    </p>
                </div>
            </div>

            {/* Errores si los hay */}
            {progress.errors_count > 0 && (
                <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                    <div className="flex items-center gap-2 text-red-700 mb-2">
                        <AlertCircle className="h-4 w-4" />
                        <span className="font-medium">Errores encontrados: {progress.errors_count}</span>
                    </div>
                    {progress.errors && progress.errors.length > 0 && (
                        <div className="text-sm text-red-600 space-y-1">
                            {progress.errors.slice(0, 3).map((error, index) => (
                                <p key={index}>• {error}</p>
                            ))}
                            {progress.errors.length > 3 && (
                                <p className="text-xs">... y {progress.errors.length - 3} errores más</p>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    )

    const renderBatchProgress = (progress: BatchSyncJobProgress) => (
        <div className="space-y-6">
            {/* Header con información general */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    {getStatusIcon()}
                    <div>
                        <h3 className="font-semibold text-lg">Sincronización Masiva</h3>
                        <p className="text-sm text-gray-600">{getStatusText()}</p>
                    </div>
                </div>
                <Badge variant={progress.status === 'completed' ? 'default' : progress.status === 'failed' ? 'destructive' : 'secondary'}>
                    {progress.status}
                </Badge>
            </div>

            {/* Progreso general */}
            <div className="space-y-2">
                <div className="flex justify-between text-sm">
                    <span>Progreso general</span>
                    <span className="font-medium">{progress.progress_percentage.toFixed(1)}%</span>
                </div>
                <Progress value={progress.progress_percentage} className="h-3" />
            </div>

            {/* Empresa actual */}
            {progress.current_company && (
                <div className="bg-blue-50 p-4 rounded-lg">
                    <div className="flex items-center gap-2 text-blue-700 mb-1">
                        <Building2 className="h-4 w-4" />
                        <span className="text-sm font-medium">Procesando actualmente</span>
                    </div>
                    <p className="font-semibold text-blue-900">{progress.current_company}</p>
                </div>
            )}

            {/* Estadísticas generales */}
            <div className="grid grid-cols-2 gap-4">
                <div className="bg-green-50 p-4 rounded-lg">
                    <div className="flex items-center gap-2 text-green-700 mb-1">
                        <Building2 className="h-4 w-4" />
                        <span className="text-sm font-medium">Empresas</span>
                    </div>
                    <p className="text-lg font-bold text-green-900">
                        {progress.completed_companies} / {progress.total_companies}
                    </p>
                </div>

                <div className="bg-blue-50 p-4 rounded-lg">
                    <div className="flex items-center gap-2 text-blue-700 mb-1">
                        <Users className="h-4 w-4" />
                        <span className="text-sm font-medium">Registros totales</span>
                    </div>
                    <p className="text-lg font-bold text-blue-900">
                        {progress.total_processed_records.toLocaleString()} / {progress.total_records.toLocaleString()}
                    </p>
                </div>
            </div>

            {/* Lista de empresas */}
            {progress.company_results && progress.company_results.length > 0 && (
                <div className="space-y-3">
                    <h4 className="font-medium text-gray-900">Estado por empresa</h4>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                        {progress.company_results.map((result) => (
                            <div key={result.company_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                <div className="flex items-center gap-3">
                                    <div className={`w-2 h-2 rounded-full ${
                                        result.status === 'completed' ? 'bg-green-500' :
                                        result.status === 'running' ? 'bg-blue-500 animate-pulse' :
                                        result.status === 'failed' ? 'bg-red-500' : 'bg-gray-400'
                                    }`} />
                                    <span className="font-medium">{result.company_name}</span>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm font-medium">{result.progress_percentage.toFixed(1)}%</p>
                                    <p className="text-xs text-gray-500">
                                        {result.processed_records} / {result.total_records}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )

    return (
        <AlertDialog open={isOpen} onOpenChange={handleClose}>
            <AlertDialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                <AlertDialogHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                    <AlertDialogTitle className="text-xl">
                        Progreso de Sincronización
                    </AlertDialogTitle>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleClose}
                        className="h-6 w-6 p-0"
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </AlertDialogHeader>

                <div className="space-y-4">
                    {error ? (
                        <div className="text-center py-8">
                            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                            <h3 className="text-lg font-semibold text-red-700 mb-2">Error de Sincronización</h3>
                            <p className="text-red-600">{error}</p>
                            <Button onClick={handleClose} className="mt-4">
                                Cerrar
                            </Button>
                        </div>
                    ) : progress ? (
                        isBatch ? 
                            renderBatchProgress(progress as BatchSyncJobProgress) : 
                            renderIndividualProgress(progress as SyncJobProgress)
                    ) : (
                        <div className="text-center py-8">
                            <Loader2 className="h-12 w-12 text-blue-500 mx-auto mb-4 animate-spin" />
                            <h3 className="text-lg font-semibold text-gray-700">Iniciando sincronización...</h3>
                            <p className="text-gray-600">Preparando el proceso</p>
                        </div>
                    )}

                    {/* Botón de cierre cuando está completado */}
                    {isCompleted && !error && (
                        <div className="flex justify-center pt-4">
                            <Button onClick={handleClose} className="px-8">
                                Cerrar
                            </Button>
                        </div>
                    )}
                </div>
            </AlertDialogContent>
        </AlertDialog>
    )
}
