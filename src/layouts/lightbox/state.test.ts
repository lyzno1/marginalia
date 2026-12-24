import { describe, expect, test, vi } from 'vite-plus/test'
import { fake } from './fake-dom'
import { createLightboxState, type CancelledBy, type Interaction } from './state'

function setup() {
  const box = fake({ open: true })
  const state = createLightboxState(box as unknown as HTMLDialogElement)
  const cancelled = (kind: Interaction) => {
    const cancel = vi.fn<(by: CancelledBy) => void>()
    state.onCancel(kind, cancel)
    return cancel
  }
  return { box, state, drag: cancelled('drag'), pinch: cancelled('pinch') }
}

describe('the state of the lightbox', () => {
  test('one interaction replaces another, and tells it by whom', () => {
    const { box, state, drag, pinch } = setup()
    state.begin('drag')
    expect(state.isFreeFor('trackpad')).toBe(false)
    state.begin('pinch')
    expect(drag).toHaveBeenCalledExactlyOnceWith('pinch')
    expect(state.isActive('pinch')).toBe(true)
    expect(box.hasAttribute('data-pinching')).toBe(true)
    state.end('drag')
    expect(state.isActive('pinch')).toBe(true)
    state.cancelInteractions('close')
    expect(pinch).toHaveBeenLastCalledWith('close')
    expect(state.isFreeFor('trackpad')).toBe(true)
    expect(box.hasAttribute('data-pinching')).toBe(false)
  })

  test('is not open while closing, nor once the dialog is closed', () => {
    const { box, state } = setup()
    expect(state.isOpen()).toBe(true)
    state.startClosing()
    expect(state.isOpen()).toBe(false)
    state.endClosing()
    box.open = false
    expect(state.isOpen()).toBe(false)
  })

  test('opening again starts another visit', () => {
    const { state } = setup()
    state.startVisit()
    const isSameVisit = state.trackVisit()
    state.startClosing()
    expect(isSameVisit()).toBe(true)
    state.startVisit()
    expect(isSameVisit()).toBe(false)
    expect(state.isClosing()).toBe(false)
  })

  test('the style sheet sees the zoom', () => {
    const { box, state } = setup()
    state.setZoom('free')
    expect(box.getAttribute('data-zoomed')).toBe('free')
    state.setZoom('preset')
    expect(box.getAttribute('data-zoomed')).toBe('')
    state.setZoom('fit')
    expect(box.hasAttribute('data-zoomed')).toBe(false)
  })
})
