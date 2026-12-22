import type { ReactNode } from 'react'
import { Icon, type IconName } from './icons'

interface NoticeProps {
  tone?: 'info' | 'warning' | 'danger'
  icon?: IconName
  children: ReactNode
  action?: ReactNode
}

export const Notice = ({ tone = 'info', icon = 'alert', children, action }: NoticeProps) => (
  <div className={`notice ${tone}`}>
    <Icon name={icon} />
    <div className="notice-text">{children}</div>
    {action}
  </div>
)
