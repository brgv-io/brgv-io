/* An agent living in its nest by its temperament (./temperament.ts): it breathes and blinks at its own pace, glances
   about, sways or hops if that is its way, and notices the pointer as it would. No element and no clock of its own: a
   caller steps it with the time and where the pointer is, and paints what it gets. It remembers where its eyes are
   and what it is in the middle of, so it is stepped forward, a frame at a time; given the same seed and the same
   steps it does the same things. */
import { actionDefaults, agentAction, type AgentActionPlay } from './agent-actions.ts'
import { sphereMotionOf, type CharacterLook } from './agent-body.ts'
import { nestOf, type LoopFrame } from './play.ts'
import { sphereFrame, sphereStill, type SphereGeometry, type SphereMotion } from './sphere-motion.ts'
import type { Temperament } from './temperament.ts'
import { mouthAt, type Utterance } from '@brgv/voice'
import type { Moment } from './voice.ts'

/** Where the pointer is, in the stage's own units (the px the nests are laid out in). */
export interface Seen { x: number; y: number }

export interface Life {
  /** The agent at `now` ms, the pointer at `seen` or nowhere. `now` must not go back. */
  readonly step: (now: number, seen: Seen | null) => LoopFrame
  /** It says `u` from `now`: its head nods `nod` degrees on each syllable. The sound is the caller's (./speak.ts). */
  readonly say: (now: number, u: Utterance, nod: number) => void
  /** What has happened to it since this was last asked, in order: what a caller gives a sound to (./voice.ts, CALLS). */
  readonly happened: () => Moment[]
  /** What it is up to, for a caller that shows it and for tests. */
  readonly is: () => { watching: boolean; hopping: boolean; gaze: { x: number; y: number }; blinks: number; hops: number }
}

/** The engine's blink clock is set this long, so it never blinks by itself: the life says when. */
const BLINK_CLOCK = 10000
const STILL = { x: 0, y: 0 }

/** A small seeded generator (mulberry32): the same seed, the same life. */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** `look` living in the nest at column `col` by `temper`. */
export function lifeOf(look: CharacterLook, temper: Temperament, g: SphereGeometry, col: number, seed = 1): Life {
  const rand = seeded(seed * 7919 + col * 104729 + 1)
  const cell = { col, row: 0 }
  const nest = nestOf(g, col)
  const pitch = g.cell + g.gap
  const pace = { breath: temper.breath, breathDepth: temper.breathDepth, blinkEvery: BLINK_CLOCK, blink: temper.blink }
  const sitting: SphereMotion = { ...sphereMotionOf(look), ...pace }
  const still = sphereStill(sitting, g, cell)
  // Its hop: a bounce, lower and with one small bounce after it. Made when it first hops.
  let hop: { play: AgentActionPlay; m: SphereMotion } | undefined
  const hopOf = () => {
    if (!hop) {
      const bounce = agentAction('bounce')!
      const m: SphereMotion = { ...sphereMotionOf(look, { ...actionDefaults(bounce), height: temper.hopHeight, hang: 380, bounces: 1 }), ...pace }
      hop = { play: bounce.play(m, g, { from: cell, to: cell }), m }
    }
    return hop
  }

  const around = (mean: number) => mean * (0.5 + rand())
  const blinkGap = () => Math.min(9500, Math.max(temper.blink + 200, temper.blinkEvery * (1 + temper.blinkJitter * (rand() * 2 - 1))))
  const glance = () => ({
    x: (rand() < 0.5 ? -1 : 1) * temper.glanceReach * (0.6 + 0.4 * rand()),
    y: temper.gazeUp + (rand() - 0.5) * 0.5 * temper.glanceReach,
  })

  let last: number | undefined
  let rested = 0                       // when it last came to rest
  let hopAt: number | null = null      // when the hop it is in started
  const gaze = { x: 0, y: temper.gazeUp }
  let perked = 0, tilted = 0
  let blinkAt = -Infinity, nextBlink = 0
  let glanceTo = { x: 0, y: 0 }, glanceEnd = -Infinity, nextGlance = 0
  let nextHop = 0
  let nearSince: number | null = null, watching = false, watchSince = 0, boredUntil = 0, greeted = false
  let blinks = 0, hops = 0
  let saying: { at: number; u: Utterance; nod: number } | null = null
  let moments: Moment[] = []
  let wiggleAt = -Infinity             // when it last began to wiggle

  const startHop = (now: number) => {
    hopAt = now
    hops++
    nextHop = now + around(temper.hopEvery || 5000)
    const h = hopOf()
    return { ...h.play.at(0, 0), m: h.m }
  }

  const step = (now: number, seen: Seen | null): LoopFrame => {
    if (last === undefined) {
      nextBlink = now + blinkGap() * rand()
      nextGlance = now + around(temper.glanceEvery)
      nextHop = now + around(temper.hopEvery)
      rested = now
    }
    const dt = Math.min(100, Math.max(0, now - (last ?? now)))
    last = now

    // Its blinks, on its own uneven clock.
    if (temper.blinkEvery > 0 && now >= nextBlink) {
      blinkAt = now
      blinks++
      nextBlink = now + blinkGap()
    }

    const blinking = () => (now - blinkAt < temper.blink ? BLINK_CLOCK + (now - blinkAt) : 0)
    if (hopAt !== null) {
      const h = hopOf()
      if (now - hopAt < h.play.total) return { ...h.play.at(now - hopAt, blinking()), m: h.m }
      hopAt = null
      rested = now
    }

    // The pointer: near enough, for long enough, and it turns to look; some lose interest after a while.
    const dx = seen ? seen.x - nest.x : 0, dy = seen ? seen.y - nest.y : 0
    const far = Math.hypot(dx, dy)
    const near = !!seen && far / pitch <= temper.notice
    if (!near) {
      nearSince = null
      watching = false
      greeted = false
      boredUntil = 0
    } else {
      nearSince ??= now
      if (!watching && now >= boredUntil && now - nearSince >= temper.noticeDelay) {
        watching = true
        watchSince = now
        moments.push(temper.greets && !greeted ? 'greet' : 'notice')
        wiggleAt = now
        if (temper.noticeBlink) {
          blinkAt = now
          blinks++
          nextBlink = now + blinkGap()
        }
        if (temper.greets && !greeted) {
          greeted = true
          return startHop(now)
        }
      }
      if (watching && temper.attention > 0 && now - watchSince > temper.attention) {
        watching = false
        moments.push('drift')
        boredUntil = now + temper.attention * (0.8 + 0.8 * rand())
        glanceTo = glance()
        glanceEnd = boredUntil
        nextGlance = glanceEnd + around(temper.glanceEvery)
      }
    }

    // Where its eyes want to be: on the pointer, on what it glanced at, or at rest.
    let to = { x: 0, y: temper.gazeUp }
    if (watching && far > 0) {
      const reach = Math.min(1, far / (0.75 * pitch)) * temper.follow
      to = { x: (dx / far) * reach, y: (-dy / far) * reach }
    } else {
      if (temper.glanceEvery > 0 && now >= nextGlance && now >= glanceEnd) {
        glanceTo = glance()
        glanceEnd = now + temper.glanceHold * (0.7 + 0.6 * rand())
        nextGlance = glanceEnd + around(temper.glanceEvery)
      }
      if (now < glanceEnd) to = glanceTo
    }
    const k = 1 - Math.exp(-dt / Math.max(1, temper.eyeSpeed))
    gaze.x += (to.x - gaze.x) * k
    gaze.y += (to.y - gaze.y) * k
    perked += ((watching ? 1 : 0) - perked) * k
    // Its head tilts toward what it watches, the way its eyes went.
    tilted += ((watching ? Math.max(-1, Math.min(1, dx / pitch)) : 0) - tilted) * k

    // What it is saying: a small nod on each syllable. It does not hop in the middle of a sentence.
    if (saying && now - saying.at > saying.u.total) saying = null
    const nod = saying ? saying.nod * mouthAt(saying.u, now - saying.at) : 0

    // A hop of its own, because it cannot sit still.
    if (!saying && temper.hopEvery > 0 && now >= nextHop) {
      moments.push('hop')
      return startHop(now)
    }

    // Its wiggle as it notices: three, side to side, each smaller than the last.
    const wiggled = temper.wiggle > 0 ? (now - wiggleAt) / (3 * Math.max(1, temper.wiggleEvery)) : 1
    const wiggle = wiggled < 1 ? temper.wiggle * (1 - wiggled) * Math.sin(2 * Math.PI * 3 * wiggled) : 0

    const m: SphereMotion = {
      ...sitting,
      lookX: gaze.x,
      lookY: gaze.y,
      rotateX: sitting.rotateX - nod,
      lidOpen: sitting.lidOpen + (1 - sitting.lidOpen) * temper.perk * perked,
      rotateZ: sitting.rotateZ + wiggle + temper.tilt * tilted + (temper.sway ? temper.sway * Math.sin((2 * Math.PI * now) / Math.max(1, temper.swayEvery)) : 0),
    }
    return { frame: sphereFrame({ ...still, m }, now - rested, blinking()), shift: STILL, cut: null, hidden: false, m }
  }

  return {
    step,
    say: (now, u, nod) => void (saying = { at: now, u, nod }),
    happened: () => {
      const since = moments
      moments = []
      return since
    },
    is: () => ({ watching, hopping: hopAt !== null, gaze: { ...gaze }, blinks, hops }),
  }
}
