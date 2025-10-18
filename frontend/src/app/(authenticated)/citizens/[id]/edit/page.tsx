// src/app/(authenticated)/citizens/[id]/edit/page.tsx
'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { ArrowLeft, Save, Loader2, Terminal, CheckCircle } from 'lucide-react'
import { useAuthenticatedUser } from '../../../layout'
import { citizenService } from '@/services/citizenService'
import { CreateCitizenRequest, UpdateCitizenRequest, isPersonaNatural, isEmpresa, validateEcuadorianIdentification } from '@/types/citizen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

type NotificationState = {
    message: string;
    type: 'success' | 'error';
} | null

export default function EditCitizenPage() {
    const router = useRouter()
    const params = useParams()
    const rawId = params.id as string | string[] | undefined
    const citizenId = Array.isArray(rawId) ? rawId[0] : rawId
    useAuthenticatedUser()

    // Usamos Partial para el estado inicial, ya que se carga de forma asíncrona
    const [formData, setFormData] = useState<Partial<UpdateCitizenRequest>>({})
    const [errors, setErrors] = useState<Record<string, string>>({})
    const [loading, setLoading] = useState(true)
    const [submitting, setSubmitting] = useState(false)
    const [notification, setNotification] = useState<NotificationState>(null)

    useEffect(() => {
        let cancelled = false
        const loadCitizenData = async () => {
            if (!citizenId) {
                setLoading(false)
                setNotification({ message: 'No se proporcionó un ID de ciudadano.', type: 'error' })
                return
            }
            try {
                const resp = await citizenService.getCitizenById(citizenId)
                if (!cancelled && resp?.data) {
                    setFormData(resp.data)
                }
            } catch (err) {
                console.error(err)
                const error = err as Error
                if (!cancelled) {
                    setNotification({
                        message: error.message || 'No se pudo cargar la información del ciudadano.',
                        type: 'error'
                    })
                }
            } finally {
                if (!cancelled) {
                    setLoading(false)
                }
            }
        }
        loadCitizenData()
        return () => { cancelled = true }
    }, [citizenId])


    // 👇 --- INICIO DE LA CORRECCIÓN --- 👇
    // Se añade un fallback a string vacío ('') para evitar pasar 'undefined'
    // a las funciones, solucionando el error de TypeScript.
    const isPersona = useMemo(
        () => isPersonaNatural(formData.tipo_identificacion || ''),
        [formData.tipo_identificacion]
    )
    const isEmpresaFlag = useMemo(
        () => isEmpresa(formData.tipo_identificacion || ''),
        [formData.tipo_identificacion]
    )
    // 👆 --- FIN DE LA CORRECCIÓN --- 👆


    const handleFieldChange = useCallback(
        (field: keyof UpdateCitizenRequest, value: any) => {
            setFormData(prev => ({ ...prev, [field]: value }))
            setErrors(prev => {
                const { [field]: _, ...rest } = prev
                return rest
            })
            setNotification(null)
        },
        []
    )

    const validateForm = (): boolean => {
        const e: Record<string, string> = {}
        if (!formData.email) e.email = 'Email es requerido'
        if (!formData.celular) e.celular = 'Celular es requerido'
        if (!formData.provincia) e.provincia = 'Provincia es requerida'
        if (!formData.ciudad) e.ciudad = 'Ciudad es requerida'
        if (!formData.direccion_principal) e.direccion_principal = 'Dirección principal es requerida'
        if (!formData.actividad_economica_principal) e.actividad_economica_principal = 'Actividad económica es requerida'
        if (
            formData.numero_identificacion && formData.tipo_identificacion &&
            !validateEcuadorianIdentification(
                formData.numero_identificacion,
                formData.tipo_identificacion
            )
        )
            e.numero_identificacion = 'Formato inválido'
        if (isPersona && !formData.nombre) e.nombre = 'Nombre es requerido'
        if (isEmpresaFlag && !formData.razon_social) e.razon_social = 'Razón social es requerida'
        setErrors(e)
        return Object.keys(e).length === 0
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setNotification(null)

        if (!citizenId) {
            setNotification({ message: 'ID de ciudadano no válido.', type: 'error' })
            return
        }

        if (!validateForm()) {
            setNotification({ message: 'Por favor, corrija los errores en el formulario.', type: 'error' })
            return
        }

        setSubmitting(true)
        try {
            // Log para debugging
            console.log('🚀 Iniciando actualización para ciudadano ID:', citizenId)
            console.log('📋 Datos del formulario:', formData)

            // Creamos el payload para actualizar, asegurándonos de que coincida con `UpdateCitizenRequest`
            const payload: UpdateCitizenRequest = {
                ...formData
            }

            console.log('📦 Payload a enviar:', payload)

            const resp = await citizenService.updateCitizen(citizenId, payload)

            console.log('✅ Respuesta del servicio:', resp)

            if (resp.success) {
                setNotification({ message: '¡Ciudadano actualizado con éxito!', type: 'success' })
                setTimeout(() => {
                    // Idealmente, redirigir a la página del ciudadano o a la lista
                    router.push('/citizens')
                }, 1500)
            } else {
                // En caso de que success sea false pero no haya un error thrown
                setNotification({ message: resp.message || 'Ocurrió un error durante la actualización.', type: 'error' })
            }
        } catch (err) {
            console.error('❌ Error en handleSubmit:', err)
            
            // Esta lógica ahora funcionará perfectamente gracias a los cambios en el servicio
            const error = err as Error
            const errorMessage = error.message || 'Ocurrió un error inesperado.'

            setNotification({
                message: `Error: ${errorMessage}`,
                type: 'error'
            })
        } finally {
            // Pequeña lógica para evitar que el loader se quite en caso de éxito
            // Esto previene que el botón "Actualizar" se reactive si la redirección está en curso.
            if (notification?.type !== 'success') {
                setSubmitting(false)
            }
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-screen">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-background/95">
            <div className="p-6 max-w-4xl mx-auto">
                <button
                    onClick={() => router.push('/citizens')}
                    className="w-10 h-10 bg-gradient-to-br from-muted/20 to-muted/10 rounded-xl flex items-center justify-center hover:bg-muted/30 mb-6"
                >
                    <ArrowLeft className="w-5 h-5 text-muted-foreground" />
                </button>
                <h1 className="text-3xl font-bold mb-8">Editar Ciudadano</h1>
                <form onSubmit={handleSubmit} className="space-y-8">

                    {notification && (
                        <Alert variant={notification.type === 'error' ? 'destructive' : 'default'} className={notification.type === 'success' ? 'border-green-500 text-green-700' : ''}>
                            {notification.type === 'success' ? <CheckCircle className="h-4 w-4" /> : <Terminal className="h-4 w-4" />}
                            <AlertTitle>{notification.type === 'error' ? 'Error al actualizar' : 'Éxito'}</AlertTitle>
                            <AlertDescription>
                                {notification.message}
                            </AlertDescription>
                        </Alert>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium mb-2">
                                Tipo de Identificación
                            </label>
                            <select
                                value={formData.tipo_identificacion || ''}
                                disabled
                                className="w-full p-3 bg-background/20 border border-border/50 rounded-xl cursor-not-allowed"
                            >
                                <option value="" disabled>Cargando...</option>
                                <option value="05">Cédula</option>
                                <option value="04">RUC</option>
                                <option value="06">Pasaporte</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">
                                Número de Identificación
                            </label>
                            <input
                                type="text"
                                value={formData.numero_identificacion || ''}
                                readOnly
                                className="w-full p-3 bg-background/20 border border-border/50 rounded-xl cursor-not-allowed"
                            />
                            {errors.numero_identificacion && (
                                <p className="text-red-400 text-sm mt-1">
                                    {errors.numero_identificacion}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium mb-2">Email</label>
                            <input
                                type="email"
                                value={formData.email || ''}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleFieldChange('email', e.target.value)}
                                className="w-full p-3 bg-background/50 border border-border/50 rounded-xl"
                            />
                            {errors.email && (
                                <p className="text-red-400 text-sm mt-1">{errors.email}</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Celular</label>
                            <input
                                type="tel"
                                value={formData.celular || ''}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleFieldChange('celular', e.target.value)}
                                className="w-full p-3 bg-background/50 border border-border/50 rounded-xl"
                            />
                            {errors.celular && (
                                <p className="text-red-400 text-sm mt-1">{errors.celular}</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Convencional</label>
                            <input
                                type="tel"
                                value={formData.convencional || ''}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleFieldChange('convencional', e.target.value)}
                                className="w-full p-3 bg-background/50 border border-border/50 rounded-xl"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Dirección Principal</label>
                            <input
                                type="text"
                                value={formData.direccion_principal || ''}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleFieldChange('direccion_principal', e.target.value)}
                                className="w-full p-3 bg-background/50 border border-border/50 rounded-xl"
                            />
                            {errors.direccion_principal && (
                                <p className="text-red-400 text-sm mt-1">
                                    {errors.direccion_principal}
                                </p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Provincia</label>
                            <input
                                type="text"
                                value={formData.provincia || ''}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleFieldChange('provincia', e.target.value)}
                                className="w-full p-3 bg-background/50 border border-border/50 rounded-xl"
                            />
                            {errors.provincia && (
                                <p className="text-red-400 text-sm mt-1">{errors.provincia}</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Ciudad</label>
                            <input
                                type="text"
                                value={formData.ciudad || ''}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleFieldChange('ciudad', e.target.value)}
                                className="w-full p-3 bg-background/50 border border-border/50 rounded-xl"
                            />
                            {errors.ciudad && (
                                <p className="text-red-400 text-sm mt-1">{errors.ciudad}</p>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium mb-2">Actividad Económica Principal</label>
                            <input
                                type="text"
                                value={formData.actividad_economica_principal || ''}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleFieldChange('actividad_economica_principal', e.target.value)}
                                className="w-full p-3 bg-background/50 border border-border/50 rounded-xl"
                            />
                            {errors.actividad_economica_principal && (
                                <p className="text-red-400 text-sm mt-1">
                                    {errors.actividad_economica_principal}
                                </p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Régimen Tributario</label>
                            <select
                                value={formData.regimen || ''}
                                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleFieldChange('regimen', e.target.value)}
                                className="w-full p-3 bg-background/50 border border-border/50 rounded-xl"
                            >
                                <option value="REGIMEN_GENERAL">General</option>
                                <option value="RIMPE_EMPRENDEDOR">RIMPE Emprendedor</option>
                                <option value="RIMPE_NEGOCIOS_POPULARES">RIMPE Negocios Populares</option>
                                <option value="RIMPE_MICROEMPRESAS">RIMPE Microempresas</option>
                                <option value="ARTESANO">Artesano</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Obligado Contabilidad</label>
                            <select
                                value={formData.obligado_contabilidad || 'NO'}
                                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleFieldChange('obligado_contabilidad', e.target.value)}
                                className="w-full p-3 bg-background/50 border border-border/50 rounded-xl"
                            >
                                <option value="NO">No</option>
                                <option value="SI">Sí</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Estado Contribuyente</label>
                            <select
                                value={formData.estado_contribuyente || 'ACTIVO'}
                                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleFieldChange('estado_contribuyente', e.target.value)}
                                className="w-full p-3 bg-background/50 border border-border/50 rounded-xl"
                            >
                                <option value="ACTIVO">Activo</option>
                                <option value="SUSPENDIDO">Suspendido</option>
                                <option value="CANCELADO">Cancelado</option>
                                <option value="INACTIVO">Inactivo</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex justify-end space-x-4">
                        <button
                            type={"button" as const}
                            onClick={() => router.push('/citizens')}
                            disabled={submitting}
                            className="px-6 py-3 border border-border rounded-xl disabled:opacity-50"
                        >
                            Cancelar
                        </button>
                        <button
                            type={"submit" as const}
                            disabled={submitting}
                            className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl disabled:opacity-50"
                        >
                            {submitting ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <Save className="w-5 h-5" />
                            )}
                            <span>Actualizar</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}