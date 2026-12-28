import type { Catalog } from './catalog.ts';
import { CatalogError } from './catalog-model.ts';
import { describeError } from './error-log.ts';
import Fastify, {
  type FastifyError,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from 'fastify';
import swagger from '@fastify/swagger';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import {
  EventDetailsBatchQuerySchema,
  EventDetailsBatchResponseSchema,
  EventDetailsResponseSchema,
  EventIdParamsSchema,
  DiscoveryContextQuerySchema,
  DiscoveryContextResponseSchema,
  DiscoveryEventsQuerySchema,
  DiscoveryEventsResponseSchema,
  SearchEventsQuerySchema,
  SearchEventsResponseSchema,
  AreasResponseSchema,
  HealthSchema,
  ErrorSchema,
} from '@mireqo/contracts';
function refuse(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const status = error.validation ? 400 : (error.statusCode ?? 500);
  if (status >= 400 && status < 500) {
    request.log.warn({ code: 'INVALID_REQUEST' }, 'Request failed');
    return reply.code(status).send({
      error: { code: 'INVALID_REQUEST', message: 'Invalid request' },
    });
  }
  request.log.error(
    { code: 'INTERNAL_ERROR', error: describeError(error) },
    'Request failed',
  );
  return reply.code(500).send({
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
  });
}
export async function createApp(
  checkReady: () => Promise<void>,
  logging: FastifyServerOptions['logger'] = false,
  catalog?: Catalog,
) {
  const app = Fastify({
    logger: logging,
    routerOptions: { maxParamLength: 2048 },
    ajv: { customOptions: { removeAdditional: false } },
    disableRequestLogging: true,
    // For a path that Fastify refuses before it looks for a route.
    frameworkErrors: refuse,
  }).withTypeProvider<TypeBoxTypeProvider>();
  await app.register(swagger, {
    openapi: { info: { title: 'Mireqo API', version: '1.0.0' } },
  });
  app.setErrorHandler<FastifyError>(refuse);
  app.setNotFoundHandler((_request, reply) =>
    reply
      .code(404)
      .send({ error: { code: 'NOT_FOUND', message: 'Route not found' } }),
  );
  app.get(
    '/v1/health',
    { schema: { response: { 200: HealthSchema } } },
    async () => ({ status: 'ok' as const }),
  );
  app.get(
    '/v1/ready',
    { schema: { response: { 200: HealthSchema, 503: ErrorSchema } } },
    async (request, reply) => {
      try {
        await checkReady();
        return { status: 'ok' as const };
      } catch (error) {
        request.log.error(
          { code: 'NOT_READY', error: describeError(error) },
          'Database is not ready',
        );
        return reply.code(503).send({
          error: { code: 'NOT_READY', message: 'Database is not ready' },
        });
      }
    },
  );
  // Runs one catalog call. Any failure but a refusal of the request is a 503.
  async function answer<Result>(
    reply: Pick<FastifyReply, 'log' | 'code'>,
    run: (from: Catalog) => Promise<Result>,
  ): Promise<Result> {
    try {
      if (!catalog) throw new Error('No catalog');
      return await run(catalog);
    } catch (error) {
      const problem =
        error instanceof CatalogError
          ? error
          : new CatalogError(
              503,
              'CATALOG_UNAVAILABLE',
              'Catalog is temporarily unavailable',
            );
      if (problem.statusCode === 503)
        reply.log.error(
          { code: problem.code, error: describeError(error) },
          'Catalog request failed',
        );
      return reply.code(problem.statusCode).send({
        error: { code: problem.code, message: problem.message },
      }) as never;
    }
  }
  app.get(
    '/v1/areas',
    {
      schema: {
        response: {
          200: AreasResponseSchema,
          503: ErrorSchema,
          500: ErrorSchema,
        },
      },
    },
    (_request, reply) => answer(reply, (catalog) => catalog.areas()),
  );
  app.get(
    '/v1/events/:eventId',
    {
      schema: {
        params: EventIdParamsSchema,
        response: {
          200: EventDetailsResponseSchema,
          400: ErrorSchema,
          404: ErrorSchema,
          503: ErrorSchema,
        },
      },
    },
    (request, reply) =>
      answer(reply, (catalog) => catalog.eventDetails(request.params.eventId)),
  );
  // Not under /v1/events/, where any name is a valid event ID.
  app.get(
    '/v1/event-details',
    {
      schema: {
        querystring: EventDetailsBatchQuerySchema,
        response: {
          200: EventDetailsBatchResponseSchema,
          400: ErrorSchema,
          503: ErrorSchema,
        },
      },
    },
    (request, reply) =>
      answer(reply, (catalog) =>
        catalog.eventDetailsBatch(request.query.id, (eventId, error) =>
          request.log.error(
            {
              code: 'INVALID_STORED_EVENT',
              eventId,
              error: describeError(error),
            },
            'Event left out of a batch',
          ),
        ),
      ),
  );
  app.get(
    '/v1/discovery/context',
    {
      schema: {
        querystring: DiscoveryContextQuerySchema,
        response: {
          200: DiscoveryContextResponseSchema,
          400: ErrorSchema,
          404: ErrorSchema,
          503: ErrorSchema,
        },
      },
    },
    (request, reply) =>
      answer(reply, (catalog) =>
        catalog.discoveryContext(request.query.areaId),
      ),
  );
  app.get(
    '/v1/discovery/events',
    {
      schema: {
        querystring: DiscoveryEventsQuerySchema,
        response: {
          200: DiscoveryEventsResponseSchema,
          400: ErrorSchema,
          404: ErrorSchema,
          503: ErrorSchema,
        },
      },
    },
    (request, reply) =>
      answer(reply, (catalog) => catalog.discoveryEvents(request.query)),
  );
  app.get(
    '/v1/search/events',
    {
      schema: {
        querystring: SearchEventsQuerySchema,
        response: {
          200: SearchEventsResponseSchema,
          400: ErrorSchema,
          404: ErrorSchema,
          503: ErrorSchema,
        },
      },
    },
    (request, reply) =>
      answer(reply, (catalog) => catalog.searchEvents(request.query)),
  );
  app.get('/v1/openapi.json', { schema: { hide: true } }, async () =>
    app.swagger(),
  );
  return app;
}
