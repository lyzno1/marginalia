import type { ReactNode } from 'react'
import styles from './demo.module.css'

interface FrameProps {
  /** Controls that change what the stage shows, such as tabs: above it, read first. */
  top?: ReactNode
  /** The live demo. */
  stage: ReactNode
  /** Status and secondary actions: below it. Left out when there is nothing to show. */
  bar?: ReactNode
}

/** A demo block: the stage in the middle, after the Base UI docs' demos, in the site's style.
    The frame only lays things out; it owns no behaviour. */
export function Frame({ top, stage, bar }: FrameProps) {
  return (
    <div className={styles.Frame} data-demo-frame="">
      {top && <div className={styles.Top}>{top}</div>}
      <div className={styles.Stage}>{stage}</div>
      {bar && <div className={styles.Bar}>{bar}</div>}
    </div>
  )
}
