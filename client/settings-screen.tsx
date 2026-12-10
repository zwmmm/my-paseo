import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSettings, useTranslation, type PluginSurfaceProps } from '@getpaseo/plugin/client';
import { SettingsAction, SettingsCard, SettingsInput, SettingsRow, SettingsSection, SettingsSwitch, TextInput } from '@getpaseo/plugin/client/ui';
import { titleStyleSettings } from '../shared/settings';
import { parseRegexList } from '../shared/regex';
import { messages } from './i18n';
import { parseTerminalPadding, settingsToSave } from './settings-save';
import { isPaseoDesktop } from './web';

export function SettingsScreen({ theme }: PluginSurfaceProps) {
  const settings = useSettings(titleStyleSettings);
  const { t } = useTranslation(messages);
  if (settings.status !== 'ready') return <SettingsSection title="My Paseo"><SettingsCard><SettingsAction label={t('settings')} actionLabel={t('retry')} onPress={settings.reload} /></SettingsCard></SettingsSection>;
  return <Editor settings={settings} theme={theme} />;
}
function Editor({ settings, theme }: { settings: Extract<ReturnType<typeof useSettings<typeof titleStyleSettings.schema>>, {status: 'ready'}>; theme: PluginSurfaceProps['theme'] }) {
  const { t } = useTranslation(messages);
  const [draft, setDraft] = useState(settings.values);
  const [paddingText, setPaddingText] = useState<string>();
  const [tab, setTab] = useState<'quoteSection' | 'titleSection' | 'terminalSection'>('quoteSection');
  const invalidRegex = (value: string) => { try { parseRegexList(value); return false; } catch { return true; } };
  const invalidPadding = paddingText !== undefined && parseTerminalPadding(paddingText) === undefined;
  const valuesToSave = settingsToSave({ ...draft, terminalPadding: paddingText }, settings.values);
  const dirty = JSON.stringify(valuesToSave) !== JSON.stringify(settings.values);
  useEffect(() => {
    if (!dirty || settings.saving || settings.saveError) return;
    const id = setTimeout(async () => {
      if (await settings.save(valuesToSave, settings.revision) && !invalidPadding) {
        setPaddingText(current => current === paddingText ? undefined : current);
      }
    }, 600);
    return () => clearTimeout(id);
  }, [dirty, settings, draft, paddingText]);
  const updateTitle = (patch: Partial<typeof draft.titleStyle>) => setDraft(current => ({ ...current, titleStyle: { ...current.titleStyle, ...patch } }));
  return <>
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: theme.colors.border, marginBottom: 16 }}>
      {(['quoteSection', 'titleSection', 'terminalSection'] as const).filter(item => item !== 'terminalSection' || isPaseoDesktop()).map(item => (
        <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: tab === item }} onPress={() => setTab(item)} style={{ paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 2, borderBottomColor: tab === item ? theme.colors.accent : 'transparent' }}>
          <Text style={{ color: tab === item ? theme.colors.foreground : theme.colors.foregroundMuted, fontWeight: tab === item ? '600' : '400' }}>{t(item)}</Text>
        </Pressable>
      ))}
    </View>
    {tab === 'quoteSection' && <SettingsSection title={t('quoteSection')}><SettingsCard><SettingsSwitch label={t('quoteEnabled')} value={draft.quote.enabled} onValueChange={enabled => setDraft(current => ({...current, quote: {enabled}}))} /></SettingsCard></SettingsSection>}
    {tab === 'titleSection' && <SettingsSection title={t('titleSection')}><SettingsCard>
      <SettingsSwitch label={t('titleEnabled')} value={draft.titleStyle.enabled} onValueChange={enabled => updateTitle({enabled})} />
      <SettingsRow label={t('prompt')}><TextInput multiline value={draft.titleStyle.instructions} onChangeText={instructions => updateTitle({instructions})} style={{ color: theme.colors.foreground, backgroundColor: theme.colors.surface1, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 96 }} /></SettingsRow>
      <SettingsInput label={t('model')} hint={t('modelHint')} initialValue={draft.titleStyle.model} onChangeText={model => updateTitle({model})} />
      <SettingsRow label={t('excludeSession')} hint={t('excludeSessionHint')} error={invalidRegex(draft.titleStyle.excludeSessionRegex) ? t('invalidRegex') : undefined}>
        <TextInput multiline value={draft.titleStyle.excludeSessionRegex} onChangeText={excludeSessionRegex => updateTitle({excludeSessionRegex})} style={{ color: theme.colors.foreground, backgroundColor: theme.colors.surface1, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 80, textAlignVertical: 'top' }} />
      </SettingsRow>
      <SettingsRow label={t('excludeMetadata')} hint={t('excludeMetadataHint')} error={invalidRegex(draft.titleStyle.excludeMetadataRegex) ? t('invalidRegex') : undefined}>
        <TextInput multiline value={draft.titleStyle.excludeMetadataRegex} onChangeText={excludeMetadataRegex => updateTitle({excludeMetadataRegex})} style={{ color: theme.colors.foreground, backgroundColor: theme.colors.surface1, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 80, textAlignVertical: 'top' }} />
      </SettingsRow>
    </SettingsCard></SettingsSection>}
    {tab === 'terminalSection' && <SettingsSection title={t('terminalSection')}><SettingsCard>
      <SettingsRow label={t('terminalPadding')} hint={t('terminalPaddingHint')} error={invalidPadding ? t('invalidTerminalPadding') : undefined}>
        <TextInput accessibilityLabel={t('terminalPadding')} inputMode="numeric" value={paddingText ?? String(settings.values.terminalPadding)}
          onChangeText={text => setPaddingText(!settings.saving && parseTerminalPadding(text) === settings.values.terminalPadding ? undefined : text)}
          style={{ color: theme.colors.foreground, backgroundColor: theme.colors.surface1, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 8, padding: 10 }} />
      </SettingsRow>
    </SettingsCard></SettingsSection>}
    {settings.saveError ? <SettingsCard><SettingsRow label={t('settings')} error={t('saveFailed')} /></SettingsCard> : null}
  </>;
}
