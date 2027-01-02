'use client'

import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'

import { COMMIT_WINDOW_DAYS } from '~/lib/about-commits'

import styles from './about-card.module.css'

async function getDays(
  account: string,
  signal: AbortSignal,
): Promise<number[]> {
  const response = await fetch(
    `/api/about-commits?account=${encodeURIComponent(account)}`,
    { signal },
  )
  if (!response.ok) throw new Error('GitHub commits unavailable')
  const { days } = await response.json()
  if (
    !Array.isArray(days) ||
    days.length !== COMMIT_WINDOW_DAYS ||
    !days.every((count) => Number.isSafeInteger(count) && count >= 0)
  ) {
    throw new Error('Invalid daily commit counts')
  }
  return days
}

const emptyDays = new Array<number>(COMMIT_WINDOW_DAYS).fill(0)
const columnMs = 65
const sweepDelayMs = 500
const sweepRadius = 3.5
const stepsPerColumn = 3
const rowLag = 6 / stepsPerColumn

function HeatmapCells({
  account,
  data,
  unavailable,
}: {
  account: string
  data?: number[]
  unavailable: boolean
}) {
  const grid = useRef<HTMLDivElement>(null)
  const [front, setFront] = useState<number | null>(null)
  const [fallback, setFallback] = useState<number[]>()
  const ready = Boolean(data) || unavailable
  const resultReady = useRef(ready)

  useEffect(() => {
    resultReady.current = ready
  }, [ready])

  useEffect(() => {
    const cells = grid.current
    if (!cells) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame: number
    let start: number
    let columns: number
    let revealing = false
    let lastStep = -1

    function begin(now: number) {
      if (!cells) return
      // The newest week is first in the DOM. Older weeks wrap out of view.
      const bottom = cells.getBoundingClientRect().bottom
      columns = Array.from(cells.children).filter(
        (week) => week.getBoundingClientRect().top < bottom - 1,
      ).length
      start = now
      tick(now)
    }

    function tick(now: number) {
      if (!cells) return
      if (!columns || reduced.matches) {
        cells.style.removeProperty('--sweep')
        setFront(6)
        return
      }
      const progress = (now - start) / columnMs
      if (!revealing) {
        // Let the trailing edge clear the last tile before checking the request.
        if (progress < columns + rowLag + 2 * sweepRadius) {
          cells.style.setProperty(
            '--sweep',
            String(progress - columns - sweepRadius),
          )
          frame = requestAnimationFrame(tick)
          return
        }
        cells.style.removeProperty('--sweep')
        revealing = resultReady.current
        begin(now)
        return
      }
      // Each lower row trails by one step, matching the slope of the light.
      const step = Math.floor(progress * stepsPerColumn)
      if (step !== lastStep) {
        lastStep = step
        setFront(step - (columns - 1) * stepsPerColumn)
      }
      if (progress < columns - 1 + rowLag) frame = requestAnimationFrame(tick)
    }

    const deadline = performance.now() + sweepDelayMs
    function waitForResult(now: number) {
      if (!resultReady.current && now < deadline && !reduced.matches) {
        frame = requestAnimationFrame(waitForResult)
        return
      }
      revealing = resultReady.current
      begin(now)
    }

    frame = requestAnimationFrame(waitForResult)
    return () => {
      cancelAnimationFrame(frame)
      cells.style.removeProperty('--sweep')
    }
  }, [])

  useEffect(() => {
    if (unavailable) {
      setFallback(emptyDays.map(() => Math.floor(13 * Math.random() ** 4)))
    }
  }, [unavailable])

  const days = unavailable ? (fallback ?? emptyDays) : (data ?? emptyDays)
  const loading = !ready || front === null
  const total = loading
    ? undefined
    : data?.reduce((sum, count) => sum + count, 0)
  const label =
    total === undefined
      ? '正在加载 GitHub 提交记录'
      : `${account} 最近 ${COMMIT_WINDOW_DAYS} 天有 ${total} 次提交`

  return (
    <>
      <div
        className={styles.heatmap}
        role="img"
        aria-label={unavailable && !loading ? undefined : label}
        aria-hidden={unavailable && !loading}
      >
        <div
          ref={grid}
          className={styles.heatmapCells}
          style={
            {
              '--weeks': days.length / 7,
              '--radius': sweepRadius,
              '--slope': 1 / stepsPerColumn,
            } as React.CSSProperties
          }
        >
          {Array.from({ length: days.length / 7 }, (_, week) => {
            const start = days.length - (week + 1) * 7

            return (
              <div
                className={styles.heatmapWeek}
                key={start}
                style={{ '--week': week } as React.CSSProperties}
              >
                {days.slice(start, start + 7).map((count, day) => {
                  const pending =
                    !ready ||
                    front === null ||
                    front < day - week * stepsPerColumn
                  return (
                    <span
                      key={day}
                      style={{ '--row': day } as React.CSSProperties}
                      data-count={pending ? '...' : unavailable ? '×' : count}
                      data-level={
                        pending
                          ? 0
                          : Math.min(4, Math.ceil(Math.log2(count + 1)))
                      }
                    >
                      <i aria-hidden="true">
                        {pending ? null : unavailable ? '×' : count}
                      </i>
                    </span>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
      {unavailable && !loading && (
        <span className={styles.heatmapStatus} role="status">
          <span aria-hidden>!</span>
          GitHub Commits 记录不可用
        </span>
      )}
    </>
  )
}

export function CommitHeatmap({ account }: { account: string }) {
  const { data, isError } = useQuery({
    queryKey: ['about-commits', account, COMMIT_WINDOW_DAYS],
    queryFn: ({ signal }) => getDays(account, signal),
    retry: false,
    networkMode: 'always',
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    meta: { persist: false },
  })
  return (
    <HeatmapCells
      key={account}
      account={account}
      data={data}
      unavailable={isError}
    />
  )
}
