/* An agent's temperament: how it rests and how it notices the pointer, as numbers. Its look says what it is; this says
   who. Every agent can do every action; the temperament is what it does when nobody asks it to do anything.
   The values are first guesses from each one's character (../CHARACTERS.md, "How it carries itself"; 2026-12-06), to
   be tuned in swatch. */

export interface Temperament {
  /** From one blink to the next, ms, on average; 0 never. */
  blinkEvery: number
  /** One blink, shut and open again, ms. */
  blink: number
  /** How uneven its blinks are: 0 like a clock, 1 anything from none to twice as long. */
  blinkJitter: number
  /** One breath at rest, ms; 0 none. */
  breath: number
  /** How far a breath spreads it, as a share of its height. */
  breathDepth: number
  /** From one glance away to the next, ms, on average; 0 never glances. */
  glanceEvery: number
  /** How long a glance stays where it went, ms. */
  glanceHold: number
  /** How far a glance goes, of as far as an eye can. */
  glanceReach: number
  /** Where its eyes rest when nothing has them: up +, down −. */
  gazeUp: number
  /** How long its eyes take to get where they are going, ms: small snaps, large drifts. */
  eyeSpeed: number
  /** How near the pointer must come to be noticed, in cells from its nest. */
  notice: number
  /** How long the pointer is near before it turns to look, ms. */
  noticeDelay: number
  /** How long it keeps watching the pointer before it drifts off for a while, ms; 0 for as long as it is there. */
  attention: number
  /** How far its eyes go toward the pointer, of as far as an eye can. */
  follow: number
  /** How much wider its lids open while it watches, of the way to fully open. */
  perk: number
  /** How far it tilts its head toward the pointer while it watches, degrees; 0 none. A sphere does not show it. */
  tilt: number
  /** Whether it blinks once, slowly taking it in, as it turns to look. */
  noticeBlink: boolean
  /** Whether it hops when it first notices the pointer. */
  greets: boolean
  /** From one little hop of its own to the next, ms, on average; 0 never. */
  hopEvery: number
  /** How high a hop goes, in cells. */
  hopHeight: number
  /** How far it sways from side to side at rest, degrees; 0 none. A sphere does not show it. */
  sway: number
  /** One sway there and back, ms. */
  swayEvery: number
  /** How far it wiggles from side to side as it notices the pointer, degrees; 0 none. A sphere does not show it. */
  wiggle: number
  /** One wiggle there and back, ms; it does three, each smaller. */
  wiggleEvery: number
}

/** A temperament with nothing of its own: steady blinks and breath, eyes ahead, the pointer followed plainly. */
export const PLAIN: Temperament = {
  blinkEvery: 3600, blink: 170, blinkJitter: 0, breath: 4000, breathDepth: 0.1,
  glanceEvery: 0, glanceHold: 600, glanceReach: 0.5, gazeUp: 0, eyeSpeed: 200,
  notice: 3, noticeDelay: 200, attention: 0, follow: 1, perk: 0, tilt: 0, noticeBlink: false, greets: false,
  hopEvery: 0, hopHeight: 0.4, sway: 0, swayEvery: 5000, wiggle: 0, wiggleEvery: 380,
}

/** Each agent's temperament, by its id. */
export const TEMPERAMENTS: Readonly<Record<string, Temperament>> = {
  // Calm, patient, attentive: it sees you from far off and its eyes stay on you, smoothly. It never fidgets.
  bali: { ...PLAIN, blinkEvery: 4200, blinkJitter: 0.2, breath: 4600, glanceEvery: 9000, glanceHold: 900, glanceReach: 0.3, eyeSpeed: 260, notice: 6, noticeDelay: 150, perk: 0.2 },
  // Eager, bold, happy: quick breath, little hops because it cannot wait, and a hop the moment you come near.
  kino: { ...PLAIN, blinkEvery: 2600, blinkJitter: 0.4, breath: 2600, breathDepth: 0.12, glanceEvery: 3500, glanceHold: 500, eyeSpeed: 120, notice: 2.5, noticeDelay: 0, perk: 0.6, greets: true, hopEvery: 5200, hopHeight: 0.45 },
  // Quick, curious, easily delighted: its eyes dart to the sides all the time, snap to you at once, and are off again.
  zaza: { ...PLAIN, blinkEvery: 2200, blinkJitter: 0.5, breath: 3000, glanceEvery: 1500, glanceHold: 420, glanceReach: 1, eyeSpeed: 60, notice: 4, noticeDelay: 0, attention: 2200, perk: 0.3 },
  // Serious, dry, efficient (the user's direction, 2026-12-06: deadpan like Captain Holt, body language like WALL-E):
  // it barely moves, and that is the joke. A beat before it reacts, then one slow blink, a small precise head tilt,
  // lids lifting a fraction, and a steady stare that does not let go. Its eyes move quickly and exactly, never wander.
  oru: { ...PLAIN, blinkEvery: 6500, blink: 320, blinkJitter: 0.1, breath: 6200, breathDepth: 0.08, eyeSpeed: 140, notice: 3, noticeDelay: 700, follow: 0.35, perk: 0.15, tilt: 9, noticeBlink: true },
  // Thoughtful, honest, gentle: when it looks at something it looks for a long time, and it considers you before turning.
  mira: { ...PLAIN, blinkEvery: 3800, blinkJitter: 0.2, breath: 4200, glanceEvery: 6000, glanceHold: 2600, glanceReach: 0.6, eyeSpeed: 380, notice: 3.5, noticeDelay: 350, follow: 0.85, perk: 0.25 },
  // Cheeky, carefree, shameless (the user's direction, 2026-12-06: a Shin-chan sort of personality): lazy at rest,
  // lolling a little, slow blinks, long looks out of the corners of its eyes. It takes its time to notice you, then
  // stares straight at you, not impressed, and does a little wiggle. After a while it is bored and looks elsewhere.
  lola: { ...PLAIN, blinkEvery: 4800, blink: 260, blinkJitter: 0.4, breath: 3800, breathDepth: 0.12, glanceEvery: 3200, glanceHold: 1400, glanceReach: 0.9, eyeSpeed: 420, notice: 4, noticeDelay: 450, attention: 2600, follow: 1, perk: 0, sway: 3, swayEvery: 6400, wiggle: 9 },
}

export const temperamentOf = (id: string): Temperament => ({ ...(TEMPERAMENTS[id] ?? PLAIN) })
