import { Tabs } from '@base-ui/react/tabs'
import styles from './demo.module.css'

interface VersionTabsProps {
  /** Each version as [value, label], in reading order. */
  versions: readonly (readonly [value: string, label: string])[]
}

/** The tab list above a demo that shows the same thing written two ways. Goes inside a
    Tabs.Root, whose panels hold the versions. */
export function VersionTabs({ versions }: VersionTabsProps) {
  return (
    <Tabs.List className={styles.TabList} aria-label="写法">
      {versions.map(([value, label]) => (
        <Tabs.Tab key={value} className={styles.Tab} value={value}>
          {label}
        </Tabs.Tab>
      ))}
      <Tabs.Indicator className={styles.TabIndicator} />
    </Tabs.List>
  )
}
