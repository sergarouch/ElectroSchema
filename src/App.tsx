import { useState } from 'react'
import { ComponentLibrary } from '@/components/ComponentLibrary'
import { PropertyPanel } from '@/components/PropertyPanel'
import { SchematicCanvas } from '@/components/SchematicCanvas'
import { Toolbar } from '@/components/Toolbar'
import { useSchematicStore } from '@/store/schematicStore'
import { arrayBufferToBase64, exportProjectToPdfBytes } from '@/utils/pdfExport'

import './App.css'

type ToolMode = 'select' | 'connect'

function App() {
  const [toolMode, setToolMode] = useState<ToolMode>('select')
  const document = useSchematicStore(s => s.document)
  const setDocument = useSchematicStore(s => s.setDocument)

  return (
    <div className='w-screen h-screen overflow-hidden bg-[#0b1220] text-white flex flex-col'>
      <Toolbar
        toolMode={toolMode}
        setToolMode={setToolMode}
        onOpen={async () => {
          const res = await window.ipcRenderer.invoke('project:open')
          if (res?.project) setDocument(res.project)
        }}
        onSave={async () => {
          await window.ipcRenderer.invoke('project:save', { project: document })
        }}
        onExport={() => {
          ;(async () => {
            try {
              const bytes = await exportProjectToPdfBytes(document)
              const base64 = arrayBufferToBase64(bytes)
              const safeName = String(document.name ?? 'schematic').replaceAll(/[\\/:*?"<>|]+/g, '_')
              await window.ipcRenderer.invoke('pdf:save', {
                pdfBytesBase64: base64,
                fileName: `${safeName}.pdf`,
              })
            } catch (err) {
              console.error(err)
            }
          })()
        }}
      />
      <div className='flex-1 flex min-h-0'>
        <ComponentLibrary />
        <div className='flex-1 min-w-0 min-h-0'>
          <SchematicCanvas tool={toolMode} />
        </div>
        <PropertyPanel />
      </div>
    </div>
  )
}

export default App