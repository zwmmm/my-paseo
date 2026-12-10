import { defineTranslations } from '@getpaseo/plugin/client';
export const messages = defineTranslations({ resources: {
  en: {
    quote: 'Quote', separate: 'Quote passages separately', searchQuotes: 'Search quotes',
    settings: 'Settings', retry: 'Retry', quoteEnabled: 'Enable quote selection',
    titleSection: 'Session title', titleEnabled: 'Generate titles automatically', prompt: 'Title prompt',
    model: 'Model override', modelHint: 'Leave empty to use the host metadata model; format: provider/model',
    excludeSession: 'Exclude session IDs', excludeSessionHint: 'One regex per line; matches the session ID', excludeMetadata: 'Exclude metadata keys', excludeMetadataHint: 'One regex per line; matches metadata key names',
    invalidRegex: 'Invalid regular expression; changes have not been saved', saveFailed: 'Could not save settings',
    features: 'Features', terminalPaddingEnabled: 'Enable terminal padding',
    compactSidebarEnabled: 'Compact left sidebar', explorerExpansionEnabled: 'Expand window for the right sidebar',
    terminalSection: 'Terminal', terminalPadding: 'Terminal padding (px)',
    terminalPaddingHint: 'Applies to all four sides of the desktop terminal. Use 0 for no padding.',
    invalidTerminalPadding: 'Enter a non-negative whole number.',
  },
  'zh-CN': {
    quote: '引用', separate: '请分段引用', searchQuotes: '搜索引用',
    settings: '设置', retry: '重试', quoteEnabled: '启用划词引用',
    titleSection: '会话标题', titleEnabled: '自动生成标题', prompt: '标题提示词',
    model: '模型覆盖', modelHint: '留空使用宿主元数据模型；格式：provider/model',
    excludeSession: '排除会话 ID', excludeSessionHint: '每行一条正则，匹配会话 ID', excludeMetadata: '排除元数据键', excludeMetadataHint: '每行一条正则，匹配元数据键名',
    invalidRegex: '正则表达式无效，尚未保存', saveFailed: '保存失败',
    features: '功能', terminalPaddingEnabled: '启用终端内边距',
    compactSidebarEnabled: '紧凑左侧栏', explorerExpansionEnabled: '打开右侧栏时向右扩展窗口',
    terminalSection: '终端', terminalPadding: '终端内边距（px）',
    terminalPaddingHint: '应用于桌面终端的四边，填入 0 取消留白。',
    invalidTerminalPadding: '请输入非负整数。',
  },
} });
