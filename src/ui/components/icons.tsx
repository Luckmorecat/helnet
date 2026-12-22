const paths = {
  quarter: 'M4 19V9m5 10V5m5 14v-7m5 7V8',
  history: 'M4 6h16M4 12h16M4 18h10',
  calendar: 'M5 6h14v14H5zM5 10.500h14M9 3.500v4m6-4v4',
  settings: 'M4 7h9m5 0h2M4 17h2m5 0h9M15.500 4.500v5M8.500 14.500v5',
  left: 'm14.500 5-7 7 7 7',
  right: 'm9.500 5 7 7-7 7',
  edit: 'm5 19 .8-3.800L16 5l3 3L8.800 18.200z',
  delete: 'M5 7h14M10 7V4.500h4V7m-7.500 0 1 12.500h9l1-12.500',
  plus: 'M12 5v14M5 12h14',
  close: 'm6 6 12 12M18 6 6 18',
  copy: 'M9 9h10v11H9zM15 9V4H5v11h4',
  check: 'm5 12.500 4.500 4.500L19 7.500',
  alert: 'M12 4 2.500 20h19zM12 10v4.500m0 2.200v.3',
  download: 'M12 4v11m-4.500-4.500L12 15l4.500-4.500M5 20h14',
  upload: 'M12 15V4M7.500 8.500 12 4l4.500 4.500M5 20h14',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
}

export type IconName = keyof typeof paths

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d={paths[name]} />
  </svg>
)
