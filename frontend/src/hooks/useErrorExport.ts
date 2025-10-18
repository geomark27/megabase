// src/hooks/useErrorExport.ts
import { DetailedError, ErrorSummary } from '@/types/company'
import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

export const useErrorExport = () => {
    const exportToExcel = (
        errors: DetailedError[], 
        summary: ErrorSummary | null, 
        jobId: string,
        companyName?: string
    ) => {
        try {
            const workbook = XLSX.utils.book_new()
            
            // Hoja de resumen
            if (summary) {
                const summaryData = [
                    ['Resumen de Errores - Job ID: ' + jobId],
                    ['Empresa:', companyName || 'N/A'],
                    ['Fecha:', new Date().toLocaleString('es-ES')],
                    [''],
                    ['Total de errores:', summary.total_errors],
                    ['Errores críticos:', summary.critical_errors],
                    ['Errores de validación:', summary.validation_errors],
                    ['Errores de API:', summary.api_errors],
                    ['Errores de duplicados:', summary.duplicate_errors],
                    ['Errores de red:', summary.network_errors],
                    ['Errores de formato:', summary.data_format_errors],
                    ['Errores desconocidos:', summary.unknown_errors],
                    ['Errores reintentables:', summary.retryable_errors],
                    ['Errores no reintentables:', summary.non_retryable_errors],
                ]
                
                const summarySheet = XLSX.utils.aoa_to_sheet(summaryData)
                XLSX.utils.book_append_sheet(workbook, summarySheet, 'Resumen')
            }
            
            // Hoja de errores detallados
            const errorData = errors.map((error, index) => ({
                '#': index + 1,
                'Índice Registro': error.record_index,
                'Tipo Contribuyente': error.contributor_type,
                'Número Identificación': error.identification_number || 'N/A',
                'Empresa': error.company_name || 'N/A',
                'Categoría Error': error.error_category,
                'Código Error': error.error_code || 'N/A',
                'Mensaje Error': error.error_message,
                'Es Crítico': error.is_critical ? 'Sí' : 'No',
                'Se Puede Reintentar': error.can_retry ? 'Sí' : 'No',
                'Fecha/Hora': new Date(error.timestamp).toLocaleString('es-ES'),
                'Datos Raw': error.raw_data ? JSON.stringify(error.raw_data, null, 2) : 'N/A'
            }))
            
            const errorSheet = XLSX.utils.json_to_sheet(errorData)
            
            // Ajustar ancho de columnas
            const columnWidths = [
                { wch: 5 },   // #
                { wch: 15 },  // Índice Registro
                { wch: 15 },  // Tipo Contribuyente
                { wch: 20 },  // Número Identificación
                { wch: 25 },  // Empresa
                { wch: 20 },  // Categoría Error
                { wch: 15 },  // Código Error
                { wch: 50 },  // Mensaje Error
                { wch: 10 },  // Es Crítico
                { wch: 15 },  // Se Puede Reintentar
                { wch: 20 },  // Fecha/Hora
                { wch: 30 }   // Datos Raw
            ]
            errorSheet['!cols'] = columnWidths
            
            XLSX.utils.book_append_sheet(workbook, errorSheet, 'Errores Detallados')
            
            // Descargar archivo
            const fileName = `errores_sync_${jobId}_${companyName?.replace(/[^a-zA-Z0-9]/g, '_') || 'empresa'}_${new Date().toISOString().split('T')[0]}.xlsx`
            XLSX.writeFile(workbook, fileName)
            
        } catch (error) {
            console.error('Error exportando a Excel:', error)
            throw new Error('Error al exportar a Excel')
        }
    }

    const exportToPDF = (
        errors: DetailedError[], 
        summary: ErrorSummary | null, 
        jobId: string,
        companyName?: string
    ) => {
        try {
            const doc = new jsPDF()
            
            // Título
            doc.setFontSize(18)
            doc.text('Reporte de Errores de Sincronización', 20, 20)
            
            // Información general
            doc.setFontSize(12)
            doc.text(`Job ID: ${jobId}`, 20, 35)
            doc.text(`Empresa: ${companyName || 'N/A'}`, 20, 45)
            doc.text(`Fecha: ${new Date().toLocaleString('es-ES')}`, 20, 55)
            
            // Resumen si está disponible
            if (summary) {
                doc.setFontSize(14)
                doc.text('Resumen de Errores', 20, 75)
                
                const summaryTableData = [
                    ['Total de errores', summary.total_errors.toString()],
                    ['Errores críticos', summary.critical_errors.toString()],
                    ['Errores de validación', summary.validation_errors.toString()],
                    ['Errores de API', summary.api_errors.toString()],
                    ['Errores de duplicados', summary.duplicate_errors.toString()],
                    ['Errores de red', summary.network_errors.toString()],
                    ['Errores de formato', summary.data_format_errors.toString()],
                    ['Errores reintentables', summary.retryable_errors.toString()],
                ]
                
                autoTable(doc, {
                    startY: 80,
                    head: [['Tipo', 'Cantidad']],
                    body: summaryTableData,
                    margin: { left: 20 },
                    styles: { fontSize: 10 }
                })
            }
            
            // Tabla de errores detallados
            doc.setFontSize(14)
            const startY = summary ? (doc as any).lastAutoTable.finalY + 20 : 75
            doc.text('Errores Detallados', 20, startY)
            
            const errorTableData = errors.map((error, index) => [
                (index + 1).toString(),
                error.record_index.toString(),
                error.contributor_type,
                error.identification_number || 'N/A',
                error.error_category,
                error.error_message.length > 50 ? 
                    error.error_message.substring(0, 50) + '...' : 
                    error.error_message,
                error.is_critical ? 'Sí' : 'No',
                error.can_retry ? 'Sí' : 'No',
                new Date(error.timestamp).toLocaleString('es-ES')
            ])
            
            autoTable(doc, {
                startY: startY + 5,
                head: [['#', 'Índice', 'Tipo', 'Identificación', 'Categoría', 'Mensaje', 'Crítico', 'Reintentar', 'Fecha']],
                body: errorTableData,
                margin: { left: 20 },
                styles: { fontSize: 8 },
                columnStyles: {
                    0: { cellWidth: 10 },
                    1: { cellWidth: 15 },
                    2: { cellWidth: 20 },
                    3: { cellWidth: 25 },
                    4: { cellWidth: 20 },
                    5: { cellWidth: 40 },
                    6: { cellWidth: 15 },
                    7: { cellWidth: 15 },
                    8: { cellWidth: 25 }
                }
            })
            
            // Descargar archivo
            const fileName = `errores_sync_${jobId}_${companyName?.replace(/[^a-zA-Z0-9]/g, '_') || 'empresa'}_${new Date().toISOString().split('T')[0]}.pdf`
            doc.save(fileName)
            
        } catch (error) {
            console.error('Error exportando a PDF:', error)
            throw new Error('Error al exportar a PDF')
        }
    }

    return { exportToExcel, exportToPDF }
}
