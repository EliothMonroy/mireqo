import { boundaries } from './area-boundaries.json';
import { locale, t } from '../text';

/** Where the phone is, give or take `accuracy` meters. */
export interface Place {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}
export interface FoundArea {
  areaId: string;
  /** Zero inside the area. */
  kilometers: number;
}
// The boundaries are simplified: near a border they are off by up to 50 meters,
// and there can be a gap between two neighbors.
const boundaryMargin = 0.2;
const radians = Math.PI / 180;
const earthRadius = 6371;

function greatCircle(from: Place, latitude: number, longitude: number) {
  const half = (a: number, b: number) => Math.sin(((b - a) * radians) / 2) ** 2;
  return (
    2 *
    earthRadius *
    Math.asin(
      Math.sqrt(
        half(from.latitude, latitude) +
          Math.cos(from.latitude * radians) *
            Math.cos(latitude * radians) *
            half(from.longitude, longitude),
      ),
    )
  );
}
/** `ring` is longitude, latitude, longitude, latitude… and closes itself. */
function kilometersTo(ring: number[], place: Place): number {
  // Degrees of longitude are shorter than those of latitude away from the equator.
  const scale = Math.cos(ring[1]! * radians);
  const x = (index: number) => (ring[index]! - place.longitude) * scale;
  const y = (index: number) => ring[index + 1]! - place.latitude;
  let inside = false;
  let nearest = Infinity;
  for (
    let i = 0, previous = ring.length - 2;
    i < ring.length;
    previous = i, i += 2
  ) {
    const [ax, ay, bx, by] = [x(previous), y(previous), x(i), y(i)];
    const [dx, dy] = [bx - ax, by - ay];
    // A line from the place to the east crosses the boundary an odd number of
    // times when the place is inside.
    if (ay > 0 !== by > 0 && ax - (ay * dx) / dy > 0) inside = !inside;
    const along = Math.min(
      1,
      Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)),
    );
    const [px, py] = [ax + along * dx, ay + along * dy];
    nearest = Math.min(
      nearest,
      greatCircle(place, place.latitude + py, place.longitude + px / scale),
    );
  }
  return inside ? 0 : nearest;
}
/** The area at a place or, outside all of them, the one with the nearest border. */
export function findArea(place: Place, areaIds: string[]): FoundArea | null {
  let found: FoundArea | null = null;
  for (const [areaId, rings] of Object.entries(boundaries)) {
    if (!areaIds.includes(areaId)) continue;
    const kilometers = Math.min(
      ...rings.map((ring) => kilometersTo(ring, place)),
    );
    if (!found || kilometers < found.kilometers) found = { areaId, kilometers };
  }
  if (!found) return null;
  const margin = Math.max(boundaryMargin, (place.accuracy ?? 0) / 1000);
  return found.kilometers <= margin ? { ...found, kilometers: 0 } : found;
}
export function formatDistance(kilometers: number) {
  if (kilometers < 1) return t.location.lessThanOneKilometer;
  const rounded =
    kilometers < 100
      ? Math.round(kilometers)
      : Math.round(kilometers / 10) * 10;
  return t.location.kilometers(rounded.toLocaleString(locale));
}
