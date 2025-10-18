// src/components/notifications/NotificationManager.tsx
'use client'

import { useState, useEffect, useRef } from 'react'
import { 
    X, 
    Minimize2, 
    Maximize2,
    Clock, 
    CheckCircle, 
    AlertCircle, 
    Loader2,
    Building2,
    Users,
    ChevronDown,
    ChevronUp,
    Eye
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { companyService } from '@/services/companyService'
import { SyncJobProgress, BatchSyncJobProgress } from '@/types/company'
import ErrorDetailsModal from './ErrorDetailsModal'

interface SyncNotification {
    id: string
    type: 'individual' | 'batch'
    jobId: string
    companyId?: number
    companyName?: string
    status: 'pending' | 'running' | 'completed' | 'failed'
    progress?: SyncJobProgress | BatchSyncJobProgress
    isMinimized: boolean
    startedAt: Date
}

interface NotificationManagerProps {
    notifications: SyncNotification[]
    onRemoveNotification: (id: string) => void
    onUpdateNotification: (id: string, updates: Partial<SyncNotification>) => void
}

export default function NotificationManager({ 
    notifications, 
    onRemoveNotification,
    onUpdateNotification 
}: NotificationManagerProps) {
    const intervalRefs = useRef<Map<string, NodeJS.Timeout>>(new Map())
    const [errorModalOpen, setErrorModalOpen] = useState(false)
    const [selectedJobId, setSelectedJobId] = useState<string>('')
    const [selectedTitle, setSelectedTitle] = useState<string>('')
    const [selectedCompanyName, setSelectedCompanyName] = useState<string>('')

    // Función para consultar progreso
    const updateProgress = async (notification: SyncNotification) => {
        try {
            let progressData
            if (notification.type === 'batch') {
                progressData = await companyService.getBatchSyncProgress(notification.jobId)
            } else {
                progressData = await companyService.getSyncProgress(notification.jobId)
            }
            
            onUpdateNotification(notification.id, {
                status: progressData.status,
                progress: progressData
            })

            // Si completó o falló, detener el polling
            if (progressData.status === 'completed' || progressData.status === 'failed') {
                const interval = intervalRefs.current.get(notification.id)
                if (interval) {
                    clearInterval(interval)
                    intervalRefs.current.delete(notification.id)
                }
            }
        } catch (error) {
            console.error(`Error actualizando progreso para ${notification.id}:`, error)
            
            // Si el job no se encuentra, probablemente completó
            if (error instanceof Error && error.message.includes('no encontrado')) {
                onUpdateNotification(notification.id, {
                    status: 'completed'
                })
                const interval = intervalRefs.current.get(notification.id)
                if (interval) {
                    clearInterval(interval)
                    intervalRefs.current.delete(notification.id)
                }
            }
        }
    }

    // Iniciar polling para notificaciones activas
    useEffect(() => {
        notifications.forEach(notification => {
            if (notification.status === 'pending' || notification.status === 'running') {
                if (!intervalRefs.current.has(notification.id)) {
                    // Consultar inmediatamente
                    updateProgress(notification)
                    
                    // Configurar polling cada 3 segundos
                    const interval = setInterval(() => {
                        updateProgress(notification)
                    }, 3000)
                    
                    intervalRefs.current.set(notification.id, interval)
                }
            }
        })

        // Limpiar intervals para notificaciones removidas
        return () => {
            intervalRefs.current.forEach((interval, id) => {
                if (!notifications.find(n => n.id === id)) {
                    clearInterval(interval)
                    intervalRefs.current.delete(id)
                }
            })
        }
    }, [notifications])

    // Limpiar todos los intervals al desmontar
    useEffect(() => {
        return () => {
            intervalRefs.current.forEach(interval => clearInterval(interval))
            intervalRefs.current.clear()
        }
    }, [])

    const handleRemove = (id: string) => {
        const interval = intervalRefs.current.get(id)
        if (interval) {
            clearInterval(interval)
            intervalRefs.current.delete(id)
        }
        onRemoveNotification(id)
    }

    const handleMinimize = (id: string, isMinimized: boolean) => {
        onUpdateNotification(id, { isMinimized })
    }

    const handleViewErrors = (jobId: string, title: string, companyName?: string) => {
        setSelectedJobId(jobId)
        setSelectedTitle(title)
        setSelectedCompanyName(companyName || '')
        setErrorModalOpen(true)
    }

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'completed':
                return <CheckCircle className="h-4 w-4 text-green-500" />
            case 'failed':
                return <AlertCircle className="h-4 w-4 text-red-500" />
            case 'running':
                return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
            default:
                return <Clock className="h-4 w-4 text-gray-500" />
        }
    }

    const formatTime = (timeStr?: string, status?: string, percentage?: number) => {
        if (!timeStr) return '-'
        
        // Si está completado o falló, mostrar mensaje apropiado
        if (status === 'completed' || percentage === 100) {
            return 'Completado'
        }
        
        if (status === 'failed') {
            return 'Falló'
        }
        
        // Si dice "completing..." cambiar por algo más claro
        if (timeStr.toLowerCase().includes('completing')) {
            return 'Finalizando...'
        }
        
        return timeStr
    }

    const renderIndividualNotification = (notification: SyncNotification) => {
        const progress = notification.progress as SyncJobProgress
        const percentage = progress?.progress_percentage || 0
        
        return (
            <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 space-y-2 min-w-80">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        {getStatusIcon(notification.status)}
                        <span className="font-medium text-sm truncate">
                            {notification.companyName || `Empresa ${notification.companyId}`}
                        </span>
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => handleMinimize(notification.id, !notification.isMinimized)}
                            className="p-1 hover:bg-gray-100 rounded"
                        >
                            {notification.isMinimized ? 
                                <ChevronUp className="h-3 w-3" /> : 
                                <ChevronDown className="h-3 w-3" />
                            }
                        </button>
                        {notification.status === 'completed' || notification.status === 'failed' ? (
                            <button
                                onClick={() => handleRemove(notification.id)}
                                className="p-1 hover:bg-gray-100 rounded"
                            >
                                <X className="h-3 w-3" />
                            </button>
                        ) : null}
                    </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1">
                    <div className="flex justify-between text-xs text-gray-600">
                        <span>Progreso</span>
                        <span>{percentage.toFixed(1)}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                            className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                            style={{ width: `${percentage}%` }}
                        />
                    </div>
                </div>

                {/* Details (expanded) */}
                {!notification.isMinimized && progress && (
                    <div className="space-y-2 text-xs text-gray-600">
                        <div className="flex justify-between">
                            <span>Registros:</span>
                            <span>{progress.processed_records?.toLocaleString()} / {progress.total_records?.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                            <span>Lote:</span>
                            <span>{progress.current_batch} / {progress.total_batches}</span>
                        </div>
                        {/* Solo mostrar tiempo restante si no está completado */}
                        {notification.status !== 'completed' && percentage < 100 ? (
                            <div className="flex justify-between">
                                <span>Tiempo restante:</span>
                                <span>{formatTime(progress.estimated_time_left, notification.status, percentage)}</span>
                            </div>
                        ) : (
                            <div className="flex justify-between">
                                <span>Estado:</span>
                                <span className="text-green-600 font-medium">✅ Completado</span>
                            </div>
                        )}
                        {progress.errors_count > 0 && (
                            <div className="flex items-center justify-between">
                                <div className="text-red-600">
                                    ⚠️ {progress.errors_count} errores
                                </div>
                                {(notification.status === 'completed' || notification.status === 'failed') && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleViewErrors(
                                            notification.jobId, 
                                            `Errores: ${notification.companyName || 'Empresa'}`,
                                            notification.companyName
                                        )}
                                        className="text-xs h-6 px-2"
                                    >
                                        <Eye className="w-3 h-3 mr-1" />
                                        Ver
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Status message for completed/failed */}
                {(notification.status === 'completed' || notification.status === 'failed') && (
                    <div className={`text-xs ${notification.status === 'completed' ? 'text-green-600' : 'text-red-600'}`}>
                        {notification.status === 'completed' ? 
                            `✅ ${progress?.processed_records?.toLocaleString() || 0} registros procesados` :
                            `❌ Sincronización falló`
                        }
                    </div>
                )}
            </div>
        )
    }

    const renderBatchNotification = (notification: SyncNotification) => {
        const progress = notification.progress as BatchSyncJobProgress
        const percentage = progress?.progress_percentage || 0
        
        return (
            <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 space-y-2 min-w-80">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        {getStatusIcon(notification.status)}
                        <span className="font-medium text-sm">
                            Sincronización Masiva
                        </span>
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => handleMinimize(notification.id, !notification.isMinimized)}
                            className="p-1 hover:bg-gray-100 rounded"
                        >
                            {notification.isMinimized ? 
                                <ChevronUp className="h-3 w-3" /> : 
                                <ChevronDown className="h-3 w-3" />
                            }
                        </button>
                        {notification.status === 'completed' || notification.status === 'failed' ? (
                            <button
                                onClick={() => handleRemove(notification.id)}
                                className="p-1 hover:bg-gray-100 rounded"
                            >
                                <X className="h-3 w-3" />
                            </button>
                        ) : null}
                    </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1">
                    <div className="flex justify-between text-xs text-gray-600">
                        <span>Progreso general</span>
                        <span>{percentage.toFixed(1)}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                            className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                            style={{ width: `${percentage}%` }}
                        />
                    </div>
                </div>

                {/* Current company */}
                {progress?.current_company && (
                    <div className="text-xs text-gray-600">
                        <span className="font-medium">Procesando:</span> {progress.current_company}
                    </div>
                )}

                {/* Details (expanded) */}
                {!notification.isMinimized && progress && (
                    <div className="space-y-2 text-xs text-gray-600">
                        <div className="flex justify-between">
                            <span>Empresas:</span>
                            <span>{progress.completed_companies} / {progress.total_companies}</span>
                        </div>
                        <div className="flex justify-between">
                            <span>Registros totales:</span>
                            <span>{progress.total_processed_records?.toLocaleString()} / {progress.total_records?.toLocaleString()}</span>
                        </div>
                        
                        {/* Lista de empresas */}
                        {progress.company_results && progress.company_results.length > 0 && (
                            <div className="space-y-1 max-h-32 overflow-y-auto">
                                <div className="font-medium">Estado por empresa:</div>
                                {progress.company_results.map((result) => (
                                    <div key={result.company_id} className="flex items-center justify-between text-xs">
                                        <div className="flex items-center gap-1">
                                            <div className={`w-1.5 h-1.5 rounded-full ${
                                                result.status === 'completed' ? 'bg-green-500' :
                                                result.status === 'running' ? 'bg-blue-500 animate-pulse' :
                                                result.status === 'failed' ? 'bg-red-500' : 'bg-gray-400'
                                            }`} />
                                            <span className="truncate max-w-32">{result.company_name}</span>
                                        </div>
                                        <span>{result.progress_percentage.toFixed(0)}%</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Status message for completed/failed */}
                {(notification.status === 'completed' || notification.status === 'failed') && (
                    <div className="flex items-center justify-between">
                        <div className={`text-xs ${notification.status === 'completed' ? 'text-green-600' : 'text-red-600'}`}>
                            {notification.status === 'completed' ? 
                                `✅ ${progress?.total_companies || 0} empresas completadas` :
                                `❌ Sincronización masiva falló`
                            }
                        </div>
                        {/* Mostrar errores totales y botón de ver detalles si hay errores */}
                        {progress?.company_results && (
                            (() => {
                                const totalErrors = progress.company_results.reduce((sum, result) => sum + (result.errors_count || 0), 0)
                                return totalErrors > 0 ? (
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs text-red-600">⚠️ {totalErrors} errores</span>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleViewErrors(
                                                notification.jobId, 
                                                'Errores: Sincronización Masiva',
                                                'Sincronización Masiva'
                                            )}
                                            className="text-xs h-6 px-2"
                                        >
                                            <Eye className="w-3 h-3 mr-1" />
                                            Ver
                                        </Button>
                                    </div>
                                ) : null
                            })()
                        )}
                    </div>
                )}
            </div>
        )
    }

    if (notifications.length === 0) return null

    return (
        <>
            <div className="fixed bottom-4 right-4 z-50 space-y-2 max-h-screen overflow-y-auto">
                {notifications.map((notification) => (
                    <div key={notification.id} className="animate-in slide-in-from-right duration-300">
                        {notification.type === 'batch' 
                            ? renderBatchNotification(notification)
                            : renderIndividualNotification(notification)
                        }
                    </div>
                ))}
            </div>

            {/* Modal de errores detallados */}
            <ErrorDetailsModal
                jobId={selectedJobId}
                isOpen={errorModalOpen}
                onClose={() => setErrorModalOpen(false)}
                title={selectedTitle}
                companyName={selectedCompanyName}
            />
        </>
    )
}
