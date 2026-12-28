export const { CatalogError, getEvents, request } =
  jest.requireActual<typeof import('../catalog')>('../catalog');
export const getAreas = jest.fn();
