import { create } from 'zustand'
import { nanoid } from 'nanoid'

import type {
  CanvasPoint,
  Connection,
  CustomSymbol,
  SchematicComponent,
  SchematicDocument,
} from '@/models/types'
import { getBuiltinSymbol } from '@/symbols'

type Selection =
  | { kind: 'component'; id: string }
  | { kind: 'connection'; id: string }
  | { kind: null; id: null }

type Viewport = {
  pan: CanvasPoint // screen->world offset for the canvas
  zoom: number // 1 = 100%
}

type HistoryState = {
  past: SchematicDocument[]
  future: SchematicDocument[]
}

function snapshot<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function makeEmptyDocument(): SchematicDocument {
  const now = Date.now()
  return {
    id: nanoid(),
    name: 'Untitled Project',
    author: 'Unknown',
    company: '',
    revision: '1',
    createdAt: now,
    updatedAt: now,
    components: [],
    connections: [],
    customSymbols: [],
  }
}

function portsForInstance(instanceId: string, symbolPorts: SchematicComponent['ports']) {
  // For stable references: port IDs are namespaced by instanceId.
  return symbolPorts.map((p, i) => ({
    ...p,
    id: `${instanceId}_${p.name}_${i}`,
  }))
}

function resolveSymbol(symbolId: string, customSymbols: CustomSymbol[]) {
  return customSymbols.find(s => s.id === symbolId) ?? getBuiltinSymbol(symbolId)
}

export type SchematicStoreState = {
  document: SchematicDocument
  viewport: Viewport
  gridSize: number
  showGrid: boolean
  selection: Selection
  history: HistoryState

  // Mutations (all go through undo/redo)
  placeComponent: (args: { symbolId: string; x: number; y: number; label?: string }) => void
  updateComponent: (id: string, patch: Partial<SchematicComponent>, opts?: { recordHistory?: boolean }) => void
  deleteComponent: (id: string) => void

  addConnection: (args: {
    label?: string
    from: { componentId: string; portId: string }
    to: { componentId: string; portId: string }
    waypoints: CanvasPoint[]
    properties?: Partial<Connection['properties']>
  }) => void
  updateConnection: (id: string, patch: Partial<Connection>) => void
  deleteConnection: (id: string) => void

  setSelection: (sel: Selection) => void
  setViewport: (patch: Partial<Viewport>) => void
  setGridSize: (gridSize: number) => void
  setShowGrid: (show: boolean) => void

  undo: () => void
  redo: () => void

  // Custom symbols are stored in the document; we keep built-ins global.
  upsertCustomSymbol: (sym: CustomSymbol) => void

  // Replace the entire document (used by Open/Save).
  setDocument: (doc: SchematicDocument) => void

  updateDocumentMeta: (patch: Partial<Pick<SchematicDocument, 'name' | 'author' | 'company' | 'revision'>>) => void
}

export const useSchematicStore = create<SchematicStoreState>((set, get) => ({
  document: makeEmptyDocument(),
  viewport: { pan: { x: 0, y: 0 }, zoom: 1 },
  gridSize: 20,
  showGrid: true,
  selection: { kind: null, id: null },
  history: { past: [], future: [] },

  placeComponent: ({ symbolId, x, y, label }) => {
    set(state => {
      const sym = resolveSymbol(symbolId, state.document.customSymbols)
      if (!sym) return state

      const instanceId = nanoid()
      const now = Date.now()

      const component: SchematicComponent = {
        id: instanceId,
        category: sym.category,
        symbolId: sym.id,
        label: label ?? sym.name,
        x,
        y,
        rotation: 0,
        flipX: false,
        flipY: false,
        ports: sym.ports.map((p, i) => ({
          ...p,
          id: `${instanceId}_${p.name}_${i}`,
        })),
        properties: { ...sym.defaultProperties },
      }

      const nextDoc: SchematicDocument = {
        ...state.document,
        updatedAt: now,
        components: [...state.document.components, component],
      }

      return {
        ...state,
        document: nextDoc,
        selection: { kind: 'component', id: instanceId },
        history: {
          past: [...state.history.past, snapshot(state.document)].slice(-50),
          future: [],
        },
      }
    })
  },

  updateComponent: (id, patch, opts) => {
    set(state => {
      const nextComponents = state.document.components.map(c => (c.id === id ? { ...c, ...patch } : c))
      if (nextComponents === state.document.components) return state

      const updatedComp = nextComponents.find(c => c.id === id)
      if (!updatedComp) return state

      // MVP: keep intermediate waypoints but always snap the endpoints to the updated port positions.
      const nextConnections = state.document.connections.map(conn => {
        let changed = false
        let nextWaypoints = conn.waypoints

        if (conn.from.componentId === id) {
          const fromPort = updatedComp.ports.find(p => p.id === conn.from.portId)
          if (fromPort) {
            changed = true
            nextWaypoints = [...nextWaypoints]
            nextWaypoints[0] = portWorldPos(updatedComp, fromPort)
          }
        }

        if (conn.to.componentId === id) {
          const toPort = updatedComp.ports.find(p => p.id === conn.to.portId)
          if (toPort) {
            changed = true
            if (nextWaypoints === conn.waypoints) nextWaypoints = [...nextWaypoints]
            nextWaypoints[nextWaypoints.length - 1] = portWorldPos(updatedComp, toPort)
          }
        }

        return changed ? { ...conn, waypoints: nextWaypoints } : conn
      })

      const now = Date.now()
      const nextDoc: SchematicDocument = {
        ...state.document,
        updatedAt: now,
        components: nextComponents,
        connections: nextConnections,
      }
      return {
        ...state,
        document: nextDoc,
        history:
          opts?.recordHistory === false
            ? state.history
            : {
                past: [...state.history.past, snapshot(state.document)].slice(-50),
                future: [],
              },
      }
    })
  },

  deleteComponent: id => {
    set(state => {
      const nextComponents = state.document.components.filter(c => c.id !== id)
      const nextConnections = state.document.connections.filter(conn => conn.from.componentId !== id && conn.to.componentId !== id)

      const now = Date.now()
      const nextDoc: SchematicDocument = {
        ...state.document,
        updatedAt: now,
        components: nextComponents,
        connections: nextConnections,
      }

      const shouldClearSelection = state.selection.kind === 'component' && state.selection.id === id
      return {
        ...state,
        document: nextDoc,
        selection: shouldClearSelection ? { kind: null, id: null } : state.selection,
        history: {
          past: [...state.history.past, snapshot(state.document)].slice(-50),
          future: [],
        },
      }
    })
  },

  addConnection: ({ label, from, to, waypoints, properties }) => {
    set(state => {
      const now = Date.now()
      const id = nanoid()

      // MVP: length is user-editable; initial value from waypoint distance (approx).
      const dist = polylineLength(waypoints)
      const nextConn: Connection = {
        id,
        label: label ?? `Wire-${id.slice(-4).toUpperCase()}`,
        from,
        to,
        waypoints: waypoints.map(p => ({ x: p.x, y: p.y })),
        properties: {
          gauge: 'AWG 12',
          length: dist,
          lengthUnit: 'm',
          color: '#60a5fa',
          type: 'signal',
          ...(properties ?? {}),
        },
      }

      const nextDoc: SchematicDocument = {
        ...state.document,
        updatedAt: now,
        connections: [...state.document.connections, nextConn],
      }

      return {
        ...state,
        document: nextDoc,
        selection: { kind: 'connection', id },
        history: {
          past: [...state.history.past, snapshot(state.document)].slice(-50),
          future: [],
        },
      }
    })
  },

  updateConnection: (id, patch) => {
    set(state => {
      const nextConnections = state.document.connections.map(c => (c.id === id ? { ...c, ...patch } : c))
      if (nextConnections === state.document.connections) return state

      const now = Date.now()
      const nextDoc: SchematicDocument = { ...state.document, updatedAt: now, connections: nextConnections }

      return {
        ...state,
        document: nextDoc,
        history: {
          past: [...state.history.past, snapshot(state.document)].slice(-50),
          future: [],
        },
      }
    })
  },

  deleteConnection: id => {
    set(state => {
      const nextConnections = state.document.connections.filter(c => c.id !== id)
      const now = Date.now()
      const nextDoc: SchematicDocument = { ...state.document, updatedAt: now, connections: nextConnections }

      const shouldClearSelection = state.selection.kind === 'connection' && state.selection.id === id
      return {
        ...state,
        document: nextDoc,
        selection: shouldClearSelection ? { kind: null, id: null } : state.selection,
        history: {
          past: [...state.history.past, snapshot(state.document)].slice(-50),
          future: [],
        },
      }
    })
  },

  setSelection: sel =>
    set(state => {
      if (state.selection.kind === sel.kind && state.selection.id === sel.id) return state
      return { ...state, selection: sel }
    }),
  setViewport: patch =>
    set(state => {
      const nextZoom = patch.zoom ?? state.viewport.zoom
      const nextPanX = patch.pan?.x ?? state.viewport.pan.x
      const nextPanY = patch.pan?.y ?? state.viewport.pan.y

      if (nextZoom === state.viewport.zoom && nextPanX === state.viewport.pan.x && nextPanY === state.viewport.pan.y) return state
      return { ...state, viewport: { zoom: nextZoom, pan: { x: nextPanX, y: nextPanY } } }
    }),
  setGridSize: gridSize =>
    set(state => {
      if (state.gridSize === gridSize) return state
      return { ...state, gridSize }
    }),
  setShowGrid: showGrid =>
    set(state => {
      if (state.showGrid === showGrid) return state
      return { ...state, showGrid }
    }),

  undo: () => {
    set(state => {
      const { past } = state.history
      if (past.length === 0) return state

      const previous = past[past.length - 1]
      const remainingPast = past.slice(0, past.length - 1)
      const nextFuture = [snapshot(state.document), ...state.history.future].slice(0, 50)

      return {
        ...state,
        document: snapshot(previous),
        selection: state.selection.kind ? state.selection : { kind: null, id: null },
        history: { past: remainingPast, future: nextFuture },
      }
    })
  },

  redo: () => {
    set(state => {
      const future = state.history.future
      if (future.length === 0) return state

      const nextDoc = future[0]
      const remainingFuture = future.slice(1)
      const nextPast = [...state.history.past, snapshot(state.document)].slice(-50)

      return {
        ...state,
        document: snapshot(nextDoc),
        selection: state.selection.kind ? state.selection : { kind: null, id: null },
        history: { past: nextPast, future: remainingFuture },
      }
    })
  },

  upsertCustomSymbol: sym => {
    set(state => {
      const existingIndex = state.document.customSymbols.findIndex(s => s.id === sym.id)
      const customSymbols =
        existingIndex >= 0
          ? state.document.customSymbols.map(s => (s.id === sym.id ? sym : s))
          : [...state.document.customSymbols, sym]
      return {
        ...state,
        document: { ...state.document, updatedAt: Date.now(), customSymbols },
      }
    })
  },

  setDocument: doc => {
    set(state => ({
      ...state,
      document: doc,
      selection: { kind: null, id: null },
      history: { past: [], future: [] },
      viewport: { ...state.viewport, zoom: 1, pan: { x: 0, y: 0 } },
    }))
  },

  updateDocumentMeta: patch => {
    set(state => {
      const nextDoc: SchematicDocument = { ...state.document, ...patch, updatedAt: Date.now() }

      const changed =
        nextDoc.name !== state.document.name ||
        nextDoc.author !== state.document.author ||
        (nextDoc.company ?? '') !== (state.document.company ?? '') ||
        (nextDoc.revision ?? '') !== (state.document.revision ?? '')

      if (!changed) return state

      return {
        ...state,
        document: nextDoc,
        history: {
          past: [...state.history.past, snapshot(state.document)].slice(-50),
          future: [],
        },
      }
    })
  },
}))

function polylineLength(points: CanvasPoint[]) {
  // MVP geometry: treat points as meters-per-canvas-unit-ish and return a float.
  // For MVP, we don't enforce real-world scaling; we just sum Euclidean segments.
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x
    const dy = points[i].y - points[i - 1].y
    total += Math.sqrt(dx * dx + dy * dy)
  }
  // Convert "canvas units" to meters via a fixed scale.
  return Math.max(0, total / 100)
}

function portWorldPos(comp: SchematicComponent, port: SchematicComponent['ports'][number]) {
  // Matches the SVG transform order used in `SchematicCanvas`:
  // translate(comp.x, comp.y) rotate(rotation) scale(flipX, flipY)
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

