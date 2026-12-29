# Last-Line Deduper

Fastest Node 22 entry for the make.fun Last-Line Deduper bounty: keep each
distinct line at its last occurrence, in the order of those last occurrences,
byte-exactly.

## Approach

- One backward byte walk over the input buffer; a line is kept iff it has not
  been seen from the right.
- Lines of up to 7 bytes pack exactly into two int32 keys in an interleaved
  open-addressing hash table; lines of up to 2 bytes use a direct bitmap.
- Longer lines go through a hash table with full byte verification against a
  copied pool.
- Kept lines are compacted in place from the end of the buffer, so the output
  is a single subarray write with no per-line allocation.
- `main.ts` is a thin entry that imports `impl.mjs`, avoiding Node's
  type-stripping cost on the whole program at every run.

Reads the single file in `/input`, writes the matching file in `/output`.
MIT licensed.

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/karmilanerila.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

[![make.fun bounty](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/karmilanerila/last-line-deduper-max2100/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/karmilanerila/last-line-deduper-max2100/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
