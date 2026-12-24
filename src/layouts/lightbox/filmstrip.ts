import { mediaBestUrl } from '../../media'
import type { LightboxElements } from './dom'
import { isImageReady } from './helpers'

const PICK_PX = 40

export interface FilmstripOptions {
  film: LightboxElements['film']
  reducedMotion: MediaQueryList
  onPick: (index: number, event: MouseEvent) => void
}

const smallUrl = (source: HTMLButtonElement) => {
  const img = source.querySelector('img')!
  if (isImageReady(img)) return img.currentSrc || img.src
  const { key, width } = source.dataset
  return mediaBestUrl({ key: key!, w: Number(width) }, PICK_PX * devicePixelRatio)
}

export function createFilmstrip({ film, reducedMotion, onPick }: FilmstripOptions) {
  let picks: HTMLButtonElement[] = []
  let selected = 0

  const createPick = (source: HTMLButtonElement, index: number) => {
    const pick = document.createElement('button')
    pick.type = 'button'
    pick.className = 'lightbox-pick'
    const img = document.createElement('img')
    img.alt = ''
    img.src = smallUrl(source)
    const { alt } = source.querySelector('img')!
    pick.setAttribute('aria-label', alt ? `第 ${index + 1} 张：${alt}` : `第 ${index + 1} 张`)
    pick.toggleAttribute('data-tall', source.hasAttribute('data-tall'))
    pick.addEventListener('click', (event) => onPick(index, event))
    pick.append(img)
    return pick
  }

  const centre = (behavior: ScrollBehavior = 'instant') => {
    const pick = picks[selected]
    if (!pick) return
    const left = pick.offsetLeft - (film.clientWidth - pick.offsetWidth) / 2
    film.scrollTo({ left, behavior: reducedMotion.matches ? 'instant' : behavior })
  }

  return {
    fill: (group: HTMLButtonElement[]) => {
      picks = group.length > 1 ? group.map(createPick) : []
      film.replaceChildren(...picks)
    },
    select: (index: number) => {
      const hadFocus = picks.length > 0 && document.activeElement === picks[selected]
      selected = index
      picks.forEach((pick, i) => {
        pick.tabIndex = i === index ? 0 : -1
        if (i === index) pick.setAttribute('aria-current', 'true')
        else pick.removeAttribute('aria-current')
      })
      if (hadFocus) picks[index].focus({ preventScroll: true })
      centre('smooth')
    },
    centre,
  }
}
