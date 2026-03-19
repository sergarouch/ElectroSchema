import { useMemo, useRef, useState } from 'react'
import type React from 'react'
import type { CanvasPoint, SchematicComponent } from '@/models/types'
import type { CustomSymbol } from '@/models/types'
import { useSchematicStore } from '@/store/schematicStore'
import { getBuiltinSymbol } from '@/symbols'

type Selection =
  | { kind: 'component'; id: string }
  | { kind: 'connection'; id: string }
  | { kind: null; id: null }

function symResolve(symbolId: string, customSymbols: CustomSymbol[]) {
  return customSymbols.find(s => s.id === symbolId) ?? getBuiltinSymbol(symbolId)
}

function distancePointToSegment(p: CanvasPoint, a: CanvasPoint, b: CanvasPoint) {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const apx = p.x - a.x
  const apy = p.y - a.y
  const abLenSq = abx * abx + aby * aby
  if (abLenSq === 0) return Math.hypot(apx, apy)
  const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / abLenSq))
  const cx = a.x + t * abx
  const cy = a.y + t * aby
  return Math.hypot(p.x - cx, p.y - cy)
}

function distancePointToPolyline(p: CanvasPoint, points: CanvasPoint[]) {
  if (points.length < 2) return Number.POSITIVE_INFINITY
  let best = Number.POSITIVE_INFINITY
  for (let i = 1; i < points.length; i++) {
    best = Math.min(best, distancePointToSegment(p, points[i - 1], points[i]))
  }
  return best
}

export function SchematicCanvas(props: { tool: 'select' | 'connect' }) {
  const components = useSchematicStore(s => s.document.components)
  const connections = useSchematicStore(s => s.document.connections)
  const customSymbols = useSchematicStore(s => s.document.customSymbols)

  const viewport = useSchematicStore(s => s.viewport)
  const gridSize = useSchematicStore(s => s.gridSize)
  const showGrid = useSchematicStore(s => s.showGrid)
  const selection = useSchematicStore(s => s.selection)

  const setViewport = useSchematicStore(s => s.setViewport)
  const setSelection = useSchematicStore(s => s.setSelection)

  const placeComponent = useSchematicStore(s => s.placeComponent)
  const updateComponent = useSchematicStore(s => s.updateComponent)
  const addConnection = useSchematicStore(s => s.addConnection)

  const ref = useRef<HTMLDivElement | null>(null)
  const [isPanning, setIsPanning] = useState(false)
  const panStart = useRef<{ startPan: CanvasPoint; startMouse: CanvasPoint } | null>(null)
  const [draggingComponentId, setDraggingComponentId] = useState<string | null>(null)
  const draggingOffsetWorld = useRef<CanvasPoint>({ x: 0, y: 0 })
  const draggingLastSnapped = useRef<CanvasPoint>({ x: 0, y: 0 })
  const wirePreviewLastRef = useRef<CanvasPoint | null>(null)

  const [wireDraft, setWireDraft] = useState<null | { from: { componentId: string; portId: string }; fromPoint: CanvasPoint }>(null)
  const [wirePreviewTo, setWirePreviewTo] = useState<CanvasPoint | null>(null)

  const transformSvgToWorld = (clientX: number, clientY: number) => {
    const el = ref.current
    if (!el) return { x: 0, y: 0 }
    const rect = el.getBoundingClientRect()
    const sx = clientX - rect.left
    const sy = clientY - rect.top
    return {
      x: (sx - viewport.pan.x) / viewport.zoom,
      y: (sy - viewport.pan.y) / viewport.zoom,
    }
  }

  const snap = (pt: CanvasPoint): CanvasPoint => {
    const g = Math.max(1, gridSize)
    return { x: Math.round(pt.x / g) * g, y: Math.round(pt.y / g) * g }
  }

  const svgColor = '#e5e7eb'

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    const el = ref.current
    if (!el) return

    const rect = el.getBoundingClientRect()
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top

    const worldBefore = {
      x: (sx - viewport.pan.x) / viewport.zoom,
      y: (sy - viewport.pan.y) / viewport.zoom,
    }

    const zoomFactor = e.deltaY < 0 ? 1.1 : 1 / 1.1
    const nextZoom = Math.max(0.2, Math.min(4, viewport.zoom * zoomFactor))

    const worldAfterScreen = {
      x: worldBefore.x * nextZoom + viewport.pan.x,
      y: worldBefore.y * nextZoom + viewport.pan.y,
    }

    // Adjust pan so the point under the cursor stays fixed.
    const nextPan = {
      x: viewport.pan.x + (sx - worldAfterScreen.x),
      y: viewport.pan.y + (sy - worldAfterScreen.y),
    }

    setViewport({ zoom: nextZoom, pan: nextPan })
  }

  const hitTestSelection = (worldPoint: CanvasPoint): Selection => {
    // Connection hit test (closest polyline segment within threshold).
    const thresh = 6 / viewport.zoom
    let bestConn: { id: string; dist: number } | null = null
    for (const conn of connections) {
      const dist = distancePointToPolyline(worldPoint, conn.waypoints)
      if (dist <= thresh && (!bestConn || dist < bestConn.dist)) bestConn = { id: conn.id, dist }
    }
    if (bestConn) return { kind: 'connection', id: bestConn.id }

    // Component hit test: within bounding box around symbol center (simple).
    // Our default symbol markup spans -48..48 X, -28..28 Y, so use that footprint.
    const bx = 54
    const by = 34
    for (let i = components.length - 1; i >= 0; i--) {
      const c = components[i]
      const dx = Math.abs(worldPoint.x - c.x)
      const dy = Math.abs(worldPoint.y - c.y)
      if (dx <= bx && dy <= by) return { kind: 'component', id: c.id }
    }
    return { kind: null, id: null }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (props.tool === 'connect' && wireDraft && e.button === 0) {
      // Clicking empty space cancels an in-progress wire.
      // Port clicks will stop propagation, so we only cancel when user misses a port.
      setWireDraft(null)
      setWirePreviewTo(null)
      wirePreviewLastRef.current = null
    }

    // Pan: middle mouse or spacebar pressed.
    if (e.button === 1 || e.buttons === 4 || e.shiftKey) {
      setIsPanning(true)
      const startMouse = { x: e.clientX, y: e.clientY }
      panStart.current = { startPan: viewport.pan, startMouse }
      e.preventDefault()
      return
    }

    const worldPoint = transformSvgToWorld(e.clientX, e.clientY)
    const sel = hitTestSelection(worldPoint)
    if (!(sel.kind === selection.kind && sel.id === selection.id)) setSelection(sel)

    if (props.tool === 'select' && sel.kind === 'component') {
      const comp = components.find(c => c.id === sel.id)
      if (comp) {
        if (draggingComponentId !== comp.id) setDraggingComponentId(comp.id)
        const offset = { x: worldPoint.x - comp.x, y: worldPoint.y - comp.y }
        draggingOffsetWorld.current = offset
        draggingLastSnapped.current = { x: comp.x, y: comp.y }
      }
    } else {
      if (draggingComponentId !== null) setDraggingComponentId(null)
    }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning || !panStart.current) return
    const dx = e.clientX - panStart.current.startMouse.x
    const dy = e.clientY - panStart.current.startMouse.y
    setViewport({ pan: { x: panStart.current.startPan.x + dx, y: panStart.current.startPan.y + dy } })
  }

  const onPointerMoveDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    // If we're dragging a component, we move it. Otherwise, when connecting,
    // update the preview target so the user sees the current wire.
    if (draggingComponentId) {
      const worldPoint = transformSvgToWorld(e.clientX, e.clientY)
      const offset = draggingOffsetWorld.current
      const next = snap({ x: worldPoint.x - offset.x, y: worldPoint.y - offset.y })
      const last = draggingLastSnapped.current
      const changed = Math.abs(last.x - next.x) > 0.001 || Math.abs(last.y - next.y) > 0.001
      if (changed) {
        draggingLastSnapped.current = next
        updateComponent(draggingComponentId, { x: next.x, y: next.y }, { recordHistory: false })
      }
      return
    }

    if (props.tool === 'connect' && wireDraft) {
      const next = snap(transformSvgToWorld(e.clientX, e.clientY))
      const last = wirePreviewLastRef.current
      const changed = !last || Math.abs(last.x - next.x) > 0.001 || Math.abs(last.y - next.y) > 0.001
      if (changed) {
        wirePreviewLastRef.current = next
        setWirePreviewTo(next)
      }
    }
  }

  const onPointerUp = () => {
    setIsPanning(false)
    panStart.current = null

    if (!draggingComponentId) return

    const comp = components.find(c => c.id === draggingComponentId)
    if (comp) {
      const next = draggingLastSnapped.current
      const changed = Math.abs(comp.x - next.x) > 0.001 || Math.abs(comp.y - next.y) > 0.001
      if (changed) updateComponent(draggingComponentId, { x: next.x, y: next.y }, { recordHistory: true })
    }

    setDraggingComponentId(null)
  }

  const portWorldPos = (comp: SchematicComponent, port: SchematicComponent['ports'][number]): CanvasPoint => {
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

  const orthoRoute = (from: CanvasPoint, to: CanvasPoint): CanvasPoint[] => {
    if (Math.abs(from.x - to.x) < 0.001 || Math.abs(from.y - to.y) < 0.001) return [from, to]
    const a = { x: to.x, y: from.y }
    const b = { x: from.x, y: to.y }

    const manhattanA = Math.abs(a.x - from.x) + Math.abs(a.y - to.y)
    const manhattanB = Math.abs(b.x - from.x) + Math.abs(b.y - to.y)

    const mid = manhattanA <= manhattanB ? a : b
    return [from, mid, to]
  }

  const gridLines = useMemo(() => {
    const span = 5000
    const lines: CanvasPoint[] = []
    // Vertical
    for (let x = -span; x <= span; x += gridSize) lines.push({ x, y: -span })
    // Horizontal encoded similarly via special y
    return lines
  }, [gridSize])

  return (
    <div
      ref={ref}
      className='w-full h-full select-none'
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerMoveCapture={onPointerMoveDrag}
      onPointerUp={onPointerUp}
      onDragOver={e => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
      }}
      onDrop={e => {
        e.preventDefault()
        const raw = e.dataTransfer.getData('application/x-emsch-symbol')
        if (!raw) return
        try {
          const payload = JSON.parse(raw) as { symbolId: string }
          const worldPoint = transformSvgToWorld(e.clientX, e.clientY)
          const snapped = snap(worldPoint)
          placeComponent({ symbolId: payload.symbolId, x: snapped.x, y: snapped.y })
        } catch {
          // ignore malformed payload
        }
      }}
    >
      <svg className='w-full h-full' style={{ background: '#0b1220' }}>
        <g transform={`translate(${viewport.pan.x},${viewport.pan.y}) scale(${viewport.zoom})`}>
          {/* Grid */}
          {showGrid ? (
            <g>
              {gridLines.map((l, idx) => (
                <line
                  key={`v-${idx}`}
                  x1={l.x}
                  y1={-5000}
                  x2={l.x}
                  y2={5000}
                  stroke='rgba(255,255,255,0.06)'
                  strokeWidth={1}
                />
              ))}
              {Array.from({ length: Math.floor(10000 / gridSize) + 1 }).map((___, k) => {
                const y = -5000 + k * gridSize
                if (y < -5000 || y > 5000) return null
                return (
                  <line
                    key={`h-${k}`}
                    x1={-5000}
                    y1={y}
                    x2={5000}
                    y2={y}
                    stroke='rgba(255,255,255,0.06)'
                    strokeWidth={1}
                  />
                )
              })}
            </g>
          ) : null}

          {/* Connections */}
          {connections.map(conn => (
            <g key={conn.id} style={{ color: conn.properties.color }}>
              <path
                d={polylinePath(conn.waypoints)}
                fill='none'
                stroke={conn.properties.color}
                strokeWidth={2 / viewport.zoom}
                opacity={selection.kind === 'connection' && selection.id === conn.id ? 1 : 0.9}
              />
              <circle
                cx={conn.waypoints[0]?.x ?? 0}
                cy={conn.waypoints[0]?.y ?? 0}
                r={3}
                fill={conn.properties.color}
                opacity={0.9}
              />
              <circle
                cx={conn.waypoints.at(-1)?.x ?? 0}
                cy={conn.waypoints.at(-1)?.y ?? 0}
                r={3}
                fill={conn.properties.color}
                opacity={0.9}
              />
            </g>
          ))}

          {/* Wire preview (connect mode) */}
          {wireDraft && wirePreviewTo ? (
            <g style={{ color: '#93c5fd' }}>
              <path
                d={polylinePath(orthoRoute(wireDraft.fromPoint, wirePreviewTo))}
                fill='none'
                stroke='#93c5fd'
                strokeWidth={2 / viewport.zoom}
                opacity={0.8}
                strokeDasharray='4 4'
              />
            </g>
          ) : null}

          {/* Components */}
          {components.map(comp => {
            const sym = symResolve(comp.symbolId, customSymbols)
            const markup = sym?.svgSymbolMarkup
            const selected = selection.kind === 'component' && selection.id === comp.id
            return (
              <g
                key={comp.id}
                transform={`translate(${comp.x},${comp.y}) rotate(${comp.rotation}) scale(${comp.flipX ? -1 : 1},${
                  comp.flipY ? -1 : 1
                })`}
                style={{ color: selected ? '#fbbf24' : svgColor }}
                opacity={selected ? 1 : 0.95}
              >
                <g dangerouslySetInnerHTML={{ __html: markup ?? '' }} />

                {/* Ports (for hit-testing/drawing later) */}
                {comp.ports.map(port => {
                  const show = props.tool === 'connect' || selected || selection.kind === null
                  const isSel = selected
                  return (
                    <circle
                      key={port.id}
                      cx={port.relX}
                      cy={port.relY}
                      r={show ? 3.2 : 0}
                      fill={isSel ? '#fbbf24' : 'rgba(255,255,255,0.6)'}
                      stroke='rgba(0,0,0,0.25)'
                      strokeWidth={0.5}
                      opacity={0.9}
                      style={{ cursor: props.tool === 'connect' ? 'crosshair' : undefined }}
                      onPointerDown={ev => {
                        if (props.tool !== 'connect') return
                        ev.preventDefault()
                        ev.stopPropagation()

                        const fromPoint = portWorldPos(comp, port)
                        if (!wireDraft) {
                          setWireDraft({ from: { componentId: comp.id, portId: port.id }, fromPoint })
                          setWirePreviewTo(null)
                          return
                        }

                        // Finish wire: from current draft start -> clicked target
                        const to = { componentId: comp.id, portId: port.id }
                        const toPoint = portWorldPos(comp, port)

                        // Avoid self-connecting the same port.
                        if (wireDraft.from.componentId === to.componentId && wireDraft.from.portId === to.portId) return

                        const waypoints = orthoRoute(wireDraft.fromPoint, toPoint)
                        addConnection({
                          from: wireDraft.from,
                          to,
                          waypoints,
                          properties: {
                            gauge: 'AWG 12',
                            color: '#60a5fa',
                            type: 'signal',
                          },
                        })
                        setWireDraft(null)
                        setWirePreviewTo(null)
                      }}
                    />
                  )
                })}
              </g>
            )
          })}
        </g>
      </svg>
    </div>
  )
}

function polylinePath(points: CanvasPoint[]) {
  if (points.length === 0) return ''
  return points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
}

