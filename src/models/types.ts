export type CanvasPoint = { x: number; y: number }

export type WireGauge = string // e.g. "AWG 12"

export type WireLengthUnit = 'm' | 'ft'

export type WireType = 'power' | 'signal' | 'control' | 'ground' | 'mechanical'

export type ComponentCategory = 'electrical' | 'mechanical' | 'custom'

export type PortDirection = 'N' | 'S' | 'E' | 'W'

export type Port = {
  id: string
  name: string
  // Port position relative to the component's local origin.
  relX: number
  relY: number
  direction: PortDirection
  // Optional electrical/mechanical role for validation / BOM export.
  role?: 'power' | 'signal' | 'control' | 'ground' | 'mechanical'
}

export type SchematicComponent = {
  id: string
  category: ComponentCategory
  symbolId: string // key into symbol registry
  label: string

  // Canvas transform
  x: number
  y: number
  rotation: 0 | 90 | 180 | 270
  flipX: boolean
  flipY: boolean

  // Ports on this instance (may be derived from symbol, but we persist for custom parts)
  ports: Port[]

  // Arbitrary user-editable attributes (motor rating, valve size, etc.)
  properties: Record<string, unknown>
}

export type Connection = {
  id: string
  label: string

  from: { componentId: string; portId: string }
  to: { componentId: string; portId: string }

  // Routed polyline points in canvas coordinates (including from/to anchor points)
  waypoints: CanvasPoint[]

  properties: {
    gauge: WireGauge
    length: number
    lengthUnit: WireLengthUnit
    color: string
    type: WireType
  }
}

export type CustomSymbol = {
  id: string
  name: string
  category: ComponentCategory

  // The raw <symbol> markup or a simplified path data representation.
  // For MVP we store a <symbol> element as a string.
  svgSymbolMarkup: string
  ports: Port[]

  // Default instance properties applied when user places it.
  defaultProperties: Record<string, unknown>
}

export type SchematicDocument = {
  id: string
  name: string
  author: string
  company?: string
  revision?: string
  createdAt: number
  updatedAt: number

  components: SchematicComponent[]
  connections: Connection[]

  customSymbols: CustomSymbol[]
}

