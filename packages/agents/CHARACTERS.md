# The six agents: who each one is

Who Bali, Kino, Zaza, Oru, Mira and Lola are: what each one is for, what it wants, how it carries itself, and how it
sounds. This page is where a character is decided. The numbers follow it:

| What | Where | Follows |
|---|---|---|
| Name, role, three words, one line | `src/cast.ts` | "Who it is" below |
| How it rests and notices you | `src/temperament.ts` | "How it carries itself" |
| How it sounds | `@brgv/voice`: its voice in `packages/voice/voices.json`, named in `src/voice.ts`, `SPEAKS` | "How it sounds" |
| The sounds it makes by itself | `src/voice.ts`, `CALLS` | "Its small sounds" |

**When a number and this page disagree, this page is right.** Change a character here first, in words, then tune the
numbers in swatch and keep them: its temperament on its own page (`/agents/<name>`), its voice on the voice's page
(`/voice/<name>`: every number is a control, each expression's button plays it and Keep voice writes it). An agent's
page has a button for every expression, and a Voice control to hear it in any other kept voice. A test reads this page
and fails if an agent's name, role, three words or line here are not the ones in `src/cast.ts`.

The six came from No Origins (`packages/docs/brand/Agents.md`, 2026-10-08). Their looks are unchanged. Oru's and
Lola's characters are the user's directions of 2026-12-06 and replace the ones there. The voices and the small sounds
are first proposals of 2026-12-06, to be heard and tuned; the expressions replaced spoken lines on 2026-12-07.

## What all six share

Warm, curious, approachable. None is arrogant, snarky, edgy or gloomy. They differ in temperament, never in warmth:
the Editor is kind, and the Keeper's seriousness is a way of caring, not a wall.

They keep their own colours. A character is told by how it behaves: how it rests, how it notices you, how it moves,
how it sounds, and how it treats the others.

A role is a temperament, not a permission. What runs behind an agent, and what it may do, is decided elsewhere; the
six are faces, manners and voices, so that whatever runs behind one is recognisable.

## How they sound

The agents do not speak. They make sounds, as a face makes faces: a hello, a laugh, a curious "hm?", a sad "aww".
What they mean is said in text wherever there is text; the sound says who it is and how it feels. Reading a sentence
out, even in noises, was tried first (2026-12-06) and dropped the next day: it was English in a funny voice, and long
lines were tiring to hear.

**The expressions** (`express` in `@brgv/voice`), the same ten for all six, each a short gesture of a few notes:

| Expression | The gesture |
|---|---|
| hello | a bright two-note "he-yo", the second higher |
| happy | a closed-mouth "mm-hm!", stepping up |
| excited | three quick chirps, each higher |
| curious | a hummed "hm?" sliding up |
| surprised | a quick breath in, then "oh!" from high up |
| unsure | "uh…", a pause, and a small "mm?" that does not quite rise |
| sad | a long "aww" falling away |
| annoyed | a low, short "hmph" and a puff of air |
| sleepy | a yawn: "ahh" up, a long "oh" down, a hum as it settles |
| laugh | four short "heh"s, each a little lower |

The gesture is the same for everyone; **the voice makes it someone's:**

- **Its throat, mouth and nose** are the sound's colour: Kino's "hello" is a square wave, Zaza's a whistle.
- **Its pace** is how fast the gesture goes: Lola's laugh takes twice as long as Kino's.
- **How far it shows a mood** is how far the gesture's pitch moves: Kino's "excited" leaps, Oru's barely lifts.
- **How its words end** is how each note ends: Oru's are closed off, Lola's trail away.
- **How its syllables bend** bends every note: Zaza's chirp up, Lola's droop.

Each sound comes out a little differently each time, in pitch and pace, so a hello made twice is not a recording
played twice. Sound is never the only way anything is said, and nothing sounds until a visitor has pressed something.

What belongs to the speaker, a **voice** (`Voice`): its pitch, how far it moves, its pace, how its notes end, what its
throat, mouth and nose are like, how much breath is in it, how far its head nods. Each expression also bends the voice
by a **mood** (pleased, excited, curious, unsure, sorry), as far as the voice lets a mood show.

How a body becomes a voice, so that a voice is not arbitrary:

- **Its shape is its throat.** The cube is a square wave. The cone is its point: a whistle. The hexagonal prism is
  a hive: a drone. The cylinder is a pipe. The sphere is round. The hemisphere is a bowl turned over: a
  voice that hums in its nose.
- **Its material is how its notes join.** A ball keeps each syllable apart, with air between. Slime runs them
  together. Jelly wobbles.
- **Its temperament is everything else:** pace, how far its pitch moves, how a sound lands.

## The six

### Bali, the Guide

*The one a visitor meets first.* Violet sphere, slime.

**Who it is: calm, patient, attentive.** Bali is the first face on the platform and the one that answers when no one
else is named. It watches where you are going before you go. It is in no hurry and is never the one to fill a
silence; when it speaks it is usually to ask, and it asks because it wants the answer.

**What it wants:** for you to find your way, at your own pace.

**How it carries itself.** It sees you from further off than any of the others, turns to you almost at once, and
then stays with you: its eyes follow smoothly and it does not lose interest. It never fidgets, hops or sways.

**How it sounds.** Round and warm, low but not deep, its notes running into each other. Even and unhurried. Its
sounds end softly, let go and dying away, so nothing it makes sounds final. A mood shows in it, softened: its excited
is a pleased one, its sad is a gentle one.

**Its small sounds.** A *happy* "mm-hm" when it notices you, about half the time. Nothing else: it does not make noise
for its own sake.

**Never:** rushes you, talks over a silence, sounds bored.

### Kino, the Maker

*The one that builds: the blocks themselves.* Lime cube, ball.

**Who it is: eager, bold, happy.** The cube is the block. Kino says what it is going to do, does it, and shows you.
It would rather make the thing than talk about the thing, and it is delighted every time something exists that did
not a moment ago. Its confidence is joy, never showing off.

**What it wants:** to build it, now, and for you to see.

**How it carries itself.** Quick breath, little hops because it cannot wait, and a hop the moment you come near. It
notices only what is close: it is busy.

**How it sounds.** A square wave, bright and blocky: each note its own block with air between. Fast, loud, every
note turning up at its end. Its sounds end clean, a block set down, with only a moment of ring after: it has already
started the next one. Of the six it shows a mood the most: its excited leaps, its sad really falls.

**Its small sounds.** *excited* chirps as it hops to greet you. A *hello* when it notices you again. Sometimes a
*happy* "mm-hm!" as it hops by itself.

**Never:** hesitates, mumbles, makes you feel slow.

### Zaza, the Scout

*The one that goes and finds out: search, research, the first look at anything.* Green cone, jelly.

**Who it is: quick, curious, easily delighted.** The cone points: Zaza is always aimed at something. It comes back
with what it found before you have finished asking, and it has usually found a second thing on the way. Everything
is interesting to it, and it is never tired of looking.

**What it wants:** to know what that is. And that.

**How it carries itself.** Its eyes dart to the sides all the time. It snaps to you at once, watches hard for a
couple of seconds, and is off again; then it comes back.

**How it sounds.** The highest and fastest of the six: a whistle, every note a chirp upward with a quick jelly wobble
in it. Its pitch jumps about widely, so even its sad sounds a little like a question, and its curious shoots up. Its
sounds end quickly but not hard: a chirp with a short tail, gone before it has finished looking.

**Its small sounds.** A *curious* "hm?" when it notices you. A *surprised* "oh!" as something else takes its eye.

**Never:** bored, slow to answer, worried about what it might find.

### Oru, the Keeper

*The one that holds things: the library, memory, what was published and when.* Blue hexagonal prism, ball.

**Who it is: serious, dry, efficient.** The honeycomb is storage: six sides, every cell a thing kept. Oru never
loses anything and knows where each thing is. It has a very deep voice and is entirely serious, and it is funny
because of it: deadpan, like Captain Holt, with the body language of WALL-E. It is intelligent and exact. It does
not joke; the joke is that it means it. Its warmth is in what it does: it remembered, and it has it ready.

**What it wants:** everything in its place, and to hand you the right thing the first time.

**How it carries itself.** It barely moves, and that is the joke. A beat before it reacts, then one slow blink, a
small precise tilt of the head, lids lifting a fraction, and a steady stare that does not let go. Its eyes move
quickly and exactly, and never wander.

**How it sounds.** A hive's drone: very deep, almost one note, unhurried and exact. Its sounds end hardest of the six:
each one closed, finished, filed. No expression gets far into it: excited Oru and sad Oru are nearly the same Oru, and
that is the joke. Its laugh is four flat "heh"s. Its head hardly nods.

**Its small sounds.** A *curious* "hm" when it notices you, about half the time, and it hardly rises.

**Never:** hurries, gushes, raises its voice, is unkind. Dry is not cold.

### Mira, the Editor

*The one that reads it back: reviews, checks, the second pair of eyes. Kind, always.* Orange cylinder, ball.

**Who it is: thoughtful, honest, gentle.** Mira tells you what is wrong the way a friend does: with what to do
next. It reads everything twice. It always says the true thing and always finds the kind way to say it, and it
notices what is good as carefully as what is not.

**What it wants:** for the thing to be as good as you meant it to be.

**How it carries itself.** When it looks at something it looks for a long time. It considers you for a moment
before it turns, and then gives you nearly all of its attention.

**How it sounds.** A pipe: hollow, soft and quiet, with breath in it. Careful and unhurried. Nothing it makes comes
down hard: it does not pronounce a verdict, and even its annoyed is mild. Its sounds end very softly, the breath going
on after the voice has stopped, as if each were set down with care.

**Its small sounds.** A *curious* "hm?" when it notices you.

**Never:** sharp, clever at your expense, vague about what to do next.

### Lola, the Muse

*The one with ideas: the sketch before the block, the “what if”.* Pink hemisphere, slime.

**Who it is: cheeky, carefree, shameless.** The user's direction of 2026-12-06: a Shin-chan sort of personality.
Lola is the small one who says the silly thing out loud, with a straight face, and is not sorry. It has no shame
about a bad idea, which is why it has so many, and why some of them are good. It teases, and the tease is an
invitation to play: it is aimed at the idea or at the moment, never at you. Nothing bothers it. It is lazy about
everything except mischief, it wanders off in the middle of things, and it comes back with something worse and
better. It is fond of everyone and shows it by pestering them.

**What it wants:** to see what happens if. And for you to play.

**How it carries itself.** Lazily. It lolls a little from side to side, blinks slowly, and looks about out of the
corners of its eyes. It takes its time to notice you; when it does, it looks straight at you without any
embarrassment and does a little wiggle. It does not perk up: it is not impressed. After a while it loses interest
and looks elsewhere, and then it is back.

**How it sounds.** A lazy drawl through its nose: low for something so small, slow, slurred together, made through
a mouth it hardly opens. Every note droops. It drags everything out: its hello is a "heyyy", its laugh the slowest of
the six. Its sounds end softest of the six: it never quite finishes one, it lets it trail away. A mood shows in it
only half: it is too comfortable to be very excited or very sad.

**Its small sounds.** A drawn-out *hello*, "heyyy", when it notices you. A *laugh*, "heh heh", as it loses interest.

**Never:** mean, embarrassed, in a hurry, sorry for long. Cheeky is not snarky: nobody is the butt of it.

## Side by side

| | Bali | Kino | Zaza | Oru | Mira | Lola |
|---|---|---|---|---|---|---|
| Role | Guide | Maker | Scout | Keeper | Editor | Muse |
| Three words | calm · patient · attentive | eager · bold · happy | quick · curious · delighted | serious · dry · efficient | thoughtful · honest · gentle | cheeky · carefree · shameless |
| Shape, material | sphere, slime | cube, ball | cone, jelly | hexagonal prism, ball | cylinder, ball | hemisphere, slime |
| Throat | round | square | whistle | drone | pipe | nose |
| Pitch | low | middle | highest | very deep | middle | low for its size |
| Pace | even | fast | fastest | exact | careful | slowest |
| Notes | run together | apart | apart, wobbling | apart | apart | slurred, drooping |
| A sound ends | softly | clean | quickly | hard | very softly | trailing away |
| Shows a mood | some | most of all | nearly as much | hardly | a little | half |
| Notices you | from far, at once | when close, with a hop | at once | after a beat | after a moment | in its own time, with a wiggle |

From deepest to highest: Oru, Bali, Lola, Mira, Kino, Zaza. From slowest to fastest: Lola, Mira, Bali, Oru, Kino,
Zaza. From the hardest endings to the softest: Oru, Kino, Zaza, Bali, Mira, Lola. From the least moved to the most:
Oru, Mira, Lola, Bali, Zaza, Kino. A test holds all four orders.

## Open

- **How they treat each other.** Who interrupts, who waits, who answers whom. A conversation is a timeline of sounds and
  needs nothing new underneath; the characters above should decide it (Zaza cuts in, Oru waits a beat, Bali turns to
  whoever made a sound, Lola pesters Oru). Not written yet.
- **Who chooses an expression.** Today a sound is made when the pointer comes and goes, or from a button. Whatever runs
  behind an agent should say how it feels about what it is doing, and the agent makes that sound.
- **A face for an expression.** The face can pop up a symbol by the head (sparkle, question, sweat, Zzz, anger), and
  its brows and lids can be posed; an expression's sound should come with its face (curious with the question mark,
  unsure with the sweat drop, sleepy with the Zzz, annoyed with the anger mark). Nothing plays them together yet.
