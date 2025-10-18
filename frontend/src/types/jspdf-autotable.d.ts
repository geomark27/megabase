// src/types/jspdf-autotable.d.ts
declare module 'jspdf-autotable' {
    import { jsPDF } from 'jspdf'
    
    interface AutoTableOptions {
        startY?: number
        head?: string[][]
        body?: string[][]
        margin?: { left?: number; right?: number; top?: number; bottom?: number }
        styles?: {
            fontSize?: number
            cellPadding?: number
            overflow?: string
            halign?: string
            valign?: string
        }
        columnStyles?: { [key: number]: { cellWidth?: number } }
        theme?: string
        headStyles?: any
        bodyStyles?: any
        alternateRowStyles?: any
        tableLineColor?: number[]
        tableLineWidth?: number
    }
    
    function autoTable(doc: jsPDF, options: AutoTableOptions): void
    
    export default autoTable
}
