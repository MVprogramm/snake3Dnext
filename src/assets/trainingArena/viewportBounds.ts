type Point = { x: number; y: number }

// Only the enclosure's horizontal/vertical extents constrain the image crop.
// Slanted sides and cut corners intentionally do not add any extra limits.
export function clampViewportCentre(target: Point, outline: Point[], width: number, height: number): Point {
  const clampAxis = (axis: 'x' | 'y', size: number) => {
    const values = outline.map(point => point[axis])
    const minimum = Math.min(...values), maximum = Math.max(...values)
    if (maximum - minimum <= size) return (minimum + maximum) / 2
    return Math.max(minimum + size / 2, Math.min(maximum - size / 2, target[axis]))
  }
  return { x: clampAxis('x', width), y: clampAxis('y', height) }
}
