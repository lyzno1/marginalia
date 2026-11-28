// Everything about the author the pages print, and the page colour for what CSS can't reach.
// Nothing private goes here.

export interface SiteLink {
  label: string
  href: string
  /** A symbol in Base.astro's sprite, without its `i-` prefix. All of them are drawn the same way:
   *  outlines on the 24 grid, 1.8 stroke, kept within about 3..21, so they read as one size. */
  icon: string
  /** One of the author's own identities: rel="me" on the link, and, if it is a web page, in the
   *  home page's Person.sameAs. */
  me?: boolean
}

/** The name card's links, in this order. */
const links: SiteLink[] = [
  { label: 'GitHub', href: 'https://github.com/lyzno1', icon: 'github', me: true },
  { label: 'X', href: 'https://x.com/lyzno1', icon: 'xcom', me: true },
  { label: 'Telegram', href: 'https://t.me/lyzno1', icon: 'telegram', me: true },
  { label: '邮箱', href: 'mailto:yuanyouhuilyz@gmail.com', icon: 'mail', me: true },
  { label: 'RSS', href: '/rss.xml', icon: 'rss' },
]

export const site = {
  name: 'yyh',
  bio: 'Product engineer',
  links,
  // Times in notes/ and posts/ are wall-clock times in this offset. Only RSS needs it.
  utcOffset: '+08:00',
}

/** The page's background, --bg in style.css, as hex for what CSS can't reach: the browser's
 *  theme-color (Base.astro) and the icons and share image drawn at build time (lib/icons.ts).
 *  CSS can't import this, so a change to --bg must be made here too. */
export const pageColor = { light: '#fbfaf8', dark: '#161615' }
