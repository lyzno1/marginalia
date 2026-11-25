// The delete demo's status line: where keyboard focus is, read from data-focus-label.
import { useEffect, useState } from 'react'

/** What has focus right now, in words: the element's data-focus-label, or "body". */
export function useFocusLabel(root: () => HTMLElement | null) {
  const [label, setLabel] = useState<string | null>(null)
  useEffect(() => {
    const read = () => {
      const el = document.activeElement
      if (!el || el === document.body) {
        setLabel((prev) => (prev === null ? null : 'body'))
        return
      }
      const named = el.closest<HTMLElement>('[data-focus-label]')
      setLabel(named?.dataset.focusLabel ?? null)
    }
    // focusout fires before focus lands anywhere; look once the browser has settled.
    const later = () => setTimeout(read, 0)
    // Clicking elsewhere on the page also drops focus to body; that isn't the demo's doing.
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null
      if (!root()?.contains(t) && !t?.closest('[data-demo-popup]')) setLabel(null)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('focusin', read)
    document.addEventListener('focusout', later)
    // An element that is removed while focused fires no focusout in every browser.
    const observer = new MutationObserver(later)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('focusin', read)
      document.removeEventListener('focusout', later)
      observer.disconnect()
    }
  }, [root])
  return label
}
