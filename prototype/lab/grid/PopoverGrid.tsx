// Prototype (prototype/grid.md): the post's PopoverDemo with the cards as a 3-column grid of
// tiles, and each whole tile as the Popover.Trigger instead of a separate "详情" button. One
// Root through a handle, the payload is the card, openOnHover (Base UI only listens to a mouse
// or pen for it). The popup opens under the tile and slides left or right to the neighbour.
//
// The trigger's accessible name is its visible text, the card's name; Base UI adds
// aria-haspopup="dialog" and aria-expanded, which say that it opens something.

import { Popover } from '@base-ui/react/popover'
import { useState } from 'react'
import { Frame } from '../../../src/components/demos/Frame'
import styles from '../../../src/components/demos/demo.module.css'
import grid from './grid.module.css'

interface Item {
  id: string
  name: string
  text: string
}

// The real demo's texts: two lines, three lines and one line, so the popup grows and shrinks.
const ITEMS: Item[] = [
  { id: 'a', name: '周报草稿', text: '这周三件事，最后一件还没收尾。' },
  {
    id: 'b',
    name: '读书笔记',
    text: '第四章讲怎么把一个看起来很小的问题拆成几层，每层配一个例子。',
  },
  { id: 'c', name: '旅行清单', text: '证件、充电器、雨伞。' },
]

export default function PopoverGrid() {
  const [detail] = useState(() => Popover.createHandle<Item>())

  return (
    <Frame
      stage={
        <>
          <ul role="list" className={grid.Grid}>
            {ITEMS.map((item) => (
              <li key={item.id}>
                <Popover.Trigger
                  handle={detail}
                  payload={item}
                  openOnHover
                  className={grid.TileTrigger}
                >
                  {item.name}
                </Popover.Trigger>
              </li>
            ))}
          </ul>

          <Popover.Root handle={detail}>
            {({ payload }) => (
              <Popover.Portal>
                {/* under the tile; centred on it, so moving one tile over moves the popup by
                    exactly one column */}
                <Popover.Positioner side="bottom" sideOffset={8} className={styles.Positioner}>
                  <Popover.Popup className={styles.Popover} data-demo-popup="">
                    <Popover.Viewport className={`${styles.Viewport} ${grid.Viewport}`}>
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
