// "换成要贴着 Trigger 的浮层": one PreviewCard Root on the list, opened from every title through
// a handle. Moving between titles moves the same popup instead of closing and reopening it.

import { PreviewCard } from '@base-ui/react/preview-card'
import { useEffect, useState } from 'react'
import { Frame, usePrefersReducedMotion } from './Frame'
import styles from './demo.module.css'

interface Item {
  id: string
  name: string
  text: string
  meta: string
}

const ITEMS: Item[] = [
  { id: 'a', name: '周报草稿', text: '这周做了三件事，最后一件还没收尾。', meta: '改于 2 小时前' },
  {
    id: 'b',
    name: '读书笔记',
    text: '读到第四章。作者把一个看起来很小的问题拆成了好几层，每一层都配了一个例子，读起来不累。',
    meta: '改于昨天',
  },
  { id: 'c', name: '旅行清单', text: '证件、充电器、雨伞。', meta: '改于 3 天前' },
  {
    id: 'd',
    name: '待回的邮件',
    text: '两封要今天回，一封可以等到下周。',
    meta: '改于上周',
  },
]

export default function PreviewDemo() {
  const [preview] = useState(() => PreviewCard.createHandle<Item>())
  const reduced = usePrefersReducedMotion()
  const touch = useNoHover()

  return (
    <Frame
      stage={
        <>
          <ul className={styles.Titles}>
            {ITEMS.map((item) => (
              <li key={item.id}>
                <PreviewCard.Trigger
                  handle={preview}
                  payload={item}
                  delay={150}
                  className={styles.Title}
                  href={`#preview-${item.id}`}
                  onClick={(e) => e.preventDefault()}
                >
                  {item.name}
                </PreviewCard.Trigger>
              </li>
            ))}
          </ul>

          <PreviewCard.Root handle={preview}>
            {({ payload }) => (
              <PreviewCard.Portal>
                <PreviewCard.Positioner
                  className={styles.Positioner}
                  side="right"
                  align="start"
                  sideOffset={16}
                  alignOffset={-12}
                >
                  <PreviewCard.Popup className={styles.Preview}>
                    <PreviewCard.Viewport className={styles.Viewport}>
                      {payload && (
                        <div className={styles.PreviewBody}>
                          <p className={styles.PreviewName}>{payload.name}</p>
                          <p className={styles.PreviewText}>{payload.text}</p>
                          <p className={styles.PreviewMeta}>{payload.meta}</p>
                        </div>
                      )}
                    </PreviewCard.Viewport>
                  </PreviewCard.Popup>
                </PreviewCard.Positioner>
              </PreviewCard.Portal>
            )}
          </PreviewCard.Root>
        </>
      }
      bar={
        <p className={styles.Status}>
          把鼠标放到一个标题上，再上下移到别的标题：同一张预览卡会滑过去，换位置、换尺寸、换内容。
          {touch && '（预览卡靠鼠标悬停打开，手机上点不出来，要在电脑上看。）'}
          {reduced && '（系统开了减弱动态效果，这里改成直接切换。）'}
        </p>
      }
    />
  )
}

/** True on devices whose main pointer can't hover (phones), where a preview card never opens. */
function useNoHover() {
  const [noHover, setNoHover] = useState(false)
  useEffect(() => setNoHover(matchMedia('(hover: none)').matches), [])
  return noHover
}
