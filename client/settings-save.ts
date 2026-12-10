import { terminalPaddingSchema, type TitleStyleSettings } from '../shared/settings';
import { parseRegexList } from '../shared/regex';

export type SettingsDraft = {
  quote?: TitleStyleSettings['quote'];
  titleStyle?: Partial<TitleStyleSettings['titleStyle']>;
  terminalPadding?: string;
  desktop?: Partial<TitleStyleSettings['desktop']>;
};

export function parseTerminalPadding(text: string | undefined): number | undefined {
  const value = text?.trim() ?? '';
  if (!/^\d+$/.test(value)) return undefined;
  return terminalPaddingSchema.safeParse(Number(value)).data;
}

export function validTitleFields(title: TitleStyleSettings['titleStyle']): boolean {
  try {
    parseRegexList(title.excludeSessionRegex);
    parseRegexList(title.excludeMetadataRegex);
    return Boolean(title.instructions.trim());
  } catch {
    return false;
  }
}

export function settingsToSave(draft: SettingsDraft, saved: TitleStyleSettings): TitleStyleSettings {
  const title = { ...saved.titleStyle, ...draft.titleStyle };
  const values = {
    ...saved,
    quote: draft.quote ?? saved.quote,
    titleStyle: validTitleFields(title) ? title : { ...saved.titleStyle, enabled: title.enabled },
    terminalPadding: parseTerminalPadding(draft.terminalPadding) ?? saved.terminalPadding,
    desktop: { ...saved.desktop, ...draft.desktop },
  };
  return values;
}
