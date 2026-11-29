import { useEffect, useState } from 'react';
import { useSettings, type PluginSurfaceProps } from '@getpaseo/plugin/client';
import { SettingsAction, SettingsCard, SettingsInput, SettingsRow, SettingsSection, SettingsSwitch, TextInput } from '@getpaseo/plugin/client/ui';
import { titleStyleSettings } from '../shared/settings';
import { parseRegex } from '../shared/regex';

export function SettingsScreen({ theme }: PluginSurfaceProps) {
  const settings = useSettings(titleStyleSettings);
  if (settings.status !== 'ready') return <SettingsSection title="My Paseo"><SettingsCard><SettingsAction label="设置" actionLabel="重试" onPress={settings.reload} /></SettingsCard></SettingsSection>;
  return <Editor settings={settings} theme={theme} />;
}
function Editor({ settings, theme }: { settings: Extract<ReturnType<typeof useSettings<typeof titleStyleSettings.schema>>, {status: 'ready'}>; theme: PluginSurfaceProps['theme'] }) {
  const [draft, setDraft] = useState(settings.values);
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
    <SettingsSection title="划词引用"><SettingsCard><SettingsSwitch label="启用划词引用" value={draft.quote.enabled} onValueChange={enabled => setDraft(current => ({...current, quote: {enabled}}))} /></SettingsCard></SettingsSection>
    <SettingsSection title="会话标题"><SettingsCard>
      <SettingsSwitch label="自动生成标题" value={draft.titleStyle.enabled} onValueChange={enabled => updateTitle({enabled})} />
      <SettingsRow label="标题提示词"><TextInput multiline value={draft.titleStyle.instructions} onChangeText={instructions => updateTitle({instructions})} style={{ color: theme.colors.foreground, backgroundColor: theme.colors.surface1, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 96 }} /></SettingsRow>
      <SettingsInput label="模型覆盖" hint="留空使用宿主元数据模型；格式：provider/model" initialValue={draft.titleStyle.model} onChangeText={model => updateTitle({model})} />
      <SettingsInput label="排除工作区 ID" hint="匹配的工作区跳过标题生成；支持正则及 /pattern/flags" error={invalid ? '正则表达式无效，尚未保存' : undefined} initialValue={draft.titleStyle.excludeWorkspaceRegex} onChangeText={excludeWorkspaceRegex => updateTitle({excludeWorkspaceRegex})} />
      {settings.saveError ? <SettingsRow label="设置" error="保存失败" /> : null}
    </SettingsCard></SettingsSection>
  </>;
}
