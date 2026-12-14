const icons = {
  moon: 'M20.5 14.2A9 9 0 0 1 9.8 3.5 9 9 0 1 0 20.5 14.2Z',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  logout: 'M10 4H5q-2 0-2 2v12q0 2 2 2h5m-1-8h12m-5-5 5 5-5 5',
  down: 'm6 9 6 6 6-6',
  plus: 'M5 12h14m-7-7v14',
  close: 'M6 6l12 12M6 18 18 6',
  copy: 'M11 9h8q2 0 2 2v8q0 2-2 2h-8q-2 0-2-2v-8q0-2 2-2ZM15 5q0-2-2-2H5q-2 0-2 2v8q0 2 2 2',
}

export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[name]} />
    </svg>
  )
}

export function Brand() {
  return <span className="wordmark">Dagens <span>tall</span></span>
}
