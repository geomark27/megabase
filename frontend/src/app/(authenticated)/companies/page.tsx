// src/app/(authenticated)/companies/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
    Building2,
    PlusCircle,
    Search,
    Filter,
    Edit,
    Trash2,
    MoreVertical,
    CheckCircle,
    XCircle,
    Download,
    Eye,
    Mail,
    Phone,
    MapPin,
    Sparkles,
    Upload,
    Loader2,
    TestTube,
    RefreshCw,
    RotateCcw
} from 'lucide-react'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { companyService } from '@/services/companyService'
import { Company, CompanySearchFilters } from '@/types/company'
import { useSyncNotificationContext } from '@/contexts/SyncNotificationContext'

export default function CompaniesPage() {
    const router = useRouter()
    const { addNotification } = useSyncNotificationContext()

    // ========================================
    // ESTADO
    // ========================================

    // Datos principales
    const [companies, setCompanies] = useState<Company[]>([])
    const [totalCompanies, setTotalCompanies] = useState(0)

    // Estados de UI
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string>('')

    // Estados de búsqueda y filtros
    const [searchTerm, setSearchTerm] = useState('')
    const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
    const [selectedEstado, setSelectedEstado] = useState<string>('all')
    const [selectedProvincia, setSelectedProvincia] = useState<string>('all')

    // Estados para acciones
    const [companyToDelete, setCompanyToDelete] = useState<Company | null>(null)
    const [isDeleting, setIsDeleting] = useState(false)
    const [testingConnectionId, setTestingConnectionId] = useState<number | null>(null)
    const [syncingId, setSyncingId] = useState<number | null>(null)

    // ========================================
    // EFECTOS
    // ========================================

    // Cargar companies al montar el componente
    useEffect(() => {
        loadCompanies()
    }, [])

    // Aplicar filtros cuando cambien
    useEffect(() => {
        const applyFilters = () => {
            const filters: CompanySearchFilters = {}

            if (searchTerm.trim()) {
                filters.name = searchTerm.trim()
            }

            if (selectedEstado !== 'all') {
                filters.is_active = selectedEstado === 'ACTIVO'
            }

            loadCompanies(filters)
        }

        const timeoutId = setTimeout(applyFilters, 300) // Debounce
        return () => clearTimeout(timeoutId)
    }, [searchTerm, selectedEstado])

    // ========================================
    // FUNCIONES
    // ========================================

    // Cargar companies
    const loadCompanies = async (filters?: CompanySearchFilters) => {
        setIsLoading(true)
        setError('')

        try {
            const data = await companyService.getCompanies(filters)
            setCompanies(data)
            setTotalCompanies(data.length)
        } catch (error: any) {
            setError(error.message)
            toast.error(`Error al cargar empresas: ${error.message}`)
        } finally {
            setIsLoading(false)
        }
    }

    // Eliminar company
    const handleDelete = async () => {
        if (!companyToDelete) return

        setIsDeleting(true)
        try {
            await companyService.deleteCompany(companyToDelete.id)
            toast.success('Empresa eliminada exitosamente')
            loadCompanies() // Recargar la lista
            setCompanyToDelete(null)
        } catch (error: any) {
            toast.error(`Error al eliminar empresa: ${error.message}`)
        } finally {
            setIsDeleting(false)
        }
    }

    // Probar conexión
    const handleTestConnection = async (companyId: number, event?: React.MouseEvent) => {
        // Prevenir que se cierre el dropdown
        if (event) {
            event.preventDefault()
            event.stopPropagation()
        }
        
        setTestingConnectionId(companyId)
        try {
            await companyService.testConnection(companyId)
            toast.success('✅ Conexión exitosa - La empresa puede conectarse a su base de datos')
        } catch (error: any) {
            toast.error(`❌ Error de conexión: ${error.message}`)
        } finally {
            setTestingConnectionId(null)
        }
    }

    // Sincronizar contribuyentes
    const handleSyncContributors = async (companyId: number, event?: React.MouseEvent) => {
        // Prevenir que se cierre el dropdown
        if (event) {
            event.preventDefault()
            event.stopPropagation()
        }
        
        setSyncingId(companyId)
        try {
            // Buscar el nombre de la empresa
            const company = companies.find(c => c.id === companyId)
            const companyName = company?.name || `Empresa ${companyId}`
            
            // Iniciar sincronización asíncrona
            const result = await companyService.syncContributors(companyId)
            
            // Agregar notificación persistente
            addNotification('individual', result.job_id, companyId, companyName)
            
            toast.success(`🔄 Sincronización iniciada para ${companyName}`)
        } catch (error: any) {
            toast.error(`❌ Error iniciando sincronización: ${error.message}`)
        } finally {
            setSyncingId(null)
        }
    }

    // Sincronizar todas las companies activas
    const handleSyncAll = async () => {
        try {
            toast.info('🔄 Iniciando sincronización masiva...')
            
            // Iniciar sincronización asíncrona masiva
            const result = await companyService.syncAllActiveCompanies()
            
            // Agregar notificación persistente para el batch
            addNotification('batch', result.job_id)
            
            toast.success(`🔄 Sincronización masiva iniciada para ${result.total_companies} empresas`)
        } catch (error: any) {
            toast.error(`❌ Error iniciando sincronización masiva: ${error.message}`)
        }
    }

    // Filtrar companies para mostrar
    const filteredCompanies = companies.filter(company => {
        const matchesSearch = !searchTerm ||
            company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            company.host.toLowerCase().includes(searchTerm.toLowerCase()) ||
            company.database.toLowerCase().includes(searchTerm.toLowerCase())

        const matchesStatus = selectedEstado === 'all' ||
            (selectedEstado === 'ACTIVO' && company.is_active) ||
            (selectedEstado === 'INACTIVO' && !company.is_active)

        return matchesSearch && matchesStatus
    })

    // ========================================
    // RENDERIZADO
    // ========================================

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-background/95">
            <div className="p-6 max-w-7xl mx-auto">

                {/* Header */}
                <div className="mb-8 relative">
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 rounded-2xl blur-3xl"></div>
                    <div className="relative bg-card/50 backdrop-blur-sm border border-border/50 rounded-2xl p-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-4">
                                <div className="w-12 h-12 bg-gradient-to-br from-blue-500/20 to-purple-600/20 rounded-xl flex items-center justify-center">
                                    <Building2 className="w-6 h-6 text-blue-400" />
                                </div>
                                <div>
                                    <h1 className="text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                                        Gestión de Empresas
                                    </h1>
                                    <p className="text-muted-foreground text-lg">
                                        Administra todas las sociedades y personas jurídicas del sistema.
                                    </p>
                                </div>
                            </div>

                            {/* Botones de acción principales */}
                            <div className="flex items-center space-x-3">
                                <button
                                    onClick={handleSyncAll}
                                    className="group relative flex items-center space-x-2 px-4 py-2 bg-background/50 border border-border/50 rounded-xl font-medium transition-all duration-300 hover:scale-105 hover:shadow-lg text-foreground hover:bg-accent/50">
                                    <RotateCcw className="w-4 h-4" />
                                    <span>Sincronizar Todo</span>
                                </button>
                                <button className="group relative flex items-center space-x-2 px-4 py-2 bg-background/50 border border-border/50 rounded-xl font-medium transition-all duration-300 hover:scale-105 hover:shadow-lg text-foreground hover:bg-accent/50">
                                    <Upload className="w-4 h-4" />
                                    <span>Exportar</span>
                                </button>
                                <button
                                    onClick={() => router.push('/companies/new')}
                                    className="group relative flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary text-primary-foreground rounded-xl font-medium transition-all duration-300 hover:scale-105 hover:shadow-lg"
                                >
                                    <PlusCircle className="w-5 h-5" />
                                    <span>Nueva Empresa</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Controles de búsqueda y filtros */}
                <div className="relative group mb-6">
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent rounded-xl blur-xl"></div>
                    <div className="relative bg-card/80 backdrop-blur-sm rounded-xl shadow-sm border border-border/50 p-6 hover:shadow-lg transition-all duration-300">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0 lg:space-x-4">
                            <div className="flex-1 max-w-md">
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                                    <input
                                        type="text"
                                        placeholder="Buscar por nombre, host, base de datos..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="w-full pl-10 pr-4 py-3 bg-background/50 border border-border/50 rounded-xl text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all"
                                    />
                                </div>
                            </div>
                            <div className="flex items-center space-x-4">
                                <div className="flex items-center space-x-2">
                                    <Filter className="w-4 h-4 text-muted-foreground" />
                                    <select
                                        value={selectedEstado}
                                        onChange={(e) => setSelectedEstado(e.target.value)}
                                        className="bg-background/50 border border-border/50 rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                                    >
                                        <option value="all">Todos los estados</option>
                                        <option value="ACTIVO">Activa</option>
                                        <option value="INACTIVO">Inactiva</option>
                                    </select>
                                </div>
                                <button
                                    onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                                    className="relative flex items-center space-x-2 px-3 py-2 bg-background/50 border border-border/50 rounded-lg hover:bg-accent/50 transition-colors text-sm text-foreground"
                                >
                                    <Sparkles className="w-4 h-4" />
                                    <span>Avanzado</span>
                                </button>
                            </div>
                        </div>
                        {showAdvancedFilters && (
                            <div className="mt-4 pt-4 border-t border-border/50">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-foreground mb-2">Provincia</label>
                                        <select
                                            value={selectedProvincia}
                                            onChange={(e) => setSelectedProvincia(e.target.value)}
                                            className="w-full bg-background/50 border border-border/50 rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                                        >
                                            <option value="all">Todas las provincias</option>
                                            {/* Aquí puedes mapear las provincias */}
                                        </select>
                                    </div>
                                    <div className="flex items-end space-x-2">
                                        <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium">Buscar</button>
                                        <button className="px-4 py-2 border border-border rounded-lg hover:bg-accent transition-colors text-sm">Limpiar</button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Tabla de empresas */}
                <div className="relative group">
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent rounded-xl blur-xl"></div>
                    <div className="relative bg-card/80 backdrop-blur-sm rounded-xl shadow-sm border border-border/50 overflow-hidden hover:shadow-lg transition-all duration-300">
                        {isLoading ? (
                            <div className="p-12 text-center">
                                <div className="flex items-center justify-center space-x-2 text-muted-foreground">
                                    <Loader2 className="w-6 h-6 animate-spin" />
                                    <span>Cargando empresas...</span>
                                </div>
                            </div>
                        ) : error ? (
                            <div className="p-12 text-center">
                                <div className="w-20 h-20 bg-gradient-to-br from-red-500/20 to-red-600/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
                                    <XCircle className="w-10 h-10 text-red-400" />
                                </div>
                                <h3 className="text-xl font-semibold text-foreground mb-2">Error al cargar empresas</h3>
                                <p className="text-muted-foreground mb-4">{error}</p>
                                <button
                                    onClick={() => loadCompanies()}
                                    className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                                >
                                    <RefreshCw className="w-4 h-4 mr-2 inline" />
                                    Reintentar
                                </button>
                            </div>
                        ) : filteredCompanies.length === 0 ? (
                            <div className="p-12 text-center">
                                <div className="w-20 h-20 bg-gradient-to-br from-muted/20 to-muted/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
                                    <Building2 className="w-10 h-10 text-muted-foreground" />
                                </div>
                                <h3 className="text-xl font-semibold text-foreground mb-2">No se encontraron empresas</h3>
                                <p className="text-muted-foreground">
                                    {searchTerm ? 'Intenta con otro término de búsqueda.' : 'Comienza agregando la primera empresa al sistema.'}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="min-w-full">
                                    <thead>
                                        <tr className="border-b border-border/50">
                                            <th className="px-6 py-4 text-left text-sm font-semibold text-muted-foreground uppercase tracking-wider">Empresa</th>
                                            <th className="px-6 py-4 text-left text-sm font-semibold text-muted-foreground uppercase tracking-wider">Conexión</th>
                                            <th className="px-6 py-4 text-left text-sm font-semibold text-muted-foreground uppercase tracking-wider">Base de datos</th>
                                            <th className="px-6 py-4 text-left text-sm font-semibold text-muted-foreground uppercase tracking-wider">Estado</th>
                                            <th className="px-6 py-4 text-right text-sm font-semibold text-muted-foreground uppercase tracking-wider">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/50">
                                        {filteredCompanies.map((company) => (
                                            <tr key={company.id} className="group hover:bg-accent/20 transition-colors">
                                                <td className="px-6 py-4">
                                                    <div>
                                                        <div className="text-sm font-semibold text-foreground">{company.name}</div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {company.fields?.url || 'Sin URL configurada'}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="space-y-1">
                                                        <div className="text-sm font-medium text-foreground">{company.host}:{company.port}</div>
                                                        <div className="text-xs text-muted-foreground">{company.user}</div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="space-y-1">
                                                        <div className="text-sm font-medium text-foreground">{company.database}</div>
                                                        <div className="text-xs text-muted-foreground capitalize">
                                                            {company.fields?.database_type || 'mysql'}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${company.is_active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                                                        }`}>
                                                        {company.is_active ? <CheckCircle className="w-3 h-3 mr-1" /> : <XCircle className="w-3 h-3 mr-1" />}
                                                        {company.is_active ? 'Activa' : 'Inactiva'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <button className="inline-flex items-center justify-center w-10 h-10 text-muted-foreground hover:text-foreground hover:bg-accent/50 rounded-lg transition-all">
                                                                <MoreVertical className="w-4 h-4" />
                                                            </button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end" className="w-64 bg-card/90 backdrop-blur-sm border-border/50">
                                                            <DropdownMenuItem
                                                                className="cursor-pointer"
                                                                onClick={() => router.push(`/companies/${company.id}`)}
                                                            >
                                                                <Eye className="w-4 h-4 mr-2" />Ver detalles
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                className="cursor-pointer"
                                                                onClick={() => router.push(`/companies/${company.id}/edit`)}
                                                            >
                                                                <Edit className="w-4 h-4 mr-2" />Editar empresa
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                className="cursor-pointer"
                                                                onClick={(e) => handleTestConnection(company.id, e)}
                                                                disabled={testingConnectionId === company.id}
                                                            >
                                                                {testingConnectionId === company.id ? (
                                                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                                                ) : (
                                                                    <TestTube className="w-4 h-4 mr-2" />
                                                                )}
                                                                {testingConnectionId === company.id ? 'Probando...' : 'Probar conexión'}
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                className="cursor-pointer"
                                                                onClick={(e) => handleSyncContributors(company.id, e)}
                                                                disabled={syncingId === company.id}
                                                            >
                                                                {syncingId === company.id ? (
                                                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                                                ) : (
                                                                    <RotateCcw className="w-4 h-4 mr-2" />
                                                                )}
                                                                {syncingId === company.id ? 'Sincronizando...' : 'Sincronizar contribuyentes'}
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                className="cursor-pointer text-red-400 focus:text-red-400"
                                                                onClick={() => setCompanyToDelete(company)}
                                                            >
                                                                <Trash2 className="w-4 h-4 mr-2" />Eliminar empresa
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>

                {/* Paginación y conteo */}
                {!isLoading && !error && filteredCompanies.length > 0 && (
                    <div className="mt-6 text-center">
                        <p className="text-sm text-muted-foreground">
                            Mostrando <span className="text-foreground font-medium">{filteredCompanies.length}</span> de{' '}
                            <span className="text-foreground font-medium">{totalCompanies.toLocaleString()}</span> empresas
                            {searchTerm && ` (filtradas por "${searchTerm}")`}
                        </p>
                        {/* Aquí iría el componente de paginación */}
                    </div>
                )}

                {/* Diálogo de confirmación para eliminar */}
                <AlertDialog open={!!companyToDelete} onOpenChange={() => setCompanyToDelete(null)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                            <AlertDialogDescription>
                                Esta acción no se puede deshacer. Esto eliminará permanentemente la empresa{' '}
                                <strong>{companyToDelete?.name}</strong> y todos sus datos asociados.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={handleDelete}
                                disabled={isDeleting}
                                className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
                            >
                                {isDeleting ? (
                                    <>
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                        Eliminando...
                                    </>
                                ) : (
                                    'Eliminar empresa'
                                )}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        </div>
    )
}