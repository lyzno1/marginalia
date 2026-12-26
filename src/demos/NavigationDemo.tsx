import { Button } from '@base-ui/react/button'
import { Tabs } from '@base-ui/react/tabs'
import { Suspense, use, useLayoutEffect, useState, startTransition } from 'react'
import { Frame } from './Frame'
import { VersionTabs } from './VersionTabs'
import styles from './demo.module.css'
import type { Lang } from '../lang'

const zh = {
  pages: {
    home: { title: '首页', text: '最近打开的三个应用。' },
    apps: { title: '应用', text: '一共 12 个应用，按更新时间排列。' },
    docs: { title: '知识库', text: '4 个知识库，昨天同步过一次。' },
  },
  tabs: { loading: 'loading.tsx', page: '页面里的 Suspense' },
  navLabel: '页面',
  shown: '新页面出现：',
}

type Copy = typeof zh
type Route = keyof Copy['pages']
type Page = Copy['pages'][Route]
type Version = keyof Copy['tabs']

const COPY: Record<Lang, Copy> = {
  zh,
  en: {
    pages: {
      home: { title: 'Home', text: 'The three apps you opened last.' },
      apps: { title: 'Apps', text: '12 apps, most recently updated first.' },
      docs: { title: 'Knowledge', text: '4 knowledge bases, synced yesterday.' },
    },
    tabs: { loading: 'loading.tsx', page: 'Suspense in the page' },
    navLabel: 'Pages',
    shown: 'New page shown: ',
  },
}
const ROUTES = Object.keys(zh.pages) as Route[]

const DELAY = 100

function settled<T>(value: T): Promise<T> {
  const promise = Promise.resolve(value) as Promise<T> & { status: string; value: T }
  promise.status = 'fulfilled'
  promise.value = value
  return promise
}

function request(page: Page): Promise<Page> {
  return new Promise((resolve) => setTimeout(() => resolve(page), DELAY))
}

interface Navigation {
  route: Route
  page: Promise<Page>
  clickedAt?: number
}

const start = (pages: Copy['pages']): Navigation => ({ route: 'home', page: settled(pages.home) })

export function NavigationDemo({ lang = 'zh' }: { lang?: Lang }) {
  const { pages, tabs, navLabel, shown } = COPY[lang]
  const versions = Object.entries(tabs)
  const [version, setVersion] = useState<Version>('loading')
  const [nav, setNav] = useState(() => start(pages))
  const [elapsed, setElapsed] = useState<number>()

  const changeVersion = (next: Version) => {
    setVersion(next)
    setNav(start(pages))
    setElapsed(undefined)
  }

  const go = (route: Route) => {
    if (route === nav.route) return
    const clickedAt = performance.now()
    const page = request(pages[route])
    startTransition(() => setNav({ route, page, clickedAt }))
  }

  return (
    <Tabs.Root value={version} onValueChange={(value) => changeVersion(value as Version)}>
      <Frame
        top={<VersionTabs versions={versions} lang={lang} />}
        stage={versions.map(([value]) => (
          <Tabs.Panel key={value} value={value} tabIndex={-1}>
            {version === value && (
              <div className={styles.Console}>
                <nav aria-label={navLabel} className={styles.ConsoleNav}>
                  {ROUTES.map((route) => (
                    <Button
                      key={route}
                      className={styles.ConsoleLink}
                      aria-current={route === nav.route ? 'page' : undefined}
                      onClick={() => go(route)}
                    >
                      {pages[route].title}
                    </Button>
                  ))}
                </nav>
                <div className={styles.ConsoleMain}>
                  {value === 'loading' ? (
                    <Suspense key={nav.route} fallback={<Skeleton />}>
                      <PageView {...nav} onShown={setElapsed} />
                    </Suspense>
                  ) : (
                    <Suspense fallback={<Skeleton />}>
                      <PageView {...nav} onShown={setElapsed} />
                    </Suspense>
                  )}
                </div>
              </div>
            )}
          </Tabs.Panel>
        ))}
        bar={
          <p className={styles.Status}>
            {shown}
            {elapsed === undefined ? '—' : `${Math.round(elapsed)}ms`}
          </p>
        }
      />
    </Tabs.Root>
  )
}

interface PageViewProps extends Navigation {
  onShown: (elapsed: number) => void
}

function PageView({ page, clickedAt, onShown }: PageViewProps) {
  const { title, text } = use(page)

  useLayoutEffect(() => {
    if (clickedAt !== undefined) onShown(performance.now() - clickedAt)
  }, [clickedAt, onShown])

  return (
    <>
      <p className={styles.ConsoleTitle}>{title}</p>
      <p className={styles.ConsoleText}>{text}</p>
    </>
  )
}

function Skeleton() {
  return (
    <div aria-hidden="true">
      <p className={styles.ConsoleTitle}>
        <span className={styles.SkeletonBar} style={{ width: '3em' }} />
      </p>
      <p className={styles.ConsoleText}>
        <span className={styles.SkeletonBar} style={{ width: '11em' }} />
      </p>
    </div>
  )
}
