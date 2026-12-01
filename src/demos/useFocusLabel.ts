import { useEffect, useState } from 'react'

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
    const later = () => setTimeout(read, 0)
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null
      if (!root()?.contains(t) && !t?.closest('[data-demo-popup]')) setLabel(null)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('focusin', read)
    document.addEventListener('focusout', later)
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
