// "删一张试试": the same card list twice. In one the dialogs live inside each card and die with
// it; in the other one Root per dialog lives on the list and cards open it through a handle.

import { AlertDialog } from '@base-ui/react/alert-dialog'
import { Button } from '@base-ui/react/button'
import { Dialog } from '@base-ui/react/dialog'
import { Menu } from '@base-ui/react/menu'
import { Tabs } from '@base-ui/react/tabs'
import { useCallback, useRef, useState, type ComponentProps, type Ref } from 'react'
import { Frame } from './Frame'
import { useFocusLabel } from './useFocusLabel'
import styles from './demo.module.css'

interface Item {
  id: string
  name: string
}

const ITEMS: Item[] = [
  { id: 'a', name: '周报草稿' },
  { id: 'b', name: '读书笔记' },
  { id: 'c', name: '旅行清单' },
  { id: 'd', name: '待回的邮件' },
]

type Version = 'inline' | 'handle'

export default function DeleteDemo() {
  const [version, setVersion] = useState<Version>('inline')
  const [items, setItems] = useState(ITEMS)
  const [round, setRound] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const focus = useFocusLabel(useCallback(() => root.current, []))

  const reset = (next: Version = version) => {
    setVersion(next)
    setItems(ITEMS)
    setRound((r) => r + 1) // fresh components, so nothing carries over between versions
  }
  const remove = (id: string) => setItems((list) => list.filter((i) => i.id !== id))

  const list = (v: Version) =>
    v === 'inline' ? (
      <InlineList key={round} items={items} onRemove={remove} />
    ) : (
      <HandleList key={round} items={items} onRemove={remove} />
    )

  return (
    <div ref={root}>
      {/* The two versions are two views of the same list: tabs, with the list as their panel. */}
      <Tabs.Root value={version} onValueChange={(value) => reset(value as Version)}>
        <Frame
          top={
            <Tabs.List className={styles.TabList} aria-label="写法">
              <Tabs.Tab className={styles.Tab} value="inline">
                弹窗写在卡片里
              </Tabs.Tab>
              <Tabs.Tab className={styles.Tab} value="handle">
                Root 挂在列表上
              </Tabs.Tab>
              <Tabs.Indicator className={styles.TabIndicator} />
            </Tabs.List>
          }
          stage={
            <>
              <Tabs.Panel className={styles.Panel} value="inline">
                {version === 'inline' && list('inline')}
              </Tabs.Panel>
              <Tabs.Panel className={styles.Panel} value="handle">
                {version === 'handle' && list('handle')}
              </Tabs.Panel>
            </>
          }
          bar={
            <>
              <p className={styles.Status} aria-live="polite">
                {focus === null ? (
                  '焦点在哪，这里会写出来。打开“更多”，删一张试试。'
                ) : focus === 'body' ? (
                  <>
                    焦点：<strong>body</strong>。掉出去了，按 Tab 会从页面最上面重新走。
                  </>
                ) : (
                  <>焦点：{focus}</>
                )}
                <span className={styles.OnlyReducedMotion}>
                  （系统开了减弱动态效果，弹窗不播动画，焦点的区别照样能看到。）
                </span>
              </p>
              <Button className={styles.TextButton} onClick={() => reset()}>
                重来
              </Button>
            </>
          }
        />
      </Tabs.Root>
    </div>
  )
}

// ---------- shared pieces ----------

interface MoreMenuProps {
  item: Item
  onEdit: () => void
  onDelete: () => void
  triggerRef?: Ref<HTMLButtonElement>
}

function MoreMenu({ item, onEdit, onDelete, triggerRef }: MoreMenuProps) {
  return (
    <Menu.Root>
      <Menu.Trigger
        ref={triggerRef}
        className={`${styles.Button} ${styles.More}`}
        aria-label={`${item.name}：更多`}
        data-focus-label={`「${item.name}」的“更多”按钮`}
      >
        更多
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={4} align="end">
          <Menu.Popup className={styles.MenuPopup} data-demo-popup="" data-focus-label="打开的菜单">
            <Menu.Item className={styles.Item} onClick={onEdit} data-focus-label="菜单里的“编辑”">
              编辑
            </Menu.Item>
            <Menu.Item className={styles.Item} onClick={onDelete} data-focus-label="菜单里的“删除”">
              删除
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

function EditPopup({ item }: { item: Item }) {
  return (
    <Dialog.Portal>
      <Dialog.Backdrop className={styles.Backdrop} />
      <Dialog.Popup className={styles.Dialog} data-demo-popup="">
        <Dialog.Title className={styles.DialogTitle}>编辑</Dialog.Title>
        <input
          className={styles.Input}
          defaultValue={item.name}
          aria-label="名字"
          data-focus-label="编辑弹窗里的输入框"
        />
        <div className={styles.Actions}>
          <Dialog.Close
            className={`${styles.Button} ${styles.Primary}`}
            data-focus-label="编辑弹窗里的“完成”"
          >
            完成
          </Dialog.Close>
        </div>
      </Dialog.Popup>
    </Dialog.Portal>
  )
}

interface DeletePopupProps {
  item: Item
  onConfirm: () => void
  finalFocus?: ComponentProps<typeof AlertDialog.Popup>['finalFocus']
}

function DeletePopup({ item, onConfirm, finalFocus }: DeletePopupProps) {
  return (
    <AlertDialog.Portal>
      <AlertDialog.Backdrop className={styles.Backdrop} />
      <AlertDialog.Popup className={styles.Dialog} data-demo-popup="" finalFocus={finalFocus}>
        <AlertDialog.Title className={styles.DialogTitle}>删除「{item.name}」？</AlertDialog.Title>
        <AlertDialog.Description className={styles.DialogText}>
          删了之后，这张卡片会从列表里消失。
        </AlertDialog.Description>
        <div className={styles.Actions}>
          <AlertDialog.Close className={styles.Button} data-focus-label="确认弹窗里的“取消”">
            取消
          </AlertDialog.Close>
          <AlertDialog.Close
            className={`${styles.Button} ${styles.Primary}`}
            onClick={onConfirm}
            data-focus-label="确认弹窗里的“删除”"
          >
            删除
          </AlertDialog.Close>
        </div>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  )
}

function Empty() {
  return <li className={styles.Empty}>全删完了。点“重来”再试一次。</li>
}

// ---------- version 1: the dialogs are written inside each card ----------

function InlineList({ items, onRemove }: { items: Item[]; onRemove: (id: string) => void }) {
  return (
    <ul className={styles.List}>
      {items.map((item) => (
        <InlineCard key={item.id} item={item} onRemove={onRemove} />
      ))}
      {items.length === 0 && <Empty />}
    </ul>
  )
}

function InlineCard({ item, onRemove }: { item: Item; onRemove: (id: string) => void }) {
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  return (
    <li className={styles.Card}>
      <span className={styles.CardName}>{item.name}</span>
      <MoreMenu item={item} onEdit={() => setDialog('edit')} onDelete={() => setDialog('delete')} />

      <Dialog.Root open={dialog === 'edit'} onOpenChange={() => setDialog(null)}>
        <EditPopup item={item} />
      </Dialog.Root>
      <AlertDialog.Root open={dialog === 'delete'} onOpenChange={() => setDialog(null)}>
        {/* the data refreshes and this card, with its dialog, is gone at once */}
        <DeletePopup item={item} onConfirm={() => onRemove(item.id)} />
      </AlertDialog.Root>
    </li>
  )
}

// ---------- version 2: one Root per dialog on the list, opened through handles ----------

function HandleList({ items, onRemove }: { items: Item[]; onRemove: (id: string) => void }) {
  const [editDialog] = useState(() => Dialog.createHandle<Item>())
  const [deleteDialog] = useState(() => AlertDialog.createHandle<Item>())
  const list = useRef<HTMLUListElement>(null)
  const moreButtons = useRef(new Map<string, HTMLElement>())
  // Set when a card is deleted: where focus goes once its "更多" button is gone.
  const focusAfterDelete = useRef<string | null>(null)

  const confirmDelete = (item: Item) => {
    const at = items.findIndex((i) => i.id === item.id)
    const next = items[at + 1] ?? items[at - 1]
    focusAfterDelete.current = next ? next.id : 'list'
    onRemove(item.id)
  }

  return (
    <>
      <ul
        className={styles.List}
        ref={list}
        tabIndex={-1}
        data-focus-label="列表本身（卡片全删完了）"
      >
        {items.map((item) => (
          <li key={item.id} className={styles.Card}>
            <span className={styles.CardName}>{item.name}</span>
            <MoreMenu
              item={item}
              onEdit={() => editDialog.openWithPayload(item)}
              onDelete={() => deleteDialog.openWithPayload(item)}
              triggerRef={(el) => {
                if (el) moreButtons.current.set(item.id, el)
                else moreButtons.current.delete(item.id)
              }}
            />
          </li>
        ))}
        {items.length === 0 && <Empty />}
      </ul>

      <Dialog.Root handle={editDialog}>
        {({ payload }) => payload && <EditPopup item={payload} />}
      </Dialog.Root>

      <AlertDialog.Root handle={deleteDialog}>
        {({ payload }) =>
          payload && (
            <DeletePopup
              item={payload}
              onConfirm={() => confirmDelete(payload)}
              // Cancelled: the default, back to "更多". Deleted: that button is gone, so the
              // next card's, or the list itself when nothing is left.
              finalFocus={() => {
                const target = focusAfterDelete.current
                focusAfterDelete.current = null
                if (!target) return true
                return target === 'list'
                  ? list.current
                  : (moreButtons.current.get(target) ?? list.current)
              }}
            />
          )
        }
      </AlertDialog.Root>
    </>
  )
}
