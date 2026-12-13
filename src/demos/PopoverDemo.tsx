import { Popover } from '@base-ui/react/popover'
import { Tabs } from '@base-ui/react/tabs'
import { useState } from 'react'
import { Frame } from './Frame'
import { VersionTabs } from './VersionTabs'
import styles from './demo.module.css'
import type { Lang } from '../lang'

interface Item {
  id: string
  name: string
  text: string
}

type Version = 'per-card' | 'shared'

interface Copy {
  items: Item[]
  versions: readonly (readonly [Version, string])[]
}

const COPY: Record<Lang, Copy> = {
  zh: {
    items: [
      { id: 'a', name: '周报草稿', text: '这周三件事，最后一件还没收尾。' },
      {
        id: 'b',
        name: '读书笔记',
        text: '第四章讲怎么把一个看起来很小的问题拆成几层，每层配一个例子。',
      },
      { id: 'c', name: '旅行清单', text: '证件、充电器、雨伞。' },
    ],
    versions: [
      ['per-card', '每张卡片一个 Root'],
      ['shared', '共用一个 Root'],
    ],
  },
  en: {
    items: [
      { id: 'a', name: 'Report', text: 'Three things this week. The last one is not done yet.' },
      {
        id: 'b',
        name: 'Notes',
        text: 'Chapter four splits a problem that looks small into layers, with an example for each.',
      },
      { id: 'c', name: 'Packing', text: 'ID, charger, umbrella.' },
    ],
    versions: [
      ['per-card', 'A Root per card'],
      ['shared', 'One shared Root'],
    ],
  },
}

export function PopoverDemo({ lang = 'zh' }: { lang?: Lang }) {
  const { items, versions } = COPY[lang]
  const [version, setVersion] = useState<Version>('per-card')

  return (
    <Tabs.Root value={version} onValueChange={(value) => setVersion(value as Version)}>
      <Frame
        top={<VersionTabs versions={versions} lang={lang} />}
        stage={
          <>
            <Tabs.Panel value="per-card" tabIndex={-1}>
              {version === 'per-card' && <PerCardList items={items} />}
            </Tabs.Panel>
            <Tabs.Panel value="shared" tabIndex={-1}>
              {version === 'shared' && <SharedList items={items} />}
            </Tabs.Panel>
          </>
        }
      />
    </Tabs.Root>
  )
}

const triggerProps = { openOnHover: true, closeDelay: 100, className: styles.CardTrigger } as const

function DetailPortal({ item }: { item?: Item }) {
  return (
    <Popover.Portal>
      <Popover.Positioner side="bottom" sideOffset={8} className={styles.Positioner}>
        <Popover.Popup className={styles.Popover} data-demo-popup="">
          <Popover.Viewport className={styles.Viewport}>
            {item && (
              <div className={styles.Detail}>
                <Popover.Title className={styles.DetailName}>{item.name}</Popover.Title>
                <Popover.Description className={styles.DetailText}>{item.text}</Popover.Description>
              </div>
            )}
          </Popover.Viewport>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  )
}

function PerCardList({ items }: { items: Item[] }) {
  return (
    <ul role="list" className={styles.Grid}>
      {items.map((item) => (
        <li key={item.id}>
          <Popover.Root>
            <Popover.Trigger {...triggerProps}>{item.name}</Popover.Trigger>
            <DetailPortal item={item} />
          </Popover.Root>
        </li>
      ))}
    </ul>
  )
}

function SharedList({ items }: { items: Item[] }) {
  const [detail] = useState(() => Popover.createHandle<Item>())

  return (
    <>
      <ul role="list" className={styles.Grid}>
        {items.map((item) => (
          <li key={item.id}>
            <Popover.Trigger handle={detail} payload={item} {...triggerProps}>
              {item.name}
            </Popover.Trigger>
          </li>
        ))}
      </ul>

      <Popover.Root handle={detail}>
        {({ payload }) => <DetailPortal item={payload} />}
      </Popover.Root>
    </>
  )
}
