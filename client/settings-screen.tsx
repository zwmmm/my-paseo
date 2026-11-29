import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSettings, useTranslation, type PluginSurfaceProps } from '@getpaseo/plugin/client';
import { SettingsAction, SettingsCard, SettingsInput, SettingsRow, SettingsSection, SettingsSwitch, TextInput } from '@getpaseo/plugin/client/ui';
import { titleStyleSettings } from '../shared/settings';
import { parseRegex } from '../shared/regex';
import { messages } from './i18n';

export function SettingsScreen({ theme }: PluginSurfaceProps) {
  const settings = useSettings(titleStyleSettings);
  const { t } = useTranslation(messages);
  if (settings.status !== 'ready') return <SettingsSection title="My Paseo"><SettingsCard><SettingsAction label={t('settings')} actionLabel={t('retry')} onPress={settings.reload} /></SettingsCard></SettingsSection>;
  return <Editor settings={settings} theme={theme} />;
}
function Editor({ settings, theme }: { settings: Extract<ReturnType<typeof useSettings<typeof titleStyleSettings.schema>>, {status: 'ready'}>; theme: PluginSurfaceProps['theme'] }) {
  const { t } = useTranslation(messages);
  const [draft, setDraft] = useState(settings.values);
  const [tab, setTab] = useState<'quote' | 'title'>('quote');
  let invalid = false;
  try { parseRegex(draft.titleStyle.excludeWorkspaceRegex); } catch { invalid = true; }
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings.values);
  useEffect(() => {
    if (!dirty || invalid || !draft.titleStyle.instructions.trim() || settings.saving || settings.saveError) return;
    const id = setTimeout(() => { void settings.save(draft, settings.revision); }, 600);
    return () => clearTimeout(id);
  }, [draft, dirty, invalid, settings]);
  const updateTitle = (patch: Partial<typeof draft.titleStyle>) => setDraft(current => ({ ...current, titleStyle: { ...current.titleStyle, ...patch } }));
  return <>
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: theme.colors.border, marginBottom: 16 }}>
      {(['quote', 'title'] as const).map(item => (
        <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: tab === item }} onPress={() => setTab(item)} style={{ paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 2, borderBottomColor: tab === item ? theme.colors.accent : 'transparent' }}>
          <Text style={{ color: tab === item ? theme.colors.foreground : theme.colors.foregroundMuted, fontWeight: tab === item ? '600' : '400' }}>{t(item === 'quote' ? 'quoteSection' : 'titleSection')}</Text>
        </Pressable>
      ))}
    </View>
    {tab === 'quote' ? <SettingsSection title={t('quoteSection')}><SettingsCard><SettingsSwitch label={t('quoteEnabled')} value={draft.quote.enabled} onValueChange={enabled => setDraft(current => ({...current, quote: {enabled}}))} /></SettingsCard></SettingsSection> : <SettingsSection title={t('titleSection')}><SettingsCard>
      <SettingsSwitch label={t('titleEnabled')} value={draft.titleStyle.enabled} onValueChange={enabled => updateTitle({enabled})} />
      <SettingsRow label={t('prompt')}><TextInput multiline value={draft.titleStyle.instructions} onChangeText={instructions => updateTitle({instructions})} style={{ color: theme.colors.foreground, backgroundColor: theme.colors.surface1, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 96 }} /></SettingsRow>
      <SettingsInput label={t('model')} hint={t('modelHint')} initialValue={draft.titleStyle.model} onChangeText={model => updateTitle({model})} />
      <SettingsInput label={t('exclude')} hint={t('excludeHint')} error={invalid ? t('invalidRegex') : undefined} initialValue={draft.titleStyle.excludeWorkspaceRegex} onChangeText={excludeWorkspaceRegex => updateTitle({excludeWorkspaceRegex})} />
    </SettingsCard></SettingsSection>}
    {settings.saveError ? <SettingsCard><SettingsRow label={t('settings')} error={t('saveFailed')} /></SettingsCard> : null}
  </>;
}
