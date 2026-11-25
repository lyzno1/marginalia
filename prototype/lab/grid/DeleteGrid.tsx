// Prototype (prototype/grid.md): the post's DeleteDemo with its cards as a 3-column grid of
// tiles instead of three full-width rows. Behaviour, labels and focus handling are the real
// demo's; only the layout changes. Focus after a delete now runs sideways: the tile on the
// right (delete the middle one), the tile on the left (delete the last one), the grid itself
// (delete them all).
//
// A tile is one row: the name on the left, "更多" on the right as an icon-only button (three
// dots). Its accessible name is still "<name>：更多", so the post can keep calling it the
// "更多" button and the status line still reads 「…」的“更多”.

import { AlertDialog } from '@base-ui/react/alert-dialog'
import { Button } from '@base-ui/react/button'
import { Dialog } from '@base-ui/react/dialog'
import { Menu } from '@base-ui/react/menu'
import { Tabs } from '@base-ui/react/tabs'
import { useCallback, useRef, useState, type ComponentProps, type Ref } from 'react'
import { Frame } from '../../../src/components/demos/Frame'
import { useFocusLabel } from '../../../src/components/demos/useFocusLabel'
import styles from '../../../src/components/demos/demo.module.css'
import grid from './grid.module.css'

interface Item {
  id: string
  name: string
}

const ITEMS: Item[] = [
  { id: 'a', name: '周报草稿' },
  { id: 'b', name: '读书笔记' },
  { id: 'c', name: '旅行清单' },
]

type Version = 'inline' | 'handle'

export default function DeleteGrid() {
  const [version, setVersion] = useState<Version>('inline')
  const [items, setItems] = useState(ITEMS)
  const [round, setRound] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const focus = useFocusLabel(useCallback(() => root.current, []))

  const reset = (next: Version = version) => {
    setVersion(next)
    setItems(ITEMS)
    setRound((r) => r + 1)
  }
  const remove = (id: string) => setItems((list) => list.filter((i) => i.id !== id))

  const list = (v: Version) =>
    v === 'inline' ? (
      <InlineGrid key={round} items={items} onRemove={remove} />
    ) : (
      <HandleGrid key={round} items={items} onRemove={remove} />
    )

  return (
    <div ref={root}>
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
              <Tabs.Panel value="inline" tabIndex={-1}>
                {version === 'inline' && list('inline')}
              </Tabs.Panel>
              <Tabs.Panel value="handle" tabIndex={-1}>
                {version === 'handle' && list('handle')}
              </Tabs.Panel>
            </>
          }
          bar={
            <>
              <p className={styles.Status}>焦点：{focus ?? '—'}</p>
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
        className={grid.IconButton}
        aria-label={`${item.name}：更多`}
        data-focus-ring="always"
        data-focus-label={`「${item.name}」的“更多”`}
      >
        <MoreIcon />
      </Menu.Trigger>
      <Menu.Portal>
        {/* the button is at the tile's right edge: the menu lines up with it there */}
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

/** A horizontal ellipsis, 16px, in the text colour. Decorative: the button has the name. */
function MoreIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="3" cy="8" r="1.25" />
      <circle cx="8" cy="8" r="1.25" />
      <circle cx="13" cy="8" r="1.25" />
    </svg>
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

interface GridProps {
  items: Item[]
  onRemove: (id: string) => void
}

// ---------- version 1: the dialogs are written inside each tile ----------

function InlineGrid({ items, onRemove }: GridProps) {
  return (
    <ul role="list" className={grid.Grid}>
      {items.map((item) => (
        <InlineTile key={item.id} item={item} onRemove={onRemove} />
      ))}
    </ul>
  )
}

function InlineTile({ item, onRemove }: { item: Item; onRemove: (id: string) => void }) {
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  return (
    <li className={grid.Tile}>
      <span className={grid.Name}>{item.name}</span>
      <MoreMenu
        item={item}
        onEdit={() => setDialog('edit')}
        onDelete={() => setDialog('delete')}
      />

      <Dialog.Root open={dialog === 'edit'} onOpenChange={() => setDialog(null)}>
        <EditPopup item={item} />
      </Dialog.Root>
      <AlertDialog.Root open={dialog === 'delete'} onOpenChange={() => setDialog(null)}>
        <DeletePopup item={item} onConfirm={() => onRemove(item.id)} />
      </AlertDialog.Root>
    </li>
  )
}

// ---------- version 2: one Root per dialog on the grid, opened through handles ----------

function HandleGrid({ items, onRemove }: GridProps) {
  const [editDialog] = useState(() => Dialog.createHandle<Item>())
  const [deleteDialog] = useState(() => AlertDialog.createHandle<Item>())
  const list = useRef<HTMLUListElement>(null)
  const moreButtons = useRef(new Map<string, HTMLElement>())
  const focusAfterDelete = useRef<string | null>(null)

  // the tile on the right, else the one on the left, else the grid
  const confirmDelete = (item: Item) => {
    const at = items.findIndex((i) => i.id === item.id)
    const next = items[at + 1] ?? items[at - 1]
    focusAfterDelete.current = next ? next.id : 'list'
    onRemove(item.id)
  }

  return (
    <>
      <ul
        role="list"
        className={grid.Grid}
        ref={list}
        tabIndex={-1}
        data-focus-label="列表"
        data-focus-ring="always"
      >
        {items.map((item) => (
          <li key={item.id} className={grid.Tile}>
            <span className={grid.Name}>{item.name}</span>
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
