import type { TitleStyleSettings } from '../shared/settings';
import { parseRegexList } from '../shared/regex';

export function settingsToSave(draft: TitleStyleSettings, saved: TitleStyleSettings): TitleStyleSettings {
  try {
    parseRegexList(draft.titleStyle.excludeSessionRegex);
    parseRegexList(draft.titleStyle.excludeMetadataRegex);
    if (draft.titleStyle.instructions.trim()) return draft;
  } catch {}
  return { ...draft, titleStyle: saved.titleStyle };
}
