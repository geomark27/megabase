// src/components/citizens/ImportNotificationPanel.tsx
'use client'

import { useState } from 'react'
import { X, Eye, Clock, CheckCircle, AlertTriangle, FileSpreadsheet, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useImportNotificationContext } from '@/contexts/ImportNotificationContext'
import ImportProgressModal from './ImportProgressModal'

export default function ImportNotificationPanel() {
  const { activeJobs, removeImportJob } = useImportNotificationContext()
  const [isExpanded, setIsExpanded] = useState(true)
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null)
  const [showProgressModal, setShowProgressModal] = useState(false)

  // No mostrar el panel si no hay jobs activos
  if (activeJobs.length === 0) return null

  const handleViewProgress = (jobId: string) => {
    setSelectedJobId(jobId)
    setShowProgressModal(true)
  }

  const handleCloseModal = () => {
    setShowProgressModal(false)
    setSelectedJobId(null)
  }

  const getElapsedTime = (startTime: Date) => {
    const now = new Date()
    const diff = Math.floor((now.getTime() - startTime.getTime()) / 1000)
    
    if (diff < 60) return `${diff}s`
    if (diff < 3600) return `${Math.floor(diff / 60)}m ${diff % 60}s`
    return `${Math.floor(diff / 3600)}h ${Math.floor((diff % 3600) / 60)}m`
  }

  return (
    <>
      {/* Panel flotante de notificaciones */}
      <div className="fixed bottom-4 right-4 w-80 bg-card border border-border rounded-xl shadow-2xl z-40 overflow-hidden backdrop-blur-sm">
        
        {/* Header del panel */}
        <div className="flex items-center justify-between p-4 border-b border-border bg-card/80">
          <div className="flex items-center space-x-2">
            <FileSpreadsheet className="w-4 h-4 text-green-400" />
            <span className="font-medium text-foreground">Importaciones Activas</span>
            <Badge variant="secondary" className="text-xs">
              {activeJobs.length}
            </Badge>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="h-6 w-6 p-0"
          >
            {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          </Button>
        </div>

        {/* Lista de jobs activos */}
        {isExpanded && (
          <div className="max-h-64 overflow-y-auto">
            {activeJobs.map((job) => (
              <div key={job.jobId} className="p-3 border-b border-border/50 last:border-b-0">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                    <span className="text-sm font-medium text-foreground truncate max-w-32">
                      {job.fileName}
                    </span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleViewProgress(job.jobId)}
                      className="h-6 w-6 p-0 text-blue-400 hover:text-blue-300"
                    >
                      <Eye className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeImportJob(job.jobId)}
                      className="h-6 w-6 p-0 text-red-400 hover:text-red-300"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <div className="flex items-center space-x-1">
                    <Clock className="h-3 w-3" />
                    <span>{getElapsedTime(job.startTime)}</span>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    Procesando
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal de progreso */}
      <ImportProgressModal
        jobId={selectedJobId}
        isOpen={showProgressModal}
        onClose={handleCloseModal}
        fileName={activeJobs.find(job => job.jobId === selectedJobId)?.fileName}
      />
    </>
  )
}
