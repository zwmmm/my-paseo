import { defineRpc, PluginAttachmentSearchPayloadSchema } from '@getpaseo/plugin';
import { z } from 'zod';
export const quoteSearch = defineRpc({ name: 'quote.search', input: z.object({ query: z.string() }), output: PluginAttachmentSearchPayloadSchema });
