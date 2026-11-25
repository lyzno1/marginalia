// "换成需要锚点定位的浮层": one Popover Root on the list, opened from every card's "详情" button
// through a handle. It opens on click, Enter or Space, and on hover with a mouse (Base UI's
// openOnHover ignores touch). Moving between buttons moves the one popup to the new anchor
// instead of closing and reopening it. Design: prototype/popover.md, prototype/demo-count.md.

import { Popover } from '@base-ui/react/popover'
import { useState } from 'react'
import { Frame } from './Frame'
import styles from './demo.module.css'

interface Item {
  id: string
  name: string
  text: string
}

// Three cards, the same as the delete demo's: from the middle one the popup can slide up or
// down. The details are two lines, three lines and one line, so it visibly grows and shrinks.
const ITEMS: Item[] = [
  { id: 'a', name: '周报草稿', text: '这周三件事，最后一件还没收尾。' },
  {
    id: 'b',
    name: '读书笔记',
    text: '第四章讲怎么把一个看起来很小的问题拆成几层，每层配一个例子。',
  },
  { id: 'c', name: '旅行清单', text: '证件、充电器、雨伞。' },
]

export default function PopoverDemo() {
  const [detail] = useState(() => Popover.createHandle<Item>())

  return (
    <Frame
      stage={
        <>
          <ul role="list" className={styles.List}>
            {ITEMS.map((item) => (
              <li key={item.id} className={styles.Card}>
                <span className={styles.CardName}>{item.name}</span>
                <Popover.Trigger
                  handle={detail}
                  payload={item}
                  openOnHover
                  className={`${styles.Button} ${styles.DetailTrigger}`}
                  aria-label={`${item.name}：详情`}
                >
                  详情
                </Popover.Trigger>
              </li>
            ))}
          </ul>

          <Popover.Root handle={detail}>
            {({ payload }) => (
              <Popover.Portal>
                {/* right of the button; where there is no room (narrow windows, phones) Base UI
                    flips it to the left */}
                <Popover.Positioner side="right" sideOffset={8} className={styles.Positioner}>
                  <Popover.Popup className={styles.Popover} data-demo-popup="">
                    <Popover.Viewport className={styles.Viewport}>
                      {payload && (
                        <div className={styles.Detail}>
                          <Popover.Title className={styles.DetailName}>
                            {payload.name}
                          </Popover.Title>
                          <Popover.Description className={styles.DetailText}>
                            {payload.text}
                          </Popover.Description>
                        </div>
                      )}
                    </Popover.Viewport>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            )}
          </Popover.Root>
        </>
      }
    />
  )
}
