/* Plays an utterance (./voice.ts) with the Web Audio API: each syllable the voice's own wave at its pitch, shaped into
   a vowel by two resonances, opened by its consonant, with a little breath, a soft start and end. Everything is
   scheduled ahead on the context's own clock, so it plays in time whatever the page is doing, and an offline context
   renders the same sound to check it. */
import type { Utterance, Voice } from './voice.ts'

/** A second of noise, made once a context: the breath in a voice. */
const noises = new WeakMap<BaseAudioContext, AudioBuffer>()
function noiseOf(ctx: BaseAudioContext) {
  let buffer = noises.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let a = 1
    for (let i = 0; i < data.length; i++) {
      a = (Math.imul(a, 1664525) + 1013904223) | 0
      data[i] = a / 2147483648
    }
    noises.set(ctx, buffer)
  }
  return buffer
}

/** How many overtones a throat has. */
const OVERTONES = 32
/** A voice's throat: one turn of its wave, each overtone as loud as `soft` and `hollow` leave it. Made once a context
 * for each pair. Soft and hollow both are a triangle, a whistle; neither is a saw, a buzz; hollow alone is a square. */
const throats = new WeakMap<BaseAudioContext, Map<string, PeriodicWave>>()
function throatOf(ctx: BaseAudioContext, voice: Voice) {
  let made = throats.get(ctx)
  if (!made) throats.set(ctx, made = new Map())
  const key = `${voice.soft}/${voice.hollow}`
  let wave = made.get(key)
  if (!wave) {
    const real = new Float32Array(OVERTONES + 1), imag = new Float32Array(OVERTONES + 1)
    for (let n = 1; n <= OVERTONES; n++) imag[n] = (n % 2 ? 1 : 1 - voice.hollow) / n ** voice.soft
    made.set(key, wave = ctx.createPeriodicWave(real, imag))
  }
  return wave
}

/** How loud a voice is played, so the six are heard alike: a high voice sits nearer its own resonances and carries
 * further than a deep one, so it is turned down. Measured on the six (2026-12-06): each comes out near the same
 * loudness for the same `loud`. */
export const levelOf = (voice: Voice) => Math.min(1, (110 / voice.pitch) ** 0.6)

/** Where every voice of a context ends: a limiter, so several speaking at once are never louder than the speaker can
 * be. A browser's limiter turns everything up a little to make up for what it holds down (a quarter, measured, at
 * these settings), so it is turned back down after: one voice alone comes out as loud as it went in. */
const ends = new WeakMap<BaseAudioContext, AudioNode>()
function endOf(ctx: BaseAudioContext) {
  let end = ends.get(ctx)
  if (!end) {
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -5
    limit.knee.value = 4
    limit.ratio.value = 14
    limit.attack.value = 0.003
    limit.release.value = 0.12
    const trim = ctx.createGain()
    trim.gain.value = 0.8
    limit.connect(trim).connect(ctx.destination)
    ends.set(ctx, end = limit)
  }
  return end
}

/** `u` in `voice`, from `when` on the context's clock (now, left out). Gives back when it ends, on that clock. */
export function speak(ctx: BaseAudioContext, u: Utterance, voice: Voice, when = ctx.currentTime + 0.03): number {
  // Everything goes through one gentle low-pass, so nothing in it is sharp.
  const out = ctx.createBiquadFilter()
  out.type = 'lowpass'
  out.frequency.value = 3200
  out.connect(endOf(ctx))
  const throat = throatOf(ctx, voice)
  const level = levelOf(voice)
  // Its waver, one for the whole utterance: a slow wave that every syllable's pitch rides.
  let waver: GainNode | undefined
  if (voice.vibrato > 0 && voice.vibratoRate > 0 && u.syllables.length) {
    const slow = ctx.createOscillator()
    slow.frequency.value = voice.vibratoRate
    waver = ctx.createGain()
    waver.gain.value = voice.vibrato * 100
    slow.connect(waver)
    slow.start(when)
    slow.stop(when + u.total / 1000 + 0.05)
  }
  for (const s of u.syllables) {
    const start = when + s.at / 1000, end = start + s.ms / 1000, lead = s.lead / 1000
    // A hiss comes first, only breath: noise through a narrow high band, and the voice waits for it.
    const voiced = s.onset === 'hiss' ? start + lead : start
    if (s.onset === 'hiss' && lead > 0) {
      const air = ctx.createBufferSource()
      air.buffer = noiseOf(ctx)
      air.loop = true
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = Math.min(3000, 1900 * voice.mouth)
      band.Q.value = 1.2
      const amount = ctx.createGain()
      const until = Math.min(end, start + lead + 0.02)
      amount.gain.setValueAtTime(0, start)
      amount.gain.linearRampToValueAtTime(0.3 * s.gain, start + Math.min(0.012, lead / 2))
      amount.gain.setValueAtTime(0.3 * s.gain, Math.max(start + lead / 2, until - 0.03))
      amount.gain.linearRampToValueAtTime(0, until)
      air.connect(band).connect(amount).connect(out)
      air.start(start, (s.at / 1000) % 0.9)
      air.stop(until + 0.01)
    }
    const len = end - voiced
    if (len < 0.015) continue
    // The syllable's loudness: up quickly, held, and let go. After a hum it stays low until the mouth opens.
    const env = ctx.createGain()
    const attack = Math.min(0.025, len * 0.25), release = Math.min(0.09, len * 0.45)
    const gain = s.gain * level
    env.gain.setValueAtTime(0, voiced)
    if (s.onset === 'hum' && lead > attack) {
      env.gain.linearRampToValueAtTime(gain * 0.45, voiced + attack)
      env.gain.setValueAtTime(gain * 0.45, voiced + lead)
      env.gain.linearRampToValueAtTime(gain, Math.min(end - release, voiced + lead + 0.02))
    } else env.gain.linearRampToValueAtTime(gain, voiced + attack)
    env.gain.setValueAtTime(gain, end - release)
    env.gain.linearRampToValueAtTime(0, end)
    env.connect(out)
    // The mouth: two resonances side by side, and a little of the voice itself under them for its depth. After a hum
    // the mouth stays shut and then opens quickly; after a glide it slides open all the way through.
    const mouth = ctx.createGain()
    for (const [open, hz, q, loud] of [[s.g1, s.f1, 5, 1], [s.g2, s.f2, 8, 0.5]] as const) {
      const formant = ctx.createBiquadFilter()
      formant.type = 'bandpass'
      formant.Q.value = q
      formant.frequency.setValueAtTime(open, voiced)
      if (open !== hz && lead > 0) {
        if (s.onset === 'hum') formant.frequency.setValueAtTime(open, voiced + lead * 0.8)
        formant.frequency.linearRampToValueAtTime(hz, voiced + lead)
      } else formant.frequency.setValueAtTime(hz, voiced)
      const amount = ctx.createGain()
      amount.gain.value = loud
      mouth.connect(formant).connect(amount).connect(env)
    }
    const chest = ctx.createBiquadFilter()
    chest.type = 'lowpass'
    chest.frequency.value = Math.max(260, s.from * 2.2)
    const depth = ctx.createGain()
    depth.gain.value = 0.35
    mouth.connect(chest).connect(depth).connect(env)
    // The voice itself: its wave, sliding from its first pitch to its last, wavering if it wavers.
    const buzz = ctx.createOscillator()
    buzz.setPeriodicWave(throat)
    buzz.frequency.setValueAtTime(s.from, voiced)
    buzz.frequency.exponentialRampToValueAtTime(s.to, end)
    waver?.connect(buzz.detune)
    buzz.connect(mouth)
    buzz.start(voiced)
    buzz.stop(end + 0.01)
    // Its breath, all through; and a short harder puff where it opens with a stop.
    if (voice.breath > 0 || s.onset === 'stop') {
      const air = ctx.createBufferSource()
      air.buffer = noiseOf(ctx)
      air.loop = true
      const amount = ctx.createGain()
      amount.gain.setValueAtTime(s.onset === 'stop' ? 0.5 : voice.breath, voiced)
      amount.gain.exponentialRampToValueAtTime(Math.max(0.001, voice.breath), voiced + 0.03)
      air.connect(amount).connect(mouth)
      air.start(voiced, (s.at / 1000) % 0.9)
      air.stop(end + 0.01)
    }
  }
  return when + u.total / 1000
}
