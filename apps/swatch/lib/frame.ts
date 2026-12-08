'use client'
import { createContext, useContext, useEffect, useRef, useState } from 'react'

/** The frame's own options that reach into what it shows, the same for every item. Speed and zoom are the frame's too,
 * but they act on the frame from outside; these two an item has to be told. */
export interface Frame {
  /** Whether what plays in the frame plays again when it ends: a motion, an action, a line said aloud. */
  loop: boolean
  /** The whole number every chance in the frame is drawn from: the same seed, the same thing every time. */
  seed: number
  /** Changes the seed: to `seed`, or to a new one drawn at random. */
  reseed: (seed?: number) => void
}

/** The least and the greatest seed. */
export const SEEDS = [1, 999999] as const

const FrameContext = createContext<Frame>({ loop: true, seed: 1, reseed: () => {} })
export const FrameProvider = FrameContext.Provider

/** The frame's options, for whatever is drawn inside it. Outside a frame: looping, seed 1. */
export const useFrame = () => useContext(FrameContext)

/** For something that plays once by itself, as CSS animations: its round, to key it by; `again`, to play it by hand;
 * and `onAnimationEnd`, for the element its animations are in. While the frame loops, it plays again `pause` ms after
 * the last of them ends, and at once when the loop is turned on. */
export function useRounds(pause = 900) {
  const { loop } = useFrame()
  const [round, setRound] = useState(0)
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined)
  const again = () => {
    clearTimeout(wait.current)
    setRound(r => r + 1)
  }
  useEffect(() => () => clearTimeout(wait.current), [])
  const was = useRef(loop)
  useEffect(() => {
    if (was.current === loop) return
    was.current = loop
    clearTimeout(wait.current)
    if (loop) setRound(r => r + 1)
  }, [loop])
  const onAnimationEnd = () => {
    clearTimeout(wait.current)
    if (loop) wait.current = setTimeout(() => setRound(r => r + 1), pause)
  }
  return { round, again, onAnimationEnd }
}
