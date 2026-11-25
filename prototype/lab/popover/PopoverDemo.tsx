// Prototype: the post's second demo as a Popover instead of a PreviewCard (prototype/popover.md).
// One Popover Root opened through a handle from several detached triggers. It opens on click
// (and Enter/Space), and also on hover: Base UI's openOnHover only listens to a mouse or pen,
// so a tap on a phone simply opens it like a click. Moving between triggers
// moves the one popup to the new anchor instead of closing and reopening it.
//
// Two scenes, so the author can pick the one that matches the post's new text:
//   CardDetails  a "详情" button on each card of the list; the payload is the card
//   ListToolbar  three buttons above the list (排序 / 筛选 / 分享), each with its own panel

import { Popover } from '@base-ui/react/popover'
import { useState, type ComponentType } from 'react'
import { Frame } from '../../../src/components/demos/Frame'
import site from '../../../src/components/demos/demo.module.css'
import styles from './popover.module.css'

interface Item {
  id: string
  name: string
  text: string
  meta: string
}

// Three cards (prototype/demo-count.md): the fewest that show both slide directions, from the
// middle card up or down, and three detail sizes (two lines, three lines, one line), so the
// popup visibly grows and shrinks. Base UI's animated multi-trigger demos also use three.
export const ITEMS: Item[] = [
  { id: 'a', name: '周报草稿', text: '这周做了三件事，最后一件还没收尾。', meta: '改于 2 小时前' },
  {
    id: 'b',
    name: '读书笔记',
    text: '读到第四章。作者把一个看起来很小的问题拆成了好几层，每一层都配了一个例子，读起来不累。',
    meta: '改于昨天',
  },
  { id: 'c', name: '旅行清单', text: '证件、充电器、雨伞。', meta: '改于 3 天前' },
]
/** The list as it is now, for the comparison page only. */
export const ITEMS_FOUR: Item[] = [
  ...ITEMS,
  { id: 'd', name: '待回的邮件', text: '两封要今天回，一封可以等到下周。', meta: '改于上周' },
]

/** One line, in the delete demo's tone: what to try, then what to watch for. */
function Hint() {
  return (
    <>
      <span className={site.OnlyHover}>把鼠标停在“详情”上，再移到上一张或下一张试试：</span>
      <span className={site.OnlyTouch}>点开一张的“详情”，再点另一张的试试：</span>
      同一个浮层滑过去，不会关掉再开。
      <span className={site.OnlyReducedMotion}>（系统开了减弱动态效果，这里只淡入淡出。）</span>
    </>
  )
}

/** The hint the prototype had before, for the comparison page only. */
function OldHint() {
  return (
    <>
      <span className={site.OnlyHover}>点一下或把鼠标停在按钮上都能打开，</span>
      <span className={site.OnlyTouch}>点一下打开，</span>
      再换到相邻的按钮：同一个浮层滑过去，换位置、换尺寸、换内容。键盘：Tab 到按钮，回车打开，再按 Tab 进到浮层里，Esc 关掉。
      <span className={site.OnlyReducedMotion}>（系统开了减弱动态效果，这里只淡入淡出。）</span>
    </>
  )
}

// ---------- scene A: a details button on each card ----------

export function CardDetails({ items = ITEMS, oldHint = false }: { items?: Item[]; oldHint?: boolean }) {
  const [details] = useState(() => Popover.createHandle<Item>())
  const [opened, setOpened] = useState<string | null>(null)

  return (
    <Frame
      stage={
        <>
          <ul className={site.List}>
            {items.map((item) => (
              <li key={item.id} className={site.Card}>
                <span className={site.CardName}>{item.name}</span>
                <Popover.Trigger
                  handle={details}
                  payload={item}
                  openOnHover
                  className={`${site.Button} ${styles.Trigger}`}
                  aria-label={`${item.name}：详情`}
                >
                  详情
                </Popover.Trigger>
              </li>
            ))}
          </ul>

          <Popover.Root handle={details}>
            {({ payload }) => (
              <Popover.Portal>
                {/* right of the button, as in the post; where there is no room on the right
                    (narrow windows, phones) Base UI flips it to the left */}
                <Popover.Positioner side="right" sideOffset={8} className={styles.Positioner}>
                  <Popover.Popup className={styles.Popup} data-demo-popup="">
                    <Popover.Viewport className={styles.Viewport}>
                      {payload && (
                        <div className={styles.Body}>
                          <Popover.Title className={styles.Title}>{payload.name}</Popover.Title>
                          <Popover.Description className={styles.Text}>{payload.text}</Popover.Description>
                          <p className={styles.Meta}>
                            <span>{payload.meta}</span>
                            <Popover.Close className={site.TextButton} onClick={() => setOpened(payload.name)}>
                              打开
                            </Popover.Close>
                          </p>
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
      bar={
        <p className={site.Status} aria-live="polite">
          {opened ? (
            <>
              打开了 <strong>{opened}</strong>。
            </>
          ) : (
            oldHint ? <OldHint /> : <Hint />
          )}
        </p>
      }
    />
  )
}

// ---------- scene B: a toolbar above the list ----------

function SortPanel() {
  return (
    <div className={styles.Body}>
      <Popover.Title className={styles.Title}>排序</Popover.Title>
      <div className={styles.Choices} role="group" aria-label="排序方式">
        <button className={site.Button}>最近修改</button>
        <button className={site.Button}>名称</button>
      </div>
    </div>
  )
}
function FilterPanel() {
  return (
    <div className={styles.Body}>
      <Popover.Title className={styles.Title}>筛选</Popover.Title>
      <Popover.Description className={styles.Text}>只看这一周改过的，或者还没收尾的。</Popover.Description>
      <div className={styles.Choices}>
        <button className={site.Button}>这一周</button>
        <button className={site.Button}>没收尾</button>
      </div>
    </div>
  )
}
function SharePanel() {
  return (
    <div className={styles.Body}>
      <Popover.Title className={styles.Title}>分享</Popover.Title>
      <Popover.Description className={styles.Text}>
        拿到链接的人只能看，不能改。
      </Popover.Description>
      <div className={styles.Choices}>
        <button className={site.Button}>复制链接</button>
      </div>
    </div>
  )
}

const TOOLS: { label: string; Panel: ComponentType }[] = [
  { label: '排序', Panel: SortPanel },
  { label: '筛选', Panel: FilterPanel },
  { label: '分享', Panel: SharePanel },
]

export function ListToolbar() {
  const [tools] = useState(() => Popover.createHandle<ComponentType>())

  return (
    <Frame
      top={
        <div className={styles.Toolbar}>
          {TOOLS.map(({ label, Panel }) => (
            <Popover.Trigger
              key={label}
              handle={tools}
              payload={Panel}
              openOnHover
              className={`${site.Button} ${styles.Trigger}`}
            >
              {label}
            </Popover.Trigger>
          ))}
        </div>
      }
      stage={
        <>
          <ul className={site.List}>
            {ITEMS.map((item) => (
              <li key={item.id} className={site.Card}>
                <span className={site.CardName}>{item.name}</span>
              </li>
            ))}
          </ul>
          <Popover.Root handle={tools}>
            {({ payload: Panel }) => (
              <Popover.Portal>
                <Popover.Positioner side="bottom" align="start" sideOffset={8} className={styles.Positioner}>
                  <Popover.Popup className={styles.Popup} data-demo-popup="">
                    <Popover.Viewport className={styles.Viewport}>{Panel && <Panel />}</Popover.Viewport>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            )}
          </Popover.Root>
        </>
      }
      bar={
        <p className={site.Status}>
          <Hint />
        </p>
      }
    />
  )
}
