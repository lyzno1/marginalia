// @ts-check
;(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)')

  /** @typedef {'home' | 'notes' | 'note' | 'post' | ''} Kind */
  /** @typedef {'title' | 'note'} Name */

  /**
   * @param {string} path
   * @returns {Kind}
   */
  const kind = (path) => {
    if (path === '/') return 'home'
    if (path === '/notes/') return 'notes'
    if (/^\/notes\/[^/]+\/$/.test(path)) return 'note'
    if (/^\/[^/]+\/$/.test(path)) return 'post'
    return ''
  }

  /**
   * @param {string} selector
   * @param {string} path
   */
  const link = (selector, path, inner = '') => {
    const anchors = /** @type {NodeListOf<HTMLAnchorElement>} */ (
      document.querySelectorAll(selector)
    )
    for (const a of anchors) if (a.pathname === path) return inner ? a.querySelector(inner) : a
    return null
  }

  /**
   * @param {Kind} here
   * @param {Kind} other
   * @param {string} to
   */
  const sameThread = (here, other, to) =>
    here === 'note' && other === 'note' && !!link('.thread a', to)

  /**
   * @param {Kind} here
   * @param {Kind} other
   * @param {string} to
   * @returns {[Element | null | undefined, Name] | undefined}
   */
  const pair = (here, other, to) => {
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
   * @param {ViewTransition | null} transition
   * @param {string | null | undefined} url
   */
  const name = (transition, url) => {
    if (!transition || !url) return
    const there = new URL(url)
    if (there.origin !== location.origin || there.pathname === location.pathname) return
    const here = kind(location.pathname)
    const other = kind(there.pathname)
    if (sameThread(here, other, there.pathname)) {
      transition.types.add('thread')
      return
    }
    if (still.matches) return
    const [el, vt] = pair(here, other, there.pathname) ?? []
    if (!(el instanceof HTMLElement) || !onScreen(el)) return
    el.dataset.vt = vt
    void transition.finished.finally(() => delete el.dataset.vt)
  }

  addEventListener('pageswap', (e) => name(e.viewTransition, e.activation?.entry.url))
  addEventListener('pagereveal', (e) =>
    name(e.viewTransition, globalThis.navigation?.activation?.from?.url),
  )
})()
