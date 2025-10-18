"use client"

import { CheckCircle, XCircle } from 'lucide-react'

export function EstadoBadge({ estado }: { estado: string }) {
  const getEstadoConfig = (estado: string) => {
    switch (estado) {
      case 'ACTIVO':
        return {
          className: 'bg-green-500/20 text-green-400 border border-green-500/30',
          icon: CheckCircle
        }
      case 'SUSPENDIDO':
        return {
          className: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30',
          icon: XCircle
        }
      case 'CANCELADO':
        return {
          className: 'bg-red-500/20 text-red-400 border border-red-500/30',
          icon: XCircle
        }
      default:
        return {
          className: 'bg-gray-500/20 text-gray-400 border border-gray-500/30',
          icon: XCircle
        }
    }
  }

  const config = getEstadoConfig(estado)
  const Icon = config.icon

  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${config.className}`}>
      <Icon className="w-3 h-3 mr-1" />
      {estado}
    </span>
  )
}
