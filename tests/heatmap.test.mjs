import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/heatmap.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
})
const { getHeatmapDayIndex: move } = await import('data:text/javascript,' + encodeURIComponent(outputText))

test('heatmap arrows follow the week columns and do not wrap at the top or bottom', () => {
  assert.equal(move(9, 2, 365, 'ArrowLeft'), 2)
  assert.equal(move(9, 2, 365, 'ArrowRight'), 16)
  assert.equal(move(9, 2, 365, 'ArrowUp'), 8)
  assert.equal(move(9, 2, 365, 'ArrowDown'), 10)
  assert.equal(move(7, 0, 365, 'ArrowUp'), 7)
  assert.equal(move(13, 6, 365, 'ArrowDown'), 13)
})

test('heatmap ignores blank dates and keeps Tab and activation keys native', () => {
  assert.equal(move(0, 2, 365, 'ArrowLeft'), 0)
  assert.equal(move(0, 2, 365, 'ArrowUp'), 0)
  assert.equal(move(364, 2, 365, 'ArrowRight'), 364)
  assert.equal(move(364, 2, 365, 'ArrowDown'), 364)
  for (const key of ['Tab', 'Enter', ' ', 'Escape']) assert.equal(move(0, 2, 365, key), null)
  assert.equal(move(100, 3, 365, 'Home'), 0)
  assert.equal(move(100, 3, 365, 'End'), 364)
  assert.equal(move(100, 3, 366, 'End'), 365)
})

test('every date is reachable by arrows in common and leap years starting on any weekday', () => {
  for (const dayCount of [365, 366]) {
    for (let firstWeekday = 0; firstWeekday < 7; firstWeekday++) {
      const visited = new Set([0])
      for (const index of visited) {
        for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
          visited.add(move(index, (firstWeekday + index) % 7, dayCount, key))
        }
      }
      assert.equal(visited.size, dayCount)
    }
  }
})
