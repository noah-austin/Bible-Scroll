# Bible Scroll

A swipe feed that teaches the Bible and the Christian faith one card at a time — built to replace
the endless scroll, not imitate it.

- **Swipe up** for the next card, **swipe sideways** to go deeper on the current one.
- Content is organised into **paths** (a book of the Bible, a creed, an apologetics question);
  **Today's mix** blends every path from where you left off.
- After 12 cards the app says "that's today's portion". Missed recall questions come back another day.
- Progress and saved cards live in the browser (`localStorage`); there are no accounts.

## Layout

| Path | What |
|---|---|
| `public/` | The app: static HTML, CSS and one JS module. `feed.json` is generated. |
| `content/GUIDE.md` | Schema, voice, accuracy rules and editorial stance for all content. |
| `content/paths/<id>/` | One path: `path.json` plus numbered part files of cards. |
| `scripts/build.mjs` | Validates content, inserts Scripture text, writes `public/feed.json`. |
| `scripts/verses.mjs` | Look up NASB text: `node scripts/verses.mjs "Mark 1:1-8"`. |
| `scripts/parse-nasb.py` | Turns `pdftotext -layout` output of the NASB PDF into `data/nasb.full.json`. |
| `data/verses.json` | Only the verses the content quotes. The full text is not committed. |

## Working on it

```sh
npm run build      # validate content and regenerate public/feed.json
npm start          # serve public/ on http://localhost:3000
```

Writers never type Scripture into a card; they give a reference and the build inserts the text.
To reference verses that are not yet in `data/verses.json`, place the full parsed text at
`data/nasb.full.json` (see `scripts/parse-nasb.py`) and rebuild.

Scripture quotations taken from the (NASB®) New American Standard Bible®, Copyright © 1960, 1971,
1977, 1995 by The Lockman Foundation. Used by permission. All rights reserved. lockman.org
