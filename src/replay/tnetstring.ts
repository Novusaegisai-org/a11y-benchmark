/**
 * A reader for tnetstrings, the format mitmproxy writes its saved flows in (27 Dec 2026, for the
 * reflow blind test on the SALAD dataset). Each value is `<length>:<payload><type>`, where the type
 * is one of , (bytes) ; (text) # (integer) ^ (float) ! (boolean) ~ (null) } (dictionary) ] (list).
 * https://tnetstrings.info/ ; mitmproxy's io/tnetstring.py. Reads only; never evaluates anything.
 */

export type TNet = Buffer | string | number | boolean | null | TNet[] | { [key: string]: TNet };

/** One value starting at `at`; returns it and where the next one starts. */
export function readOne(buf: Buffer, at = 0): { value: TNet; next: number } {
  const colon = buf.indexOf(0x3a, at);
  if (colon < 0 || colon - at > 12) throw new Error(`tnetstring: no length at byte ${at}`);
  const length = Number(buf.toString('ascii', at, colon));
  if (!Number.isInteger(length) || length < 0) throw new Error(`tnetstring: bad length at byte ${at}`);
  const start = colon + 1;
  const end = start + length;
  if (end >= buf.length) throw new Error(`tnetstring: payload runs past the end at byte ${at}`);
  const type = String.fromCharCode(buf[end]!);
  const payload = buf.subarray(start, end);
  const next = end + 1;
  switch (type) {
    case ',': return { value: Buffer.from(payload), next };
    case ';': return { value: payload.toString('utf8'), next };
    case '#': return { value: Number(payload.toString('ascii')), next };
    case '^': return { value: Number(payload.toString('ascii')), next };
    case '!': return { value: payload.toString('ascii') === 'true', next };
    case '~': return { value: null, next };
    case ']': {
      const out: TNet[] = [];
      for (let i = 0; i < payload.length;) { const r = readOne(payload, i); out.push(r.value); i = r.next; }
      return { value: out, next };
    }
    case '}': {
      const out: { [key: string]: TNet } = {};
      for (let i = 0; i < payload.length;) {
        const k = readOne(payload, i);
        const v = readOne(payload, k.next);
        out[Buffer.isBuffer(k.value) ? k.value.toString('utf8') : String(k.value)] = v.value;
        i = v.next;
      }
      return { value: out, next };
    }
    default: throw new Error(`tnetstring: unknown type ${JSON.stringify(type)} at byte ${end}`);
  }
}

/** Every value in a file of concatenated tnetstrings (a mitmproxy flow dump). */
export function readAll(buf: Buffer): TNet[] {
  const out: TNet[] = [];
  for (let i = 0; i < buf.length;) {
    while (i < buf.length && (buf[i] === 0x0a || buf[i] === 0x0d)) i++;
    if (i >= buf.length) break;
    const r = readOne(buf, i);
    out.push(r.value);
    i = r.next;
  }
  return out;
}
