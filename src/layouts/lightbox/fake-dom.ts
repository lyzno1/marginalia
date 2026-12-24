import { vi } from 'vite-plus/test'

function animation(keyframes: Record<string, string[]>, timing: KeyframeAnimationOptions) {
  let finish!: () => void
  let fail!: (reason: Error) => void
  const finished = new Promise<void>((resolve, reject) => {
    finish = resolve
    fail = reject
  })
  finished.catch(() => undefined)
  return {
    keyframes,
    timing,
    finished,
    finish,
    cancel: vi.fn(() => fail(new Error('cancelled'))),
  }
}

export class FakeElement extends EventTarget {
  attributes = new Map<string, string>()
  properties = new Map<string, string>()
  children: Record<string, unknown> = {}
  parent: FakeElement | undefined
  hidden = false
  isConnected = true
  textContent = ''
  alt = ''
  paused = true
  readyState = 0
  clientWidth = 400
  clientHeight = 800
  offsetWidth = 380
  offsetHeight = 285
  offsetLeft = 10
  offsetTop = 257
  scrollWidth = 400
  scrollHeight = 800
  scrollLeft = 0
  scrollTop = 0
  clientLeft = 0
  clientTop = 0
  open = false
  animations: ReturnType<typeof animation>[] = []
  seen: string | undefined
  clip = 'none'
  dataset = new Proxy({} as Record<string, string>, {
    get: (_, key) => this.attributes.get(this.nameOf(key)),
    set: (_, key, value: string) => Boolean(this.attributes.set(this.nameOf(key), value)),
    deleteProperty: (_, key) => this.attributes.delete(this.nameOf(key)) || true,
  })
  style = {
    transform: '',
    overflow: '',
    scrollbarGutter: '',
    setProperty: (name: string, value: string) => void this.properties.set(name, value),
    removeProperty: (name: string) => void this.properties.delete(name),
    getPropertyValue: (name: string) => this.properties.get(name) ?? '',
  }
  focus = vi.fn()
  scrollBy = vi.fn()
  play = vi.fn(() => Promise.resolve())
  pause = vi.fn(() => {
    this.paused = true
  })
  load = vi.fn()

  nameOf(key: string | symbol) {
    return `data-${String(key).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`
  }
  hasAttribute(name: string) {
    return this.attributes.has(name)
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value)
  }
  removeAttribute(name: string) {
    this.attributes.delete(name)
  }
  toggleAttribute(name: string, on: boolean) {
    if (on) this.attributes.set(name, '')
    else this.attributes.delete(name)
  }
  querySelector(selector: string) {
    return this.children[selector] ?? null
  }
  querySelectorAll(selector: string) {
    return this.children[selector] ?? []
  }
  closest() {
    return this.parent ?? null
  }
  scrollTo(x: number | ScrollToOptions, y = 0) {
    if (typeof x === 'object') {
      this.scrollLeft = x.left ?? this.scrollLeft
      this.scrollTop = x.top ?? this.scrollTop
    } else [this.scrollLeft, this.scrollTop] = [x, y]
  }
  getBoundingClientRect() {
    return { left: 10, top: 257, right: 390, bottom: 542, width: 380, height: 285 }
  }
  getAnimations(_options?: GetAnimationsOptions): { finished: Promise<unknown> }[] {
    return []
  }
  append() {}
  replaceChildren() {}
  contains(_node: unknown) {
    return false
  }
  remove() {}
  setPointerCapture() {}
  requestVideoFrameCallback() {
    return 1
  }
  cancelVideoFrameCallback() {}
  animate(keyframes: Record<string, string[]>, timing: KeyframeAnimationOptions) {
    const started = animation(keyframes, timing)
    this.animations.push(started)
    return started
  }
  showModal() {
    this.open = true
  }
  close = vi.fn(() => {
    this.open = false
    this.dispatchEvent(new Event('close'))
  })
}

export class FakeImage extends FakeElement {
  complete = false
  naturalWidth = 0
  settle: Record<string, { ok: () => void; fail: () => void }> = {}
  requests: string[] = []
  get src() {
    return this.attributes.get('src') ?? ''
  }
  set src(url: string) {
    this.attributes.set('src', url)
    this.requests.push(url)
    this.complete = false
  }
  get currentSrc() {
    return this.src
  }
  decode() {
    const url = this.src
    return new Promise<void>((resolve, reject) => {
      this.settle[url] = {
        ok: () => {
          this.complete = true
          this.naturalWidth = 1080
          resolve()
        },
        fail: () => reject(new Error('decode')),
      }
    })
  }
}

export const fake = <T extends object>(props: T = {} as T) =>
  Object.assign(new FakeElement(), props) as Omit<FakeElement, keyof T> & T

export const transformOf = (el: FakeElement) => el.seen ?? el.style.transform
