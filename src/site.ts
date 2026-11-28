export interface SiteLink {
  label: string
  href: string
  icon: string
  me?: boolean
}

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
  utcOffset: '+08:00',
}

export const pageColor = { light: '#fbfaf8', dark: '#161615' }
