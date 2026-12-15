import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Deterministic gradient "cover art" generated from a string seed. */
const COVER_PALETTES: [string, string, string][] = [
  ['#1DB954', '#0b3d2c', '#7bf1a8'],
  ['#8b5cf6', '#2e1065', '#c4b5fd'],
  ['#f97316', '#7c2d12', '#fdba74'],
  ['#ec4899', '#500724', '#f9a8d4'],
  ['#06b6d4', '#083344', '#67e8f9'],
  ['#eab308', '#422006', '#fde047'],
  ['#3b82f6', '#172554', '#93c5fd'],
  ['#f43f5e', '#4c0519', '#fda4af'],
  ['#10b981', '#022c22', '#6ee7b7'],
  ['#a855f7', '#3b0764', '#d8b4fe'],
  ['#ef4444', '#450a0a', '#fca5a5'],
  ['#14b8a6', '#042f2e', '#5eead4'],
]

function hash(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export interface CoverStyle {
  background: string
  accent: string
  initials: string
}

export function coverStyle(seed: string): CoverStyle {
  const h = hash(seed || 'unknown')
  const [c1, c2, accent] = COVER_PALETTES[h % COVER_PALETTES.length]
  const angle = 120 + (h % 120)
  const words = seed.trim().split(/\s+/).filter(Boolean)
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : seed.trim().slice(0, 2).toUpperCase() || '♪'
  return {
    background: `linear-gradient(${angle}deg, ${c1} 0%, ${c2} 100%)`,
    accent,
    initials,
  }
}
