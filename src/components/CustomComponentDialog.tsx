import { useMemo, useState } from 'react'
import { nanoid } from 'nanoid'
import { useSchematicStore } from '@/store/schematicStore'
import type { ComponentCategory, CustomSymbol, PortDirection, Port } from '@/models/types'

type PortDraft = {
  name: string
  relX: number
  relY: number
  direction: PortDirection
  role?: Port['role']
}

function svgMarkupForShape(args: {
  shape: 'rect' | 'circle' | 'path'
  label: string
  pathD?: string
}) {
  const { shape, label, pathD } = args
  const base = `
    <rect x="-48" y="-28" width="96" height="56" rx="6" ry="6" fill="none" stroke="currentColor" stroke-width="2"/>
  `.trim()

  if (shape === 'rect') {
    return `
      ${base}
      <text x="0" y="0" dominant-baseline="middle" text-anchor="middle" fill="currentColor" font-size="8"
        font-family="ui-sans-serif, system-ui">${escapeXml(label)}</text>
    `.trim()
  }

  if (shape === 'circle') {
    return `
      <circle cx="0" cy="0" r="26" fill="none" stroke="currentColor" stroke-width="2"/>
      <text x="0" y="0" dominant-baseline="middle" text-anchor="middle" fill="currentColor" font-size="8"
        font-family="ui-sans-serif, system-ui">${escapeXml(label)}</text>
    `.trim()
  }

  // shape === 'path'
  return `
    ${pathD ? `<path d="${escapeXmlAttr(pathD)}" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
    <text x="0" y="0" dominant-baseline="middle" text-anchor="middle" fill="currentColor" font-size="8"
      font-family="ui-sans-serif, system-ui">${escapeXml(label)}</text>
  `.trim()
}

function escapeXml(s: string) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function escapeXmlAttr(s: string) {
  // Very minimal escaping for user-provided SVG path strings.
  return escapeXml(s)
}

export function CustomComponentDialog(props: { onClose: () => void }) {
  const upsertCustomSymbol = useSchematicStore(s => s.upsertCustomSymbol)

  const [name, setName] = useState('My Component')
  const [category, setCategory] = useState<ComponentCategory>('custom')
  const [shape, setShape] = useState<'rect' | 'circle' | 'path'>('rect')
  const [pathD, setPathD] = useState('M -20 0 L 20 0')

  const [ports, setPorts] = useState<PortDraft[]>([
    { name: 'P1', relX: -50, relY: 0, direction: 'W', role: 'signal' },
    { name: 'P2', relX: 50, relY: 0, direction: 'E', role: 'signal' },
  ])

  const [propsText, setPropsText] = useState('value=—')

  const defaultProperties = useMemo(() => {
    const obj: Record<string, unknown> = {}
    for (const line of propsText.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed) continue
      const eq = trimmed.indexOf('=')
      if (eq < 0) continue
      const k = trimmed.slice(0, eq).trim()
      const v = trimmed.slice(eq + 1).trim()
      if (!k) continue
      obj[k] = v
    }
    return obj
  }, [propsText])

  const canCreate = name.trim().length > 0 && ports.length > 0 && ports.every(p => p.name.trim().length > 0)

  return (
    <div className='fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4'>
      <div className='w-[860px] max-w-full rounded border border-white/10 bg-[#0b1220] text-white shadow-2xl'>
        <div className='flex items-center justify-between px-4 py-3 border-b border-white/10'>
          <div className='font-semibold'>Create Custom Component</div>
          <button className='px-3 py-1 rounded border border-white/10 bg-transparent' onClick={props.onClose}>
            Close
          </button>
        </div>

        <div className='p-4 grid grid-cols-2 gap-4'>
          <div className='space-y-3'>
            <label className='block'>
              <div className='text-xs text-white/60 mb-1'>Name</div>
              <input
                className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
                value={name}
                onChange={e => setName(e.target.value)}
              />
            </label>

            <label className='block'>
              <div className='text-xs text-white/60 mb-1'>Category</div>
              <select
                className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
                value={category}
                onChange={e => setCategory(e.target.value as ComponentCategory)}
              >
                <option value='custom'>Custom</option>
                <option value='electrical'>Electrical</option>
                <option value='mechanical'>Mechanical</option>
              </select>
            </label>

            <label className='block'>
              <div className='text-xs text-white/60 mb-1'>Shape</div>
              <select
                className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
                value={shape}
                onChange={e => setShape(e.target.value as any)}
              >
                <option value='rect'>Rectangle</option>
                <option value='circle'>Circle</option>
                <option value='path'>Custom Path</option>
              </select>
            </label>

            {shape === 'path' ? (
              <label className='block'>
                <div className='text-xs text-white/60 mb-1'>SVG Path (d=...)</div>
                <input
                  className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none font-mono text-xs'
                  value={pathD}
                  onChange={e => setPathD(e.target.value)}
                />
              </label>
            ) : null}

            <label className='block'>
              <div className='text-xs text-white/60 mb-1'>Default Properties</div>
              <textarea
                className='w-full min-h-[120px] resize-y rounded bg-white/5 border border-white/10 px-2 py-1 outline-none font-mono text-xs'
                value={propsText}
                onChange={e => setPropsText(e.target.value)}
                placeholder='key=value per line'
              />
            </label>
          </div>

          <div className='space-y-3'>
            <div className='text-sm font-semibold border-b border-white/10 pb-2'>Ports</div>

            <div className='space-y-2 max-h-[340px] overflow-auto pr-2'>
              {ports.map((p, idx) => (
                <div key={idx} className='rounded border border-white/10 bg-white/5 p-2 space-y-2'>
                  <div className='flex items-center justify-between gap-2'>
                    <div className='text-xs text-white/60'>Port #{idx + 1}</div>
                    <button
                      className='px-2 py-1 text-xs rounded border border-white/10 bg-transparent'
                      onClick={() => setPorts(prev => prev.filter((_, i) => i !== idx))}
                      disabled={ports.length <= 1}
                    >
                      Remove
                    </button>
                  </div>

                  <div className='grid grid-cols-2 gap-2'>
                    <label className='block'>
                      <div className='text-[11px] text-white/60 mb-1'>Name</div>
                      <input
                        className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none text-sm'
                        value={p.name}
                        onChange={e => setPorts(prev => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                      />
                    </label>

                    <label className='block'>
                      <div className='text-[11px] text-white/60 mb-1'>Direction</div>
                      <select
                        className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none text-sm'
                        value={p.direction}
                        onChange={e =>
                          setPorts(prev =>
                            prev.map((x, i) => (i === idx ? { ...x, direction: e.target.value as PortDirection } : x)),
                          )
                        }
                      >
                        <option value='N'>N</option>
                        <option value='S'>S</option>
                        <option value='E'>E</option>
                        <option value='W'>W</option>
                      </select>
                    </label>

                    <label className='block'>
                      <div className='text-[11px] text-white/60 mb-1'>relX</div>
                      <input
                        type='number'
                        className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none text-sm'
                        value={p.relX}
                        onChange={e => setPorts(prev => prev.map((x, i) => (i === idx ? { ...x, relX: Number(e.target.value) } : x)))}
                      />
                    </label>

                    <label className='block'>
                      <div className='text-[11px] text-white/60 mb-1'>relY</div>
                      <input
                        type='number'
                        className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none text-sm'
                        value={p.relY}
                        onChange={e => setPorts(prev => prev.map((x, i) => (i === idx ? { ...x, relY: Number(e.target.value) } : x)))}
                      />
                    </label>
                  </div>

                  <label className='block'>
                    <div className='text-[11px] text-white/60 mb-1'>Role (optional)</div>
                    <input
                      className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none text-sm font-mono'
                      value={p.role ?? ''}
                      onChange={e =>
                        setPorts(prev =>
                          prev.map((x, i) => (i === idx ? { ...x, role: (e.target.value || undefined) as any } : x)),
                        )
                      }
                      placeholder='power|signal|control|ground|mechanical'
                    />
                  </label>
                </div>
              ))}
            </div>

            <div className='flex gap-2'>
              <button
                className='flex-1 px-3 py-2 rounded border border-white/10 bg-transparent'
                onClick={() =>
                  setPorts(prev => [
                    ...prev,
                    { name: `P${prev.length + 1}`, relX: 0, relY: 0, direction: 'E', role: 'signal' },
                  ])
                }
              >
                Add Port
              </button>
              <button
                className='flex-1 px-3 py-2 rounded border border-white/10 bg-transparent'
                onClick={() => {
                  setPorts([
                    { name: 'P1', relX: -50, relY: 0, direction: 'W', role: 'signal' },
                    { name: 'P2', relX: 50, relY: 0, direction: 'E', role: 'signal' },
                  ])
                }}
              >
                Reset
              </button>
            </div>

            <div className='border-t border-white/10 pt-3'>
              <div className='text-xs text-white/60 mb-2'>Preview</div>
              <svg width={240} height={140} viewBox='-60 -40 120 80' style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
                <g style={{ color: '#e5e7eb' }} dangerouslySetInnerHTML={{ __html: svgMarkupForShape({ shape, label: name, pathD }) }} />
                {/* Port markers */}
                {ports.map((p, idx) => (
                  <circle key={idx} cx={p.relX} cy={p.relY} r={2.5} fill='#fbbf24' stroke='rgba(0,0,0,0.25)' strokeWidth={0.5} />
                ))}
              </svg>
            </div>
          </div>
        </div>

        <div className='px-4 py-3 border-t border-white/10 flex items-center justify-between'>
          <div className='text-xs text-white/60'>Ports use the same local coordinate system as built-in symbols (-50..50-ish).</div>
          <button
            disabled={!canCreate}
            className='px-4 py-2 rounded border border-white/10 bg-white/10 disabled:opacity-40'
            onClick={() => {
              if (!canCreate) return

              const id = nanoid()
              const symbol: CustomSymbol = {
                id,
                name: name.trim(),
                category,
                svgSymbolMarkup: svgMarkupForShape({ shape, label: name.trim(), pathD: shape === 'path' ? pathD : undefined }),
                ports: ports.map(p => ({
                  id: p.name,
                  name: p.name.trim(),
                  relX: p.relX,
                  relY: p.relY,
                  direction: p.direction,
                  role: p.role,
                })),
                defaultProperties,
              }

              upsertCustomSymbol(symbol)
              props.onClose()
            }}
          >
            Create
          </button>
        </div>
      </div>
    </div>
  )
}

