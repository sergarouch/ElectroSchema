import type { CustomSymbol } from '@/models/types'
import { predefinedSymbols } from './predefinedSymbols'

const builtinById: Record<string, CustomSymbol> = Object.fromEntries(predefinedSymbols.map(s => [s.id, s]))

export function getBuiltinSymbol(symbolId: string) {
  return builtinById[symbolId]
}

export function listBuiltinSymbols() {
  return predefinedSymbols.slice()
}

