import { type Nature, natures } from './model.ts'

// The natures of an attack are one number with a bit for each, for the solver compares them on
// every hit.
export const PHYSICAL = 1
export const MAGIC = 2
export const MIND = 4
export const bitOf: Record<Nature, number> = { physical: PHYSICAL, magic: MAGIC, mind: MIND }

export const bitsOf = (list: readonly Nature[] = []) =>
  list.reduce((bits, nature) => bits | bitOf[nature], 0)
export const naturesIn = (bits: number) => natures.filter((nature) => bits & bitOf[nature])
export const countOf = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1)
