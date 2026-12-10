import { terminalPaddingSchema, type TitleStyleSettings } from '../shared/settings';
import { parseRegexList } from '../shared/regex';

type SettingsDraft = Omit<TitleStyleSettings, 'terminalPadding'> & { terminalPadding?: string };

export function parseTerminalPadding(text: string | undefined): number | undefined {
  const value = text?.trim() ?? '';
  if (!/^\d+$/.test(value)) return undefined;
  return terminalPaddingSchema.safeParse(Number(value)).data;
}

export function settingsToSave(draft: SettingsDraft, saved: TitleStyleSettings): TitleStyleSettings {
  const values = { ...saved, ...draft, terminalPadding: parseTerminalPadding(draft.terminalPadding) ?? saved.terminalPadding };
  try {
    parseRegexList(draft.titleStyle.excludeSessionRegex);
    parseRegexList(draft.titleStyle.excludeMetadataRegex);
    if (draft.titleStyle.instructions.trim()) return values;
  } catch {}
  return { ...values, titleStyle: saved.titleStyle };
}
