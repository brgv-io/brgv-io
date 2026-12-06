/* Plays an utterance (./voice.ts) with the Web Audio API: each syllable a buzz at its pitch, shaped into a vowel by two
   resonances, with a little breath, a soft start and end. Everything is scheduled ahead on the context's own clock,
   so it plays in time whatever the page is doing, and an offline context renders the same sound to check it. */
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

/** `u` in `voice`, from `when` on the context's clock (now, left out). Gives back when it ends, on that clock. */
export function speak(ctx: BaseAudioContext, u: Utterance, voice: Voice, when = ctx.currentTime + 0.03): number {
  // Everything goes through one gentle low-pass, so nothing in it is sharp.
  const out = ctx.createBiquadFilter()
  out.type = 'lowpass'
  out.frequency.value = 3200
  out.connect(ctx.destination)
  for (const s of u.syllables) {
    const start = when + s.at / 1000, len = s.ms / 1000, end = start + len
    // The syllable's loudness: up quickly, held, and let go.
    const env = ctx.createGain()
    const attack = Math.min(0.025, len * 0.25), release = Math.min(0.09, len * 0.45)
    env.gain.setValueAtTime(0, start)
    env.gain.linearRampToValueAtTime(s.gain, start + attack)
    env.gain.setValueAtTime(s.gain, end - release)
    env.gain.linearRampToValueAtTime(0, end)
    env.connect(out)
    // The mouth: two resonances side by side, and a little of the buzz itself under them for its depth.
    const mouth = ctx.createGain()
    for (const [hz, q, gain] of [[s.f1, 5, 1], [s.f2, 8, 0.5]] as const) {
      const formant = ctx.createBiquadFilter()
      formant.type = 'bandpass'
      formant.frequency.value = hz
      formant.Q.value = q
      const level = ctx.createGain()
      level.gain.value = gain
      mouth.connect(formant).connect(level).connect(env)
    }
    const chest = ctx.createBiquadFilter()
    chest.type = 'lowpass'
    chest.frequency.value = 260
    const depth = ctx.createGain()
    depth.gain.value = 0.35
    mouth.connect(chest).connect(depth).connect(env)
    // The voice itself: a buzz sliding from its first pitch to its last.
    const buzz = ctx.createOscillator()
    buzz.type = 'sawtooth'
    buzz.frequency.setValueAtTime(s.from, start)
    buzz.frequency.exponentialRampToValueAtTime(s.to, end)
    buzz.connect(mouth)
    buzz.start(start)
    buzz.stop(end + 0.01)
    // Its breath, all through; and a short harder puff where it opens with a hard consonant.
    if (voice.breath > 0 || s.hard) {
      const air = ctx.createBufferSource()
      air.buffer = noiseOf(ctx)
      air.loop = true
      const amount = ctx.createGain()
      amount.gain.setValueAtTime(s.hard ? 0.5 : voice.breath, start)
      amount.gain.exponentialRampToValueAtTime(Math.max(0.001, voice.breath), start + 0.03)
      air.connect(amount).connect(mouth)
      air.start(start, (s.at / 1000) % 0.9)
      air.stop(end + 0.01)
    }
  }
  return when + u.total / 1000
}
