// src/app/(authenticated)/companies/[id]/edit/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { toast } from 'sonner'
import {
    Building2,
    ArrowLeft,
    Save,
    Plus,
    Trash2,
    Database,
    Settings,
    TestTube,
    Loader2,
    RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { companyService } from '@/services/companyService'
import { Company, UpdateCompanyRequest, CompanyFields, TableConfig } from '@/types/company'
import { useSyncNotificationContext } from '@/contexts/SyncNotificationContext'

const DATABASE_TYPES = [
    { value: 'mysql', label: 'MySQL' },
    { value: 'postgresql', label: 'PostgreSQL' },
    { value: 'sqlserver', label: 'SQL Server' },
    { value: 'oracle', label: 'Oracle' },
]

export default function EditCompanyPage() {
    const router = useRouter()
    const params = useParams()
    const { addNotification } = useSyncNotificationContext()
    const companyId = parseInt(params.id as string)

    const [isLoading, setIsLoading] = useState(false)
    const [isLoadingData, setIsLoadingData] = useState(true)
    const [isTestingConnection, setIsTestingConnection] = useState(false)
    const [isSyncing, setIsSyncing] = useState(false)
    const [company, setCompany] = useState<Company | null>(null)

    // Estados del formulario
    const [formData, setFormData] = useState<UpdateCompanyRequest>({
        name: '',
        host: '',
        port: '3306',
        database: '',
        user: '',
        password: '',
        is_active: true,
        fields: {
            url: '',
            database_type: 'mysql',
            extraction_config: 'active',
            tables: '',
        }
    })

    // Estado para manejar las tablas dinámicamente
    const [tables, setTables] = useState<TableConfig[]>([
        { name: 'customers', fields: ['name', 'tax_no'] },
        { name: 'suppliers', fields: ['name', 'vat_number'] }
    ])

    // Cargar datos de la empresa
    useEffect(() => {
        const loadCompany = async () => {
            if (!companyId) return

            setIsLoadingData(true)
            try {
                const companyData = await companyService.getCompanyById(companyId)
                setCompany(companyData)

                // Llenar el formulario con los datos existentes
                setFormData({
                    name: companyData.name,
                    host: companyData.host,
                    port: companyData.port,
                    database: companyData.database,
                    user: companyData.user,
                    password: '', // No mostramos la contraseña por seguridad
                    is_active: companyData.is_active,
                    fields: { ...companyData.fields }
                })

                // Parsear las tablas desde el campo fields
                if (companyData.fields.tables) {
                    const tableNames = companyData.fields.tables.split(',').map(t => t.trim())
                    const parsedTables: TableConfig[] = tableNames.map(tableName => {
                        const fieldsKey = `${tableName}_fields`
                        const fieldsValue = companyData.fields[fieldsKey] || ''
                        const fields = fieldsValue.split(',').map(f => f.trim()).filter(f => f)

                        return {
                            name: tableName,
                            fields: fields.length > 0 ? fields : ['']
                        }
                    })
                    setTables(parsedTables)
                }
            } catch (error: any) {
                toast.error(`Error al cargar empresa: ${error.message}`)
                router.push('/companies')
            } finally {
                setIsLoadingData(false)
            }
        }

        loadCompany()
    }, [companyId, router])

    // Manejar cambios en campos básicos
    const handleInputChange = (field: keyof UpdateCompanyRequest, value: any) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }))
    }

    // Manejar cambios en campos adicionales (fields)
    const handleFieldsChange = (field: keyof CompanyFields, value: string) => {
        setFormData(prev => ({
            ...prev,
            fields: {
                ...prev.fields,
                [field]: value
            }
        }))
    }

    // Agregar nueva tabla
    const addTable = () => {
        setTables(prev => [...prev, { name: '', fields: [''] }])
    }

    // Remover tabla
    const removeTable = (index: number) => {
        setTables(prev => prev.filter((_, i) => i !== index))
    }

    // Actualizar nombre de tabla
    const updateTableName = (index: number, name: string) => {
        setTables(prev => prev.map((table, i) =>
            i === index ? { ...table, name } : table
        ))
    }

    // Agregar campo a tabla
    const addFieldToTable = (tableIndex: number) => {
        setTables(prev => prev.map((table, i) =>
            i === tableIndex
                ? { ...table, fields: [...table.fields, ''] }
                : table
        ))
    }

    // Remover campo de tabla
    const removeFieldFromTable = (tableIndex: number, fieldIndex: number) => {
        setTables(prev => prev.map((table, i) =>
            i === tableIndex
                ? { ...table, fields: table.fields.filter((_, fi) => fi !== fieldIndex) }
                : table
        ))
    }

    // Actualizar campo de tabla
    const updateTableField = (tableIndex: number, fieldIndex: number, value: string) => {
        setTables(prev => prev.map((table, i) =>
            i === tableIndex
                ? {
                    ...table,
                    fields: table.fields.map((field, fi) =>
                        fi === fieldIndex ? value : field
                    )
                }
                : table
        ))
    }

    // Construir los campos dinámicos basados en las tablas
    const buildDynamicFields = (): CompanyFields => {
        const dynamicFields: CompanyFields = { ...formData.fields }

        // Construir lista de tablas
        const tableNames = tables.filter(t => t.name.trim()).map(t => t.name.trim())
        dynamicFields.tables = tableNames.join(',')

        // Limpiar campos de tablas anteriores
        if (company?.fields) {
            Object.keys(company.fields).forEach(key => {
                if (key.endsWith('_fields')) {
                    delete dynamicFields[key]
                }
            })
        }

        // Construir campos para cada tabla
        tables.forEach(table => {
            if (table.name.trim()) {
                const validFields = table.fields.filter(f => f.trim()).map(f => f.trim())
                if (validFields.length > 0) {
                    dynamicFields[`${table.name}_fields`] = validFields.join(',')
                }
            }
        })

        return dynamicFields
    }

    // Probar conexión
    const testConnection = async () => {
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

    // Enviar formulario
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsLoading(true)

        try {
            const submitData: UpdateCompanyRequest = {
                ...formData,
                fields: buildDynamicFields()
            }

            // Si la contraseña está vacía, no la incluimos en la actualización
            if (!submitData.password || submitData.password.trim() === '') {
                delete submitData.password
            }

            await companyService.updateCompany(companyId, submitData)
            toast.success('Empresa actualizada exitosamente')
            router.push('/companies')
        } catch (error: any) {
            toast.error(`Error al actualizar empresa: ${error.message}`)
        } finally {
            setIsLoading(false)
        }
    }

    if (isLoadingData) {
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

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-background/95">
            <div className="p-6 max-w-4xl mx-auto">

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
                                        Editar Empresa
                                    </h1>
                                    <p className="text-muted-foreground text-lg">
                                        Modificar configuración de {company.name}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Formulario */}
                <form onSubmit={handleSubmit} className="space-y-8">

                    {/* Información básica */}
                    <div className="relative group">
                        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent rounded-xl blur-xl"></div>
                        <div className="relative bg-card/80 backdrop-blur-sm rounded-xl shadow-sm border border-border/50 p-6">
                            <div className="flex items-center space-x-2 mb-6">
                                <Building2 className="w-5 h-5 text-primary" />
                                <h2 className="text-xl font-semibold text-foreground">Información básica</h2>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="name">Nombre de la empresa *</Label>
                                    <Input
                                        id="name"
                                        value={formData.name}
                                        onChange={(e) => handleInputChange('name', e.target.value)}
                                        placeholder="Ej: GlobalTrack GPS"
                                        required
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="url">URL (opcional)</Label>
                                    <Input
                                        id="url"
                                        value={formData.fields?.url || ''}
                                        onChange={(e) => handleFieldsChange('url', e.target.value)}
                                        placeholder="https://globaltrackgps.com/"
                                    />
                                </div>

                                <div className="flex items-center space-x-2 md:col-span-2">
                                    <Checkbox
                                        id="is_active"
                                        checked={formData.is_active}
                                        onCheckedChange={(checked) => handleInputChange('is_active', checked)}
                                    />
                                    <Label htmlFor="is_active">Empresa activa</Label>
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
                                <h2 className="text-xl font-semibold text-foreground">Configuración de base de datos</h2>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="database_type">Tipo de base de datos *</Label>
                                    <Select
                                        value={formData.fields?.database_type}
                                        onValueChange={(value) => handleFieldsChange('database_type', value)}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Seleccionar tipo" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {DATABASE_TYPES.map(type => (
                                                <SelectItem key={type.value} value={type.value}>
                                                    {type.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="host">Host *</Label>
                                    <Input
                                        id="host"
                                        value={formData.host}
                                        onChange={(e) => handleInputChange('host', e.target.value)}
                                        placeholder="190.12.52.206"
                                        required
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="port">Puerto *</Label>
                                    <Input
                                        id="port"
                                        value={formData.port}
                                        onChange={(e) => handleInputChange('port', e.target.value)}
                                        placeholder="3306"
                                        required
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="database">Base de datos *</Label>
                                    <Input
                                        id="database"
                                        value={formData.database}
                                        onChange={(e) => handleInputChange('database', e.target.value)}
                                        placeholder="globaltrackgps_0993186252001"
                                        required
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="user">Usuario *</Label>
                                    <Input
                                        id="user"
                                        value={formData.user}
                                        onChange={(e) => handleInputChange('user', e.target.value)}
                                        placeholder="globaltrackgps_landlord"
                                        required
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="password">Contraseña (dejar vacío para mantener actual)</Label>
                                    <Input
                                        id="password"
                                        type="password"
                                        value={formData.password}
                                        onChange={(e) => handleInputChange('password', e.target.value)}
                                        placeholder="••••••••"
                                    />
                                </div>
                            </div>

                            <div className="mt-6 flex space-x-4">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={testConnection}
                                    disabled={isTestingConnection || isSyncing}
                                    className="flex items-center space-x-2"
                                >
                                    <TestTube className="w-4 h-4" />
                                    <span>{isTestingConnection ? 'Probando...' : 'Probar conexión'}</span>
                                </Button>

                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={handleSync}
                                    disabled={isTestingConnection || isSyncing}
                                    className="flex items-center space-x-2"
                                >
                                    <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                                    <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar contribuyentes'}</span>
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* Configuración de extracción */}
                    <div className="relative group">
                        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent rounded-xl blur-xl"></div>
                        <div className="relative bg-card/80 backdrop-blur-sm rounded-xl shadow-sm border border-border/50 p-6">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center space-x-2">
                                    <Settings className="w-5 h-5 text-primary" />
                                    <h2 className="text-xl font-semibold text-foreground">Configuración de extracción</h2>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={addTable}
                                    className="flex items-center space-x-2"
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>Agregar tabla</span>
                                </Button>
                            </div>

                            <div className="space-y-6">
                                {tables.map((table, tableIndex) => (
                                    <div key={tableIndex} className="border border-border/50 rounded-lg p-4 space-y-4">
                                        <div className="flex items-center justify-between">
                                            <div className="flex-1 space-y-2">
                                                <Label>Nombre de la tabla</Label>
                                                <Input
                                                    value={table.name}
                                                    onChange={(e) => updateTableName(tableIndex, e.target.value)}
                                                    placeholder="Ej: customers, suppliers"
                                                />
                                            </div>
                                            {tables.length > 1 && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => removeTable(tableIndex)}
                                                    className="ml-4 text-red-500 hover:text-red-600"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            )}
                                        </div>

                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between">
                                                <Label>Campos a extraer</Label>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => addFieldToTable(tableIndex)}
                                                    className="text-xs"
                                                >
                                                    <Plus className="w-3 h-3 mr-1" />
                                                    Campo
                                                </Button>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                                {table.fields.map((field, fieldIndex) => (
                                                    <div key={fieldIndex} className="flex items-center space-x-2">
                                                        <Input
                                                            value={field}
                                                            onChange={(e) => updateTableField(tableIndex, fieldIndex, e.target.value)}
                                                            placeholder="nombre_campo"
                                                            className="flex-1"
                                                        />
                                                        {table.fields.length > 1 && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => removeFieldFromTable(tableIndex, fieldIndex)}
                                                                className="text-red-500 hover:text-red-600 p-1"
                                                            >
                                                                <Trash2 className="w-3 h-3" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Botones de acción */}
                    <div className="flex items-center justify-end space-x-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => router.back()}
                            disabled={isLoading}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            disabled={isLoading}
                            className="flex items-center space-x-2"
                        >
                            <Save className="w-4 h-4" />
                            <span>{isLoading ? 'Guardando...' : 'Guardar cambios'}</span>
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    )
}
