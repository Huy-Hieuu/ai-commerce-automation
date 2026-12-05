import { InvalidTransitionError } from '@aca/core';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { ApiDeps } from './deps.ts';
import { HttpError } from './http-errors.ts';
import { registerAnalyticsRoutes } from './routes/analytics.ts';
import { registerBatchRoutes } from './routes/batches.ts';
import { registerCatalogRoutes } from './routes/catalog.ts';
import { registerDeadLetterRoutes } from './routes/dead-letters.ts';
import { registerDemoRoutes } from './routes/demo.ts';
import { registerFileRoutes } from './routes/files.ts';
import { registerHealthRoutes } from './routes/health.ts';
import { registerItemRoutes } from './routes/items.ts';
import { registerMediaRoutes } from './routes/media.ts';
import { registerProductRoutes } from './routes/products.ts';

export async function buildServer(deps: ApiDeps) {
  const app = Fastify({
    logger: { level: deps.config.logLevel },
    bodyLimit: 25 * 1024 * 1024,
  }).withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(cors, { origin: true });
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'AI Commerce Content Engine API',
        version: '0.1.0',
        description:
          'Products in, reviewed short-form videos out. Mutating endpoints need `x-api-key` when the server sets API_KEY.',
      },
      components: { securitySchemes: { apiKey: { type: 'apiKey', in: 'header', name: 'x-api-key' } } },
      security: [{ apiKey: [] }],
    },
    transform: jsonSchemaTransform,
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  app.addHook('onRequest', async (request, reply) => {
    if (!deps.config.apiKey || ['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
    if (request.headers['x-api-key'] !== deps.config.apiKey) {
      await reply.code(401).send({ error: 'Missing or invalid x-api-key' });
    }
  });

  app.setErrorHandler((error, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply.code(400).send({ error: 'Invalid request', issues: error.validation });
    }
    if (error instanceof HttpError) return reply.code(error.statusCode).send({ error: error.message });
    if (error instanceof InvalidTransitionError) return reply.code(409).send({ error: error.message });
    const status = (error as { statusCode?: number }).statusCode;
    if (status && status < 500) return reply.code(status).send({ error: (error as Error).message });
    request.log.error(error);
    return reply.code(500).send({ error: 'Internal error' });
  });

  await app.register(
    async (api) => {
      const typed = api.withTypeProvider<ZodTypeProvider>();
      registerHealthRoutes(typed, deps);
      registerCatalogRoutes(typed, deps);
      registerProductRoutes(typed, deps);
      registerBatchRoutes(typed, deps);
      registerItemRoutes(typed, deps);
      registerMediaRoutes(typed, deps);
      registerFileRoutes(typed, deps);
      registerAnalyticsRoutes(typed, deps);
      registerDeadLetterRoutes(typed, deps);
      registerDemoRoutes(typed, deps);
    },
    { prefix: '/api' },
  );
  return app;
}
