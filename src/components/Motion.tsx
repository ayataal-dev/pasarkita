import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/**
 * Smoothly interpolates numeric values using expo-out easing.
 * Respects prefers-reduced-motion automatically.
 */
export function useAnimatedNumber(target: number, duration = 520): number {
  const [display, setDisplay] = useState(target)
  const fromRef = useRef(target)
  const frameRef = useRef<number | null>(null)

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReduced || fromRef.current === target) {
      fromRef.current = target
      setDisplay(target)
      return
    }

    const startValue = fromRef.current
    const delta = target - startValue
    const startTime = performance.now()

    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)

    const tick = (now: number) => {
      const elapsed = now - startTime
      const t = Math.min(1, elapsed / duration)
      // Expo-out curve for crisp deceleration
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
      const current = startValue + delta * eased
      setDisplay(current)

      if (t < 1) {
        frameRef.current = requestAnimationFrame(tick)
      } else {
        fromRef.current = target
        frameRef.current = null
      }
    }

    frameRef.current = requestAnimationFrame(tick)
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    }
  }, [target, duration])

  return display
}

interface AnimatedNumberProps {
  value: number
  format: (n: number) => string
  duration?: number
  className?: string
}

export function AnimatedNumber({
  value,
  format,
  duration = 520,
  className,
}: AnimatedNumberProps) {
  const current = useAnimatedNumber(value, duration)
  return <span className={className}>{format(current)}</span>
}

export interface SegmentedOption<T extends string | number> {
  value: T
  label: string
}

interface SlidingSegmentedProps<T extends string | number> {
  options: Array<SegmentedOption<T>>
  value: T
  onChange: (next: T) => void
  ariaLabel: string
  className?: string
}

/**
 * Segmented control with a physically gliding active indicator pill.
 */
export function SlidingSegmented<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: SlidingSegmentedProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null)
  const btnRefs = useRef<Map<string | number, HTMLButtonElement>>(new Map())
  const [thumb, setThumb] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  })

  const measure = () => {
    const container = containerRef.current
    const activeBtn = btnRefs.current.get(value)
    if (!container || !activeBtn) return
    setThumb({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    })
  }

  useLayoutEffect(() => {
    measure()
  }, [value, options.length])

  useEffect(() => {
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => measure())
        : null
    if (ro && containerRef.current) ro.observe(containerRef.current)
    return () => ro?.disconnect()
  }, [value])

  return (
    <div
      ref={containerRef}
      className={`segmented sliding-segmented ${className}`}
      role="group"
      aria-label={ariaLabel}
    >
      <span
        className="segmented-thumb"
        aria-hidden="true"
        style={{
          transform: `translate3d(${thumb.left}px, 0, 0)`,
          width: `${thumb.width}px`,
          opacity: thumb.ready ? 1 : 0,
        }}
      />
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={String(opt.value)}
            ref={(el) => {
              if (el) btnRefs.current.set(opt.value, el)
              else btnRefs.current.delete(opt.value)
            }}
            type="button"
            className={active ? 'active' : ''}
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

export interface TabOption<T extends string> {
  value: T
  label: string
  count?: number
}

interface SlidingTabsProps<T extends string> {
  options: Array<TabOption<T>>
  value: T
  onChange: (next: T) => void
  ariaLabel: string
}

/**
 * Underline tabs with a smooth gliding 2px accent indicator.
 */
export function SlidingTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SlidingTabsProps<T>) {
  const listRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  })

  const measure = () => {
    const active = tabRefs.current.get(value)
    if (!active) return
    setIndicator({
      left: active.offsetLeft,
      width: active.offsetWidth,
      ready: true,
    })
  }

  useLayoutEffect(() => {
    measure()
  }, [value, options.length])

  useEffect(() => {
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => measure())
        : null
    if (ro && listRef.current) ro.observe(listRef.current)
    window.addEventListener('resize', measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [value])

  return (
    <div
      ref={listRef}
      className="underline-tabs sliding-tabs"
      role="tablist"
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) tabRefs.current.set(opt.value, el)
              else tabRefs.current.delete(opt.value)
            }}
            type="button"
            role="tab"
            aria-selected={active}
            className={`underline-tab ${active ? 'active' : ''}`}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
            {opt.count !== undefined && <span className="tab-count">{opt.count}</span>}
          </button>
        )
      })}
      <span
        className="tab-indicator"
        aria-hidden="true"
        style={{
          transform: `translate3d(${indicator.left}px, 0, 0)`,
          width: `${indicator.width}px`,
          opacity: indicator.ready ? 1 : 0,
        }}
      />
    </div>
  )
}

/**
 * Tracks a brief key change so badges or stepper numbers can run a subtle pop animation.
 */
export function usePulseKey(value: number | string, duration = 360): boolean {
  const [pulsing, setPulsing] = useState(false)
  const firstRef = useRef(true)

  useEffect(() => {
    if (firstRef.current) {
      firstRef.current = false
      return
    }
    setPulsing(true)
    const timer = window.setTimeout(() => setPulsing(false), duration)
    return () => window.clearTimeout(timer)
  }, [value, duration])

  return pulsing
}
