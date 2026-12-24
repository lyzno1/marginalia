import { mediaBestUrl } from '../../media'
import { isPageZoomed, measureFitBounds, type LightboxElements } from './dom'
import {
  fitFrameWidth,
  isImageReady,
  mediaUrlWidth,
  STRIP_RATIO,
  targetMediaPixels,
} from './helpers'
import type { LightboxState } from './state'

export interface MediaLoaderOptions {
  els: Pick<LightboxElements, 'box' | 'frame' | 'thumb' | 'big'>
  root: HTMLElement
  state: LightboxState
  announce: (message: string) => void
  onReady: (id: number) => void
  onPreload: () => void
}

export interface LoadedPhoto {
  id: number
  alt: string
  naturalW: number
  naturalH: number
}

const savesData = () =>
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)

export function createMediaLoader({
  els,
  root,
  state,
  announce,
  onReady,
  onPreload,
}: MediaLoaderOptions) {
  const { box, frame, thumb, big } = els
  const loadedUrls = new Set<string>()
  const preloadRequested = new Set<string>()
  const activeUpgrades = new Set<string>()

  let showing = 0
  let naturalW = 0
  let naturalH = 0
  let currentFullUrl = ''
  let currentFitUrl = ''
  let thumbHideTimer: ReturnType<typeof setTimeout> | undefined

  const clearThumbHide = () => {
    clearTimeout(thumbHideTimer)
    thumbHideTimer = undefined
  }

  const scheduleThumbHide = (id: number, instant: boolean) => {
    clearThumbHide()
    if (instant) {
      thumb.hidden = true
      return
    }
    thumbHideTimer = setTimeout(() => {
      thumbHideTimer = undefined
      if (showing === id) thumb.hidden = true
    }, 220)
  }

  const fitUrlFor = (btn: HTMLButtonElement) => {
    const { key, full, width, height } = btn.dataset
    if (full && (loadedUrls.has(full) || isPageZoomed())) return full
    const w = Number(width)
    const h = Number(height)
    if (!key || !(w > 0) || !(h > 0) || h / w > STRIP_RATIO) return full!
    const { maxW, maxH } = measureFitBounds(box, root)
    const fitW = fitFrameWidth(w, h, maxW, maxH)
    return mediaBestUrl({ key, w }, targetMediaPixels(fitW, devicePixelRatio))
  }

  const upgradeImageUrl = (url: string, id: number) => {
    if (!url || currentFitUrl === url) return
    const promote = () => {
      if (showing !== id || !state.isOpen()) return
      if (mediaUrlWidth(url, naturalW) <= mediaUrlWidth(currentFitUrl, naturalW)) return
      const wasLoading = box.hasAttribute('data-loading')
      currentFitUrl = url
      big.src = url
      if (wasLoading) {
        box.removeAttribute('data-loading')
        box.removeAttribute('data-failed')
        scheduleThumbHide(id, false)
        onReady(id)
      }
    }
    if (loadedUrls.has(url)) {
      promote()
      return
    }
    const token = `${id}:${url}`
    if (activeUpgrades.has(token)) return
    activeUpgrades.add(token)
    const hi = new Image()
    hi.src = url
    void hi.decode().then(
      () => {
        activeUpgrades.delete(token)
        if (!isImageReady(hi)) return
        loadedUrls.add(url)
        promote()
      },
      () => {
        activeUpgrades.delete(token)
      },
    )
  }

  const preload = (btn: HTMLButtonElement | undefined) => {
    if (!btn || savesData()) return
    const url = fitUrlFor(btn)
    if (!url || loadedUrls.has(url) || preloadRequested.has(url)) return
    preloadRequested.add(url)
    const img = new Image()
    img.src = url
    void img.decode().then(
      () => {
        if (isImageReady(img)) {
          loadedUrls.add(url)
          onPreload()
        } else preloadRequested.delete(url)
      },
      () => {
        preloadRequested.delete(url)
      },
    )
  }

  const displayUrl = (btn: HTMLButtonElement) => {
    const url = fitUrlFor(btn)
    if (loadedUrls.has(url)) return url
    const img = btn.querySelector('img')
    return img && isImageReady(img) ? img.currentSrc || img.src : ''
  }

  const load = (source: HTMLButtonElement, sharpUnderlay: boolean): LoadedPhoto => {
    const { full, width, height } = source.dataset
    naturalW = Number(width)
    naturalH = Number(height)
    const sourceThumb = source.querySelector('img')!
    const alt = sourceThumb.alt
    big.alt = alt
    frame.style.setProperty('--w', width!)
    frame.style.setProperty('--h', height!)

    const thumbSrc = sharpUnderlay
      ? displayUrl(source)
      : isImageReady(sourceThumb)
        ? sourceThumb.currentSrc || sourceThumb.src
        : ''
    if (thumbSrc) {
      thumb.src = thumbSrc
      thumb.hidden = false
    } else {
      thumb.hidden = true
      thumb.removeAttribute('src')
    }

    box.removeAttribute('data-failed')
    currentFullUrl = full!
    const requestedUrl = fitUrlFor(source)
    currentFitUrl = requestedUrl
    const id = ++showing
    const shown = (ok: boolean, instant: boolean) => {
      if (showing !== id || currentFitUrl !== requestedUrl) return
      if (!ok) {
        big.removeAttribute('src')
        box.setAttribute('data-failed', '')
        announce('大图加载失败')
        return
      }
      loadedUrls.add(requestedUrl)
      box.removeAttribute('data-loading')
      scheduleThumbHide(id, instant)
      if (state.isZoomed()) upgradeImageUrl(currentFullUrl, id)
      onReady(id)
    }

    const alreadyLoaded = big.currentSrc === requestedUrl && isImageReady(big)
    if (alreadyLoaded) {
      shown(true, true)
    } else {
      box.setAttribute('data-loading', '')
      big.src = requestedUrl
      void big.decode().then(
        () => shown(isImageReady(big), false),
        () => shown(false, false),
      )
    }

    return { id, alt, naturalW, naturalH }
  }

  const upgradeToFull = () => {
    upgradeImageUrl(currentFullUrl, showing)
  }

  const upgradeForResize = (source: HTMLButtonElement) => {
    const nextUrl = fitUrlFor(source)
    if (mediaUrlWidth(nextUrl, naturalW) > mediaUrlWidth(currentFitUrl, naturalW)) {
      upgradeImageUrl(nextUrl, showing)
    }
  }

  return {
    load,
    displayUrl,
    preload,
    upgradeToFull,
    upgradeForResize,
    clearThumbHide,
    isCurrent: (id: number) => showing === id,
    getDimensions: () => ({ naturalW, naturalH }),
  }
}
