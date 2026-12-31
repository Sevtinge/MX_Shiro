'use client'

import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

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

function HeatmapCells({ days, label }: { days: number[]; label?: string }) {
  return (
    <div
      className={styles.heatmap}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={!label}
    >
      <div className={styles.heatmapCells}>
        {/* Newest weeks fill from the right. Older weeks wrap below the viewport. */}
        {Array.from({ length: days.length / 7 }, (_, week) => {
          const start = days.length - (week + 1) * 7
          return (
            <div className={styles.heatmapWeek} key={start}>
              {days.slice(start, start + 7).map((count, day) => (
                <span
                  key={day}
                  data-count={label ? count : undefined}
                  data-level={Math.min(4, Math.ceil(Math.log2(count + 1)))}
                />
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function UnavailableHeatmap() {
  const [days] = useState(() =>
    Array.from({ length: COMMIT_WINDOW_DAYS }, () =>
      Math.floor(13 * Math.random() ** 4),
    ),
  )
  return (
    <>
      <HeatmapCells days={days} />
      <span className={styles.heatmapStatus} role="status">
        <span aria-hidden>!</span>
        GitHub Commits 记录不可用
      </span>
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
  if (isError) return <UnavailableHeatmap key={account} />
  if (!data) return null
  const total = data.reduce((sum, count) => sum + count, 0)
  return (
    <HeatmapCells
      days={data}
      label={`${account} 最近 ${COMMIT_WINDOW_DAYS} 天有 ${total} 次提交`}
    />
  )
}
