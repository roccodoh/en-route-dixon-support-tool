import type { KeyboardEvent, PointerEvent } from 'react'
export function Divider({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const clamp = (n: number) => onChange(Math.max(38, Math.min(54, n)))
  function move(e: PointerEvent<HTMLDivElement>) {
    const area = e.currentTarget.parentElement!.getBoundingClientRect()
    clamp(((e.clientX - area.left) / area.width) * 100)
  }
  function key(e: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    if (e.key === 'Home') clamp(38)
    else if (e.key === 'End') clamp(54)
    else clamp(value + (e.key === 'ArrowLeft' ? -1 : 1))
  }
  return (
    <div
      className="divider"
      role="separator"
      aria-label="Radar and aircraft list split"
      aria-orientation="vertical"
      aria-valuemin={38}
      aria-valuemax={54}
      aria-valuenow={Math.round(value)}
      tabIndex={0}
      title="Drag or use arrow keys to resize"
      onKeyDown={key}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
      }}
    />
  )
}
