// src/app/(authenticated)/companies/[id]/page.tsx
'use client'

import React, { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { toast } from 'sonner'
import {
    Building2,
    ArrowLeft,
    Edit,
    Database,
    Settings,
    TestTube,
    RotateCcw,
    Loader2,
    CheckCircle,
    XCircle,
    Globe,
    Server,
    Key,
    Table,
    AlertCircle
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { companyService } from '@/services/companyService'
import { Company } from '@/types/company'
import { useSyncNotificationContext } from '@/contexts/SyncNotificationContext'

export default function CompanyDetailsPage() {
    const router = useRouter()
    const params = useParams()
    const { addNotification } = useSyncNotificationContext()
    const companyId = parseInt(params.id as string)

    const [company, setCompany] = useState<Company | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [isTestingConnection, setIsTestingConnection] = useState(false)
    const [isSyncing, setIsSyncing] = useState(false)

    // Cargar datos de la empresa
    useEffect(() => {
        const loadCompany = async () => {
            if (!companyId) return

            setIsLoading(true)
            try {
                const companyData = await companyService.getCompanyById(companyId)
                setCompany(companyData)
            } catch (error: any) {
                toast.error(`Error al cargar empresa: ${error.message}`)
                router.push('/companies')
            } finally {
                setIsLoading(false)
            }
        }

        loadCompany()
    }, [companyId, router])

    // Probar conexión
    const handleTestConnection = async () => {
        setIsTestingConnection(true)
        try {
            await companyService.testConnection(companyId)
            toast.success('✅ Conexión exitosa - La empresa puede conectarse a su base de datos')
        } catch (error: any) {
            toast.error(`❌ Error de conexión: ${error.message}`)
        } finally {
            setIsTestingConnection(false)
        }
    }

    // Sincronizar contribuyentes
    const handleSync = async () => {
        setIsSyncing(true)
        try {
            // Iniciar sincronización asíncrona
            const result = await companyService.syncContributors(companyId)
            
            // Agregar notificación persistente
            addNotification('individual', result.job_id, companyId, company?.name)
            
            toast.success(`🔄 Sincronización iniciada para ${company?.name}`)
        } catch (error: any) {
            toast.error(`❌ Error iniciando sincronización: ${error.message}`)
        } finally {
            setIsSyncing(false)
        }
    }

    if (isLoading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-background via-background to-background/95 flex items-center justify-center">
                <div className="flex items-center space-x-2 text-muted-foreground">
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span>Cargando datos de la empresa...</span>
                </div>
            </div>
        )
    }

    if (!company) {
        return null
    }

    const tables = company.fields?.tables ? company.fields.tables.split(',').map(t => t.trim()) : []

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-background/95">
            <div className="p-6 max-w-5xl mx-auto">

                {/* Header */}
                <div className="mb-8 relative">
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 rounded-2xl blur-3xl"></div>
                    <div className="relative bg-card/50 backdrop-blur-sm border border-border/50 rounded-2xl p-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-4">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => router.back()}
                                    className="text-muted-foreground hover:text-foreground"
                                >
                                    <ArrowLeft className="w-4 h-4 mr-2" />
                                    Volver
                                </Button>
                                <div className="w-12 h-12 bg-gradient-to-br from-blue-500/20 to-purple-600/20 rounded-xl flex items-center justify-center">
                                    <Building2 className="w-6 h-6 text-blue-400" />
                                </div>
                                <div>
                                    <h1 className="text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                                        {company.name}
                                    </h1>
                                    <p className="text-muted-foreground text-lg">
                                        Detalles de configuración de la empresa
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center space-x-3">
                                <Button
                                    variant="outline"
                                    onClick={handleTestConnection}
                                    disabled={isTestingConnection}
                                    className="flex items-center space-x-2"
                                >
                                    {isTestingConnection ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <TestTube className="w-4 h-4" />
                                    )}
                                    <span>{isTestingConnection ? 'Probando...' : 'Probar conexión'}</span>
                                </Button>

                                <Button
                                    variant="outline"
                                    onClick={handleSync}
                                    disabled={isSyncing}
                                    className="flex items-center space-x-2"
                                >
                                    {isSyncing ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <RotateCcw className="w-4 h-4" />
                                    )}
                                    <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar'}</span>
                                </Button>

                                <Button
                                    onClick={() => router.push(`/companies/${company.id}/edit`)}
                                    className="flex items-center space-x-2"
                                >
                                    <Edit className="w-4 h-4" />
                                    <span>Editar</span>
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

                    {/* Información básica */}
                    <div className="relative group">
                        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent rounded-xl blur-xl"></div>
                        <div className="relative bg-card/80 backdrop-blur-sm rounded-xl shadow-sm border border-border/50 p-6">
                            <div className="flex items-center space-x-2 mb-6">
                                <Building2 className="w-5 h-5 text-primary" />
                                <h2 className="text-xl font-semibold text-foreground">Información básica</h2>
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center justify-between py-3 border-b border-border/30">
                                    <span className="text-muted-foreground">Nombre:</span>
                                    <span className="font-medium text-foreground">{company.name}</span>
                                </div>

                                <div className="flex items-center justify-between py-3 border-b border-border/30">
                                    <span className="text-muted-foreground">URL:</span>
                                    <div className="flex items-center space-x-2">
                                        <Globe className="w-4 h-4 text-muted-foreground" />
                                        <span className="font-medium text-foreground">
                                            {company.fields?.url || 'No configurada'}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between py-3 border-b border-border/30">
                                    <span className="text-muted-foreground">Estado:</span>
                                    <Badge variant={company.is_active ? "default" : "destructive"}>
                                        {company.is_active ? (
                                            <>
                                                <CheckCircle className="w-3 h-3 mr-1" />
                                                Activa
                                            </>
                                        ) : (
                                            <>
                                                <XCircle className="w-3 h-3 mr-1" />
                                                Inactiva
                                            </>
                                        )}
                                    </Badge>
                                </div>

                                <div className="flex items-center justify-between py-3">
                                    <span className="text-muted-foreground">Creada:</span>
                                    <span className="font-medium text-foreground">
                                        {new Date(company.created_at).toLocaleDateString('es-ES', {
                                            year: 'numeric',
                                            month: 'long',
                                            day: 'numeric'
                                        })}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Configuración de base de datos */}
                    <div className="relative group">
                        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent rounded-xl blur-xl"></div>
                        <div className="relative bg-card/80 backdrop-blur-sm rounded-xl shadow-sm border border-border/50 p-6">
                            <div className="flex items-center space-x-2 mb-6">
                                <Database className="w-5 h-5 text-primary" />
                                <h2 className="text-xl font-semibold text-foreground">Base de datos</h2>
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center justify-between py-3 border-b border-border/30">
                                    <span className="text-muted-foreground">Tipo:</span>
                                    <Badge variant="outline" className="capitalize">
                                        {company.fields?.database_type || 'mysql'}
                                    </Badge>
                                </div>

                                <div className="flex items-center justify-between py-3 border-b border-border/30">
                                    <span className="text-muted-foreground">Host:</span>
                                    <div className="flex items-center space-x-2">
                                        <Server className="w-4 h-4 text-muted-foreground" />
                                        <span className="font-medium text-foreground">{company.host}:{company.port}</span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between py-3 border-b border-border/30">
                                    <span className="text-muted-foreground">Base de datos:</span>
                                    <span className="font-medium text-foreground">{company.database}</span>
                                </div>

                                <div className="flex items-center justify-between py-3">
                                    <span className="text-muted-foreground">Usuario:</span>
                                    <div className="flex items-center space-x-2">
                                        <Key className="w-4 h-4 text-muted-foreground" />
                                        <span className="font-medium text-foreground">{company.user}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Configuración de extracción */}
                <div className="mt-8 relative group">
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent rounded-xl blur-xl"></div>
                    <div className="relative bg-card/80 backdrop-blur-sm rounded-xl shadow-sm border border-border/50 p-6">
                        <div className="flex items-center space-x-2 mb-6">
                            <Settings className="w-5 h-5 text-primary" />
                            <h2 className="text-xl font-semibold text-foreground">Configuración de extracción</h2>
                        </div>

                        {tables.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {tables.map((tableName, index) => {
                                    const fieldsKey = `${tableName}_fields`
                                    const fields = company.fields?.[fieldsKey]
                                        ? company.fields[fieldsKey].split(',').map(f => f.trim())
                                        : []

                                    return (
                                        <div key={index} className="border border-border/50 rounded-lg p-4">
                                            <div className="flex items-center space-x-2 mb-3">
                                                <Table className="w-4 h-4 text-primary" />
                                                <h3 className="font-semibold text-foreground">{tableName}</h3>
                                            </div>

                                            {fields.length > 0 ? (
                                                <div className="space-y-2">
                                                    <p className="text-xs text-muted-foreground mb-2">Campos:</p>
                                                    <div className="flex flex-wrap gap-1">
                                                        {fields.map((field, fieldIndex) => (
                                                            <Badge key={fieldIndex} variant="secondary" className="text-xs">
                                                                {field}
                                                            </Badge>
                                                        ))}
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex items-center space-x-2 text-muted-foreground">
                                                    <AlertCircle className="w-4 h-4" />
                                                    <span className="text-sm">Sin campos configurados</span>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        ) : (
                            <div className="text-center py-8">
                                <div className="w-16 h-16 bg-gradient-to-br from-muted/20 to-muted/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                    <Table className="w-8 h-8 text-muted-foreground" />
                                </div>
                                <h3 className="text-lg font-semibold text-foreground mb-2">Sin tablas configuradas</h3>
                                <p className="text-muted-foreground">No hay tablas configuradas para la extracción de datos.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
