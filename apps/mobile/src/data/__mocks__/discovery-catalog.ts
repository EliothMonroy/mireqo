export const { discoveryKey } = jest.requireActual<
  typeof import('../discovery-catalog')
>('../discovery-catalog');
export const getDiscoveryContext = jest.fn();
export const getDiscoveryEvents = jest.fn();
