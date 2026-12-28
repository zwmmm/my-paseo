import { defineRpc } from '@getpaseo/plugin';
import { z } from 'zod';

const id = z.string().uuid();
export const mediaOpen = defineRpc({
  name: 'media.open',
  input: z.object({
    workspaceId: z.string().min(1),
    path: z.string().min(1),
    start: z.number().finite().nonnegative(),
  }),
  output: z.object({ id, mime: z.string(), duration: z.number().positive(), offset: z.number().finite() }),
});
export const mediaRead = defineRpc({
  name: 'media.read',
  input: z.object({ id }),
  output: z.instanceof(Uint8Array),
});
export const mediaClose = defineRpc({ name: 'media.close', input: z.object({ id }), output: z.boolean() });
