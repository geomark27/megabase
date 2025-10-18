"use client"

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { citizenService } from '@/services/citizenService'
import { Citizen } from '@/types/citizen'
import { ArrowLeft, Edit as EditIcon, Loader2 } from 'lucide-react'
import { EstadoBadge } from '@/components/ui/EstadoBadge'
import { Button } from '@/components/ui/button'

interface Props {
    params: { id: string } | Promise<{ id: string }>
}

export default function CitizenShowPage({ params }: Props) {
    // Desempaquetar params usando React.use() directamente según la nueva recomendación de Next.js
    const { id } = (React as any).use(params);
    const router = useRouter();

    const [citizen, setCitizen] = useState<Citizen | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;

        const load = async () => {
            if (!id) {
                setError('ID inválido');
                setCitizen(null);
                setIsLoading(false);
                return;
            }

            setIsLoading(true);
            try {
                const resp = await citizenService.getCitizenById(id);
                if (!mounted) return;
                if (resp && resp.success) {
                    setCitizen(resp.data);
                } else {
                    setError(resp?.message || 'No se encontró el ciudadano');
                }
            } catch (err: any) {
                setError(err instanceof Error ? err.message : String(err));
                setCitizen(null);
            } finally {
                if (mounted) setIsLoading(false);
            }
        };

        load();

        return () => {
            mounted = false;
        };
    }, [id]);

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-background/95">
            <div className="p-6 max-w-5xl mx-auto">
                {/* Header similar al de CompanyDetailsPage */}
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
                                <div>
                                    <h1 className="text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                                        Detalles del ciudadano
                                    </h1>
                                </div>
                            </div>
                            <div className="flex items-center space-x-2">
                                <Button
                                    onClick={() => router.push(`/citizens/${id}/edit`)}
                                    className="flex items-center space-x-2"
                                >
                                    <EditIcon className="w-4 h-4" />
                                    <span>Editar</span>
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Contenido principal */}
                <div className="bg-card/80 p-6 rounded-xl border border-border/50">
                    {isLoading ? (
                        <div className="flex items-center space-x-2 text-muted-foreground">
                            <Loader2 className="w-6 h-6 animate-spin" />
                            <span>Cargando datos del ciudadano...</span>
                        </div>
                    ) : error ? (
                        <div className="text-red-400">{error}</div>
                    ) : !citizen ? (
                        <div>No hay datos para mostrar.</div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <h3 className="text-sm text-muted-foreground">Identificación</h3>
                                <p className="font-medium">
                                    {citizen.numero_identificacion} — {citizen.tipo_identificacion}
                                </p>

                                <h3 className="mt-4 text-sm text-muted-foreground">Nombre / Razón social</h3>
                                <p className="font-medium">{citizen.razon_social || citizen.nombre || '-'}</p>

                                <h3 className="mt-4 text-sm text-muted-foreground">Nombre comercial</h3>
                                <p className="font-medium">{citizen.nombre_comercial || '-'}</p>

                                <h3 className="mt-4 text-sm text-muted-foreground">Tipo contribuyente</h3>
                                <p className="font-medium">{citizen.tipo_contribuyente}</p>
                            </div>

                            <div>
                                <h3 className="text-sm text-muted-foreground">Contacto</h3>
                                <p className="font-medium">Email: {citizen.email || '-'}</p>
                                <p className="font-medium">
                                    Celular: {citizen.celular || '-'} {citizen.convencional ? ` / Conv.: ${citizen.convencional}` : ''}
                                </p>

                                <h3 className="mt-4 text-sm text-muted-foreground">Ubicación</h3>
                                <p className="font-medium">{citizen.direccion_principal || '-'}</p>
                                <p className="font-medium">
                                    {citizen.ciudad}, {citizen.provincia}, {citizen.pais}
                                </p>

                                <h3 className="mt-4 text-sm text-muted-foreground">Estado</h3>
                                <div className="mt-2">
                                    <EstadoBadge estado={citizen.estado_contribuyente} />
                                </div>
                                <p className="font-medium mt-2">Régimen: {citizen.regimen}</p>
                            </div>

                            <div className="md:col-span-2 mt-4">
                                <h3 className="text-sm text-muted-foreground">Actividad económica principal</h3>
                                <p className="font-medium">{citizen.actividad_economica_principal || '-'}</p>
                            </div>

                            <div className="md:col-span-2 mt-4 text-sm text-muted-foreground">
                                <div className="flex items-center justify-between">
                                    <div>Creado:</div>
                                    <div className="font-medium">
                                        {new Date(citizen.created_at).toLocaleDateString('es-ES', {
                                            year: 'numeric',
                                            month: 'long',
                                            day: 'numeric'
                                        })}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between mt-2">
                                    <div>Última actualización:</div>
                                    <div className="font-medium">
                                        {new Date(citizen.updated_at).toLocaleDateString('es-ES', {
                                            year: 'numeric',
                                            month: 'long',
                                            day: 'numeric'
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
