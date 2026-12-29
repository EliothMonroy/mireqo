// Writes apps/mobile/src/domain/area-boundaries.json from INEGI's official
// boundaries. Run it again to add an area or to take a newer edition:
//   mise exec -- node scripts/area-boundaries.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

// Mireqo's area IDs, with INEGI's keys: a state (mgee) or a municipality (mgem).
const areas = {
  coacalco: 'mgem/15/020',
  tultitlan: 'mgem/15/109',
  'mexico-city': 'mgee/09',
};
// No point of an official boundary is further than this from the kept line.
const toleranceMeters = 50;
const target = fileURLToPath(
  new URL('../apps/mobile/src/domain/area-boundaries.json', import.meta.url),
);

const metersPerDegree = 111_195;
function offset([lon, lat], [fromLon, fromLat]) {
  return [
    (lon - fromLon) * metersPerDegree * Math.cos((fromLat * Math.PI) / 180),
    (lat - fromLat) * metersPerDegree,
  ];
}
function distanceToSegment(point, a, b) {
  const [ax, ay] = offset(a, point);
  const [bx, by] = offset(b, point);
  const [dx, dy] = [bx - ax, by - ay];
  const length = dx * dx + dy * dy;
  const t = length
    ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / length))
    : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}
// Douglas-Peucker: leaves out points that hardly change the line.
function simplify(line) {
  const first = line[0];
  const last = line.at(-1);
  let furthest = 0;
  let index = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const distance = distanceToSegment(line[i], first, last);
    if (distance > furthest) [furthest, index] = [distance, i];
  }
  if (furthest <= toleranceMeters) return [first, last];
  return [
    ...simplify(line.slice(0, index + 1)).slice(0, -1),
    ...simplify(line.slice(index)),
  ];
}
// Four decimals are about 10 meters. The last point, equal to the first, is left out.
const rounded = (ring) =>
  simplify(ring)
    .slice(0, -1)
    .flatMap((point) => point.map((degrees) => Number(degrees.toFixed(4))));

const boundaries = {};
const sources = new Set();
for (const [id, key] of Object.entries(areas)) {
  const url = `https://gaia.inegi.org.mx/wscatgeo/v2/geo/${key}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const { features, metadatos } = await response.json();
  const { properties, geometry } = features[0];
  if (features.length !== 1 || geometry.type !== 'MultiPolygon')
    throw new Error(`${url} did not answer with one area`);
  if (geometry.coordinates.some((rings) => rings.length > 1))
    throw new Error(`${id} has a hole, which area-finder.ts does not know`);
  sources.add(metadatos.Fuente_informacion_vectorial);
  boundaries[id] = geometry.coordinates.map(([ring]) => rounded(ring));
  console.log(
    `${id}: ${properties.nomgeo}, ${geometry.coordinates.flat(2).length} points, ${boundaries[id].flat().length / 2} kept`,
  );
}
if (sources.size !== 1) throw new Error('The areas come from two editions');
const [source] = sources;
const text = await format(JSON.stringify({ source, boundaries }), {
  ...(await resolveConfig(target)),
  filepath: target,
});
writeFileSync(target, text);
console.log(`${source}, ${text.length} bytes`);
