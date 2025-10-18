// src/hooks/useSyncNotifications.ts
'use client'

import { useState, useCallback } from 'react'

// Función simple para generar IDs únicos
const generateId = () => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2)
}

interface SyncNotification {
    id: string
    type: 'individual' | 'batch'
    jobId: string
    companyId?: number
    companyName?: string
    status: 'pending' | 'running' | 'completed' | 'failed'
    progress?: any
    isMinimized: boolean
    startedAt: Date
}

export function useSyncNotifications() {
    const [notifications, setNotifications] = useState<SyncNotification[]>([])

    const addNotification = useCallback((
        type: 'individual' | 'batch',
        jobId: string,
        companyId?: number,
        companyName?: string
    ) => {
        const newNotification: SyncNotification = {
            id: generateId(),
            type,
            jobId,
            companyId,
            companyName,
            status: 'pending',
            isMinimized: false,
            startedAt: new Date()
        }
        
        setNotifications(prev => [...prev, newNotification])
        return newNotification.id
    }, [])

    const updateNotification = useCallback((id: string, updates: Partial<SyncNotification>) => {
        setNotifications(prev => 
            prev.map(notification => 
                notification.id === id 
                    ? { ...notification, ...updates }
                    : notification
            )
        )
    }, [])

    const removeNotification = useCallback((id: string) => {
        setNotifications(prev => prev.filter(notification => notification.id !== id))
    }, [])

    const removeCompletedNotifications = useCallback(() => {
        setNotifications(prev => 
            prev.filter(notification => 
                notification.status !== 'completed' && notification.status !== 'failed'
            )
        )
    }, [])

    const getActiveNotifications = useCallback(() => {
        return notifications.filter(n => n.status === 'pending' || n.status === 'running')
    }, [notifications])

    return {
        notifications,
        addNotification,
        updateNotification,
        removeNotification,
        removeCompletedNotifications,
        getActiveNotifications
    }
}
