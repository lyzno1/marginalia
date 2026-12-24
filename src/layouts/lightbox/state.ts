export type Zoom = 'fit' | 'preset' | 'free'
export type Interaction = 'drag' | 'pinch' | 'trackpad' | 'hold' | 'pan'
export type CancelledBy = Interaction | 'zoom' | 'close' | 'reset'

export function createLightboxState(box: HTMLDialogElement) {
  const cancels = new Map<Interaction, (by: CancelledBy) => void>()
  let visit = 0
  let closing = false
  let zoom: Zoom = 'fit'
  let active: Interaction | undefined

  const setClosing = (on: boolean) => {
    closing = on
    box.toggleAttribute('data-closing', on)
  }

  const setActive = (kind: Interaction | undefined) => {
    active = kind
    box.toggleAttribute('data-pinching', kind === 'pinch')
  }

  const cancelInteractions = (by: CancelledBy) => {
    for (const [kind, cancel] of cancels) if (kind !== by) cancel(by)
    if (active !== by) setActive(undefined)
  }

  return {
    isOpen: () => box.open && !closing,
    isClosing: () => closing,
    startVisit: () => {
      visit++
      setClosing(false)
    },
    startClosing: () => setClosing(true),
    endClosing: () => setClosing(false),
    trackVisit: () => {
      const tracked = visit
      return () => tracked === visit
    },

    zoom: () => zoom,
    isZoomed: () => zoom !== 'fit',
    setZoom: (next: Zoom) => {
      zoom = next
      if (next === 'fit') box.removeAttribute('data-zoomed')
      else box.setAttribute('data-zoomed', next === 'free' ? 'free' : '')
    },

    isActive: (kind: Interaction) => active === kind,
    isFreeFor: (kind: Interaction) => active === undefined || active === kind,
    onCancel: (kind: Interaction, cancel: (by: CancelledBy) => void) =>
      void cancels.set(kind, cancel),
    begin: (kind: Interaction) => {
      cancelInteractions(kind)
      setActive(kind)
    },
    end: (kind: Interaction) => {
      if (active === kind) setActive(undefined)
    },
    cancelInteractions,
  }
}

export type LightboxState = ReturnType<typeof createLightboxState>
