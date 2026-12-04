import { CHANNEL_KINDS, LICENCE_TYPES, licenceProblems } from '@aca/core';
import { schema } from '@aca/db';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { App } from '../app-type.ts';
import type { ApiDeps } from '../deps.ts';

const LicenceSchema = z.object({
  type: z.enum(LICENCE_TYPES),
  holder: z.string().min(1).max(120),
  reference: z.string().min(1).max(200),
  expiresAt: z.string().date().optional(),
  channels: z.array(z.union([z.enum(CHANNEL_KINDS), z.literal('*')])).min(1),
  commercialUse: z.boolean(),
});

const MIME = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'video/mp4': 'mp4',
} as const;

export function registerMediaRoutes(app: App, deps: ApiDeps) {
  app.get(
    '/media',
    { schema: { tags: ['media'], summary: 'Media library with licence status per channel' } },
    async () => {
      const rows = await deps.db
        .select({
          media: schema.mediaAssets,
          productTitle: schema.products.title,
          uses: sql<number>`(select count(*)::int from content_items i where i.media_ids ? ${schema.mediaAssets.id}::text)`,
        })
        .from(schema.mediaAssets)
        .leftJoin(schema.products, eq(schema.products.id, schema.mediaAssets.productId))
        .orderBy(asc(schema.mediaAssets.role), desc(schema.mediaAssets.createdAt));
      const now = new Date();
      return rows.map(({ media, productTitle, uses }) => ({
        ...media,
        productTitle,
        uses,
        licenceStatus: Object.fromEntries(
          CHANNEL_KINDS.map((channel) => [
            channel,
            licenceProblems(media.licence, channel, now).map((p) => p.message),
          ]),
        ),
      }));
    },
  );

  app.post(
    '/media',
    {
      schema: {
        tags: ['media'],
        summary: 'Add a file to the library. A licence record is mandatory.',
        body: z.object({
          title: z.string().min(1).max(160),
          kind: z.enum(['image', 'audio', 'video']),
          role: z.enum(['product', 'lifestyle', 'music', 'broll']),
          mime: z.enum(Object.keys(MIME) as [keyof typeof MIME, ...(keyof typeof MIME)[]]),
          productId: z.string().uuid().nullable().optional(),
          brandId: z.string().uuid().nullable().optional(),
          tags: z.array(z.string().max(40)).max(20).default([]),
          dataBase64: z.string().min(1),
          licence: LicenceSchema,
        }),
      },
    },
    async (request, reply) => {
      const { dataBase64, mime, ...rest } = request.body;
      const id = crypto.randomUUID();
      const key = `library/uploads/${id}.${MIME[mime]}`;
      const bytes = await deps.storage.put(key, Buffer.from(dataBase64, 'base64'), mime);
      const [asset] = await deps.db
        .insert(schema.mediaAssets)
        .values({
          id,
          ...rest,
          mime,
          storageKey: key,
          bytes,
          productId: rest.productId ?? null,
          brandId: rest.brandId ?? null,
        })
        .returning();
      return reply.code(201).send(asset);
    },
  );
}
