import { AlertDialog } from '@base-ui/react/alert-dialog'
import { Button } from '@base-ui/react/button'
import { Dialog } from '@base-ui/react/dialog'
import { Menu } from '@base-ui/react/menu'
import { Tabs } from '@base-ui/react/tabs'
import {
  createContext,
  use,
  useCallback,
  useRef,
  useState,
  type ComponentProps,
  type Ref,
} from 'react'
import { Frame } from './Frame'
import { VersionTabs } from './VersionTabs'
import { useFocusLabel } from './useFocusLabel'
import styles from './demo.module.css'
import type { Lang } from '../lang'

interface Item {
  id: string
  name: string
}

const zh = {
  items: [
    { id: 'a', name: '周报草稿' },
    { id: 'b', name: '读书笔记' },
    { id: 'c', name: '旅行清单' },
  ],
  tabs: { inline: '弹窗写在卡片里', handle: 'Root 挂在列表上' },
  focus: '焦点：',
  reset: '重来',
  more: (name: string) => `${name}：更多`,
  moreFocus: (name: string) => `「${name}」的“更多”`,
  menuFocus: '打开的菜单',
  edit: '编辑',
  editFocus: '菜单里的“编辑”',
  delete: '删除',
  deleteFocus: '菜单里的“删除”',
  name: '名字',
  inputFocus: '编辑弹窗里的输入框',
  done: '完成',
  doneFocus: '编辑弹窗里的“完成”',
  deleteTitle: (name: string) => `删除「${name}」？`,
  cancel: '取消',
  cancelFocus: '确认弹窗里的“取消”',
  confirmFocus: '确认弹窗里的“删除”',
  list: '列表',
}

type Copy = typeof zh
type Version = keyof Copy['tabs']

const COPY: Record<Lang, Copy> = {
  zh,
  en: {
    items: [
      { id: 'a', name: 'Report' },
      { id: 'b', name: 'Notes' },
      { id: 'c', name: 'Packing' },
    ],
    tabs: { inline: 'In the card', handle: 'On the list' },
    focus: 'Focus: ',
    reset: 'Reset',
    more: (name) => `${name}: more`,
    moreFocus: (name) => `"More" on ${name}`,
    menuFocus: 'the open menu',
    edit: 'Edit',
    editFocus: '"Edit" in the menu',
    delete: 'Delete',
    deleteFocus: '"Delete" in the menu',
    name: 'Name',
    inputFocus: 'the input in the edit dialog',
    done: 'Done',
    doneFocus: '"Done" in the edit dialog',
    deleteTitle: (name) => `Delete "${name}"?`,
    cancel: 'Cancel',
    cancelFocus: '"Cancel" in the confirmation',
    confirmFocus: '"Delete" in the confirmation',
    list: 'the list',
  },
}

const CopyContext = createContext(zh)

export function DeleteDemo({ lang = 'zh' }: { lang?: Lang }) {
  const copy = COPY[lang]
  const [version, setVersion] = useState<Version>('inline')
  const [items, setItems] = useState(copy.items)
  const [round, setRound] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const focus = useFocusLabel(useCallback(() => root.current, []))

  const reset = (next: Version = version) => {
    setVersion(next)
    setItems(copy.items)
    setRound((r) => r + 1)
  }
  const remove = (id: string) => setItems((list) => list.filter((i) => i.id !== id))

  const list = (v: Version) =>
    v === 'inline' ? (
      <InlineList key={round} items={items} onRemove={remove} />
    ) : (
      <HandleList key={round} items={items} onRemove={remove} />
    )

  return (
    <CopyContext value={copy}>
      <div ref={root}>
        <Tabs.Root value={version} onValueChange={(value) => reset(value as Version)}>
          <Frame
            top={<VersionTabs versions={Object.entries(copy.tabs)} lang={lang} />}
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
                <p className={styles.Status}>
                  {copy.focus}
                  {focus ?? '—'}
                </p>
                <Button className={styles.TextButton} onClick={() => reset()}>
                  {copy.reset}
                </Button>
              </>
            }
          />
        </Tabs.Root>
      </div>
    </CopyContext>
  )
}

interface MoreMenuProps {
  item: Item
  onEdit: () => void
  onDelete: () => void
  triggerRef?: Ref<HTMLButtonElement>
}

function MoreMenu({ item, onEdit, onDelete, triggerRef }: MoreMenuProps) {
  const copy = use(CopyContext)
  return (
    <Menu.Root>
      <Menu.Trigger
        ref={triggerRef}
        className={styles.IconButton}
        aria-label={copy.more(item.name)}
        data-focus-label={copy.moreFocus(item.name)}
      >
        <MoreIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={4} align="end">
          <Menu.Popup
            className={styles.MenuPopup}
            data-demo-popup=""
            data-focus-label={copy.menuFocus}
          >
            <Menu.Item className={styles.Item} onClick={onEdit} data-focus-label={copy.editFocus}>
              {copy.edit}
            </Menu.Item>
            <Menu.Item
              className={styles.Item}
              onClick={onDelete}
              data-focus-label={copy.deleteFocus}
            >
              {copy.delete}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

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
  const copy = use(CopyContext)
  return (
    <Dialog.Portal>
      <Dialog.Backdrop className={styles.Backdrop} />
      <Dialog.Popup className={styles.Dialog} data-demo-popup="">
        <Dialog.Title className={styles.DialogTitle}>{copy.edit}</Dialog.Title>
        <form onSubmit={(event) => event.preventDefault()}>
          <input
            className={styles.Input}
            name="name"
            defaultValue={item.name}
            aria-label={copy.name}
            autoComplete="off"
            enterKeyHint="done"
            data-focus-label={copy.inputFocus}
          />
          <div className={styles.Actions}>
            <Dialog.Close
              type="submit"
              className={`${styles.Button} ${styles.Primary}`}
              data-focus-label={copy.doneFocus}
            >
              {copy.done}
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
  const copy = use(CopyContext)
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
        <AlertDialog.Title className={styles.DialogTitle}>
          {copy.deleteTitle(item.name)}
        </AlertDialog.Title>
        <div className={styles.Actions}>
          <AlertDialog.Close className={styles.Button} data-focus-label={copy.cancelFocus}>
            {copy.cancel}
          </AlertDialog.Close>
          <AlertDialog.Close
            ref={confirm}
            className={`${styles.Button} ${styles.Primary}`}
            onClick={onConfirm}
            data-focus-label={copy.confirmFocus}
          >
            {copy.delete}
          </AlertDialog.Close>
        </div>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  )
}

interface ListProps {
  items: Item[]
  onRemove: (id: string) => void
}

function InlineList({ items, onRemove }: ListProps) {
  return (
    <ul role="list" className={styles.Grid}>
      {items.map((item) => (
        <InlineCard key={item.id} item={item} onRemove={onRemove} />
      ))}
    </ul>
  )
}

function InlineCard({ item, onRemove }: Omit<ListProps, 'items'> & { item: Item }) {
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  return (
    <li className={styles.Card}>
      <span className={styles.CardName}>{item.name}</span>
      <MoreMenu item={item} onEdit={() => setDialog('edit')} onDelete={() => setDialog('delete')} />

      <Dialog.Root open={dialog === 'edit'} onOpenChange={() => setDialog(null)}>
        <EditPopup item={item} />
      </Dialog.Root>
      <AlertDialog.Root open={dialog === 'delete'} onOpenChange={() => setDialog(null)}>
        <DeletePopup item={item} onConfirm={() => onRemove(item.id)} />
      </AlertDialog.Root>
    </li>
  )
}

function HandleList({ items, onRemove }: ListProps) {
  const copy = use(CopyContext)
  const [editDialog] = useState(() => Dialog.createHandle<Item>())
  const [deleteDialog] = useState(() => AlertDialog.createHandle<Item>())
  const list = useRef<HTMLUListElement>(null)
  const moreButtons = useRef(new Map<string, HTMLElement>())
  const focusAfterDelete = useRef<string | null>(null)

  const confirmDelete = (item: Item) => {
    const at = items.findIndex((i) => i.id === item.id)
    const next = items[at + 1] ?? items[at - 1]
    focusAfterDelete.current = next ? next.id : 'list'
    onRemove(item.id)
  }

  return (
    <>
      <ul role="list" className={styles.Grid} ref={list} tabIndex={-1} data-focus-label={copy.list}>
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
