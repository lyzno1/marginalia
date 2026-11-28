// Prototype: the margin as the site's signature (margin.md). Three jobs:
// 1. the variant switcher, state in the hash (#v=c&ink=indigo, #view=compare&w=390);
// 2. sidenote toggles below 80rem (a disclosure: aria-expanded on the number, the note is
//    hidden="until-found" so find-in-page still reaches it);
// 3. from 80rem, place each note level with its line and push it below the one above, so
//    two notes never overlap. CSS can't do both (see margin.md, "旁注不重叠").
const root = document.documentElement
const bar = document.querySelector('.proto-bar')
const article = document.querySelector('.article')
const notes = [...document.querySelectorAll('.sn')]
const wide = matchMedia('(min-width: 80rem)')
const VARIANTS = { a: 'A 现在', b: 'B 页边', c: 'C 页边 + 墨色' }
const WIDTHS = ['390', '768', '1024', '1280', '1440']

const readHash = () => new URLSearchParams(location.hash.slice(1))
function state() {
  const p = readHash()
  return {
    view: p.get('view') === 'compare' ? 'compare' : 'single',
    v: p.get('v') in VARIANTS ? p.get('v') : 'a',
    ink: p.get('ink') === 'indigo' ? 'indigo' : 'ochre',
    w: WIDTHS.includes(p.get('w')) ? p.get('w') : '390',
    bare: p.has('bare'),
  }
}
function writeHash(s) {
  const p = new URLSearchParams()
  if (s.view === 'compare') {
    p.set('view', 'compare')
    p.set('w', s.w)
  } else p.set('v', s.v)
  if (s.v === 'c' || s.view === 'compare') p.set('ink', s.ink)
  history.replaceState(null, '', `#${p}`)
}

function apply() {
  const s = state()
  root.dataset.v = s.v
  root.dataset.ink = s.ink
  root.dataset.view = s.view
  root.toggleAttribute('data-bare', s.bare)
  for (const name of ['v', 'ink', 'w']) {
    const input = bar.querySelector(`input[name="${name}"][value="${s[name]}"]`)
    if (input) input.checked = true
  }
  if (s.view === 'compare') renderCompare(s)
  else place()
}

bar.addEventListener('change', (e) => {
  const s = state()
  s[e.target.name] = e.target.value
  writeHash(s)
  apply()
})
addEventListener('hashchange', apply)

// ---------- side by side: three frames of this page at one width, scaled to fit ----------
const compare = document.querySelector('.compare')
function renderCompare(s) {
  const w = Number(s.w)
  const gap = parseFloat(getComputedStyle(compare).columnGap) || 16
  const room = innerWidth - 2 * gap - 2 * gap
  const scale = Math.min(1, room / (3 * (w + 2)))
  const top = 48 // the caption above each frame
  const barTop = bar.getBoundingClientRect().top
  const h = Math.max(300, (barTop - gap - top) / scale)
  compare.replaceChildren(
    ...Object.entries(VARIANTS).map(([v, name]) => {
      const fig = document.createElement('figure')
      const cap = document.createElement('figcaption')
      cap.textContent = `${name}${v === 'c' ? (s.ink === 'indigo' ? '（靛青）' : '（赭石）') : ''} · ${w}px${scale < 1 ? `，缩到 ${Math.round(scale * 100)}%` : ''}`
      const frame = document.createElement('div')
      frame.className = 'frame'
      frame.style.width = `${w * scale}px`
      frame.style.height = `${h * scale}px`
      const iframe = document.createElement('iframe')
      iframe.title = name
      iframe.src = `${location.pathname}#v=${v}&ink=${s.ink}&bare`
      iframe.style.width = `${w}px`
      iframe.style.height = `${h}px`
      iframe.style.transform = `scale(${scale})`
      frame.append(iframe)
      fig.append(cap, frame)
      return fig
    }),
  )
}
addEventListener('resize', () => root.dataset.view === 'compare' && renderCompare(state()))

// ---------- sidenote toggles ----------
function setOpen(button, note, open) {
  button.setAttribute('aria-expanded', String(open))
  if (open) {
    note.removeAttribute('hidden')
    // opacity only, so it is the same under reduced motion (style.css keeps fades)
    note.firstElementChild.animate({ opacity: [0, 1] }, { duration: 120, easing: 'ease-out' })
  } else note.setAttribute('hidden', 'until-found')
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('.sn-ref')
  if (!button) return
  const note = document.getElementById(button.getAttribute('aria-controls'))
  setOpen(button, note, button.getAttribute('aria-expanded') !== 'true')
})
// find-in-page opened a note: the browser removes hidden itself, the button follows
document.addEventListener('beforematch', (e) => {
  const button = document.querySelector(`.sn-ref[aria-controls="${e.target.id}"]`)
  if (button) button.setAttribute('aria-expanded', 'true')
})
// no hidden="until-found" (Safari): the attribute is plain hidden there, which still works

// ---------- from 80rem: place the notes in the right margin ----------
function lineCentre(mark) {
  // the line the reference sits on: the last box of whatever comes just before the number
  const range = document.createRange()
  range.selectNode(mark.previousElementSibling.previousSibling)
  const rects = range.getClientRects()
  const r = rects[rects.length - 1]
  return (r.top + r.bottom) / 2
}
function place() {
  const on = wide.matches && root.dataset.v !== 'a' && root.dataset.view !== 'compare'
  if (!on) {
    for (const note of notes) note.style.removeProperty('--sn-top')
    return
  }
  const base = article.getBoundingClientRect().top
  const rem = parseFloat(getComputedStyle(root).fontSize)
  const gap = parseFloat(getComputedStyle(root).getPropertyValue('--sn-gap')) * rem
  let floor = -Infinity
  for (const note of notes) {
    const mark = document.querySelector(`.sn-ref[aria-controls="${note.id}"] + .sn-mark`)
    const half = parseFloat(getComputedStyle(note.firstElementChild).lineHeight) / 2
    const top = Math.max(lineCentre(mark) - base - half, floor)
    note.style.setProperty('--sn-top', `${top}px`)
    floor = top + note.offsetHeight + gap
  }
}
wide.addEventListener('change', place)
new ResizeObserver(place).observe(article)
void document.fonts.ready.then(place)

apply()
