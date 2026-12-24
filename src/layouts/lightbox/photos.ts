import type { LightboxElements } from './dom'

export interface PhotoSetOptions {
  els: Pick<LightboxElements, 'box' | 'nav' | 'prev' | 'next' | 'count'>
  announce: (message: string) => void
}

export function createPhotoSet({ els, announce }: PhotoSetOptions) {
  const { box, nav, prev, next, count } = els
  let group: HTMLButtonElement[] = []
  let index = 0

  return {
    open: (source: HTMLButtonElement) => {
      const gallery = source.closest('.gallery')
      group = gallery
        ? [...gallery.querySelectorAll<HTMLButtonElement>('button[commandfor="lightbox"]')]
        : [source]
      index = Math.max(0, group.indexOf(source))
    },
    moveTo: (target: number) => {
      if (target < 0 || target >= group.length || target === index) return false
      index = target
      return true
    },
    current: () => group[index],
    before: (): HTMLButtonElement | undefined => group[index - 1],
    after: (): HTMLButtonElement | undefined => group[index + 1],
    position: () => ({ index, length: group.length }),
    label: (alt: string, shouldAnnounce: boolean) => {
      const multi = group.length > 1
      nav.hidden = !multi
      box.toggleAttribute('data-multi', multi)
      if (!multi) {
        box.setAttribute('aria-label', '大图')
        announce('')
        return
      }
      const pos = `第 ${index + 1} 张，共 ${group.length} 张`
      count.textContent = `${index + 1} / ${group.length}`
      prev.setAttribute('aria-disabled', String(index === 0))
      next.setAttribute('aria-disabled', String(index === group.length - 1))
      box.setAttribute('aria-label', `大图，${pos}`)
      if (shouldAnnounce) announce(alt ? `${pos}，${alt}` : pos)
    },
  }
}
