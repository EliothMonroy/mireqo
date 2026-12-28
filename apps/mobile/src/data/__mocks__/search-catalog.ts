export const { sameCriteria, searchIdentity, searchKey } =
  jest.requireActual<typeof import('../search-catalog')>('../search-catalog');
export const getSearchEvents = jest.fn();
