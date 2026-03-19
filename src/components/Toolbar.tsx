import { useSchematicStore } from '@/store/schematicStore'

type ToolMode = 'select' | 'connect'

export function Toolbar(props: {
  toolMode: ToolMode
  setToolMode: (m: ToolMode) => void
  onOpen: () => void
  onSave: () => void
  onExport: () => void
}) {
  const undo = useSchematicStore(s => s.undo)
  const redo = useSchematicStore(s => s.redo)
  const deleteComponent = useSchematicStore(s => s.deleteComponent)
  const deleteConnection = useSchematicStore(s => s.deleteConnection)
  const updateComponent = useSchematicStore(s => s.updateComponent)

  const selection = useSchematicStore(s => s.selection)
  const viewport = useSchematicStore(s => s.viewport)
  const setViewport = useSchematicStore(s => s.setViewport)
  const showGrid = useSchematicStore(s => s.showGrid)
  const setShowGrid = useSchematicStore(s => s.setShowGrid)

  const components = useSchematicStore(s => s.document.components)
  const selectedComponent =
    selection.kind === 'component' ? components.find(c => c.id === selection.id) ?? null : null

  const onDelete = () => {
    if (selection.kind === 'component') deleteComponent(selection.id)
    if (selection.kind === 'connection') deleteConnection(selection.id)
  }

  return (
    <header className='h-12 border-b border-white/10 bg-black/30 text-white flex items-center'>
      <div className='flex items-center gap-2 px-3'>
        <button
          className={`px-3 py-1 rounded border border-white/10 ${
            props.toolMode === 'select' ? 'bg-white/10' : 'bg-transparent'
          }`}
          onClick={() => props.setToolMode('select')}
        >
          Select
        </button>
        <button
          className={`px-3 py-1 rounded border border-white/10 ${
            props.toolMode === 'connect' ? 'bg-white/10' : 'bg-transparent'
          }`}
          onClick={() => props.setToolMode('connect')}
        >
          Connect
        </button>

        <div className='w-px h-6 bg-white/10 mx-2' />

        <button className='px-3 py-1 rounded border border-white/10 bg-transparent' onClick={onDelete}>
          Delete
        </button>

        <div className='w-px h-6 bg-white/10 mx-2' />

        <button
          className='px-3 py-1 rounded border border-white/10 bg-transparent'
          onClick={() => {
            if (!selectedComponent) return
            const next = (((selectedComponent.rotation + 90) % 360) as any) as
              | 0
              | 90
              | 180
              | 270
            updateComponent(selectedComponent.id, { rotation: next })
          }}
        >
          Rotate
        </button>

        <button
          className='px-3 py-1 rounded border border-white/10 bg-transparent'
          onClick={() => {
            const nextZoom = Math.max(0.2, Math.min(4, viewport.zoom * 1.1))
            setViewport({ zoom: nextZoom })
          }}
        >
          Zoom+
        </button>
        <button
          className='px-3 py-1 rounded border border-white/10 bg-transparent'
          onClick={() => {
            const nextZoom = Math.max(0.2, Math.min(4, viewport.zoom / 1.1))
            setViewport({ zoom: nextZoom })
          }}
        >
          Zoom-
        </button>

        <button
          className='px-3 py-1 rounded border border-white/10 bg-transparent'
          onClick={() => setShowGrid(!showGrid)}
          title='Toggle grid'
        >
          Grid
        </button>

        <button className='px-3 py-1 rounded border border-white/10 bg-transparent' onClick={undo}>
          Undo
        </button>
        <button className='px-3 py-1 rounded border border-white/10 bg-transparent' onClick={redo}>
          Redo
        </button>

        <div className='w-px h-6 bg-white/10 mx-2' />

        <button className='px-3 py-1 rounded border border-white/10 bg-transparent' onClick={props.onExport}>
          Export PDF
        </button>

        <div className='w-px h-6 bg-white/10 mx-2' />

        <button className='px-3 py-1 rounded border border-white/10 bg-transparent' onClick={props.onOpen}>
          Open
        </button>
        <button className='px-3 py-1 rounded border border-white/10 bg-transparent' onClick={props.onSave}>
          Save
        </button>
      </div>
    </header>
  )
}

