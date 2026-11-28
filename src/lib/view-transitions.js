// Page transitions (style.css, "page transitions"). Pages crossfade by themselves; this names
// the one element a navigation carries over, so it moves instead: a post's title between a
// list and the post, a note between the feed and its page. The name goes on that element only,
// and only until the transition ends: two of one name skip the transition, and a name left on
// a page kept for the back button would join its next transition. Base.astro inlines this at
// the start of <body>, ahead of #fold: pagereveal fires before the first frame, which a module
// script can miss (and Base.astro says why not in <head>).
// Firefox has no cross-document view transitions; it fires neither event and just navigates.
;(() => {
  // Reduced motion: nothing moves, things still fade (README, "设计"). So no names, only the
  // crossfade, where the usual advice is to turn the transition off.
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
   * The link to `path` among `selector`, or the element `inner` picks inside it.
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
   * This page's half of the pair for a navigation between here and `there`, as [element, name].
   * `old`: this is the page being left. Between two posts it is always the destination's title,
   * from the pager into the h1, whichever way you go.
   * @param {URL} there
   * @param {boolean} old
   * @returns {[Element | null | undefined, string] | undefined}
   */
  const pair = (there, old) => {
    const to = there.pathname
    if (there.origin !== location.origin || to === location.pathname) return
    const here = kind(location.pathname)
    const other = kind(to)
    // a post's page is the one whose h1 has a date under it (the 404's has none)
    const h1 = document.querySelector('.article > h1:has(+ .date)')
    if (here === 'post' && h1) {
      if (other === 'home') return [h1, 'title']
      // the notes page shows the posts that grew from notes: the ones with a source list
      if (other === 'notes' && document.getElementById('sources')) return [h1, 'title']
      if (other === 'note' && link('#sources a', to)) return [h1, 'title']
      if (other === 'post')
        return [
          old ? link('.pager-link', to, '.pager-title') : link('.pager-link', to) && h1,
          'title',
        ]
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

  /**
   * @param {{ finished: Promise<void> } | null} transition
   * @param {string | undefined} there
   * @param {boolean} old
   */
  const name = (transition, there, old) => {
    if (!transition || !there || still.matches) return
    const [el, vt] = pair(new URL(there), old) ?? []
    if (!(el instanceof HTMLElement)) return
    // style.css turns data-vt into the view-transition-name
    el.dataset.vt = vt
    // A skipped transition rejects `finished` (Chrome's "Page already revealed", seen on every
    // navigation under `astro dev`): clear the name either way, and handle the rejection so it
    // isn't an uncaught error.
    const clear = () => delete el.dataset.vt
    transition.finished.then(clear, clear)
  }

  addEventListener('pageswap', (e) => name(e.viewTransition, e.activation?.entry.url, true))
  addEventListener('pagereveal', (e) =>
    // @ts-ignore: TypeScript's DOM lib may not have the Navigation API yet
    name(e.viewTransition, globalThis.navigation?.activation?.from?.url, false),
  )
})()
