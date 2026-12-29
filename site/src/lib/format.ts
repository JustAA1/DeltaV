import type { Entity } from '../engine/scoring'

/** Shared drives in the 1950s left thirds and even sevenths of a point. */
export const points = (value: number) => String(Number(value.toFixed(2)))

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Team colors run from black to white; lift the dark ones so they read on the tower. */
export function legible(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  const rgb = [n >> 16, (n >> 8) & 255, n & 255]
  const luma = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255
  if (luma >= 0.28) return hex
  const lift = (0.28 - luma) / (1 - luma) + 0.06
  return `rgb(${rgb.map((c) => Math.round(c + (255 - c) * lift)).join(' ')})`
}

export const championLine = (e: Entity | undefined) =>
  e ? `${e.name}, ${points(e.points.at(-1) ?? 0)} points` : 'nobody'

/** Seasons as a grid with a row per decade, newest decade first. */
export const yearGrid = (years: number[]) =>
  [...years]
    .sort((a, b) => Math.floor(b / 10) - Math.floor(a / 10) || a - b)
    .map((y) => ({ value: y, label: String(y), column: (y % 10) + 1 }))
