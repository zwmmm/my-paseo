import { defineSettings, defineSubscription } from '@getpaseo/plugin';
import { z } from 'zod';
import { parseRegexList } from './regex';
export const DEFAULT_INSTRUCTIONS = '用简体中文生成一个简短的任务型标题（不超过 30 个字）：请求的操作 + 具体对象 + 关键标识符。直接输出标题文本，不要解释、引号或前后缀。';
export const terminalPaddingSchema = z.number().int().nonnegative();
export const terminalPaddingUpdates = defineSubscription({
  name: 'terminal.padding',
  input: z.object({}),
  event: terminalPaddingSchema,
});

export const titleStyleSettings = defineSettings({
  id: 'mypaseo', scope: 'host', version: 1,
  schema: z.object({
    quote: z.object({ enabled: z.boolean().default(true) }).default({ enabled: true }),
    terminalPadding: terminalPaddingSchema.default(0),
    titleStyle: z.object({
      enabled: z.boolean().default(true),
      instructions: z.string().trim().min(1).default(DEFAULT_INSTRUCTIONS),
      model: z.string().trim().default(''),
      excludeSessionRegex: z.string().refine(value => { try { parseRegexList(value); return true; } catch { return false; } }, 'Invalid regular expression').default(''),
      excludeMetadataRegex: z.string().refine(value => { try { parseRegexList(value); return true; } catch { return false; } }, 'Invalid regular expression').default(''),
    }).default({ enabled: true, instructions: DEFAULT_INSTRUCTIONS, model: '', excludeSessionRegex: '', excludeMetadataRegex: '' }),
  }),
});
export type TitleStyleSettings = z.output<typeof titleStyleSettings.schema>;
