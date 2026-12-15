# Content guide

Every writer (human or model) follows this file. Editorial stance lives here, so changing the
app's voice means changing this document and regenerating or revising cards.

## Structure

A **path** is a directory in `content/paths/<path-id>/`:

- `path.json` — `{ "id", "title", "track", "description", "parts": ["01", "02", ...] }`
- `NN.json` — one part: `{ "title": "...", "cards": [ ... ] }`

A **card** is one vertical stop in the feed. It has one or more **slides**; the first is what the
reader sees, the rest are reached by swiping sideways ("go deeper").

```json
{ "id": "mark-01-02", "slides": [ { "type": "passage", "ref": "Mark 1:9-13", "title": "Baptism and testing" },
                                  { "type": "context", "title": "...", "body": "...", "refs": ["Psalm 2:7"] } ] }
```

Card ids are `<path-id>-<part>-<nn>`, unique, in reading order.

## Slide types

| type | required fields | use |
|---|---|---|
| `passage` | `ref`, `title` | Scripture itself. **Never include verse text** — the build inserts it from the NASB source. One contiguous range, at most 170 words (check with `node scripts/verses.mjs "<ref>"`). |
| `context` | `title`, `body` | Author, audience, setting, customs, geography, what just happened. |
| `word` | `title`, `body`, `term`, `lang`, `gloss` | One Greek/Hebrew/Aramaic word. `term` is a transliteration. |
| `thread` | `title`, `body`, `refs` | How this echoes or fulfils another part of Scripture. |
| `misread` | `title`, `body`, `refs` | A commonly misunderstood verse, read in context. |
| `person` | `title`, `body` | A person or place profile. |
| `story` | `title`, `body` | Where this sits in the Bible's whole storyline. |
| `doctrine` | `title`, `body`, `refs` | A Christian teaching stated plainly, anchored in Scripture. |
| `objection` | `title`, `body` | Apologetics: `title` is the objection as a skeptic would put it; `body` responds. |
| `history` | `title`, `body` | A moment or figure from church history. Include dates. |
| `practice` | `title`, `body` | A spiritual practice and a concrete way to start. |
| `quote` | `text`, `author`, `work`, `location` | A sourced quotation. Optional `year`, `body` (one or two sentences of framing). |
| `recall` | `question`, `options` (3–4), `answer` (index), `explain` | A quick check on earlier cards in the same part. |
| `pause` | `body` | A reflection question or short prayer prompt. No teaching. |

Any slide may carry `refs` (array of references); readers can tap them to read the text.
Reference format: `Book C:V`, `Book C:V-V`, `Book C:V-C:V`. Book names as in NASB
(`Psalms`, `Song of Solomon`, `1 Corinthians`, `Jude 1:3`).

## Length and voice

- `body`: 25–85 words. `title`: under 60 characters. Separate paragraphs with `\n\n`.
  `*italic*` and `**bold**` are supported; nothing else.
- Write for a phone screen and a tired thumb. One idea per slide. Concrete over abstract.
- Plain, warm, unhurried. No hype, no clickbait, no exclamation marks, no emoji.
- Teach, don't moralise. Let the reader draw the application; `pause` slides ask, they don't tell.
- Don't paraphrase a passage back to the reader as though that were insight. Add something they
  could not get from the text alone.

## Accuracy rules

- **Scripture text is never typed by a writer.** Use `passage` slides and `refs`. If you quote a
  phrase inside a body, copy it exactly from `node scripts/verses.mjs` output.
- Every factual claim (dates, word meanings, customs, manuscript facts) must be mainstream and
  checkable. If scholars are divided, say so in a clause. If you are not sure, leave it out.
- Greek/Hebrew: only well-attested lexical meanings. No "the Greek really means" overreach, no
  etymological fallacies.
- **Quotes:** only quotations you can place in a specific work and chapter/section. Prefer
  public-domain authors (Augustine, Athanasius, Luther, Calvin, Wesley, Edwards, Spurgeon,
  Chesterton's pre-1930 works). For authors still in copyright (Lewis, Bonhoeffer, Tozer, Packer,
  Stott, Keller) quote at most two sentences and summarise the rest in your own words. Never use a
  quote you only know from the internet. When in doubt, leave it out.

## Stance (provisional — the owner will refine this)

- **Core:** what the Apostles' and Nicene Creeds affirm is taught plainly as Christian belief.
- **Disputed among Christians** (baptism, predestination and free will, spiritual gifts, end-times
  schemes, church government, the Lord's Supper, creation timelines): do not pick a side. Either
  stay out of it or name the main views fairly with each one's key passages.
- Scripture is treated as trustworthy and authoritative. Historical and literary context serves the
  text; it does not sit in judgement over it.
- Apologetics answers real objections in their strongest form, without sneering at the objector.

## Checking your work

`node scripts/build.mjs` validates every card and fails with a list of problems. Run it before
you finish.
