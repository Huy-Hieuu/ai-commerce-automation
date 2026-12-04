import { z } from 'zod';
import type { App } from '../app-type.ts';
import type { ApiDeps } from '../deps.ts';
import { HttpError, notFound } from '../http-errors.ts';

const ALLOWED_PREFIXES = ['items/', 'library/', 'exports/'];

/** Streams stored files to the console. Honours Range so the video player can seek. */
export function registerFileRoutes(app: App, deps: ApiDeps) {
  app.get(
    '/files/*',
    {
      schema: {
        tags: ['media'],
        summary: 'Stream a stored file (videos, thumbnails, captions, library media)',
        params: z.object({ '*': z.string() }),
      },
    },
    async (request, reply) => {
      const key = request.params['*'];
      if (!ALLOWED_PREFIXES.some((prefix) => key.startsWith(prefix)) || key.includes('..')) {
        throw new HttpError(403, 'Path not allowed');
      }
      const range = request.headers.range;
      const object = await deps.storage.stream(key, range);
      if (!object) throw notFound('File');
      reply
        .header('content-type', object.contentType)
        .header('content-length', object.contentLength)
        .header('accept-ranges', 'bytes')
        .header('cache-control', 'private, max-age=300');
      if (range && object.contentRange) reply.code(206).header('content-range', object.contentRange);
      return reply.send(object.body);
    },
  );
}
