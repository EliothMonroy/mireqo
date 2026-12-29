import { boundaries } from './area-boundaries.json';
import { findArea, formatDistance } from './area-finder';

const all = Object.keys(boundaries);
const at = (latitude: number, longitude: number, accuracy = 20) => ({
  latitude,
  longitude,
  accuracy,
});

test.each([
  ['Coacalco, main square', 19.6325, -99.0934, 'coacalco'],
  ['Tultitlán, main square', 19.6451, -99.1693, 'tultitlan'],
  [
    'Tultitlán, its separate part in the northeast',
    19.672,
    -99.09,
    'tultitlan',
  ],
  ['the Zócalo', 19.4326, -99.1332, 'mexico-city'],
  // Nearer to the center of Coacalco than to that of its own city.
  ['Cuautepec, the north of Mexico City', 19.545, -99.137, 'mexico-city'],
  ['Milpa Alta, its south', 19.1925, -99.0232, 'mexico-city'],
  // Near borders, with coordinates from OpenStreetMap.
  ['Villa de las Flores', 19.6438, -99.095, 'coacalco'],
  ['San Pablo de las Salinas', 19.6709, -99.0858, 'tultitlan'],
  ['San Mateo Cuautepec', 19.6148, -99.1291, 'tultitlan'],
  ['El Rosario station', 19.5042, -99.2008, 'mexico-city'],
])('%s is inside its area', (_, latitude, longitude, areaId) => {
  expect(findArea(at(latitude, longitude), all)).toEqual({
    areaId,
    kilometers: 0,
  });
});
test.each([
  // Distances to the nearest border, measured on INEGI's full boundaries.
  ['Tlalnepantla, main square', 19.5405, -99.195, 'mexico-city', 2, 2.5],
  ['Toluca', 19.2925, -99.6569, 'mexico-city', 30, 31.5],
  ['Monterrey', 25.6714, -100.3095, 'tultitlan', 676, 677.5],
  ['Madrid', 40.4168, -3.7038, 'tultitlan', 9000, 9080],
])('%s is outside', (_, latitude, longitude, areaId, least, most) => {
  const found = findArea(at(latitude, longitude), all)!;
  expect(found.areaId).toBe(areaId);
  expect(found.kilometers).toBeGreaterThan(least);
  expect(found.kilometers).toBeLessThan(most);
});
test('a place outside by less than its own accuracy counts as inside', () => {
  // About 2 km from the city.
  const [latitude, longitude] = [19.5405, -99.195];
  expect(findArea(at(latitude, longitude, 3000), all)!.kilometers).toBe(0);
  // iPhones give -1 when they do not know it.
  for (const accuracy of [null, 0, -1, NaN])
    expect(
      findArea({ latitude, longitude, accuracy }, all)!.kilometers,
    ).toBeGreaterThan(2);
});
test('only areas that are offered are found', () => {
  expect(findArea(at(19.6325, -99.0934), ['tultitlan'])).toMatchObject({
    areaId: 'tultitlan',
    kilometers: expect.any(Number),
  });
  expect(findArea(at(19.6325, -99.0934), ['elsewhere'])).toBeNull();
  expect(findArea(at(19.6325, -99.0934), [])).toBeNull();
});
test('distances are rounded', () => {
  expect(formatDistance(0.4)).toBe('less than 1 km away');
  expect(formatDistance(5.6)).toBe('about 6 km away');
  expect(formatDistance(9043)).toBe('about 9,040 km away');
});
