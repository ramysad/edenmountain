export type MapPoint = { x: number; y: number };
export type MovingMapPoint = MapPoint & { dx: number; dy: number; scale: number };

export const POINTER_RADIUS = 120;

export function easeMapPoint(point: MovingMapPoint, pointer: MapPoint | null, elapsed: number, strength = 1): boolean {
  const x = pointer ? point.x - pointer.x : 0;
  const y = pointer ? point.y - pointer.y : 0;
  const distance = pointer ? Math.hypot(x, y) : POINTER_RADIUS;
  const proximity = Math.max(0, 1 - distance / POINTER_RADIUS);
  const influence = proximity * proximity * (3 - 2 * proximity) * strength;
  const targetX = distance > 0 ? x / distance * 16 * influence : 0;
  const targetY = distance > 0 ? y / distance * 16 * influence : 0;
  const targetScale = 1 + influence;
  const ease = 1 - Math.exp(-elapsed / (targetScale > point.scale ? 150 : 260));
  point.dx += (targetX - point.dx) * ease;
  point.dy += (targetY - point.dy) * ease;
  point.scale += (targetScale - point.scale) * ease;
  const moving = Math.abs(targetX - point.dx) > 0.03 || Math.abs(targetY - point.dy) > 0.03 || Math.abs(targetScale - point.scale) > 0.003;
  if (!moving) {
    point.dx = targetX;
    point.dy = targetY;
    point.scale = targetScale;
  }
  return moving;
}
