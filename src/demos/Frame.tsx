import type { ReactNode } from 'react'
import styles from './demo.module.css'

interface FrameProps {
  top?: ReactNode
  stage: ReactNode
  bar?: ReactNode
}

export function Frame({ top, stage, bar }: FrameProps) {
  return (
    <div className={styles.Frame} data-demo-frame="">
      {top && <div className={styles.Top}>{top}</div>}
      <div className={styles.Stage}>{stage}</div>
      {bar && <div className={styles.Bar}>{bar}</div>}
    </div>
  )
}
