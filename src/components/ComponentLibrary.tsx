import { useMemo, useState } from 'react'
import { listBuiltinSymbols } from '@/symbols'
import type { CustomSymbol } from '@/models/types'
import { useSchematicStore } from '@/store/schematicStore'
import { CustomComponentDialog } from '@/components/CustomComponentDialog'

type DragPayload = { kind: 'builtin'; symbolId: string } | { kind: 'custom'; symbolId: string }

function categoryLabel(cat: CustomSymbol['category'] | 'custom') {
  return cat === 'mechanical' ? 'Mechanical' : cat === 'electrical' ? 'Electrical' : 'Custom'
}

export function ComponentLibrary() {
  const customSymbols = useSchematicStore(s => s.document.customSymbols)
  const [search, setSearch] = useState('')
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  const symbols = useMemo(() => {
    const builtins = listBuiltinSymbols()
    const all = [
      ...builtins.map(s => ({ ...s, isCustom: false })),
      ...customSymbols.map(s => ({ ...s, isCustom: true })),
    ]
    const q = search.trim().toLowerCase()
    if (!q) return all
    return all.filter(s => s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q))
  }, [customSymbols, search])

  const grouped = useMemo(() => {
    const map = new Map<string, typeof symbols>()
    for (const sym of symbols) {
      const key = sym.category
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(sym)
    }
    return Array.from(map.entries()).map(([cat, items]) => ({ cat, items }))
  }, [symbols])

  return (
    <aside className='w-64 border-r border-white/10 bg-black/20 text-white flex flex-col'>
      <div className='p-3 border-b border-white/10'>
        <div className='text-sm font-semibold'>Library</div>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder='Search...'
          className='mt-2 w-full rounded bg-white/5 border border-white/10 px-2 py-1 text-sm outline-none focus:border-white/30'
        />
      </div>

      <div className='overflow-auto p-2 space-y-3'>
        <button
          className='w-full px-3 py-2 rounded border border-white/10 bg-white/5 hover:bg-white/10 text-sm'
          onClick={() => setIsCreateOpen(true)}
        >
          + Add Custom Component
        </button>
        {grouped.map(group => (
          <section key={group.cat}>
            <div className='text-xs uppercase tracking-wider text-white/60 px-1'>{categoryLabel(group.cat as any)}</div>
            <div className='mt-1 space-y-1'>
              {group.items.map(sym => {
                const payload: DragPayload = { kind: sym.isCustom ? 'custom' : 'builtin', symbolId: sym.id }
                return (
                  <div
                    key={sym.id}
                    draggable
                    onDragStart={e => {
                      e.dataTransfer.setData('application/x-emsch-symbol', JSON.stringify(payload))
                      e.dataTransfer.effectAllowed = 'copy'
                    }}
                    className='cursor-grab rounded border border-white/10 bg-white/5 p-2 hover:bg-white/10 active:cursor-grabbing select-none'
                    title='Drag onto canvas'
                  >
                    <div className='text-sm font-medium truncate'>{sym.name}</div>
                    <div className='text-xs text-white/60 truncate'>{sym.id}</div>
                  </div>
                )
              })}
            </div>
          </section>
        ))}
        {symbols.length === 0 ? <div className='text-sm text-white/60 p-2'>No symbols found.</div> : null}
      </div>

      {isCreateOpen ? <CustomComponentDialog onClose={() => setIsCreateOpen(false)} /> : null}
    </aside>
  )
}

