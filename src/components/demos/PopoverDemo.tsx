// "换成需要锚点定位的浮层": the same three cards twice. In one every card has its own Popover
// Root, so moving to another card closes one popup and opens another. In the other one Root on
// the list is opened from every card through a handle, and moving between cards moves that one
// popup to the new anchor. Either way the whole card is the trigger: it opens on click, Enter
// or Space, and on hover with a mouse (Base UI's openOnHover ignores touch). Design:
// prototype/popover.md, prototype/demo-count.md, prototype/grid.md.

import { Popover } from '@base-ui/react/popover'
import { Tabs } from '@base-ui/react/tabs'
import { useState } from 'react'
import { Frame } from './Frame'
import { VersionTabs } from './VersionTabs'
import styles from './demo.module.css'

interface Item {
  id: string
  name: string
  text: string
}

// Three cards, the same as the delete demo's: from the middle one the popup can slide left or
// right. The details are two lines, three lines and one line, so it visibly grows and shrinks.
const ITEMS: Item[] = [
  { id: 'a', name: '周报草稿', text: '这周三件事，最后一件还没收尾。' },
  {
    id: 'b',
    name: '读书笔记',
    text: '第四章讲怎么把一个看起来很小的问题拆成几层，每层配一个例子。',
  },
  { id: 'c', name: '旅行清单', text: '证件、充电器、雨伞。' },
]

type Version = 'per-card' | 'shared'

const VERSIONS = [
  ['per-card', '每张卡片一个 Root'],
  ['shared', '共用一个 Root'],
] as const satisfies readonly (readonly [Version, string])[]

export default function PopoverDemo() {
  const [version, setVersion] = useState<Version>('per-card')

  return (
    <Tabs.Root value={version} onValueChange={(value) => setVersion(value as Version)}>
      <Frame
        top={<VersionTabs versions={VERSIONS} />}
        stage={
          <>
            {/* not a tab stop of its own: Tab goes from the tabs straight to the first card */}
            <Tabs.Panel value="per-card" tabIndex={-1}>
              {version === 'per-card' && <PerCardList />}
            </Tabs.Panel>
            <Tabs.Panel value="shared" tabIndex={-1}>
              {version === 'shared' && <SharedList />}
            </Tabs.Panel>
          </>
        }
      />
    </Tabs.Root>
  )
}

// ---------- shared pieces ----------

/** The card's trigger props. Named by its visible text; Base UI adds aria-haspopup and
    aria-expanded. closeDelay bridges the 6px gap between adjacent cards (Base UI defaults to 0). */
const triggerProps = { openOnHover: true, closeDelay: 100, className: styles.CardTrigger } as const

/** The popup, under the card and centred on it, so moving one card over moves it one column.
    `item` is missing only while a shared Root has no payload yet. */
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

// ---------- version 1: a Root in every card ----------

function PerCardList() {
  return (
    <ul role="list" className={styles.Grid}>
      {ITEMS.map((item) => (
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

// ---------- version 2: one Root on the list, opened through a handle ----------

function SharedList() {
  const [detail] = useState(() => Popover.createHandle<Item>())

  return (
    <>
      <ul role="list" className={styles.Grid}>
        {ITEMS.map((item) => (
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
