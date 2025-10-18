// src/components/notifications/ErrorDetailsModal.tsx
'use client'

import { useState, useEffect } from 'react'
import { X, AlertTriangle, Info, RefreshCw, Filter, CheckCircle2, XCircle, Download, FileSpreadsheet, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { companyService } from '@/services/companyService'
import { DetailedError, ErrorSummary } from '@/types/company'
import { useErrorExport } from '@/hooks/useErrorExport'
import { toast } from 'sonner'

interface ErrorDetailsModalProps {
    jobId: string
    isOpen: boolean
    onClose: () => void
    title?: string
    companyName?: string
}

export default function ErrorDetailsModal({ jobId, isOpen, onClose, title, companyName }: ErrorDetailsModalProps) {
    const [loading, setLoading] = useState(false)
    const [exporting, setExporting] = useState(false)
    const [errorSummary, setErrorSummary] = useState<ErrorSummary | null>(null)
    const [detailedErrors, setDetailedErrors] = useState<DetailedError[]>([])
    const [filters, setFilters] = useState({
        category: 'all',
        critical: 'all' as 'all' | 'true' | 'false',
        retryable: 'all' as 'all' | 'true' | 'false'
    })

    const { exportToExcel, exportToPDF } = useErrorExport()

    const handleExportToExcel = async () => {
        setExporting(true)
        try {
            await exportToExcel(detailedErrors, errorSummary, jobId, companyName || title)
            toast.success('Reporte de errores exportado a Excel exitosamente')
        } catch (error) {
            toast.error('Error al exportar a Excel')
            console.error('Export error:', error)
        } finally {
            setExporting(false)
        }
    }

    const handleExportToPDF = async () => {
        setExporting(true)
        try {
            await exportToPDF(detailedErrors, errorSummary, jobId, companyName || title)
            toast.success('Reporte de errores exportado a PDF exitosamente')
        } catch (error) {
            toast.error('Error al exportar a PDF')
            console.error('Export error:', error)
        } finally {
            setExporting(false)
        }
    }

    useEffect(() => {
        if (isOpen && jobId) {
            loadErrorData()
        }
    }, [isOpen, jobId, filters])

    const loadErrorData = async () => {
        setLoading(true)
        try {
            // Cargar resumen de errores
            const summaryResponse = await companyService.getErrorSummary(jobId)
            setErrorSummary(summaryResponse.data)

            // Cargar errores detallados con filtros
            const detailsResponse = await companyService.getDetailedErrors(jobId, {
                category: filters.category !== 'all' ? filters.category : undefined,
                critical: filters.critical !== 'all' ? filters.critical === 'true' : undefined,
                retryable: filters.retryable !== 'all' ? filters.retryable === 'true' : undefined
            })
            setDetailedErrors(detailsResponse.data.errors)
        } catch (error) {
            console.error('Error loading error data:', error)
        } finally {
            setLoading(false)
        }
    }

    const getCategoryIcon = (category: string) => {
        switch (category) {
            case 'validation':
                return <AlertTriangle className="w-4 h-4 text-yellow-500" />
            case 'api':
                return <Info className="w-4 h-4 text-blue-500" />
            case 'network':
                return <RefreshCw className="w-4 h-4 text-gray-500" />
            default:
                return <XCircle className="w-4 h-4 text-red-500" />
        }
    }

    const getCategoryColor = (category: string) => {
        switch (category) {
            case 'validation':
                return 'bg-yellow-100 text-yellow-800 border-yellow-200'
            case 'api':
                return 'bg-blue-100 text-blue-800 border-blue-200'
            case 'network':
                return 'bg-gray-100 text-gray-800 border-gray-200'
            case 'duplicate':
                return 'bg-purple-100 text-purple-800 border-purple-200'
            default:
                return 'bg-red-100 text-red-800 border-red-200'
        }
    }

    const clearFilters = () => {
        setFilters({
            category: 'all',
            critical: 'all',
            retryable: 'all'
        })
    }

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-200">
                    <div>
                        <h2 className="text-xl font-semibold text-gray-900">
                            📊 {title || 'Detalles de Errores'}
                        </h2>
                        {errorSummary && (
                            <p className="text-gray-600 mt-1">
                                {errorSummary.total_errors} errores encontrados
                            </p>
                        )}
                    </div>
                    
                    <div className="flex items-center gap-2">
                        {/* Botones de exportación */}
                        {detailedErrors.length > 0 && (
                            <>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleExportToExcel}
                                    disabled={exporting}
                                    className="text-green-600 border-green-600 hover:bg-green-50"
                                >
                                    {exporting ? (
                                        <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                                    ) : (
                                        <FileSpreadsheet className="w-4 h-4 mr-2" />
                                    )}
                                    Excel
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleExportToPDF}
                                    disabled={exporting}
                                    className="text-red-600 border-red-600 hover:bg-red-50"
                                >
                                    {exporting ? (
                                        <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                                    ) : (
                                        <FileText className="w-4 h-4 mr-2" />
                                    )}
                                    PDF
                                </Button>
                            </>
                        )}
                        
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={onClose}
                            className="text-gray-400 hover:text-gray-600"
                        >
                            <X className="w-5 h-5" />
                        </Button>
                    </div>
                </div>

                {/* Error Summary */}
                {errorSummary && (
                    <div className="p-6 border-b border-gray-200 bg-gray-50">
                        <h3 className="font-medium text-gray-900 mb-4">📈 Resumen Estadístico</h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="text-center">
                                <div className="text-2xl font-bold text-red-600">{errorSummary.total_errors}</div>
                                <div className="text-sm text-gray-600">Total</div>
                            </div>
                            <div className="text-center">
                                <div className="text-2xl font-bold text-orange-600">{errorSummary.critical_errors}</div>
                                <div className="text-sm text-gray-600">Críticos</div>
                            </div>
                            <div className="text-center">
                                <div className="text-2xl font-bold text-green-600">{errorSummary.retryable_errors}</div>
                                <div className="text-sm text-gray-600">Reintentables</div>
                            </div>
                            <div className="text-center">
                                <div className="text-2xl font-bold text-blue-600">{errorSummary.validation_errors}</div>
                                <div className="text-sm text-gray-600">Validación</div>
                            </div>
                        </div>

                        {/* Category breakdown */}
                        <div className="mt-4 flex flex-wrap gap-2">
                            {Object.entries(errorSummary.errors_by_category).map(([category, count]) => (
                                <Badge key={category} variant="outline" className={getCategoryColor(category)}>
                                    {category}: {count}
                                </Badge>
                            ))}
                        </div>
                    </div>
                )}

                {/* Filters */}
                <div className="p-6 border-b border-gray-200">
                    <div className="flex items-center gap-4 flex-wrap">
                        <h3 className="font-medium text-gray-900">🔍 Filtros:</h3>
                        
                        <Select value={filters.category} onValueChange={(value) => setFilters(prev => ({ ...prev, category: value }))}>
                            <SelectTrigger className="w-40">
                                <SelectValue placeholder="Categoría" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Todas</SelectItem>
                                <SelectItem value="validation">Validación</SelectItem>
                                <SelectItem value="api">API</SelectItem>
                                <SelectItem value="network">Red</SelectItem>
                                <SelectItem value="duplicate">Duplicados</SelectItem>
                                <SelectItem value="unknown">Desconocidos</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={filters.critical} onValueChange={(value) => setFilters(prev => ({ ...prev, critical: value as 'all' | 'true' | 'false' }))}>
                            <SelectTrigger className="w-32">
                                <SelectValue placeholder="Criticidad" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Todos</SelectItem>
                                <SelectItem value="true">Críticos</SelectItem>
                                <SelectItem value="false">No críticos</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={filters.retryable} onValueChange={(value) => setFilters(prev => ({ ...prev, retryable: value as 'all' | 'true' | 'false' }))}>
                            <SelectTrigger className="w-40">
                                <SelectValue placeholder="Reintentable" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Todos</SelectItem>
                                <SelectItem value="true">Reintentables</SelectItem>
                                <SelectItem value="false">No reintentables</SelectItem>
                            </SelectContent>
                        </Select>

                        <Button variant="outline" size="sm" onClick={clearFilters}>
                            <Filter className="w-4 h-4 mr-2" />
                            Limpiar
                        </Button>
                    </div>
                </div>

                {/* Error List */}
                <div className="p-6 overflow-y-auto max-h-96">
                    {loading ? (
                        <div className="text-center py-8">
                            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" />
                            <p className="text-gray-600">Cargando errores...</p>
                        </div>
                    ) : detailedErrors.length === 0 ? (
                        <div className="text-center py-8">
                            <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-4" />
                            <p className="text-gray-600">No se encontraron errores con los filtros aplicados</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {detailedErrors.map((error, index) => (
                                <div
                                    key={index}
                                    className={`border rounded-lg p-4 ${error.is_critical ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-white'}`}
                                >
                                    <div className="flex items-start justify-between mb-3">
                                        <div className="flex items-center gap-2">
                                            {getCategoryIcon(error.error_category)}
                                            <Badge variant="outline" className={getCategoryColor(error.error_category)}>
                                                {error.error_category}
                                            </Badge>
                                            {error.is_critical && (
                                                <Badge variant="destructive">🚨 CRÍTICO</Badge>
                                            )}
                                            {error.can_retry && (
                                                <Badge variant="secondary">🔄 Reintentable</Badge>
                                            )}
                                        </div>
                                        <span className="text-sm text-gray-500">
                                            Registro #{error.record_index}
                                        </span>
                                    </div>

                                    <div className="space-y-2">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                            <div>
                                                <span className="font-medium text-gray-700">Tipo:</span>
                                                <span className="ml-2 text-gray-900">{error.contributor_type}</span>
                                            </div>
                                            {error.identification_number && (
                                                <div>
                                                    <span className="font-medium text-gray-700">ID:</span>
                                                    <span className="ml-2 text-gray-900">{error.identification_number}</span>
                                                </div>
                                            )}
                                            {error.company_name && (
                                                <div>
                                                    <span className="font-medium text-gray-700">Empresa:</span>
                                                    <span className="ml-2 text-gray-900">{error.company_name}</span>
                                                </div>
                                            )}
                                            <div>
                                                <span className="font-medium text-gray-700">Fecha:</span>
                                                <span className="ml-2 text-gray-900">
                                                    {new Date(error.timestamp).toLocaleString('es-ES')}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="mt-3">
                                            <span className="font-medium text-gray-700">Error:</span>
                                            <p className="mt-1 text-gray-900 bg-gray-100 p-2 rounded text-sm">
                                                {error.error_message}
                                            </p>
                                        </div>

                                        {error.error_code && (
                                            <div className="text-xs text-gray-500">
                                                Código: {error.error_code}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex justify-end p-6 border-t border-gray-200">
                    <Button onClick={onClose}>
                        Cerrar
                    </Button>
                </div>
            </div>
        </div>
    )
}
