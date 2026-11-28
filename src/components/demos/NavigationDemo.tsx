import { Button } from '@base-ui/react/button'
import { Tabs } from '@base-ui/react/tabs'
import { Suspense, use, useState, startTransition } from 'react'
import { Frame } from './Frame'
import { VersionTabs } from './VersionTabs'
import styles from './demo.module.css'

type Route = 'home' | 'apps' | 'docs'

interface Page {
  title: string
  text: string
}

const PAGES: Record<Route, Page> = {
  home: { title: '首页', text: '最近打开的三个应用。' },
  apps: { title: '应用', text: '一共 12 个应用，按更新时间排列。' },
  docs: { title: '知识库', text: '4 个知识库，昨天同步过一次。' },
}
const ROUTES = Object.keys(PAGES) as Route[]

const DELAY = 100

function settled<T>(value: T): Promise<T> {
  const promise = Promise.resolve(value) as Promise<T> & { status: string; value: T }
  promise.status = 'fulfilled'
  promise.value = value
  return promise
}

function request(route: Route): Promise<Page> {
  return new Promise((resolve) => setTimeout(() => resolve(PAGES[route]), DELAY))
}

interface Navigation {
  route: Route
  page: Promise<Page>
}

const start = (): Navigation => ({ route: 'home', page: settled(PAGES.home) })

type Version = 'loading' | 'page'

const VERSIONS = [
  ['loading', 'loading.tsx'],
  ['page', '页面里的 Suspense'],
] as const satisfies readonly (readonly [Version, string])[]

export default function NavigationDemo() {
  const [version, setVersion] = useState<Version>('loading')
  const [nav, setNav] = useState(start)

  const changeVersion = (next: Version) => {
    setVersion(next)
    setNav(start())
  }

  const go = (route: Route) => {
    if (route === nav.route) return
    const page = request(route)
    startTransition(() => setNav({ route, page }))
  }

  return (
    <Tabs.Root value={version} onValueChange={(value) => changeVersion(value as Version)}>
      <Frame
        top={<VersionTabs versions={VERSIONS} />}
        stage={VERSIONS.map(([value]) => (
          <Tabs.Panel key={value} value={value} tabIndex={-1}>
            {version === value && (
              <div className={styles.Console}>
                <nav aria-label="页面" className={styles.ConsoleNav}>
                  {ROUTES.map((route) => (
                    <Button
                      key={route}
                      className={styles.ConsoleLink}
                      aria-current={route === nav.route ? 'page' : undefined}
                      onClick={() => go(route)}
                    >
                      {PAGES[route].title}
                    </Button>
                  ))}
                </nav>
                <div className={styles.ConsoleMain}>
                  {value === 'loading' ? (
                    <Suspense key={nav.route} fallback={<Skeleton />}>
                      <PageView page={nav.page} />
                    </Suspense>
                  ) : (
                    <Suspense fallback={<Skeleton />}>
                      <PageView page={nav.page} />
                    </Suspense>
                  )}
                </div>
              </div>
            )}
          </Tabs.Panel>
        ))}
      />
    </Tabs.Root>
  )
}

function PageView({ page }: { page: Promise<Page> }) {
  const { title, text } = use(page)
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
