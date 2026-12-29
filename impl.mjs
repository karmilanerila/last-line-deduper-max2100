// Last-Line Deduper: keep each distinct line at its last occurrence, in order.
// Backward byte walk over the input; a line is kept iff not seen from the right.
// Short lines (<=7 bytes) pack exactly into two int32 keys in an open-addressing
// table; lines of <=2 bytes use a direct bitmap; longer lines use a hash table
// with full byte verification against a copied pool (the input buffer is
// compacted in place from the end, so stored offsets would be overwritten).
// Tables grow by rehashing past 70% load, so any input size stays correct.
// Benchmarked on the practice file against forward-scan and Set variants.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const argvIn = process.argv[2];
const argvOut = process.argv[3];
let inPath = argvIn;
let outPath = argvOut;
if (!inPath) {
  const name = readdirSync("/input")[0];
  inPath = "/input/" + name;
  outPath = "/output/" + name.replace(/\.in$/, ".out");
}
const buf = readFileSync(inPath);
const n = buf.length;

// Short-line table, interleaved [a, b] int32 pairs; b != 0 marks occupancy
// because b carries (len + 1) << 24.
let size = 1024;
while (size < n / 8 && size < 4194304) size <<= 1;
let mask = size - 1;
let shift = 32 - Math.log2(size);
let keys = new Int32Array(size * 2);
let shortCount = 0;
const small = new Uint8Array(65792);

// Long-line table.
let lsize = 1024;
while (lsize < n / 32 && lsize < 2097152) lsize <<= 1;
let lmask = lsize - 1;
let lshift = 32 - Math.log2(lsize);
let loff = new Int32Array(lsize);
let llen = new Int32Array(lsize);
let lhash = new Int32Array(lsize);
let locc = new Uint8Array(lsize);
let longCount = 0;
let pool = null;
let poolPos = 0;

function growShort() {
  const old = keys;
  size <<= 1;
  mask = size - 1;
  shift = 32 - Math.log2(size);
  keys = new Int32Array(size * 2);
  for (let i = 0; i < old.length; i += 2) {
    const b = old[i + 1];
    if (b === 0) continue;
    const a = old[i];
    let h = Math.imul(a ^ b, 2654435761) >>> shift;
    while (keys[h * 2 + 1] !== 0) h = (h + 1) & mask;
    keys[h * 2] = a;
    keys[h * 2 + 1] = b;
  }
}

function growLong() {
  const oOff = loff, oLen = llen, oHash = lhash, oOcc = locc;
  lsize <<= 1;
  lmask = lsize - 1;
  lshift = 32 - Math.log2(lsize);
  loff = new Int32Array(lsize);
  llen = new Int32Array(lsize);
  lhash = new Int32Array(lsize);
  locc = new Uint8Array(lsize);
  for (let i = 0; i < oOcc.length; i++) {
    if (!oOcc[i]) continue;
    let h = oHash[i] >>> lshift;
    while (locc[h]) h = (h + 1) & lmask;
    locc[h] = 1;
    loff[h] = oOff[i];
    llen[h] = oLen[i];
    lhash[h] = oHash[i];
  }
}

let dest = n;
let end = n - 1; // index of the LF ending the current line
while (end >= 0) {
  let start = end - 1;
  while (start >= 0 && buf[start] !== 10) start--;
  start++;
  const len = end - start;
  let isNew;
  if (len <= 2) {
    const idx = len === 0 ? 0 : len === 1 ? 1 + buf[start] : 257 + ((buf[start] << 8) | buf[start + 1]);
    isNew = !small[idx];
    small[idx] = 1;
  } else if (len <= 7) {
    let a = buf[start] | (buf[start + 1] << 8) | (buf[start + 2] << 16);
    let b = (len + 1) << 24;
    if (len > 3) a |= buf[start + 3] << 24;
    if (len > 4) b |= buf[start + 4];
    if (len > 5) b |= buf[start + 5] << 8;
    if (len > 6) b |= buf[start + 6] << 16;
    let h = Math.imul(a ^ b, 2654435761) >>> shift;
    while (true) {
      const i = h << 1;
      if (keys[i + 1] === 0) {
        keys[i] = a;
        keys[i + 1] = b;
        isNew = true;
        if (++shortCount > size * 0.7) growShort();
        break;
      }
      if (keys[i] === a && keys[i + 1] === b) {
        isNew = false;
        break;
      }
      h = (h + 1) & mask;
    }
  } else {
    let hash = len | 0;
    for (let i = start; i < end; i++) hash = Math.imul(hash ^ buf[i], 16777619);
    let h = hash >>> lshift;
    while (true) {
      if (!locc[h]) {
        if (!pool) pool = Buffer.allocUnsafe(n);
        locc[h] = 1;
        llen[h] = len;
        lhash[h] = hash;
        buf.copy(pool, poolPos, start, end);
        loff[h] = poolPos;
        poolPos += len;
        isNew = true;
        if (++longCount > lsize * 0.7) growLong();
        break;
      }
      if (lhash[h] === hash && llen[h] === len) {
        let eq = true;
        const o = loff[h];
        for (let i = 0; i < len; i++) {
          if (pool[o + i] !== buf[start + i]) {
            eq = false;
            break;
          }
        }
        if (eq) {
          isNew = false;
          break;
        }
      }
      h = (h + 1) & lmask;
    }
  }
  if (isNew) {
    dest -= len + 1;
    for (let i = len; i >= 0; i--) buf[dest + i] = buf[start + i];
  }
  if (start === 0) break;
  end = start - 1;
}
writeFileSync(outPath, buf.subarray(dest));
