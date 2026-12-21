// Each column is a week (Monday at the top). Keep spatial moves inside
// the chart, without wrapping through a blank square or the adjacent year.
export function getHeatmapDayIndex(index: number, weekday: number, dayCount: number, key: string): number | null {
  let target = index
  switch (key) {
    case 'ArrowLeft': target -= 7; break
    case 'ArrowRight': target += 7; break
    case 'ArrowUp': if (weekday > 0) target--; break
    case 'ArrowDown': if (weekday < 6) target++; break
    case 'Home': return 0
    case 'End': return dayCount - 1
    default: return null
  }
  return target >= 0 && target < dayCount ? target : index
}
