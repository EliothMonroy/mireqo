export const { CatalogError, request } =
  jest.requireActual<typeof import('../catalog')>('../catalog');
export const getAreas = jest.fn();
