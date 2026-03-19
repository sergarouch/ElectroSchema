import type { ComponentCategory, CustomSymbol, Port, PortDirection } from '@/models/types'

type PortSpec = { name: string; relX: number; relY: number; direction: PortDirection; role?: Port['role'] }

function p(idSuffix: string, spec: PortSpec, i: number): Port {
  return {
    id: `${idSuffix}_${spec.name}_${i}`,
    name: spec.name,
    relX: spec.relX,
    relY: spec.relY,
    direction: spec.direction,
    role: spec.role,
  }
}

function rectSymbolMarkup(label: string) {
  // MVP: simplified visual symbols. Users can define accurate custom parts later.
  return `
    <rect x="-48" y="-28" width="96" height="56" rx="6" ry="6" fill="none" stroke="currentColor" stroke-width="2"/>
    <path d="M -30 16 L 30 16" stroke="currentColor" stroke-width="2"/>
    <path d="M -30 -16 L 30 -16" stroke="currentColor" stroke-width="2"/>
    <text x="0" y="0" dominant-baseline="middle" text-anchor="middle" fill="currentColor" font-size="8" font-family="ui-sans-serif, system-ui">${escapeXml(
      label,
    )}</text>
  `.trim()
}

function escapeXml(s: string) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function resistorMarkup() {
  return `
    <path d="M -40 0 L -30 -12 L -20 12 L -10 -12 L 0 12 L 10 -12 L 20 12 L 30 -12 L 40 0"
      stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M -46 0 L -40 0" stroke="currentColor" stroke-width="3"/>
    <path d="M 40 0 L 46 0" stroke="currentColor" stroke-width="3"/>
    <text x="0" y="22" dominant-baseline="middle" text-anchor="middle" fill="currentColor" font-size="7"
      font-family="ui-sans-serif, system-ui">R</text>
  `.trim()
}

function capacitorMarkup() {
  return `
    <path d="M -40 0 L -18 0" stroke="currentColor" stroke-width="3"/>
    <path d="M -18 -16 L -18 16" stroke="currentColor" stroke-width="3"/>
    <path d="M 18 -16 L 18 16" stroke="currentColor" stroke-width="3"/>
    <path d="M 18 0 L 40 0" stroke="currentColor" stroke-width="3"/>
    <text x="0" y="22" dominant-baseline="middle" text-anchor="middle" fill="currentColor" font-size="7"
      font-family="ui-sans-serif, system-ui">C</text>
  `.trim()
}

function inductorMarkup() {
  return `
    <path d="M -38 0
      C -28 -18, -12 -18, -2 0
      C 8 18, 28 18, 38 0"
      stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M -46 0 L -38 0" stroke="currentColor" stroke-width="3"/>
    <path d="M 38 0 L 46 0" stroke="currentColor" stroke-width="3"/>
    <text x="0" y="22" dominant-baseline="middle" text-anchor="middle" fill="currentColor" font-size="7"
      font-family="ui-sans-serif, system-ui">L</text>
  `.trim()
}

function diodeMarkup() {
  return `
    <path d="M -40 0 L 0 0" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M 0 -18 L 0 18 L 28 0 Z" fill="currentColor"/>
    <path d="M 28 0 L 40 0" stroke="currentColor" stroke-width="3"/>
    <text x="0" y="22" dominant-baseline="middle" text-anchor="middle" fill="currentColor" font-size="7"
      font-family="ui-sans-serif, system-ui">D</text>
  `.trim()
}

function ledMarkup() {
  return `
    <circle cx="34" cy="-2" r="6" fill="currentColor" opacity="0.9"/>
    <path d="M -40 0 L 28 -10" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M -40 0 L 28 10" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round"/>
    <text x="0" y="22" dominant-baseline="middle" text-anchor="middle" fill="currentColor" font-size="7"
      font-family="ui-sans-serif, system-ui">LED</text>
  `.trim()
}

function groundMarkup() {
  return `
    <path d="M 0 -40 L 0 -12" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    <path d="M -18 -8 L 18 -8" stroke="currentColor" stroke-width="3"/>
    <path d="M -12 4 L 12 4" stroke="currentColor" stroke-width="3"/>
    <path d="M -8 14 L 8 14" stroke="currentColor" stroke-width="3"/>
  `.trim()
}

function makeSymbol(id: string, name: string, category: ComponentCategory, ports: PortSpec[], svgMarkup: string, defaultProperties?: Record<string, unknown>): CustomSymbol {
  const dPorts = ports.map((spec, i) => p(id, spec, i))
  return {
    id,
    name,
    category,
    svgSymbolMarkup: svgMarkup,
    ports: dPorts,
    defaultProperties: defaultProperties ?? {},
  }
}

// Local coordinate system for ports: x,y are in a -50..50, -30..30-ish viewBox.
export const predefinedSymbols: CustomSymbol[] = [
  // Electrical
  makeSymbol(
    'electrical_motor',
    'Motor',
    'electrical',
    [
      { name: 'A', relX: -50, relY: -6, direction: 'W', role: 'power' },
      { name: 'B', relX: -50, relY: 6, direction: 'W', role: 'power' },
      { name: 'M+', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('MOTOR'),
    { rating: '—' },
  ),
  makeSymbol(
    'electrical_generator',
    'Generator',
    'electrical',
    [
      { name: 'A', relX: -50, relY: -6, direction: 'W', role: 'mechanical' },
      { name: 'B', relX: -50, relY: 6, direction: 'W', role: 'mechanical' },
      { name: 'G+', relX: 50, relY: 0, direction: 'E', role: 'power' },
    ],
    rectSymbolMarkup('GEN'),
  ),
  makeSymbol(
    'electrical_relay',
    'Relay',
    'electrical',
    [
      { name: 'COIL+', relX: -50, relY: -12, direction: 'W', role: 'control' },
      { name: 'COIL-', relX: -50, relY: 0, direction: 'W', role: 'ground' },
      { name: 'COM', relX: 50, relY: -6, direction: 'E', role: 'signal' },
      { name: 'NO', relX: 50, relY: 6, direction: 'E', role: 'signal' },
    ],
    rectSymbolMarkup('RELAY'),
  ),
  makeSymbol(
    'electrical_contactor',
    'Contactor',
    'electrical',
    [
      { name: 'COIL+', relX: -50, relY: -10, direction: 'W', role: 'control' },
      { name: 'COIL-', relX: -50, relY: 10, direction: 'W', role: 'ground' },
      { name: 'IN', relX: 50, relY: -6, direction: 'E', role: 'power' },
      { name: 'OUT', relX: 50, relY: 6, direction: 'E', role: 'power' },
    ],
    rectSymbolMarkup('CONTACTOR'),
  ),
  makeSymbol(
    'electrical_switch_no',
    'Switch(NO)',
    'electrical',
    [
      { name: 'IN', relX: -50, relY: 0, direction: 'W', role: 'signal' },
      { name: 'OUT', relX: 50, relY: 0, direction: 'E', role: 'signal' },
    ],
    rectSymbolMarkup('SW(NO)'),
  ),
  makeSymbol(
    'electrical_switch_nc',
    'Switch(NC)',
    'electrical',
    [
      { name: 'IN', relX: -50, relY: 0, direction: 'W', role: 'signal' },
      { name: 'OUT', relX: 50, relY: 0, direction: 'E', role: 'signal' },
    ],
    rectSymbolMarkup('SW(NC)'),
  ),
  makeSymbol(
    'electrical_pushbutton',
    'Push Button',
    'electrical',
    [
      { name: 'A', relX: -50, relY: -8, direction: 'W', role: 'control' },
      { name: 'B', relX: -50, relY: 8, direction: 'W', role: 'ground' },
    ],
    rectSymbolMarkup('PB'),
  ),
  makeSymbol(
    'electrical_circuit_breaker',
    'Circuit Breaker',
    'electrical',
    [
      { name: 'IN', relX: -50, relY: 0, direction: 'W', role: 'power' },
      { name: 'OUT', relX: 50, relY: 0, direction: 'E', role: 'power' },
    ],
    rectSymbolMarkup('CB'),
    { trip: '—' },
  ),
  makeSymbol(
    'electrical_fuse',
    'Fuse',
    'electrical',
    [
      { name: 'IN', relX: -50, relY: 0, direction: 'W', role: 'power' },
      { name: 'OUT', relX: 50, relY: 0, direction: 'E', role: 'power' },
    ],
    rectSymbolMarkup('FUSE'),
    { rating: '—' },
  ),
  makeSymbol(
    'electrical_transformer',
    'Transformer',
    'electrical',
    [
      { name: 'PRI+', relX: -50, relY: -10, direction: 'W', role: 'power' },
      { name: 'PRI-', relX: -50, relY: 10, direction: 'W', role: 'power' },
      { name: 'SEC+', relX: 50, relY: -10, direction: 'E', role: 'power' },
      { name: 'SEC-', relX: 50, relY: 10, direction: 'E', role: 'power' },
    ],
    rectSymbolMarkup('XFMR'),
  ),
  makeSymbol(
    'electrical_resistor',
    'Resistor',
    'electrical',
    [
      { name: 'A', relX: -50, relY: 0, direction: 'W', role: 'signal' },
      { name: 'B', relX: 50, relY: 0, direction: 'E', role: 'signal' },
    ],
    resistorMarkup(),
  ),
  makeSymbol(
    'electrical_capacitor',
    'Capacitor',
    'electrical',
    [
      { name: 'A', relX: -50, relY: 0, direction: 'W', role: 'signal' },
      { name: 'B', relX: 50, relY: 0, direction: 'E', role: 'signal' },
    ],
    capacitorMarkup(),
  ),
  makeSymbol(
    'electrical_inductor',
    'Inductor',
    'electrical',
    [
      { name: 'A', relX: -50, relY: 0, direction: 'W', role: 'signal' },
      { name: 'B', relX: 50, relY: 0, direction: 'E', role: 'signal' },
    ],
    inductorMarkup(),
  ),
  makeSymbol(
    'electrical_diode',
    'Diode',
    'electrical',
    [
      { name: 'A', relX: -50, relY: 0, direction: 'W', role: 'signal' },
      { name: 'K', relX: 50, relY: 0, direction: 'E', role: 'signal' },
    ],
    diodeMarkup(),
  ),
  makeSymbol(
    'electrical_led',
    'LED',
    'electrical',
    [
      { name: 'A', relX: -50, relY: 0, direction: 'W', role: 'signal' },
      { name: 'K', relX: 50, relY: 0, direction: 'E', role: 'signal' },
    ],
    ledMarkup(),
  ),
  makeSymbol(
    'electrical_power_supply',
    'Power Supply',
    'electrical',
    [
      { name: 'L+', relX: -50, relY: 6, direction: 'W', role: 'power' },
      { name: 'L-', relX: -50, relY: -6, direction: 'W', role: 'ground' },
    ],
    rectSymbolMarkup('PSU'),
    { voltage: '—' },
  ),
  makeSymbol(
    'electrical_ground',
    'Ground',
    'electrical',
    [{ name: 'GND', relX: 0, relY: 0, direction: 'S', role: 'ground' }],
    groundMarkup(),
  ),
  makeSymbol(
    'electrical_junction_box',
    'Junction Box',
    'electrical',
    [
      { name: 'J1', relX: -50, relY: -10, direction: 'W', role: 'signal' },
      { name: 'J2', relX: -50, relY: 10, direction: 'W', role: 'signal' },
      { name: 'J3', relX: 50, relY: -10, direction: 'E', role: 'signal' },
      { name: 'J4', relX: 50, relY: 10, direction: 'E', role: 'signal' },
    ],
    rectSymbolMarkup('JB'),
  ),
  makeSymbol(
    'electrical_terminal_block',
    'Terminal Block',
    'electrical',
    [
      { name: 'T1', relX: -50, relY: -10, direction: 'W', role: 'signal' },
      { name: 'T2', relX: -50, relY: 0, direction: 'W', role: 'signal' },
      { name: 'T3', relX: -50, relY: 10, direction: 'W', role: 'signal' },
      { name: 'T4', relX: 50, relY: 0, direction: 'E', role: 'signal' },
    ],
    rectSymbolMarkup('TB'),
  ),
  makeSymbol(
    'electrical_plc',
    'PLC',
    'electrical',
    [
      { name: 'COM', relX: -50, relY: 0, direction: 'W', role: 'control' },
      { name: 'IO1', relX: 50, relY: -10, direction: 'E', role: 'signal' },
      { name: 'IO2', relX: 50, relY: 10, direction: 'E', role: 'signal' },
    ],
    rectSymbolMarkup('PLC'),
    { model: '—' },
  ),
  makeSymbol(
    'electrical_sensor',
    'Sensor',
    'electrical',
    [
      { name: 'S+', relX: -50, relY: 6, direction: 'W', role: 'power' },
      { name: 'S-', relX: -50, relY: -6, direction: 'W', role: 'ground' },
      { name: 'OUT', relX: 50, relY: 0, direction: 'E', role: 'signal' },
    ],
    rectSymbolMarkup('SENSOR'),
  ),
  makeSymbol(
    'electrical_solenoid',
    'Solenoid',
    'electrical',
    [
      { name: 'COIL+', relX: -50, relY: 0, direction: 'W', role: 'control' },
      { name: 'COIL-', relX: -50, relY: 0, direction: 'W', role: 'ground' },
      { name: 'MECH', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('SOL'),
  ),

  // Mechanical
  makeSymbol(
    'mechanical_pump',
    'Pump',
    'mechanical',
    [
      { name: 'SUCTION', relX: -50, relY: 0, direction: 'W', role: 'mechanical' },
      { name: 'DISCHARGE', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('PUMP'),
  ),
  makeSymbol(
    'mechanical_valve_gate',
    'Valve (Gate)',
    'mechanical',
    [
      { name: 'IN', relX: -50, relY: -8, direction: 'W', role: 'mechanical' },
      { name: 'OUT', relX: 50, relY: 8, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('GATE V'),
  ),
  makeSymbol(
    'mechanical_valve_ball',
    'Valve (Ball)',
    'mechanical',
    [
      { name: 'IN', relX: -50, relY: 0, direction: 'W', role: 'mechanical' },
      { name: 'OUT', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('BALL V'),
  ),
  makeSymbol(
    'mechanical_valve_check',
    'Valve (Check)',
    'mechanical',
    [
      { name: 'IN', relX: -50, relY: 0, direction: 'W', role: 'mechanical' },
      { name: 'OUT', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('CHK V'),
  ),
  makeSymbol(
    'mechanical_hydraulic_cylinder',
    'Hydraulic Cylinder',
    'mechanical',
    [
      { name: 'CAP', relX: -50, relY: 0, direction: 'W', role: 'mechanical' },
      { name: 'ROD', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('HYD CYL'),
  ),
  makeSymbol(
    'mechanical_pneumatic_cylinder',
    'Pneumatic Cylinder',
    'mechanical',
    [
      { name: 'P', relX: -50, relY: 0, direction: 'W', role: 'mechanical' },
      { name: 'A', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('PNEU CYL'),
  ),
  makeSymbol(
    'mechanical_gearbox',
    'Gearbox',
    'mechanical',
    [
      { name: 'IN', relX: -50, relY: 0, direction: 'W', role: 'mechanical' },
      { name: 'OUT', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('GEARBOX'),
  ),
  makeSymbol(
    'mechanical_bearing',
    'Bearing',
    'mechanical',
    [
      { name: 'A', relX: -50, relY: 0, direction: 'W', role: 'mechanical' },
      { name: 'B', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('BEARING'),
  ),
  makeSymbol(
    'mechanical_coupling',
    'Coupling',
    'mechanical',
    [
      { name: 'A', relX: -50, relY: 0, direction: 'W', role: 'mechanical' },
      { name: 'B', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('COUPLING'),
  ),
  makeSymbol(
    'mechanical_fan_blower',
    'Fan/Blower',
    'mechanical',
    [
      { name: 'IN', relX: -50, relY: 0, direction: 'W', role: 'mechanical' },
      { name: 'OUT', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('FAN'),
  ),
  makeSymbol(
    'mechanical_compressor',
    'Compressor',
    'mechanical',
    [
      { name: 'IN', relX: -50, relY: 0, direction: 'W', role: 'mechanical' },
      { name: 'OUT', relX: 50, relY: 0, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('COMP'),
  ),
  makeSymbol(
    'mechanical_heat_exchanger',
    'Heat Exchanger',
    'mechanical',
    [
      { name: 'HOT', relX: -50, relY: -10, direction: 'W', role: 'mechanical' },
      { name: 'COLD', relX: -50, relY: 10, direction: 'W', role: 'mechanical' },
      { name: 'OUT1', relX: 50, relY: -10, direction: 'E', role: 'mechanical' },
      { name: 'OUT2', relX: 50, relY: 10, direction: 'E', role: 'mechanical' },
    ],
    rectSymbolMarkup('HX'),
  ),
]

