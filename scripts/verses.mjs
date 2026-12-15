#!/usr/bin/env node
// Print the NASB text for one or more references:  node scripts/verses.mjs "Mark 1:1-8" "John 3:16"
import { verses, wordCount } from './lib.mjs';
for (const ref of process.argv.slice(2)) {
  const vs = verses(ref);
  console.log(`\n== ${ref}  (${vs.length} verses, ${wordCount(vs.map((x) => x.t).join(' '))} words)`);
  for (const { c, v, t } of vs) console.log(`${c}:${v} ${t}`);
}
