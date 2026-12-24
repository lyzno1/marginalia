import {
  createScrollLock,
  fadesOut,
  settled,
  type ClickSuppressor,
  type CloseModality,
  type Command,
  type LightboxElements,
} from './dom'
import { canMorph, thumbBox, type Lift } from './morph'
import type { FrameMotion } from './motion'
import type { LightboxState } from './state'

const OPEN_MS = 340
const CLOSE_MS = 280

export interface DialogOptions {
  els: Pick<LightboxElements, 'box' | 'closeBtn'>
  root: HTMLElement
  state: LightboxState
  motion: FrameMotion
  lift: Lift
  reducedMotion: MediaQueryList
  clickSuppressor: ClickSuppressor
  current: () => HTMLButtonElement | undefined
  canShow: (source: HTMLButtonElement) => boolean
  onShow: (source: HTMLButtonElement) => void
  onShown: () => void
  onFlyHome: () => void
  onClosing: () => void
  onClosed: () => void
  onGone: () => void
}

export function createDialog({
  els,
  root,
  state,
  motion,
  lift,
  reducedMotion,
  clickSuppressor,
  current,
  canShow,
  onShow,
  onShown,
  onFlyHome,
  onClosing,
  onClosed,
  onGone,
}: DialogOptions) {
  const { box, closeBtn } = els
  const scrollLock = createScrollLock(root)
  let openedBy: HTMLButtonElement | undefined
  let modality: CloseModality | undefined

  const show = (source: HTMLButtonElement) => {
    clickSuppressor.guard(OPEN_MS)
    state.startVisit()
    scrollLock.lock()
    openedBy = source
    modality = undefined
    onShow(source)
    const morphs = canMorph(source, reducedMotion)
    box.toggleAttribute('data-morph', morphs)
    if (morphs) lift.set(source)
    requestAnimationFrame(() => {
      if (!state.isOpen()) return
      box.focus({ preventScroll: true })
      onShown()
      if (morphs) motion.morphFrom(...thumbBox(source), OPEN_MS)
    })
  }

  const close = async (by?: CloseModality) => {
    if (!state.isOpen()) return
    if (by) modality = by
    state.cancelInteractions('close')
    onClosing()
    const isSameVisit = state.trackVisit()
    const target = current()
    const morphs = canMorph(target, reducedMotion)
    if (morphs) {
      lift.set(target)
      onFlyHome()
    } else lift.clear()
    box.toggleAttribute('data-morph', morphs)
    if (morphs || !fadesOut()) {
      state.startClosing()
      await (morphs ? motion.morphTo(...thumbBox(target), CLOSE_MS) : settled(box, 2000))
      if (!isSameVisit() || !box.open) return
    }
    box.close()
    state.endClosing()
    lift.clear()
  }

  const returnFocus = () => {
    const active = current()
    if (active && active !== openedBy && active.isConnected) {
      const options: FocusOptions & { focusVisible?: boolean } = { preventScroll: true }
      if (modality !== undefined) options.focusVisible = modality === 'keyboard'
      active.focus(options)
    }
    openedBy = undefined
    modality = undefined
  }

  closeBtn.addEventListener('pointerdown', () => {
    modality = 'pointer'
  })
  closeBtn.addEventListener('pointercancel', () => {
    modality = undefined
  })

  box.addEventListener('command', (event) => {
    const { command, source } = event as Command
    if (command === 'show-modal' && source) {
      if (canShow(source)) show(source)
      else event.preventDefault()
    } else if (command === 'close') {
      event.preventDefault()
      void close()
    }
  })

  box.addEventListener('cancel', (event) => {
    if (event.cancelable) {
      event.preventDefault()
      void close()
    } else if (!state.isClosing()) box.removeAttribute('data-morph')
  })

  box.addEventListener('close', async () => {
    if (box.open) return
    state.cancelInteractions('close')
    onClosed()
    state.endClosing()
    lift.clear()
    returnFocus()
    const isSameVisit = state.trackVisit()
    await settled(box, 500)
    if (!isSameVisit()) return
    state.cancelInteractions('reset')
    onGone()
    scrollLock.unlock()
  })

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented) return
      const button = (event.target as Element).closest<HTMLButtonElement>(
        'button[commandfor="lightbox"]',
      )
      if (!button) return
      if (button.getAttribute('command') === 'show-modal') {
        show(button)
        box.showModal()
      } else void close()
    })
  }

  return {
    close,
    setModality: (next: CloseModality) => {
      modality = next
    },
    adoptOpened: () => {
      if (!box.open) return
      if (box.opener) show(box.opener)
      else box.close()
    },
  }
}
