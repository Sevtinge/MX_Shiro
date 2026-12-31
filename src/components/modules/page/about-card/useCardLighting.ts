'use client'

import { useEffect, useRef } from 'react'

import styles from './about-card.module.css'

// The broad card glow and the short-range tile lighting share one pointer.
const tileLightRadius = 150

export function useCardLighting() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const group = ref.current
    if (!group) return
    const enabled = window.matchMedia(
      '(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)',
    )
    let frame = 0
    let pointer: { x: number; y: number } | null = null
    let litTiles = new Set<HTMLElement>()

    function clear() {
      pointer = null
      cancelAnimationFrame(frame)
      frame = 0
      group?.removeAttribute('data-lighting')
      for (const tile of litTiles) tile.style.removeProperty('--light-strength')
      litTiles.clear()
    }

    function paint() {
      frame = 0
      if (!pointer || !group) return
      const { x, y } = pointer
      const cards = Array.from(
        group.querySelectorAll<HTMLElement>('article'),
        (card) => {
          const rect = card.getBoundingClientRect()
          return {
            card,
            localX: x - rect.left - card.clientLeft,
            localY: y - rect.top - card.clientTop,
          }
        },
      )
      const grid = group.querySelector<HTMLElement>(`.${styles.heatmapCells}`)
      const bounds = grid?.getBoundingClientRect()
      const lights = []
      if (
        grid &&
        bounds?.width &&
        x >= bounds.left - tileLightRadius &&
        x <= bounds.right + tileLightRadius &&
        y >= bounds.top - tileLightRadius &&
        y <= bounds.bottom + tileLightRadius
      ) {
        for (const tile of grid.querySelectorAll<HTMLElement>('[data-level]')) {
          const rect = tile.getBoundingClientRect()
          const cx = rect.left + rect.width / 2
          const cy = rect.top + rect.height / 2
          if (cy >= bounds.bottom) continue // Older weeks wrap below the clipped grid.
          const dx = x - cx
          const dy = y - cy
          const distance = Math.hypot(dx, dy)
          if (distance >= tileLightRadius) continue
          // A light above the surface gives a soft reversal as it crosses a tile.
          const length = Math.hypot(distance, rect.width / 2)
          lights.push({
            tile,
            nx: dx / length,
            ny: dy / length,
            strength: (1 - (distance / tileLightRadius) ** 2) ** 2,
          })
        }
      }

      group.setAttribute('data-lighting', '')
      for (const { card, localX, localY } of cards) {
        card.style.setProperty('--glow-x', `${localX}px`)
        card.style.setProperty('--glow-y', `${localY}px`)
      }
      const next = new Set<HTMLElement>()
      for (const { tile, nx, ny, strength } of lights) {
        next.add(tile)
        tile.style.setProperty('--edge-x', `${(-2 * nx).toFixed(2)}px`)
        tile.style.setProperty('--edge-y', `${(-2 * ny).toFixed(2)}px`)
        tile.style.setProperty('--light-strength', strength.toFixed(3))
      }
      for (const tile of litTiles) {
        if (!next.has(tile)) tile.style.removeProperty('--light-strength')
      }
      litTiles = next
    }

    function schedule() {
      if (pointer && !frame) frame = requestAnimationFrame(paint)
    }
    function move(event: PointerEvent) {
      if (!enabled.matches || event.pointerType !== 'mouse') return clear()
      pointer = { x: event.clientX, y: event.clientY }
      schedule()
    }

    group.addEventListener('pointermove', move)
    group.addEventListener('pointerleave', clear)
    group.addEventListener('pointercancel', clear)
    window.addEventListener('blur', clear)
    window.addEventListener('scroll', schedule, true)
    enabled.addEventListener('change', clear)
    return () => {
      group.removeEventListener('pointermove', move)
      group.removeEventListener('pointerleave', clear)
      group.removeEventListener('pointercancel', clear)
      window.removeEventListener('blur', clear)
      window.removeEventListener('scroll', schedule, true)
      enabled.removeEventListener('change', clear)
      clear()
    }
  }, [])
  return ref
}
