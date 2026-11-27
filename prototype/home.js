// Home structures prototype (home.md). One script for home.html and notes.html:
// 1. turn the content (home-data.js) into the same markup src/pages/index.astro writes, with
//    the same rows, dates and thread lane as src/lib/content.ts (loadSite);
// 2. lay that markup out as variant A, B or C (home.html) or the notes page (notes.html);
// 3. the switcher, state in the hash: #v=a&c=now, #view=compare&w=390&c=later.
import { CONTENT } from './home-data.js'

const root = document.documentElement
const page = document.body.dataset.page // 'home' | 'notes'
const bar = document.querySelector('.proto-bar')
const out = document.querySelector('.page')
const VARIANTS = { a: 'A 文章 + 最近碎念', b: 'B 只放文章', c: 'C 混排，文章做轻' }
const WIDTHS = ['320', '390', '768', '1024', '1440']

// ---------- content.ts, ported ----------
function stamp(key) {
  const [, y, mo, d, h, mi] = /^(\d{4})-(\d{2})-(\d{2})[ -](\d{2}):?(\d{2})$/.exec(key)
  return { key: `${y}-${mo}-${d} ${h}:${mi}`, y: +y, mo: +mo, d: +d, time: `${h}:${mi}`, iso: `${y}-${mo}-${d}T${h}:${mi}` }
}
const monthDay = (s) => `${s.mo}月${s.d}日`
const noteHref = (id) => `/notes/${id}/`
const postHref = (slug) => `/${slug}/`
const keyOf = (i) => `${i.kind}:${i.id}`

function itemsOf(set) {
  const items = [
    ...set.notes.map((n) => ({ kind: 'note', id: n.id, stamp: stamp(n.id), entry: n })),
    ...set.posts.map((p) => ({ kind: 'post', id: p.slug, stamp: stamp(p.date), entry: p })),
  ]
  // newest first; a post goes above a note written in the same minute
  return items.sort((a, b) =>
    a.stamp.key === b.stamp.key ? (a.kind === 'post' ? -1 : 1) : a.stamp.key < b.stamp.key ? 1 : -1,
  )
}

/** The rows loadSite() gives index.astro, for any list of items (threads within that list). */
function rowsOf(items) {
  const present = new Set(items.map(keyOf))
  const parent = new Map()
  const find = (k) => {
    const p = parent.get(k) ?? k
    if (p === k) return k
    const r = find(p)
    parent.set(k, r)
    return r
  }
  const join = (a, b) => present.has(a) && present.has(b) && parent.set(find(a), find(b))
  for (const i of items) {
    if (i.kind === 'note' && i.entry.reply_to) join(keyOf(i), `note:${i.entry.reply_to}`)
    if (i.kind === 'post') for (const id of i.entry.from ?? []) join(keyOf(i), `note:${id}`)
  }
  const groups = new Map()
  for (const i of items) {
    const r = find(keyOf(i))
    if (!groups.has(r)) groups.set(r, [])
    groups.get(r).push(i)
  }
  const threadOf = new Map()
  const threads = []
  for (const g of groups.values()) {
    if (g.length < 2) continue
    const t = { items: [...g].reverse(), post: g.find((i) => i.kind === 'post')?.entry }
    threads.push(t)
    for (const i of g) threadOf.set(keyOf(i), t)
  }
  const index = new Map(items.map((i, n) => [keyOf(i), n]))
  const spans = threads
    .map((t) => {
      const ns = t.items.map((i) => index.get(keyOf(i)))
      return { thread: t, top: Math.min(...ns), bottom: Math.max(...ns) }
    })
    .sort((a, b) => a.top - b.top)
  const drawn = []
  for (const s of spans) if (!drawn.some((d) => s.top <= d.bottom && d.top <= s.bottom)) drawn.push(s)

  let lastDay = ''
  let lastYear = 0
  return items.map((item, n) => {
    const day = item.stamp.key.slice(0, 10)
    let date
    if (day !== lastDay) {
      date = { text: monthDay(item.stamp), year: item.stamp.y !== lastYear ? item.stamp.y : undefined }
      lastDay = day
      lastYear = item.stamp.y
    }
    let lane = { kind: 'none' }
    const span = drawn.find((d) => n >= d.top && n <= d.bottom)
    if (span) {
      lane =
        threadOf.get(keyOf(item)) === span.thread
          ? { kind: 'node', end: n === span.top ? 'top' : n === span.bottom ? 'bottom' : undefined }
          : { kind: 'pass' }
    }
    return { item, date, lane, thread: threadOf.get(keyOf(item)) }
  })
}

// ---------- index.astro's markup ----------
const laneClass = (r) =>
  ['lane', r.lane.kind === 'none' ? 'none' : r.lane.kind === 'pass' ? 'pass' : '', r.lane.end ?? '']
    .filter(Boolean)
    .join(' ')

function threadText(r) {
  if (r.item.kind !== 'note') return ''
  const parts = []
  const to = r.item.entry.reply_to
  if (to) parts.push(`接 ${monthDay(stamp(to))}`)
  if (r.thread?.post) parts.push(`已长成《${r.thread.post.title}》`)
  return parts.length ? `，${parts.join('，')}` : ''
}

function extras(note) {
  let html = ''
  if (note.links?.length)
    html += `<div class="links">${note.links
      .map((l) => `<a class="link" href="${l.url}"><svg class="icon" aria-hidden="true"><use href="#i-link"></use></svg><span class="link-title">${l.title}</span><span class="link-host">${l.host}</span></a>`)
      .join('')}</div>`
  if (note.images?.length)
    html += `<div class="gallery n${note.images.length}">${note.images
      .map((i) => `<button type="button" aria-label="看大图"><img src="${i.src}" alt="${i.alt}" loading="lazy"></button>`)
      .join('')}</div>`
  return html
}

function postMeta(post) {
  return `<p class="meta"><span>文章</span><span class="sep"></span><span>约 ${post.minutes} 分钟</span>${
    post.from ? `<span class="sep"></span><a href="${postHref(post.slug)}#sources">长自 ${post.from.length} 条碎念</a>` : ''
  }</p>`
}

/** One feed row. light: C's post, a title line instead of a block. */
function row(r, { light = false, h = 'h2' } = {}) {
  const { item } = r
  const isPost = item.kind === 'post'
  const date = r.date
    ? `<${h} class="day-date">${r.date.year ? `<span class="year">${r.date.year}</span>` : ''}${r.date.text}</${h}>`
    : ''
  const dot = r.lane.kind === 'node' ? `<i${isPost ? ' class="post"' : ''}></i>` : ''
  let entry
  if (isPost) {
    const post = item.entry
    entry = light
      ? `<a class="post-title" href="${postHref(post.slug)}">${post.title}</a>${postMeta(post)}`
      : `<a class="post-block" href="${postHref(post.slug)}"><span class="post-title">${post.title}</span><span class="post-excerpt">${post.summary}</span></a>${postMeta(post)}`
  } else {
    const t = threadText(r)
    entry = `${item.entry.html}${extras(item.entry)}<p class="meta"><a href="${noteHref(item.id)}"><time datetime="${item.stamp.iso}">${item.stamp.time}</time></a>${t ? `<span class="sr">${t}</span>` : ''}</p>`
  }
  return `<article class="row${isPost ? ' is-post' : ''}" id="${isPost ? 'p' : 'n'}-${item.id}">${date}<div class="${laneClass(r)}">${dot}</div><div class="body"><div class="entry">${entry}</div></div></article>`
}

function feed(items, { tag = 'main', light = false, h = 'h2', cls = '', lane: drawLane = true } = {}) {
  const rows = drawLane ? rowsOf(items) : rowsOf(items).map((r) => ({ ...r, lane: { kind: 'none' } }))
  const lane = rows.some((r) => r.lane.kind !== 'none')
  return `<${tag} class="t${lane ? ' has-lane' : ''}${cls ? ` ${cls}` : ''}">${rows.map((r) => row(r, { light, h })).join('')}</${tag}>`
}

// ---------- the new pieces: the post list, section labels ----------
/** B: one post a line, title and date; the year on the first post of each year, as the feed does. */
function postList(posts) {
  let lastYear = 0
  const items = itemsOf({ posts, notes: [] })
  return `<section class="home-sec" aria-labelledby="h-posts"><h2 class="sec-h" id="h-posts">文章</h2><ul class="post-list">${items
    .map((i) => {
      const year = i.stamp.y !== lastYear ? i.stamp.y : undefined
      lastYear = i.stamp.y
      return `<li><a class="post-list-title" href="${postHref(i.id)}">${i.entry.title}</a><time class="post-date" datetime="${i.stamp.iso}">${year ? `<span class="year">${year}</span>` : ''}${monthDay(i.stamp)}</time></li>`
    })
    .join('')}</ul></section>`
}

/** A: the same rows grouped by year. One heading per year, and a row's date is only "11月12日". */
function postYears(posts) {
  const years = []
  for (const i of itemsOf({ posts, notes: [] })) {
    const last = years.at(-1)
    if (last?.y === i.stamp.y) last.items.push(i)
    else years.push({ y: i.stamp.y, items: [i] })
  }
  return `<section class="home-sec" aria-labelledby="h-posts"><h2 class="sec-h" id="h-posts">文章</h2><div class="post-years">${years
    .map(
      (g) =>
        `<div class="post-year"><h3 class="year-h">${g.y}</h3><ul class="post-list">${g.items
          .map((i) => `<li><a class="post-list-title" href="${postHref(i.id)}">${i.entry.title}</a><time class="post-date" datetime="${i.stamp.iso}">${monthDay(i.stamp)}</time></li>`)
          .join('')}</ul></div>`,
    )
    .join('')}</div></section>`
}

function card(s, { notesLink = false } = {}) {
  const notes = notesLink ? `<a href="${notesUrl(s)}">碎念</a>` : ''
  return `<header class="card"><div class="card-head"><img src="img/home/avatar-1x.webp" srcset="img/home/avatar-1x.webp 1x, img/home/avatar-2x.webp 2x, img/home/avatar-3x.webp 3x" alt="yyh 的头像" loading="eager" decoding="sync" fetchpriority="high" width="56" height="56" class="avatar"><div><h1 class="name">yyh</h1><p class="bio">Still figuring things out.</p></div></div><nav class="card-links" aria-label="联系">${notes}<a href="https://github.com/lyzno1" rel="me"><svg class="icon"><use href="#i-github"></use></svg>GitHub</a><a href="mailto:yuanyouhuilyz@gmail.com" rel="me"><svg class="icon"><use href="#i-mail"></use></svg>邮箱</a><a href="/rss.xml"><svg class="icon"><use href="#i-rss"></use></svg>RSS</a></nav></header>`
}

const notesUrl = (s) => `notes.html#v=${s.v}&c=${s.c}`
const homeUrl = (s) => `home.html#v=${s.v}&c=${s.c}`

function renderHome(s) {
  const set = CONTENT[s.c]
  if (s.v === 'c') return card(s) + feed(itemsOf(set), { light: true })
  if (s.v === 'b') return card(s, { notesLink: true }) + `<main class="home-main">${postList(set.posts)}</main>`
  const posts = postYears(set.posts)
  // the latest 3 notes, with no lane: they are seldom one thread, so it would only be stubs
  const latest = itemsOf({ posts: [], notes: set.notes }).slice(0, 3)
  const notes = `<section class="home-sec" aria-labelledby="h-notes"><h2 class="sec-h" id="h-notes">碎念</h2>${feed(latest, { tag: 'div', h: 'h3', lane: false })}<a class="back more" href="${notesUrl(s)}">全部碎念<span aria-hidden="true">→</span></a></section>`
  return card(s) + `<main class="home-main">${posts}${notes}</main>`
}

/** notes.html: every note, plus a post that grew from a thread, so the lane still ends in it. */
function renderNotes(s) {
  const set = CONTENT[s.c]
  const grown = set.posts.filter((p) => p.from?.length)
  return `<a class="back" href="${homeUrl(s)}"><span aria-hidden="true">←</span>yyh</a><header class="article"><h1>碎念</h1></header>${feed(itemsOf({ posts: grown, notes: set.notes }), { cls: 'notes-feed' })}`
}

// ---------- the switcher ----------
function state() {
  const q = new URLSearchParams(location.hash.slice(1))
  return {
    view: page === 'home' && q.get('view') === 'compare' ? 'compare' : 'single',
    v: q.get('v') in VARIANTS ? q.get('v') : 'a',
    c: q.get('c') === 'later' ? 'later' : 'now',
    w: WIDTHS.includes(q.get('w')) ? q.get('w') : '390',
    bare: q.has('bare'),
  }
}
function writeHash(s) {
  const q = new URLSearchParams()
  if (s.view === 'compare') {
    q.set('view', 'compare')
    q.set('w', s.w)
  } else q.set('v', s.v)
  q.set('c', s.c)
  history.replaceState(null, '', `#${q}`)
}

let shown = ''
function apply() {
  const s = state()
  root.dataset.v = s.v
  root.dataset.c = s.c
  root.dataset.view = s.view
  root.toggleAttribute('data-bare', s.bare)
  for (const name of ['v', 'c', 'w']) {
    const input = bar.querySelector(`input[name="${name}"][value="${s[name]}"]`)
    if (input) input.checked = true
  }
  for (const a of bar.querySelectorAll('[data-href]'))
    a.href = a.dataset.href.replace('{v}', s.v).replace('{c}', s.c).replace('{w}', s.w)
  if (s.view === 'compare') return renderCompare(s)
  const key = `${page}:${s.v}:${s.c}`
  if (key === shown) return
  shown = key
  out.innerHTML = page === 'home' ? renderHome(s) : renderNotes(s)
  document.title = page === 'home' ? `原型 · 首页 ${s.v.toUpperCase()}` : '原型 · 碎念'
  // a row the hash can't point at (the hash holds the state), so :target is never set here
}

bar.addEventListener('change', (e) => {
  const s = state()
  s[e.target.name] = e.target.value
  writeHash(s)
  apply()
})
addEventListener('hashchange', apply)

// ---------- side by side: three frames at one width, scaled to fit ----------
const compare = document.querySelector('.compare')
function renderCompare(s) {
  shown = ''
  const w = Number(s.w)
  const gap = 16
  const room = innerWidth - 4 * gap
  const scale = Math.min(1, room / (3 * (w + 2)))
  const barTop = bar.getBoundingClientRect().top
  const h = Math.max(300, (barTop - gap - 48) / scale)
  compare.replaceChildren(
    ...Object.entries(VARIANTS).map(([v, name]) => {
      const fig = document.createElement('figure')
      const cap = document.createElement('figcaption')
      cap.textContent = `${name} · ${s.c === 'later' ? '一年后（示例）' : '现在'} · ${w}px${scale < 1 ? `，缩到 ${Math.round(scale * 100)}%` : ''}`
      const frame = document.createElement('div')
      frame.className = 'frame'
      frame.style.width = `${w * scale}px`
      frame.style.height = `${h * scale}px`
      const iframe = document.createElement('iframe')
      iframe.title = name
      iframe.src = `${location.pathname}#v=${v}&c=${s.c}&bare`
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

// ---------- Base.astro's lightbox, delegated since the rows are rebuilt ----------
const box = document.querySelector('.lightbox')
const big = box.querySelector('img')
document.addEventListener('click', (e) => {
  const b = e.target.closest('.gallery button')
  if (!b) return
  const img = b.querySelector('img')
  big.src = img.src
  big.alt = img.alt
  box.showModal()
})
box.addEventListener('click', () => box.close())

apply()
