import { useMemo } from 'react'
import { useSchematicStore } from '@/store/schematicStore'
import type { WireType } from '@/models/types'

export function PropertyPanel() {
  const selection = useSchematicStore(s => s.selection)
  const components = useSchematicStore(s => s.document.components)
  const connections = useSchematicStore(s => s.document.connections)
  const updateComponent = useSchematicStore(s => s.updateComponent)
  const updateConnection = useSchematicStore(s => s.updateConnection)
  const document = useSchematicStore(s => s.document)
  const updateDocumentMeta = useSchematicStore(s => s.updateDocumentMeta)

  const selectedComponent = useMemo(() => {
    if (selection.kind !== 'component') return null
    return components.find(c => c.id === selection.id) ?? null
  }, [components, selection])

  const selectedConnection = useMemo(() => {
    if (selection.kind !== 'connection') return null
    return connections.find(c => c.id === selection.id) ?? null
  }, [connections, selection])

  const panelClass = 'w-80 border-l border-white/10 bg-black/20 text-white p-3 flex flex-col'

  return (
    <aside className={panelClass}>
      <div className='text-sm font-semibold mb-2 border-b border-white/10 pb-2'>Properties</div>

      {selection.kind === null ? (
        <div className='space-y-3 text-sm'>
          <div className='font-medium'>Project</div>
          <label className='block'>
            <div className='text-xs text-white/60 mb-1'>Title</div>
            <input
              className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
              value={document.name}
              onChange={e => updateDocumentMeta({ name: e.target.value })}
            />
          </label>

          <label className='block'>
            <div className='text-xs text-white/60 mb-1'>Company</div>
            <input
              className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
              value={document.company ?? ''}
              onChange={e => updateDocumentMeta({ company: e.target.value })}
            />
          </label>

          <label className='block'>
            <div className='text-xs text-white/60 mb-1'>Author</div>
            <input
              className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
              value={document.author}
              onChange={e => updateDocumentMeta({ author: e.target.value })}
            />
          </label>

          <label className='block'>
            <div className='text-xs text-white/60 mb-1'>Revision</div>
            <input
              className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
              value={document.revision ?? ''}
              onChange={e => updateDocumentMeta({ revision: e.target.value })}
            />
          </label>

          <div className='text-xs text-white/60'>
            PDF export uses these fields in the title block along with the document date.
          </div>
        </div>
      ) : null}

      {selectedComponent ? (
        <div className='space-y-3 text-sm'>
          <div className='font-medium'>Component</div>

          <label className='block'>
            <div className='text-xs text-white/60 mb-1'>Label</div>
            <input
              className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
              value={selectedComponent.label}
              onChange={e => updateComponent(selectedComponent.id, { label: e.target.value })}
            />
          </label>

          <label className='block'>
            <div className='text-xs text-white/60 mb-1'>Rotation</div>
            <select
              className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
              value={selectedComponent.rotation}
              onChange={e => updateComponent(selectedComponent.id, { rotation: Number(e.target.value) as any })}
            >
              <option value={0}>0</option>
              <option value={90}>90</option>
              <option value={180}>180</option>
              <option value={270}>270</option>
            </select>
          </label>

          <label className='block flex items-center gap-2'>
            <input
              type='checkbox'
              checked={selectedComponent.flipX}
              onChange={e => updateComponent(selectedComponent.id, { flipX: e.target.checked })}
            />
            <span className='text-xs text-white/70'>Flip X</span>
          </label>
          <label className='block flex items-center gap-2'>
            <input
              type='checkbox'
              checked={selectedComponent.flipY}
              onChange={e => updateComponent(selectedComponent.id, { flipY: e.target.checked })}
            />
            <span className='text-xs text-white/70'>Flip Y</span>
          </label>

          <div className='border-t border-white/10 pt-3'>
            <div className='text-xs text-white/60 mb-1'>Custom properties (preview)</div>
            <div className='space-y-1'>
              {Object.entries(selectedComponent.properties ?? {}).slice(0, 10).map(([k, v]) => (
                <div key={k} className='flex justify-between gap-2'>
                  <span className='text-white/70'>{k}</span>
                  <span className='text-white/90 truncate'>{String(v)}</span>
                </div>
              ))}
              {Object.keys(selectedComponent.properties ?? {}).length > 10 ? (
                <div className='text-xs text-white/50'>... more</div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {selectedConnection ? (
        <div className='space-y-3 text-sm'>
          <div className='font-medium'>Wire</div>

          <label className='block'>
            <div className='text-xs text-white/60 mb-1'>Label</div>
            <input
              className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
              value={selectedConnection.label}
              onChange={e => updateConnection(selectedConnection.id, { label: e.target.value })}
            />
          </label>

          <label className='block'>
            <div className='text-xs text-white/60 mb-1'>Wire Gauge</div>
            <input
              className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
              value={selectedConnection.properties.gauge}
              onChange={e =>
                updateConnection(selectedConnection.id, { properties: { ...selectedConnection.properties, gauge: e.target.value } })
              }
            />
          </label>

          <div className='flex gap-2'>
            <label className='block flex-1'>
              <div className='text-xs text-white/60 mb-1'>Length</div>
              <input
                type='number'
                step='0.01'
                className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
                value={selectedConnection.properties.length}
                onChange={e =>
                  updateConnection(selectedConnection.id, {
                    properties: {
                      ...selectedConnection.properties,
                      length: Number(e.target.value),
                    },
                  })
                }
              />
            </label>
            <label className='block flex-1'>
              <div className='text-xs text-white/60 mb-1'>Unit</div>
              <select
                className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
                value={selectedConnection.properties.lengthUnit}
                onChange={e =>
                  updateConnection(selectedConnection.id, {
                    properties: {
                      ...selectedConnection.properties,
                      lengthUnit: e.target.value as any,
                    },
                  })
                }
              >
                <option value='m'>m</option>
                <option value='ft'>ft</option>
              </select>
            </label>
          </div>

          <label className='block'>
            <div className='text-xs text-white/60 mb-1'>Color</div>
            <input
              type='color'
              className='w-full h-9 bg-transparent border border-white/10 rounded'
              value={selectedConnection.properties.color}
              onChange={e =>
                updateConnection(selectedConnection.id, {
                  properties: { ...selectedConnection.properties, color: e.target.value },
                })
              }
            />
          </label>

          <label className='block'>
            <div className='text-xs text-white/60 mb-1'>Type</div>
            <select
              className='w-full rounded bg-white/5 border border-white/10 px-2 py-1 outline-none'
              value={selectedConnection.properties.type as WireType}
              onChange={e =>
                updateConnection(selectedConnection.id, {
                  properties: { ...selectedConnection.properties, type: e.target.value as WireType },
                })
              }
            >
              <option value='power'>Power</option>
              <option value='signal'>Signal</option>
              <option value='control'>Control</option>
              <option value='ground'>Ground</option>
              <option value='mechanical'>Mechanical</option>
            </select>
          </label>
        </div>
      ) : null}
    </aside>
  )
}

