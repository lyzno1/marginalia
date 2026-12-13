export type Lang = 'zh' | 'en'

export const HTML_LANG = { zh: 'zh-CN', en: 'en' } as const satisfies Record<Lang, string>
export const OG_LOCALE = { zh: 'zh_CN', en: 'en_US' } as const satisfies Record<Lang, string>
