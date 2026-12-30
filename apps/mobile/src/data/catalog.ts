import { parseAreasResponse } from '@mireqo/contracts';
import { patientGet } from './patient-get';
import { t } from '../text';
const apiUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';
export class CatalogError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
async function readAnswer(response: Response): Promise<unknown> {
  if (!response.ok) {
    throw new CatalogError(
      response.status === 404
        ? 'NOT_FOUND'
        : response.status === 400
          ? 'INVALID_REQUEST'
          : 'UNAVAILABLE',
      response.status === 400
        ? t.problems.listOutdated
        : t.problems.unreachable,
    );
  }
  return await response.json();
}
/**
 * Only for GETs without side effects: a request may be sent twice. A caller that
 * ends the request itself after some time sets `ownLimit`: it is sent once and
 * has no other limit.
 */
export async function request(
  path: string,
  signal?: AbortSignal,
  ownLimit = false,
): Promise<unknown> {
  const url = `${apiUrl.replace(/\/$/, '')}${path}`;
  try {
    return ownLimit
      ? await readAnswer(await fetch(url, { signal }))
      : await patientGet(url, readAnswer, signal);
  } catch (error) {
    // Native transport/body-read exceptions can contain implementation details
    // and URLs. Keep cancellation and typed HTTP failures intact.
    if (error instanceof CatalogError || signal?.aborted) throw error;
    throw new CatalogError('UNAVAILABLE', t.problems.unreachable);
  }
}
export async function getAreas(signal?: AbortSignal) {
  return parseAreasResponse(await request('/v1/areas', signal));
}
