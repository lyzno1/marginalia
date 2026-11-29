import { Tabs } from '@base-ui/react/tabs'
import styles from './demo.module.css'

interface VersionTabsProps {
  versions: readonly (readonly [value: string, label: string])[]
}

export function VersionTabs({ versions }: VersionTabsProps) {
  return (
    <Tabs.List className={styles.TabList} aria-label="写法" activateOnFocus>
      {versions.map(([value, label]) => (
        <Tabs.Tab key={value} className={styles.Tab} value={value}>
          {label}
        </Tabs.Tab>
      ))}
      <Tabs.Indicator className={styles.TabIndicator} />
    </Tabs.List>
  )
}
