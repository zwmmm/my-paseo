import { defineTranslations } from '@getpaseo/plugin/client';
export const messages = defineTranslations({ resources: {
  en: {
    quote: 'Quote', separate: 'Quote passages separately', searchQuotes: 'Search quotes',
    settings: 'Settings', retry: 'Retry', quoteSection: 'Text selection', quoteEnabled: 'Enable quote selection',
    titleSection: 'Session title', titleEnabled: 'Generate titles automatically', prompt: 'Title prompt',
    model: 'Model override', modelHint: 'Leave empty to use the host metadata model; format: provider/model',
    exclude: 'Exclude workspace IDs', excludeHint: 'Matching workspace IDs skip title generation; supports regex and /pattern/flags',
    invalidRegex: 'Invalid regular expression; changes have not been saved', saveFailed: 'Could not save settings',
  },
  'zh-CN': {
    quote: '引用', separate: '请分段引用', searchQuotes: '搜索引用',
    settings: '设置', retry: '重试', quoteSection: '划词引用', quoteEnabled: '启用划词引用',
    titleSection: '会话标题', titleEnabled: '自动生成标题', prompt: '标题提示词',
    model: '模型覆盖', modelHint: '留空使用宿主元数据模型；格式：provider/model',
    exclude: '排除工作区 ID', excludeHint: '匹配的工作区跳过标题生成；支持正则及 /pattern/flags',
    invalidRegex: '正则表达式无效，尚未保存', saveFailed: '保存失败',
  },
} });
