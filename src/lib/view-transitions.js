// @ts-check
;(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)')

  /** @param {string} path */
  const kind = (path) =>
    path === '/'
      ? 'home'
      : path === '/notes/'
        ? 'notes'
        : /^\/notes\/[^/]+\/$/.test(path)
          ? 'note'
          : /^\/[^/]+\/$/.test(path)
            ? 'post'
            : ''

  /**
   * @param {string} selector
   * @param {string} path
   */
  const link = (selector, path, inner = '') => {
    for (const a of document.querySelectorAll(selector)) {
      if (/** @type {HTMLAnchorElement} */ (a).pathname === path)
        return inner ? a.querySelector(inner) : a
    }
    return null
  }

  /**
   * @param {URL} there
   * @returns {[Element | null | undefined, string] | undefined}
   */
  const pair = (there) => {
    const to = there.pathname
    if (there.origin !== location.origin || to === location.pathname) return
    const here = kind(location.pathname)
    const other = kind(to)
    const h1 = document.querySelector('.article > h1:has(+ .date)')
    if (here === 'post' && h1) {
      if (other === 'home') return [h1, 'title']
      if (other === 'notes' && document.getElementById('sources')) return [h1, 'title']
      if (other === 'note' && link('#sources a', to)) return [h1, 'title']
      return
    }
    if (other === 'post') {
      if (here === 'home') return [link('.post-list-title', to), 'title']
      if (here === 'notes') return [link('.post-block', to, '.post-title'), 'title']
      if (here === 'note') return [link('.sources .grown a', to), 'title']
      return
    }
    if (here === 'note' && (other === 'notes' || other === 'home'))
      return [document.querySelector('.note'), 'note']
    if (other === 'note' && (here === 'notes' || here === 'home')) {
      const row = document.getElementById(`n-${decodeURIComponent(to.split('/')[2])}`)
      return [row?.querySelector('.entry'), 'note']
    }
  }

  /** @param {Element} el */
  const onScreen = (el) => {
    const r = el.getBoundingClientRect()
    return r.bottom > 0 && r.top < innerHeight
  }

  /** @param {Element} el */
  const breaks = (el) => {
    const text = el.firstChild
    if (!(text instanceof Text)) return ''
    const range = document.createRange()
    const at = []
    let top = -Infinity
    for (let i = 0; i < text.length; i++) {
      range.setStart(text, i)
      range.setEnd(text, i + 1)
      const r = range.getBoundingClientRect()
      if (r.width && r.top > top + r.height / 2) {
        at.push(i)
        top = r.top
      }
    }
    return at.join()
  }

  /**
   * @param {{ finished: Promise<void> } | null} transition
   * @param {string | null | undefined} there
   * @param {boolean} reveal
   */
  const name = (transition, there, reveal) => {
    if (!transition || !there || still.matches) return
    const [el, vt] = pair(new URL(there)) ?? []
    const shown = el instanceof HTMLElement && onScreen(el) ? el : null
    if (shown && vt) shown.dataset.vt = vt
    const lines = shown && breaks(shown)
    const nav = globalThis.navigation
    if (!reveal) nav?.updateCurrentEntry({ state: lines })
    if (!shown) return
    if (reveal && nav?.activation?.from?.getState() !== lines) return void delete shown.dataset.vt
    void transition.finished.finally(() => delete shown.dataset.vt)
  }

  addEventListener('pageswap', (e) => name(e.viewTransition, e.activation?.entry.url, false))
  addEventListener('pagereveal', (e) =>
    name(e.viewTransition, globalThis.navigation?.activation?.from?.url, true),
  )
})()
