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

  /**
   * @param {{ finished: Promise<void> } | null} transition
   * @param {string | null | undefined} there
   */
  const name = (transition, there) => {
    if (!transition || !there || still.matches) return
    const [el, vt] = pair(new URL(there)) ?? []
    if (!(el instanceof HTMLElement) || !onScreen(el)) return
    el.dataset.vt = vt
    void transition.finished.finally(() => delete el.dataset.vt)
  }

  addEventListener('pageswap', (e) => name(e.viewTransition, e.activation?.entry.url))
  addEventListener('pagereveal', (e) =>
    name(e.viewTransition, globalThis.navigation?.activation?.from?.url),
  )
})()
