# @brgv/agents

What the six agents (Bali, Kino, Zaza, Oru, Mira and Lola) look, move and sound like.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README.

## Sections

What swatch lists, at `/agents/<item id>`: a section for each kind of item (what each kind is: `KINDS` in `@brgv/item`), and its groups.

<!-- sections: made from the package's sections by `pnpm readmes`; do not edit by hand -->

| Section | What it holds |
|---|---|
| `cast` | The six together, each in its nest, with a roll call. |
| `agent` | One agent each, its look, temperament and voice as controls, and Speak to hear it. |

<!-- /sections -->

## What is in it

Who each one is, what it wants, how it carries itself and how it sounds is decided in words in
[CHARACTERS.md](CHARACTERS.md), and the numbers follow it; a test holds the two together. They keep their own colours.

| Part | Where |
|---|---|
| The engine that works out any moment of an agent sitting, bouncing, jumping or diving, brought from No Origins (its `packages/ui`, as of 2026-10-19), unchanged | `src/sphere-motion.ts`, `src/agent-*.ts` |
| The painter, brought from No Origins too, unchanged but for the paints, written out as colours so the package stands alone | `src/agent.tsx` |
| The six and their published looks | `src/cast.ts`, `src/looks.json` |
| Each one's temperament as data, how it rests and how it notices the pointer, played by a life that is stepped a frame at a time | `src/temperament.ts`, `src/life.ts` |
| Their language, procedural and always made from the real line: text in and syllables of noise out, a word the same tune wherever it is said, its consonants and its punctuation heard, a mood bending it, sound-words such as "hm" as sounds, and a voice and small sounds for each of the six, played with Web Audio | `src/voice.ts`, `src/speak.ts` |
| The stage that draws a row of them in dashed-circle nests, has one say a line, and gives their small sounds to what happens to them | `<AgentStage>` in `src/react.tsx` |
| The package as swatch shows it: the six together, with a roll call, then each with its look, temperament and voice as controls, and Speak; either page can turn their small sounds on | `src/package.ts` |

The engine has no dependencies; `./react` needs React.
