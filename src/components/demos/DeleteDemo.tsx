// "删一张试试": the same three cards twice, in a row. In one the dialogs live inside each card
// and die with it; in the other one Root per dialog lives on the list and cards open it through
// a handle. Layout: prototype/grid.md.

import { AlertDialog } from '@base-ui/react/alert-dialog'
import { Button } from '@base-ui/react/button'
import { Dialog } from '@base-ui/react/dialog'
import { Menu } from '@base-ui/react/menu'
import { Tabs } from '@base-ui/react/tabs'
import { useCallback, useRef, useState, type ComponentProps, type Ref } from 'react'
import { Frame } from './Frame'
import { VersionTabs } from './VersionTabs'
import { useFocusLabel } from './useFocusLabel'
import styles from './demo.module.css'

interface Item {
  id: string
  name: string
}

// Three cards, the fewest that show every place focus can go after a delete: the card on the
// right (delete the middle one), the card on the left (delete the last one), the list (delete
// them all).
const ITEMS: Item[] = [
  { id: 'a', name: '周报草稿' },
  { id: 'b', name: '读书笔记' },
  { id: 'c', name: '旅行清单' },
]

type Version = 'inline' | 'handle'

const VERSIONS = [
  ['inline', '弹窗写在卡片里'],
  ['handle', 'Root 挂在列表上'],
] as const satisfies readonly (readonly [Version, string])[]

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
          top={<VersionTabs versions={VERSIONS} />}
          stage={
            <>
              {/* Not a tab stop of its own: it always holds the cards' buttons, or the list,
                  so Tab goes from the tabs straight to the first "更多" (WAI-ARIA APG). */}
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
        className={styles.IconButton}
        aria-label={`${item.name}：更多`}
        data-focus-label={`「${item.name}」的“更多”`}
      >
        <MoreIcon />
      </Menu.Trigger>
      <Menu.Portal>
        {/* the button is at the card's right edge: the menu lines up with it there */}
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

/** Three dots, in the text colour. Decorative: the button's name is its aria-label. */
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
        {/* Dialog.Close renders a native <button> and accepts type="submit", so Enter in the
            input clicks it (implicit submission) and closes the dialog with no callback prop;
            onSubmit just prevents navigation. (A real form with validation or async save would
            close in onSubmit instead.) */}
        <form onSubmit={(event) => event.preventDefault()}>
          <input
            className={styles.Input}
            name="name"
            defaultValue={item.name}
            aria-label="名字"
            autoComplete="off"
            enterKeyHint="done"
            data-focus-label="编辑弹窗里的输入框"
          />
          <div className={styles.Actions}>
            <Dialog.Close
              type="submit"
              className={`${styles.Button} ${styles.Primary}`}
              data-focus-label="编辑弹窗里的“完成”"
            >
              完成
            </Dialog.Close>
          </div>
        </form>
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
  const confirm = useRef<HTMLButtonElement>(null)
  return (
    <AlertDialog.Portal>
      <AlertDialog.Backdrop className={styles.Backdrop} />
      <AlertDialog.Popup
        className={styles.Dialog}
        data-demo-popup=""
        initialFocus={confirm}
        finalFocus={finalFocus}
      >
        <AlertDialog.Title className={styles.DialogTitle}>删除「{item.name}」？</AlertDialog.Title>
        <div className={styles.Actions}>
          <AlertDialog.Close className={styles.Button} data-focus-label="确认弹窗里的“取消”">
            取消
          </AlertDialog.Close>
          <AlertDialog.Close
            ref={confirm}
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

// ---------- version 1: the dialogs are written inside each card ----------

function InlineList({ items, onRemove }: { items: Item[]; onRemove: (id: string) => void }) {
  return (
    <ul role="list" className={styles.Grid}>
      {items.map((item) => (
        <InlineCard key={item.id} item={item} onRemove={onRemove} />
      ))}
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
      <ul role="list" className={styles.Grid} ref={list} tabIndex={-1} data-focus-label="列表">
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
              // next card's (the one on the right, else the left), or the list itself when
              // nothing is left.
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
