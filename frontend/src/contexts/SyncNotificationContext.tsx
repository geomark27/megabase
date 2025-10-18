// src/contexts/SyncNotificationContext.tsx
'use client'

import { createContext, useContext, ReactNode } from 'react'
import { useSyncNotifications } from '@/hooks/useSyncNotifications'
import NotificationManager from '@/components/notifications/NotificationManager'

interface SyncNotificationContextType {
    addNotification: (
        type: 'individual' | 'batch',
        jobId: string,
        companyId?: number,
        companyName?: string
    ) => string
    updateNotification: (id: string, updates: any) => void
    removeNotification: (id: string) => void
    removeCompletedNotifications: () => void
    getActiveNotifications: () => any[]
}

const SyncNotificationContext = createContext<SyncNotificationContextType | undefined>(undefined)

export function SyncNotificationProvider({ children }: { children: ReactNode }) {
    const {
        notifications,
        addNotification,
        updateNotification,
        removeNotification,
        removeCompletedNotifications,
        getActiveNotifications
    } = useSyncNotifications()

    const contextValue = {
        addNotification,
        updateNotification,
        removeNotification,
        removeCompletedNotifications,
        getActiveNotifications
    }

    return (
        <SyncNotificationContext.Provider value={contextValue}>
            {children}
            <NotificationManager
                notifications={notifications}
                onRemoveNotification={removeNotification}
                onUpdateNotification={updateNotification}
            />
        </SyncNotificationContext.Provider>
    )
}

export function useSyncNotificationContext() {
    const context = useContext(SyncNotificationContext)
    if (context === undefined) {
        throw new Error('useSyncNotificationContext must be used within a SyncNotificationProvider')
    }
    return context
}
