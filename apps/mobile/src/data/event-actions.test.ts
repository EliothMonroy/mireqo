import { Linking, Share } from 'react-native';
import {
  safeHttps,
  shareEvent,
  openExternal,
  locationUrl,
} from './event-actions';
import { detailsOf, savedEvent } from '../test/discovery-fixtures';
const s = savedEvent();
test('external boundaries reject unsafe schemes and credentials', async () => {
  for (const url of [
    'javascript:alert(1)',
    'file:///tmp/x',
    'http://example.org',
    'https://user:pass@example.org',
  ])
    expect(safeHttps(url)).toBeNull();
  expect(safeHttps('https://example.org/')).toBe('https://example.org/');
  await expect(openExternal('javascript:x')).rejects.toThrow();
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  await openExternal('https://example.org/');
  expect(open).toHaveBeenCalledWith('https://example.org/');
  open.mockRestore();
});
test('native share identifies demo with schedule; venue requires complete information', async () => {
  expect(locationUrl(s)).toBeNull();
  expect(
    locationUrl({
      ...s,
      event: { ...s.event, venue: 'Place' },
      details: detailsOf(s, { address: 'Street 1' }).details,
    }),
  ).toContain('Place%2C%20Street%201');
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: Share.dismissedAction });
  await shareEvent(s);
  expect(share).toHaveBeenCalledWith({
    message: `one
Date to be announced
coacalco
Mireqo demo event — imagined, not a real listing.`,
  });
  share.mockRestore();
});
