import { jsPDF } from 'jspdf'
import 'svg2pdf.js'

import type { CanvasPoint, Connection, CustomSymbol, SchematicComponent, SchematicDocument } from '@/models/types'
import { getBuiltinSymbol } from '@/symbols'

function resolveSymbol(symbolId: string, customSymbols: CustomSymbol[]) {
  return customSymbols.find(s => s.id === symbolId) ?? getBuiltinSymbol(symbolId)
}

function polylinePath(points: CanvasPoint[]) {
  if (!points.length) return ''
  return points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
}

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n))
}

function formatProps(obj: Record<string, unknown>, maxLen = 80) {
  const s = Object.entries(obj ?? {})
    .map(([k, v]) => `${k}:${String(v)}`)
    .join(', ')
  if (s.length <= maxLen) return s
  return s.slice(0, maxLen - 1) + '…'
}

function componentTypeName(c: SchematicComponent, customSymbols: CustomSymbol[]) {
  const sym = resolveSymbol(c.symbolId, customSymbols)
  return sym?.name ?? c.symbolId
}

function portNameFor(connPortId: string, comp: SchematicComponent) {
  const p = comp.ports.find(x => x.id === connPortId)
  return p?.name ?? connPortId
}

function findComponent(components: SchematicComponent[], id: string) {
  return components.find(c => c.id === id) ?? null
}

function arrayBufferToBase64(bytes: ArrayBuffer) {
  const u8 = new Uint8Array(bytes)
  let bin = ''
  for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i])
  // btoa expects binary string
  return btoa(bin)
}

function portWorldPos(comp: SchematicComponent, port: SchematicComponent['ports'][number]) {
  const flipX = comp.flipX ? -1 : 1
  const flipY = comp.flipY ? -1 : 1

  const rad = (comp.rotation * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)

  // Rotate first
  let x = port.relX * cos - port.relY * sin
  let y = port.relX * sin + port.relY * cos

  // Then flip/scale
  x *= flipX
  y *= flipY

  return { x: x + comp.x, y: y + comp.y }
}

function buildDiagramSvg(doc: SchematicDocument) {
  const customSymbols = doc.customSymbols ?? []
  const comps = doc.components ?? []
  const conns = doc.connections ?? []

  const compExtX = 60
  const compExtY = 40

  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY

  for (const c of comps) {
    minX = Math.min(minX, c.x - compExtX)
    minY = Math.min(minY, c.y - compExtY)
    maxX = Math.max(maxX, c.x + compExtX)
    maxY = Math.max(maxY, c.y + compExtY)
  }

  for (const conn of conns) {
    for (const p of conn.waypoints ?? []) {
      minX = Math.min(minX, p.x)
      minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x)
      maxY = Math.max(maxY, p.y)
    }
  }

  if (!Number.isFinite(minX)) {
    minX = 0
    minY = 0
    maxX = 400
    maxY = 240
  }

  const margin = 30
  minX -= margin
  minY -= margin
  maxX += margin
  maxY += margin

  const viewW = Math.max(1, maxX - minX)
  const viewH = Math.max(1, maxY - minY)

  const parts: string[] = []
  // Use a single color context for text/currentColor-based symbol markup.
  parts.push(`<g style="color:#111827">`)

  for (const c of comps) {
    const sym = resolveSymbol(c.symbolId, customSymbols)
    const markup = sym?.svgSymbolMarkup ?? ''
    const transform = `translate(${c.x} ${c.y}) rotate(${c.rotation}) scale(${c.flipX ? -1 : 1} ${c.flipY ? -1 : 1})`
    parts.push(`<g transform="${transform}">${markup}</g>`)
  }
  parts.push(`</g>`)

  // Connections above symbols for readability.
  for (const conn of conns) {
    const color = conn.properties?.color ?? '#60a5fa'
    const strokeWidth = 2
    parts.push(
      `<path d="${polylinePath(conn.waypoints)}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" />`,
    )
  }

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${viewW} ${viewH}">
      ${parts.join('\n')}
    </svg>
  `.trim()

  return svg
}

function buildBOM(doc: SchematicDocument) {
  const comps = doc.components ?? []
  const groups = new Map<string, { symbolId: string; qty: number; typeName: string; props: Record<string, unknown>; instanceLabels: string[] }>()

  for (const c of comps) {
    const sym = resolveSymbol(c.symbolId, doc.customSymbols ?? [])
    const key = c.symbolId
    const existing = groups.get(key)
    if (!existing) {
      groups.set(key, {
        symbolId: c.symbolId,
        qty: 1,
        typeName: sym?.name ?? c.symbolId,
        props: c.properties ?? {},
        instanceLabels: [c.label || c.id],
      })
    } else {
      existing.qty += 1
      existing.instanceLabels.push(c.label || c.id)
    }
  }

  return Array.from(groups.values()).sort((a, b) => a.typeName.localeCompare(b.typeName))
}

function buildWireSchedule(doc: SchematicDocument) {
  const comps = doc.components ?? []
  const conns = doc.connections ?? []
  return conns.map(conn => {
    const fromComp = findComponent(comps, conn.from.componentId)
    const toComp = findComponent(comps, conn.to.componentId)
    const fromLabel = fromComp ? `${fromComp.label || fromComp.id}:${portNameFor(conn.from.portId, fromComp)}` : conn.from.portId
    const toLabel = toComp ? `${toComp.label || toComp.id}:${portNameFor(conn.to.portId, toComp)}` : conn.to.portId
    return {
      wireNo: conn.label,
      from: fromLabel,
      to: toLabel,
      gauge: conn.properties?.gauge ?? '',
      length: conn.properties?.length ?? 0,
      lengthUnit: conn.properties?.lengthUnit ?? 'm',
      type: conn.properties?.type ?? 'signal',
    }
  })
}

export async function exportProjectToPdfBytes(doc: SchematicDocument): Promise<ArrayBuffer> {
  const diagramSvgMarkup = buildDiagramSvg(doc)
  const bom = buildBOM(doc)
  const wires = buildWireSchedule(doc)

  // Create an SVG element for svg2pdf.
  const parser = new DOMParser()
  const svgDoc = parser.parseFromString(diagramSvgMarkup, 'image/svg+xml')
  const svgEl = svgDoc.documentElement as any as SVGSVGElement

  // svg2pdf can be sensitive to the node being in the DOM, so attach temporarily.
  const host = document.createElement('div')
  host.style.position = 'fixed'
  host.style.left = '-99999px'
  host.style.top = '0'
  host.appendChild(svgEl)
  document.body.appendChild(host)

  const pdf = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageW = pdf.internal.pageSize.getWidth()
  const pageH = pdf.internal.pageSize.getHeight()

  const marginX = 28
  const diagramW = pageW - marginX * 2
  const diagramH = 260
  const diagramX = marginX
  const diagramY = 30

  // Title block / header area
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(14)
  pdf.text(doc.name ?? 'Untitled Project', marginX, 20)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9)
  const company = (doc as any).company ?? doc.company ?? ''
  const revision = (doc as any).revision ?? doc.revision ?? '1'
  pdf.text(`Company: ${company || '—'}`, marginX, 32)
  pdf.text(`Author: ${doc.author ?? 'Unknown'}`, marginX, 44)

  // Render schematic diagram.
  await pdf.svg(svgEl as unknown as SVGSVGElement, {
    x: diagramX,
    y: diagramY + 16,
    width: diagramW,
    height: diagramH,
  })

  host.remove()

  // BOM
  const tableStartY = diagramY + diagramH + 24
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(11)
  pdf.text('Bill of Materials (BOM)', marginX, tableStartY)

  pdf.setFontSize(8)
  pdf.setFont('helvetica', 'normal')

  const bomRowH = 12
  const maxBomRows = 10
  const bomSlice = bom.slice(0, maxBomRows)
  const bomCols = { item: 0, type: 70, qty: 220, props: 300, instances: 430 } // tuned for a4 pt

  // Headers
  pdf.setFont('helvetica', 'bold')
  pdf.text('Item', marginX + bomCols.item, tableStartY + 10)
  pdf.text('Type', marginX + bomCols.type - 10, tableStartY + 10)
  pdf.text('Qty', marginX + bomCols.qty, tableStartY + 10)
  pdf.text('Properties', marginX + bomCols.props - 10, tableStartY + 10)
  pdf.text('Instances', marginX + bomCols.instances - 18, tableStartY + 10)
  pdf.setFont('helvetica', 'normal')

  let y = tableStartY + 22
  bomSlice.forEach((row, idx) => {
    const itemNo = String(idx + 1)
    pdf.text(itemNo, marginX + bomCols.item, y)
    pdf.text(truncate(row.typeName, 38), marginX + bomCols.type - 10, y)
    pdf.text(String(row.qty), marginX + bomCols.qty, y)
    pdf.text(truncate(formatProps(row.props), 44), marginX + bomCols.props - 10, y)
    pdf.text(truncate(row.instanceLabels.join(', '), 44), marginX + bomCols.instances - 18, y)
    y += bomRowH
  })

  if (bom.length > maxBomRows) {
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(8)
    pdf.text(`... ${bom.length - maxBomRows} more BOM items`, marginX, y)
  }

  // Wire schedule
  const wireStartY = y + 18
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(11)
  pdf.text('Wire Schedule', marginX, wireStartY)
  pdf.setFontSize(8)
  pdf.setFont('helvetica', 'normal')

  const wireRowH = 12
  const maxWireRows = 12
  const wireSlice = wires.slice(0, maxWireRows)

  pdf.setFont('helvetica', 'bold')
  pdf.text('Wire', marginX + 0, wireStartY + 10)
  pdf.text('From', marginX + 70, wireStartY + 10)
  pdf.text('To', marginX + 200, wireStartY + 10)
  pdf.text('Gauge', marginX + 290, wireStartY + 10)
  pdf.text('Len', marginX + 370, wireStartY + 10)
  pdf.text('Type', marginX + 420, wireStartY + 10)
  pdf.setFont('helvetica', 'normal')

  let wy = wireStartY + 22
  for (const row of wireSlice) {
    pdf.text(truncate(row.wireNo, 20), marginX + 0, wy)
    pdf.text(truncate(row.from, 50), marginX + 70, wy)
    pdf.text(truncate(row.to, 35), marginX + 200, wy)
    pdf.text(truncate(row.gauge, 12), marginX + 290, wy)
    pdf.text(`${row.length.toFixed(2)} ${row.lengthUnit}`, marginX + 370, wy)
    pdf.text(truncate(row.type, 14), marginX + 420, wy)
    wy += wireRowH
  }

  if (wires.length > maxWireRows) {
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(8)
    pdf.text(`... ${wires.length - maxWireRows} more wires`, marginX, wy)
  }

  // Title block (bottom)
  const bottomY = pageH - 30
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8)
  pdf.text(`Revision: ${revision || '—'}`, marginX, bottomY)
  const dt = new Date(doc.updatedAt ?? Date.now())
  pdf.text(`Date: ${dt.toLocaleDateString()}`, marginX + 150, bottomY)
  pdf.text(`Company: ${company || '—'}`, marginX + 260, bottomY)
  pdf.text(`Page 1`, marginX + 470, bottomY)

  return pdf.output('arraybuffer')
}

function truncate(s: string, maxLen: number) {
  const str = String(s ?? '')
  if (str.length <= maxLen) return str
  return str.slice(0, maxLen - 1) + '…'
}

export { arrayBufferToBase64 }

