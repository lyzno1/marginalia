import { Tabs } from '@base-ui/react/tabs'
import styles from './demo.module.css'
import type { Lang } from '../lang'

const LABEL: Record<Lang, string> = { zh: '写法', en: 'Approach' }

interface VersionTabsProps {
  versions: readonly (readonly [value: string, label: string])[]
  lang?: Lang
}

export function VersionTabs({ versions, lang = 'zh' }: VersionTabsProps) {
  return (
    <Tabs.List className={styles.TabList} aria-label={LABEL[lang]} activateOnFocus>
      {versions.map(([value, label]) => (
        <Tabs.Tab key={value} className={styles.Tab} value={value}>
          {label}
        </Tabs.Tab>
      ))}
      <Tabs.Indicator className={styles.TabIndicator} />
    </Tabs.List>
  )
}
