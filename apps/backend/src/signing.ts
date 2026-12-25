import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { CatalogError } from './catalog-model.ts';

export const invalidContext = () =>
  new CatalogError(
    400,
    'INVALID_REQUEST',
    'Invalid or outdated discovery context; refresh the catalog',
  );
export type Signer = ReturnType<typeof createSigner>;
// Opaque signed tokens for browsing contexts and cursors. Each signer has its own
// secret, so a restart deliberately expires existing tokens.
export function createSigner() {
  const secret = randomBytes(32);
  function sign(data: unknown): string {
    const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
    return `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
  }
  function read(token: string): Record<string, unknown> {
    try {
      const [payload, signature, ...rest] = token.split('.');
      if (
        !payload ||
        !signature ||
        rest.length ||
        !/^[A-Za-z0-9_-]+$/.test(payload)
      )
        throw invalidContext();
      const expected = createHmac('sha256', secret).update(payload).digest();
      const actual = Buffer.from(signature, 'base64url');
      if (
        expected.length !== actual.length ||
        !timingSafeEqual(expected, actual)
      )
        throw invalidContext();
      const result: unknown = JSON.parse(
        Buffer.from(payload, 'base64url').toString('utf8'),
      );
      if (!result || typeof result !== 'object' || Array.isArray(result))
        throw invalidContext();
      return result as Record<string, unknown>;
    } catch {
      throw invalidContext();
    }
  }
  return { sign, read };
}
