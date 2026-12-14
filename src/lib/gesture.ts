export interface Point {
  x: number;
  y: number;
}

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** 두 손가락 핀치: 손가락 사이 거리가 늘어난 비율만큼 확대하고 [min, max]로 제한 */
export function pinchScale(startScale: number, startDist: number, nowDist: number, min: number, max: number) {
  if (startDist <= 0) return startScale;
  return Math.min(max, Math.max(min, (startScale * nowDist) / startDist));
}
