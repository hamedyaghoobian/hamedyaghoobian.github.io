// The pen: PenGPT's inference/pen.py in JavaScript, from github.com/greydanus/pengpt (web/index.html), Apache 2.0, unchanged.

const DIRECTIONS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
const DOWN = 8, UP = 9, N_BASE = 10, EPS = 1.1920929e-7, FORMAT = 2
const TYPES = {'|i1': Int8Array, '|u1': Uint8Array, '<i2': Int16Array, '<i4': Int32Array, '<i8': BigInt64Array, '<f4': Float32Array, '<f8': Float64Array}

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

function npy(b) {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const start = b[6] === 1 ? 10 : 12, n = b[6] === 1 ? view.getUint16(8, true) : view.getUint32(8, true)
  const head = new TextDecoder().decode(b.subarray(start, start + n))
  const descr = head.match(/'descr': '([^']+)'/)[1]
  const shape = head.match(/'shape': \(([^)]*)\)/)[1].split(',').map(s => s.trim()).filter(Boolean).map(Number)
  const raw = b.slice(start + n).buffer
  if (descr[1] === 'U') {
    const k = +descr.slice(2), u = new Uint32Array(raw), data = []
    for (let i = 0; i < u.length; i += k) data.push(String.fromCodePoint(...Array.from(u.subarray(i, i + k)).filter(c => c)))
    return {data, shape}
  }
  const data = new TYPES[descr](raw)
  return {data: descr === '<i8' ? Int32Array.from(data, Number) : data, shape}
}

async function fetched(url, report = () => {}, range = '') {
  const r = await fetch(url, range ? {headers: {Range: 'bytes=' + range}, cache: 'no-store'} : {}), total = +r.headers.get('content-length') || 0, chunks = []
  if (!r.ok) throw new Error(`${url.split('/').pop()} is not there (${r.status})`)
  for (let reader = r.body.getReader(), got = 0; ;) {
    const {done, value} = await reader.read()
    if (done) break
    chunks.push(value)
    report(got += value.length, total)
  }
  return {bytes: new Uint8Array(await new Blob(chunks).arrayBuffer()), size: r.status === 206 ? +r.headers.get('content-range').split('/')[1] : 0}
}

function directory(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let end = b.length - 22
  while (v.getUint32(end, true) !== 0x06054b50) end--
  return {count: v.getUint16(end + 10, true), size: v.getUint32(end + 12, true), at: v.getUint32(end + 16, true)}
}

function listing(b, count) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = []
  for (let p = 0; count--;) {
    const lens = [28, 30, 32].map(o => v.getUint16(p + o, true))
    out.push({name: new TextDecoder().decode(b.subarray(p + 46, p + 46 + lens[0])).replace(/\.npy$/, ''), method: v.getUint16(p + 10, true),
              size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true)})
    p += 46 + lens[0] + lens[1] + lens[2]
  }
  return out
}

async function unpack(b, base, entries) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = {}
  for (const e of entries) {
    const at = e.at - base, from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), body = b.subarray(from, from + e.size)
    out[e.name.split('/').pop()] = npy(e.method ? await inflate(body) : body)
  }
  return out
}

export async function npz(buffer) {
  const b = new Uint8Array(buffer), d = directory(b)
  return unpack(b, 0, listing(b.subarray(d.at), d.count))
}

const tails = {}

async function kept(key, make) {
  const store = await caches.open('pengpt').catch(() => null), hit = store && await store.match(key)
  if (hit) return new Uint8Array(await hit.arrayBuffer())
  const bytes = await make()
  if (store) {
    for (const old of await store.keys()) if (old.url.split('=')[0] === new URL(key).href.split('=')[0]) await store.delete(old)
    store.put(key, new Response(bytes)).catch(() => {})
  }
  return bytes
}

export async function part(url, name, report) {
  const tail = await (tails[url] = tails[url] || fetched(url, (got, total) => total > 65536 && report(got, total), '-65536'))
  const d = directory(tail.bytes), start = tail.size - tail.bytes.length
  const whole = !tail.size || d.at >= start ? tail.bytes.subarray(tail.size ? d.at - start : d.at) : (await fetched(url, undefined, `${d.at}-${d.at + d.size - 1}`)).bytes
  const list = listing(whole, d.count), mine = list.filter(e => e.name.startsWith(name + '/')), last = Math.max(...mine.map(e => e.at))
  if (!tail.size) return unpack(tail.bytes, 0, mine)
  const from = Math.min(...mine.map(e => e.at)), to = Math.min(d.at, ...list.filter(e => e.at > last).map(e => e.at))
  return unpack(await kept(`${url}?${name}=${from}-${to}-${tail.size}`, async () => (await fetched(url, report, `${from}-${to - 1}`)).bytes), from, mine)
}

export const backend = {
  matvec(W, x, out = new Float32Array(W.r)) {
    const {q, s, r, c} = W, c4 = c & ~3
    for (let i = 0, o = 0; i < r; i++, o += c) {
      let a = 0, b = 0, d = 0, e = 0, j = 0
      for (; j < c4; j += 4) {
        a += q[o + j] * x[j]
        b += q[o + j + 1] * x[j + 1]
        d += q[o + j + 2] * x[j + 2]
        e += q[o + j + 3] * x[j + 3]
      }
      for (; j < c; j++) a += q[o + j] * x[j]
      out[i] = (a + b + d + e) * s[i]
    }
    return out
  },
}

const MATVEC = 'AGFzbQEAAAABCgFgBn9/f39/fwADAgEABQMBAAEHEwIGbWVtb3J5AgAGbWF0dmVjAAAKoQIBngIDBH8DewF9IAVBeHEhCAJAA0AgBiAETw0B/QwAAAAAAAAAAAAAAAAAAAAAIQr9DAAAAAAAAAAAAAAAAAAAAAAhC0EAIQcCQANAIAcgCE8NASAAIAdq/QEDACEMIAIgB0ECdGohCSAKIAz9pwH9+gEgCf0ABAD95gH95AEhCiALIAz9qAH9+gEgCf0ABBD95gH95AEhCyAHQQhqIQcMAAsLIAogC/3kASEKIAr9HwAgCv0fAZIgCv0fAiAK/R8DkpIhDQJAA0AgByAFTw0BIA0gACAHaiwAALIgAiAHQQJ0aioCAJSSIQ0gB0EBaiEHDAALCyADIAZBAnRqIA0gASAGQQJ0aioCAJQ4AgAgACAFaiEAIAZBAWohBgwACwsL'
const X = 0, OUT = 1 << 15
let simd = null

export async function accelerate(pen) {
  simd = simd || (await WebAssembly.instantiate(Uint8Array.from(atob(MATVEC), c => c.charCodeAt(0)))).instance.exports
  const mats = Object.values(pen.w).filter(W => W.q), need = mats.reduce((n, W) => n + W.q.length + 4 * W.r + 8, 0)
  let p = simd.memory.buffer.byteLength
  simd.memory.grow(Math.ceil(need / 65536))
  const bytes = new Int8Array(simd.memory.buffer), floats = new Float32Array(simd.memory.buffer)
  for (const W of mats) {
    bytes.set(W.q, W.p = p)
    floats.set(W.s, (W.sp = (p + W.q.length + 3) & ~3) >> 2)
    p = W.sp + 4 * W.r
    delete W.q
  }
  const js = backend.js = backend.js || backend.matvec
  backend.matvec = (W, x) => {
    if (W.p === undefined) return js(W, x)
    const f = new Float32Array(simd.memory.buffer)
    f.set(x, X)
    simd.matvec(W.p, W.sp, X, OUT, W.r, W.c)
    return f.slice(OUT >> 2, (OUT >> 2) + W.r)
  }
  return pen
}

const matvec = (W, x) => backend.matvec(W, x)

function row(W, i) {
  const q = W.q ? W.q.subarray(i * W.c, (i + 1) * W.c) : new Int8Array(simd.memory.buffer, W.p + i * W.c, W.c), out = new Float32Array(W.c)
  for (let j = 0; j < W.c; j++) out[j] = q[j] * W.s[i]
  return out
}

function rms(x, from = 0, n = x.length - from) {
  let ss = 0
  for (let i = from; i < from + n; i++) ss += x[i] * x[i]
  const k = 1 / Math.sqrt(ss / n + EPS), out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = x[from + i] * k
  return out
}

function headnorm(x, weight, H) {
  const hd = weight.length
  for (let h = 0; h < H; h++) {
    let ss = 0
    for (let d = 0; d < hd; d++) ss += x[h * hd + d] ** 2
    const k = 1 / Math.sqrt(ss / hd + EPS)
    for (let d = 0; d < hd; d++) x[h * hd + d] *= k * weight[d]
  }
  return x
}

function rotate(x, cos, sin, H) {
  const half = cos.length
  for (let h = 0; h < H; h++) {
    for (let d = 0, o = 2 * h * half; d < half; d++) {
      const a = x[o + d], b = x[o + d + half]
      x[o + d] = a * cos[d] + b * sin[d]
      x[o + d + half] = b * cos[d] - a * sin[d]
    }
  }
}

function attend(q, K, V, n, H) {
  const C = q.length, hd = C / H, out = new Float32Array(C), p = new Float32Array(n), scale = hd ** -0.5
  for (let h = 0; h < H; h++) {
    const o = h * hd
    let top = -Infinity, total = 0
    for (let j = 0; j < n; j++) {
      let a = 0
      for (let d = 0, at = j * C + o; d < hd; d++) a += K[at + d] * q[o + d]
      p[j] = a * scale
      top = Math.max(top, p[j])
    }
    for (let j = 0; j < n; j++) total += p[j] = Math.exp(p[j] - top)
    for (let j = 0; j < n; j++) {
      const w = p[j] / total
      for (let d = 0, at = j * C + o; d < hd; d++) out[o + d] += w * V[at + d]
    }
  }
  return out
}

function add(x, y) {
  for (let i = 0; i < x.length; i++) x[i] += y[i]
}

const HAND = 'باران دریا سلام'   // "rain sea hello": what each hand writes first, to find its style (see Pen.hand)
// for each writer, in the order of the weights' writer list, which of its first twelve seeds gives the hand that a
// Persian handwriting reader reads best (ptrain/hand_seeds.mjs and tune_hands.py in the KharchangGPT repo, on words outside the benchmark)
const HAND_SEED = '733a84a5a9b34579835a859b1266515443b949b51305b26321a296641a531906942852224908804a2981100573445657b4642174383000411132557b781774a0b01077547bb490724ba4064b08237317456b1b86475080a170249ba0aa29871936aa8934b52a245'

export function mulberry(seed) {
  let a = seed >>> 0
  return () => {
    a = a + 0x6D2B79F5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

const tick = () => new Promise(done => {
  const c = new MessageChannel()
  c.port1.onmessage = () => done(c.port1.close())
  c.port2.postMessage(0)
})

export class Pen {

  static async load(url, name, report) {
    const pen = new this(await part(url, name, report))
    return accelerate(pen).catch(() => pen)
  }

  constructor(z) {
    Object.assign(this, {pen_rotary: false, label_drop: 0, hint: 0, format: 1, vector: 0, encoder: null}, JSON.parse(z.meta.data[0]))
    if (this.format > FORMAT) throw new Error(`this model is in format ${this.format} and this file reads up to format ${FORMAT}`)
    const w = this.w = {}
    for (const [k, a] of Object.entries(z)) {
      if (['meta', 'merges', 'writers'].includes(k) || k.endsWith('.scale')) continue
      w[k] = a.shape.length === 2 ? {q: a.data, s: z[k + '.scale'].data, r: a.shape[0], c: a.shape[1]} : a.data
    }
    this.writers = z.writers.data
    const m = z.merges.data, n = N_BASE + m.length / 3
    Object.assign(this, {PAD: n, END: n + 1, WORD: n + 2, BOS: n + 3})
    this.paths = Array.from({length: n + 4}, (_, i) => i < 8 ? [DIRECTIONS[i]] : [])
    for (let i = 0; i < m.length; i += 3) this.paths[m[i + 2]] = this.paths[m[i]].concat(this.paths[m[i + 1]])
    this.paths = this.paths.map(path => {
      let x = 0, y = 0
      return path.map(([dx, dy]) => [x += dx, y += dy])
    })
    this.deltas = this.paths.map(p => p.length ? p[p.length - 1] : [0, 0])
    this.C = w['tok_emb.weight'].c
    const hd = this.hd = this.C / this.n_head, half = hd / 2, nq = hd >> 2, mq = (half - nq) >> 1
    this.freq = Float32Array.from({length: this.bands}, (_, k) => Math.PI / 2 ** (k + 1))
    this.inv = Float32Array.from({length: half}, (_, d) => 10000 ** -(2 * d / hd))
    this.seq_freq = Float32Array.from({length: nq}, (_, k) => 10000 ** -(k / nq))
    this.pen_freq = Float32Array.from({length: mq}, (_, k) => 2 * Math.PI / (4 * 128 ** (k / Math.max(mq - 1, 1))))
    this.layers = Array.from({length: this.n_layer}, (_, i) => Object.fromEntries(
      ['attn.q', 'attn.kv', 'attn.proj', 'attn.q_norm', 'attn.k_norm', 'cross_attn.q', 'cross_attn.kv', 'cross_attn.proj',
        'cross_attn.q_norm', 'cross_attn.k_norm', 'fc', 'fc_out'].map(k => [k, w[`blocks.${i}.${k}.weight`]])))
  }

  style(writer) {
    return typeof writer === 'string' ? row(this.w['writer_emb.weight'], this.writers.indexOf(writer)) : writer
  }

  told(text) {
    if (typeof text !== 'string') return text
    if (!text) return new Float32Array(this.vector)
    if (!this.encoder) throw new Error('a drawing model needs an encoder to turn typed words into a vector')
    return this.encoder(text)
  }

  rotary(t, px, py) {
    const half = this.hd / 2, cos = new Float32Array(half), sin = new Float32Array(half)
    for (let d = 0; d < half; d++) {
      const nq = this.seq_freq.length, mq = this.pen_freq.length
      const a = !this.pen_rotary ? t * this.inv[d] : d < nq ? t * this.seq_freq[d] : d < nq + mq ? px * this.pen_freq[d - nq] : py * this.pen_freq[d - nq - mq]
      cos[d] = Math.cos(a)
      sin[d] = Math.sin(a)
    }
    return [cos, sin]
  }

  context(text, v, hints) {
    const w = this.w, C = this.C, H = this.n_head, rows = [rms(v)]
    if (this.vector) {
      const told = this.told(text), flags = new Float32Array(40)
      for (const [, i] of hints) flags[i - 258] = 1
      if (told.some(x => x)) {
        const c = matvec(w['ctx_proj.weight'], told)
        add(c, row(w['ctx_slot.weight'], 0))
        for (let k = 0; k < 4; k++) rows.push(rms(c, k * c.length / 4, c.length / 4))
      }
      if (flags.some(x => x)) rows.push(rms(matvec(w['hint_proj.weight'], flags)))
    } else {
      const ids = [...new TextEncoder().encode(text)].map(b => b + 1).slice(0, this.max_text_length - 4 * !!this.hint)
      if (this.text_end) ids.push(257)
      const at = ids.map((_, i) => i).concat(hints.map(h => h[0]))
      ids.push(...hints.map(h => h[1]))
      ids.forEach((id, k) => {
        const e = row(w['ctx_emb.weight'], id)
        add(e, row(w['ctx_pos_emb.weight'], at[k]))
        rows.push(rms(e))
      })
    }
    return this.layers.map(L => {
      const K = new Float32Array(rows.length * C), V = new Float32Array(rows.length * C)
      rows.forEach((c, j) => {
        const kv = matvec(L['cross_attn.kv'], c)
        K.set(headnorm(kv.subarray(0, C), L['cross_attn.k_norm'], H), j * C)
        V.set(kv.subarray(C), j * C)
      })
      return {K, V, n: rows.length}
    })
  }

  *raw(text, writer = '', prefix = [], temperature = 0, topK = null, rng = Math.random, guidance = null, ink = null, strokes = null, live = null) {
    const w = this.w, C = this.C, H = this.n_head, set = live || {guidance, ink, strokes}, pushed = () => set.guidance ?? (this.label_drop ? 2 : 1)
    if (pushed() !== 1 && !this.label_drop) throw new Error('guidance needs a model trained with --label_drop; this one was not')
    const clip = n => n == null ? null : Math.min(99, Math.max(0, Math.round(n)))
    const v = this.style(writer)
    const seq = [this.BOS, ...prefix.flatMap(word => [...word, this.WORD, this.WORD])], given = seq.length
    const n = Math.min(this.max_seq_length, this.block_size)
    const texts = (live ? this.label_drop : pushed() !== 1) ? [text, ''] : [text], S = texts.length
    const K = this.layers.map(() => texts.map(() => new Float32Array(n * C))), V = this.layers.map(() => texts.map(() => new Float32Array(n * C)))
    let cross, asked
    const told = () => {
      const want = this.hint ? [clip(set.ink == null ? null : 2 * set.ink), clip(set.strokes)] : []
      if (String(want) === asked) return
      const digits = want.flatMap(n => n == null ? [null, null] : [Math.floor(n / 10), n % 10])
      const hints = digits.map((d, k) => [this.max_text_length + this.text_end - 4 + k, 258 + 10 * k + d]).filter((_, k) => digits[k] != null)
      ;[cross, asked] = [texts.map(t => this.context(t, v, hints)), String(want)]
    }
    const feats = new Float32Array(4 * this.bands)
    let px = 0, py = 0
    for (let t = 0; t < n - 1; t++) {
      told()
      px += this.deltas[seq[t]][0]
      py += this.deltas[seq[t]][1]
      const e = row(w['tok_emb.weight'], seq[t])
      if (this.bands) {
        for (let k = 0, B = this.bands; k < B; k++) {
          feats[k] = Math.sin(px * this.freq[k])
          feats[B + k] = Math.cos(px * this.freq[k])
          feats[2 * B + k] = Math.sin(py * this.freq[k])
          feats[3 * B + k] = Math.cos(py * this.freq[k])
        }
        add(e, matvec(w['pen_pos_proj.weight'], feats))
      }
      const x0 = rms(e), [cos, sin] = this.rotary(t, px, py), xs = cross.map(() => x0.slice())
      this.layers.forEach((L, i) => {
        const a0 = w['resid_scale'][i], b0 = w['x0_scale'][i]
        xs.forEach((x, s) => {
          for (let d = 0; d < C; d++) x[d] = a0 * x[d] + b0 * x0[d]
          const a = rms(x), kv = matvec(L['attn.kv'], a)
          const q = headnorm(matvec(L['attn.q'], a), L['attn.q_norm'], H), k = headnorm(kv.subarray(0, C), L['attn.k_norm'], H)
          rotate(q, cos, sin, H)
          rotate(k, cos, sin, H)
          K[i][s].set(k, t * C)
          V[i][s].set(kv.subarray(C), t * C)
          add(x, matvec(L['attn.proj'], attend(q, K[i][s], V[i][s], t + 1, H)))
          const cq = headnorm(matvec(L['cross_attn.q'], rms(x)), L['cross_attn.q_norm'], H), told = cross[s][i]
          add(x, matvec(L['cross_attn.proj'], attend(cq, told.K, told.V, told.n, H)))
          const h = matvec(L['fc'], rms(x))
          for (let d = 0; d < h.length; d++) h[d] = Math.max(h[d], 0) ** 2
          add(x, matvec(L['fc_out'], h))
        })
      })
      if (t < given - 1) continue
      const logp = xs.map(x => {
        const l = matvec(w['head.weight'], rms(x))
        let top = -Infinity, total = 0
        for (let i = 0; i < l.length; i++) top = Math.max(top, l[i] = 15 * Math.tanh(l[i] / 15))
        for (let i = 0; i < l.length; i++) total += Math.exp(l[i] - top)
        return l.map(u => u - top - Math.log(total))
      })
      const mixed = S === 1 ? logp[0] : logp[1].map((u, i) => u + pushed() * (logp[0][i] - u))
      let next = 0
      if (temperature > 0) {
        const floor = topK ? Float32Array.from(mixed).sort()[mixed.length - topK] : -Infinity
        let top = -Infinity, total = 0
        for (let i = 0; i < mixed.length; i++) top = Math.max(top, mixed[i] = mixed[i] < floor ? -Infinity : mixed[i] / temperature)
        for (let i = 0; i < mixed.length; i++) total += mixed[i] = Math.exp(mixed[i] - top)
        for (let u = rng() * total; next < mixed.length - 1 && (u -= mixed[next]) >= 0;) next++
      } else {
        for (let i = 1; i < mixed.length; i++) if (mixed[i] > mixed[next]) next = i
      }
      seq.push(next)
      yield next
      if (next === this.END) return
    }
  }

  tokens(...args) {
    const out = [...this.raw(...args)], done = out[out.length - 1] === this.END, words = [[]]
    for (const t of done ? out.slice(0, -1) : out) t === this.WORD ? words.push([]) : words[words.length - 1].push(t)
    return words.filter(u => u.length).slice(0, done ? undefined : -1)
  }

  decode(tokens) {
    const p = []
    let x = 0, y = 0, down = false
    for (const t of tokens) {
      if (t === DOWN) {
        down = true
        p.push(x, y, 1)
      } else if (t === UP) {
        if (down) p.push(x, y, 0)
        down = false
      } else if (this.paths[t].length) {
        if (down) for (const [dx, dy] of this.paths[t]) p.push(x + dx, y + dy, 1)
        x += this.deltas[t][0]
        y += this.deltas[t][1]
      }
    }
    const out = Float64Array.from(p, (u, i) => i % 3 === 2 ? u : u * this.grid), raw = out.slice()
    for (const [a, b] of spans(raw)) {
      for (let i = a + 1; b - a >= 3 && i < b - 1; i++) {
        out[3 * i] = (raw[3 * i - 3] + raw[3 * i] + raw[3 * i + 3]) / 3
        out[3 * i + 1] = (raw[3 * i - 2] + raw[3 * i + 1] + raw[3 * i + 4]) / 3
      }
      curve(Array.from({length: b - a}, (_, i) => [out[3 * (a + i)], out[3 * (a + i) + 1]]), this.grid).forEach(([x, y], i) => {
        out[3 * (a + i)] = x
        out[3 * (a + i) + 1] = y
      })
    }
    return Float32Array.from(out)
  }

  async *draw(text, source = '', temperature = 0.6, topK = null, rng = Math.random, guidance = null, ink = null, strokes = null, live = null, every = 8) {
    const tokens = []
    for (const t of this.raw(text, source, [], temperature, topK, rng, guidance, ink, strokes, live)) {
      if (t < this.PAD) tokens.push(t)
      if (tokens.length % every === 0) {
        yield this.decode(tokens)
        await tick()
      }
    }
    yield this.decode(tokens)
  }

  // KharchangGPT barely heeds the writer's id: it takes a hand from the words before. So each hand first writes three
  // words of its own, loosely, with a seed of its own, and every word it then writes comes after them, as a never-seen
  // writer's words do; they are not shown. The same hand always writes them the same way, so it keeps one style.
  hand(writer) {
    this.hands = this.hands || new Map()
    if (typeof writer !== 'string' || !writer) return null
    if (!this.hands.has(writer)) {
      let h = 0x811c9dc5, got = null
      for (const c of writer) h = Math.imul(h ^ c.codePointAt(0), 16777619)
      const best = parseInt(HAND_SEED[this.writers.indexOf(writer) - 1] || '0', 16)
      for (let j = 0; j < 12 && !got; j++) {
        const tokens = this.tokens(HAND, writer, [], 0.8, null, mulberry(h + (best + j) % 12))
        if (tokens.length === 3 && tokens.every(t => t.length)) got = {text: HAND, tokens}
      }
      this.hands.set(writer, got)
    }
    return this.hands.get(writer)
  }

  async *write(text, writer = '', temperature = 0, topK = null, seed = 0, nAtATime = 2) {
    const rng = mulberry(seed), texts = text.split(/\s+/).filter(Boolean), bytes = s => new TextEncoder().encode(s).length
    const hand = this.hand(writer)
    if (hand) {   // one word at a time, each after the hand's three: four words, as many as it trained on together
      for (const word of texts) {
        const after = bytes(hand.text + ' ' + word) <= this.max_text_length - 4 * !!this.hint
        const tokens = (after && this.tokens(hand.text + ' ' + word, writer, hand.tokens, temperature, topK, rng)[0]) || this.tokens(word, writer, [], temperature, topK, rng)[0] || []
        yield this.decode(tokens)
        await tick()
      }
      return
    }
    let prior = [], priorTokens = []
    for (let i = 0; i < texts.length; i += nAtATime) {
      const chunk = texts.slice(i, i + nAtATime)
      if (bytes([...prior, ...chunk].join(' ')) > this.max_text_length) [prior, priorTokens] = [[], []]
      let tokens = this.tokens([...prior, ...chunk].join(' '), writer, priorTokens, temperature, topK, rng)
      for (const word of chunk.slice(tokens.length)) tokens.push(this.tokens(word, writer, [], temperature, topK, rng)[0] || [])
      tokens = tokens.slice(0, chunk.length)
      for (const t of tokens) yield this.decode(t)
      await tick()
      ;[prior, priorTokens] = tokens.every(t => t.length) ? [chunk.slice(-1), tokens.slice(-1)] : [[], []]
    }
  }
}

function corners(s, tol) {
  const keep = new Set([0, s.length - 1]), todo = [[0, s.length - 1]]
  while (todo.length) {
    const [i, j] = todo.pop(), dx = s[j][0] - s[i][0], dy = s[j][1] - s[i][1], L2 = dx * dx + dy * dy
    let far = tol, at = -1
    for (let k = i + 1; k < j; k++) {
      const px = s[k][0] - s[i][0], py = s[k][1] - s[i][1], t = L2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / L2)) : 0
      const ex = px - t * dx, ey = py - t * dy, d = Math.sqrt(ex * ex + ey * ey)
      if (d > far) [far, at] = [d, k]
    }
    if (at >= 0) todo.push([i, at], [at, j]) && keep.add(at)
  }
  return [...keep].sort((a, b) => a - b).map(k => s[k])
}

function chaikin(c, closed = false, times = 4) {
  for (let n = 0; n < times && c.length > 2; n++) {
    const cut = [], edges = closed ? c.length : c.length - 1
    for (let i = 0; i < edges; i++) {
      const a = c[i], b = c[(i + 1) % c.length]
      cut.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]])
    }
    if (!closed) [cut[0], cut[cut.length - 1]] = [c[0], c[c.length - 1]]
    c = cut
  }
  return closed ? [...c, c[0]] : c
}

function lengths(c) {
  const L = [0]
  for (let i = 1; i < c.length; i++) {
    const dx = c[i][0] - c[i - 1][0], dy = c[i][1] - c[i - 1][1]
    L.push(L[i - 1] + Math.sqrt(dx * dx + dy * dy))
  }
  return L
}

function resample(c, n) {
  const L = lengths(c), out = []
  for (let k = 0, i = 0; k <= n; k++) {
    const t = L[L.length - 1] * k / n
    while (i < c.length - 2 && L[i + 1] < t) i++
    const span = L[i + 1] - L[i], f = span > 0 ? Math.min(1, (t - L[i]) / span) : 0
    out.push([c[i][0] + f * (c[i + 1][0] - c[i][0]), c[i][1] + f * (c[i + 1][1] - c[i][1])])
  }
  return out
}

export function curve(s, grid) {
  const u = s.filter((q, i) => !i || q[0] !== s[i - 1][0] || q[1] !== s[i - 1][1])
  if (!grid || u.length < 3) return s
  const c = corners(u, grid / 2), m = c.length, by = (a, b) => [b[0] - a[0], b[1] - a[1]]
  const sharp = (a, b) => a[0] * b[0] + a[1] * b[1] <= -0.5 * Math.sqrt((a[0] * a[0] + a[1] * a[1]) * (b[0] * b[0] + b[1] * b[1]))
  const cuts = [0]
  for (let k = 1; k < m - 1; k++) if (sharp(by(c[k - 1], c[k]), by(c[k], c[k + 1]))) cuts.push(k)
  cuts.push(m - 1)
  const gap = by(c[0], c[m - 1]), loop = m > 4 && cuts.length === 2 && Math.sqrt(gap[0] * gap[0] + gap[1] * gap[1]) < grid && !sharp(by(c[m - 2], c[0]), by(c[0], c[1]))
  const pieces = loop ? [chaikin(c.slice(0, -1), true)] : cuts.slice(1).map((k, i) => chaikin(c.slice(cuts[i], k + 1)))
  const ends = []
  for (const q of pieces) ends.push((ends[ends.length - 1] || 0) + lengths(q)[q.length - 1])
  const total = ends[ends.length - 1]
  if (!total) return s
  const n = ends.map((e, i) => Math.max(1, Math.floor(e / total * (s.length - 1) + 0.5) - (i ? Math.floor(ends[i - 1] / total * (s.length - 1) + 0.5) : 0)))
  while (n.reduce((a, b) => a + b) > s.length - 1) n[n.indexOf(Math.max(...n))]--
  return pieces.flatMap((q, i) => resample(q, n[i]).slice(i ? 1 : 0))
}

export function spans(p) {
  const out = []
  for (let i = 0, a = -1, n = p.length / 3; i <= n; i++) {
    const down = i < n && p[3 * i + 2] === 1
    if (down && a < 0) a = i
    if (!down && a >= 0) {
      out.push([a, i])
      a = -1
    }
  }
  return out
}

const SPLIT = /'s|'t|'re|'ve|'m|'ll|'d|\p{L}+|\p{N}|[^\s\p{L}\p{N}]+/gu
const BYTES = (() => {
  const seen = [...Array(256).keys()].filter(b => (b >= 33 && b <= 126) || (b >= 161 && b <= 172) || b >= 174)
  let n = 0
  return Array.from({length: 256}, (_, b) => String.fromCharCode(seen.includes(b) ? b : 256 + n++))
})()

function erf(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x))
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return x < 0 ? -y : y
}

function norm(x, weight, bias, eps) {
  const n = x.length, out = new Float32Array(n)
  let mean = 0, v = 0
  for (let i = 0; i < n; i++) mean += x[i] / n
  for (let i = 0; i < n; i++) v += (x[i] - mean) ** 2 / n
  const k = 1 / Math.sqrt(v + eps)
  for (let i = 0; i < n; i++) out[i] = (x[i] - mean) * k * weight[i] + bias[i]
  return out
}

export class Words {

  static load = Pen.load

  constructor(z) {
    Object.assign(this, JSON.parse(z.meta.data[0]))
    const w = this.w = {}, t = JSON.parse(new TextDecoder().decode(z.tokenizer.data))
    for (const [k, a] of Object.entries(z)) {
      if (['meta', 'tokenizer'].includes(k) || k.endsWith('.scale')) continue
      w[k] = a.shape.length === 2 ? {q: a.data, s: z[k + '.scale'].data, r: a.shape[0], c: a.shape[1]} : a.data
    }
    this.ids = new Map(t.vocab.map((token, i) => [token, i]))
    this.ranks = new Map(t.merges.map((pair, i) => [pair, i]))
  }

  tokens(text) {
    const out = [this.bos]
    for (const word of text.normalize('NFC').replace(/\s+/g, ' ').toLowerCase().match(SPLIT) || []) {
      const s = [...new TextEncoder().encode(word)].map(b => BYTES[b])
      s[s.length - 1] += '</w>'
      for (;;) {
        let best = Infinity, at = -1
        for (let i = 0; i < s.length - 1; i++) {
          const r = this.ranks.get(s[i] + ' ' + s[i + 1])
          if (r < best) [best, at] = [r, i]
        }
        if (at < 0) break
        const [a, b] = [s[at], s[at + 1]]
        for (let i = 0; i < s.length - 1; i++) if (s[i] === a && s[i + 1] === b) s.splice(i, 2, a + b)
      }
      out.push(...s.map(u => this.ids.get(u) ?? this.eos))
    }
    return [...out.slice(0, this.positions - 1), this.eos]
  }

  linear(name, x) {
    const out = matvec(this.w[name + '.weight'], x), b = this.w[name + '.bias']
    for (let i = 0; i < out.length; i++) out[i] += b[i]
    return out
  }

  encode(text) {
    const w = this.w, ids = this.tokens(text), C = this.width, H = this.n_head, hd = C / H
    let x = ids.map((id, t) => {
      const e = row(w['embeddings.token_embedding.weight'], id)
      add(e, row(w['embeddings.position_embedding.weight'], t))
      return e
    })
    for (let l = 0; l < this.n_layer; l++) {
      const p = `encoder.layers.${l}.`
      const h = x.map(u => norm(u, w[p + 'layer_norm1.weight'], w[p + 'layer_norm1.bias'], this.eps))
      const [q, k, v] = ['q', 'k', 'v'].map(n => h.map(u => this.linear(`${p}self_attn.${n}_proj`, u)))
      x = x.map((u, t) => {
        const a = new Float32Array(C)
        for (let j = 0; j < H; j++) {
          const s = Float32Array.from({length: t + 1}, (_, i) => {
            let dot = 0
            for (let d = j * hd; d < (j + 1) * hd; d++) dot += q[t][d] * k[i][d]
            return dot * hd ** -0.5
          })
          const top = Math.max(...s)
          let total = 0
          for (let i = 0; i <= t; i++) total += s[i] = Math.exp(s[i] - top)
          for (let i = 0; i <= t; i++) for (let d = j * hd; d < (j + 1) * hd; d++) a[d] += s[i] / total * v[i][d]
        }
        const y = this.linear(p + 'self_attn.out_proj', a).map((o, d) => o + u[d])
        const m = this.linear(p + 'mlp.fc1', norm(y, w[p + 'layer_norm2.weight'], w[p + 'layer_norm2.bias'], this.eps))
        for (let d = 0; d < m.length; d++) m[d] *= 0.5 * (1 + erf(m[d] / Math.SQRT2))
        return this.linear(p + 'mlp.fc2', m).map((o, d) => o + y[d])
      })
    }
    const out = this.linear('head', norm(x[x.length - 1], w['final_layer_norm.weight'], w['final_layer_norm.bias'], this.eps))
    const length = Math.hypot(...out)
    return out.map(u => u / length)
  }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const held = {}, said = new Map(), live = {}
  let job = 0, paused = false, wake = () => {}
  const load = (url, name, Kind) => held[name] = held[name] || Kind.load(url, name, (got, total) => postMessage({progress: name, got, total}))
  self.onmessage = async ({data: m}) => {
    try {
      if ('pause' in m) return (paused = m.pause) || wake()
      if (!m.model) return Object.assign(live, m.tune)
      const id = ++job, [pen, words] = await Promise.all([load(m.file, m.model, Pen), m.words && load(m.file, m.words, Words)])
      if (words) pen.encoder = text => said.get(text) || said.set(text, words.encode(text)).get(text)
      if (m.text === undefined) return postMessage({id: m.id, ready: true, writers: pen.writers.slice(1), fast: !!simd})
      const t0 = performance.now(), rng = mulberry(m.seed || 0)
      for (let k = 0; k < (m.draw || 1); k++) {
        const made = m.draw ? pen.draw(m.text, m.source, m.temperature, m.topK, rng, null, null, null, Object.assign(live, m.tune))
          : pen.write(m.text, m.writer, m.temperature, m.topK, m.seed)
        for await (const points of made) {
          if (paused) await new Promise(go => wake = go)
          if (id !== job) return
          postMessage({id: m.id, k, points}, [points.buffer])
        }
      }
      postMessage({id: m.id, done: true, ms: performance.now() - t0})
    } catch (e) {
      postMessage({id: m.id, error: e.message})
    }
  }
}

if (typeof document !== 'undefined') {
  // KharchangGPT's page: PenGPT's writing side (github.com/greydanus/pengpt, web/index.html, Apache 2.0), laid out right to left
  // for Persian, in the site's own ink. The pen above is PenGPT's, unchanged.
  const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg'
  const FILE = new URL('kharchanggpt.npz', import.meta.url).href
  const START = 'خط خرچنگ قورباغه', FIRST = 'pi2kp'
  const PAD = 0.25, TOP = 0.42, LINE = 0.55, SPACE = 0.16
  // what POH-Db's writers were asked to write: Persian letters, Persian digits, a few signs
  const KNOWN = new Set('ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیآأإؤئءةًٌٍ۰۱۲۳۴۵۶۷۸۹٫.،؛؟!:«»()-+=×÷/‌ ')
  const SAME = {'ي': 'ی', 'ى': 'ی', 'ك': 'ک', 'ە': 'ه', '?': '؟', ',': '،', ';': '؛', '*': '×', '‍': '‌'}
  const SIGNS = new Set(['×', '÷', '+', '-', '=']), NUMBER = /^[۰-۹٫-]+$/
  const page = $('kg-page'), text = $('kg-text'), hand = $('kg-hand'), status = $('kg-status')
  const worker = new Worker(import.meta.url, {type: 'module'})
  let dropped = false, ready = false, run = 0, timer = 0, last = 0, fast = false, paused = false, ltr = false
  let shown = [], before = [], queue = [], x = 0, ln = 0, width = 8
  // the page may be read in Persian (p, ../../readings-otherwise/lang.js); the demo's own words follow it
  const fa = () => !!(window.RO && RO.fa())
  const n = (v, d = 0) => (+v).toLocaleString(fa() ? 'fa-IR' : 'en-US', {minimumFractionDigits: d, maximumFractionDigits: d})
  let said = () => ''
  const say = f => { said = f; status.textContent = f() }

  function persian(s) {
    s = s.normalize('NFC').replace(/[َ-ْٰ]/g, '')
      .replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]).replace(/[٠-٩]/g, d => '۰۱۲۳۴۵۶۷۸۹'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)])
    const kept = [...s].map(c => SAME[c] || c).map(c => /\s/.test(c) ? ' ' : c)
    return {text: kept.filter(c => KNOWN.has(c)).join('').replace(/ +/g, ' ').trim(), dropped: kept.some(c => !KNOWN.has(c))}
  }

  function isSum(words) {   // numbers joined by signs are written left to right, as POH-Db's writers wrote them
    return words.length > 1 && words.some(w => SIGNS.has(w)) && words.every(w => SIGNS.has(w) || NUMBER.test(w))
  }

  function el(name, attrs, parent = page) {
    const e = document.createElementNS(NS, name)
    for (const k in attrs) e.setAttribute(k, attrs[k])
    return parent.appendChild(e)
  }

  function path(points) {
    return 'M' + points.map(([u, v]) => `${u.toFixed(3)} ${v.toFixed(3)}`).join(' L') + (points.length === 1 ? ' l0.001 0' : '')
  }

  function strokes(p, dx = 0, dy = 0) {
    return spans(p).map(([a, b]) => Array.from({length: b - a}, (_, i) => [p[3 * (a + i)] + dx, p[3 * (a + i) + 1] + dy]))
  }

  function rule(k) {
    el('line', {x1: -PAD, x2: width + PAD, y1: k * LINE, y2: k * LINE})
    page.setAttribute('viewBox', `${-PAD} ${-TOP} ${width + 2 * PAD} ${TOP + Math.max(k, 2) * LINE + 0.3}`)
  }

  function fits() {
    return Math.max(2.4, Math.min(5.5, page.parentElement.clientWidth / 150))   // fewer units across than PenGPT: Persian words are smaller
  }

  function place(p) {   // x is how far along the line the pen has come, from the right (or, for a sum, from the left)
    const old = before[shown.length], same = old && old.length === p.length && old.every((u, i) => u === p[i])
    shown.push(p)
    if (!p.length) return
    let lo = Infinity, hi = -Infinity
    for (let i = 0; i < p.length; i += 3) [lo, hi] = [Math.min(lo, p[i]), Math.max(hi, p[i])]
    if (x > 0 && x + hi - lo > width) [x, ln] = [0, ln + 1]
    if (ln > 2 && !page.querySelector(`[y1="${ln * LINE}"]`)) rule(ln)
    for (const points of strokes(p, ltr ? x - lo : width - x - hi, ln * LINE)) {
      const stroke = el('path', {d: same ? path(points) : '', ...(points.length === 1 && {class: 'dot'})})   // a dot: one point, drawn rounder
      if (!same) queue.push({stroke, points, n: 0})
    }
    x += hi - lo + SPACE
  }

  function frame(now) {
    const waiting = queue.reduce((n, s) => n + s.points.length - s.n, 0), ms = Math.min(now - last, 100)
    let budget = paused ? 0 : Math.ceil(ms * Math.max(0.19, waiting / 1430))
    last = now
    while (budget > 0 && queue.length) {
      const s = queue[0], take = Math.min(budget, s.points.length - s.n)
      s.n += take
      budget -= take
      s.stroke.setAttribute('d', path(s.points.slice(0, s.n)))
      if (s.n === s.points.length) queue.shift()
    }
    requestAnimationFrame(frame)
  }

  function pause(on) {
    paused = on
    worker.postMessage({pause: on})
    $('kg-pause').textContent = fa() ? (on ? 'ادامه' : 'مکث') : (on ? 'resume' : 'pause')
  }

  function make() {
    const asked = persian(text.value)
    if (!ready || !asked.text) return
    pause(false)
    dropped = asked.dropped
    say(() => fa() ? 'در حال نوشتن…' : 'writing…')
    width = fits()
    ltr = isSum(asked.text.split(' '))
    page.replaceChildren()
    ;[before, shown, queue, x, ln] = [shown, [], [], 0, 0]
    for (let k = 0; k < 3; k++) rule(k)
    worker.postMessage({model: 'hand', file: FILE, id: ++run, text: asked.text, writer: hand.value, temperature: +$('kg-loose').value, seed: 0})
  }

  function wait(on, said = fa() ? 'بارگیری مدل (۵ مگابایت)' : 'Downloading the model (5 MB)') {
    $('kg-wait').hidden = !on
    $('kg-demo').classList.toggle('kg-waiting', on)
    $('kg-eta').textContent = said
  }

  let asked = 0, told = 0
  worker.onmessage = ({data: m}) => {
    if (m.progress) {
      const now = performance.now()
      if (ready || !m.total || now - told < 2000 || now - asked < 500) return
      told = now
      const s = Math.max(1, Math.round((m.total - m.got) / m.got * (now - asked) / 1000))
      return wait(true, fa() ? `بارگیری مدل (حدود ${n(s)} ثانیه)` : `Downloading the model (about ${s} s)`)
    }
    if (m.error) return wait(false, say(() => (fa() ? 'مدل اجرا نشد: ' : 'could not run the model: ') + m.error))
    if (m.ready) {
      ready = true
      wait(false)
      fast = m.fast
      for (const w of [FIRST, ...m.writers.filter(w => w !== FIRST)]) hand.add(new Option(w, w))
      return make()
    }
    if (m.id !== run) return
    if (m.points) return place(m.points)
    const words = shown.filter(p => p.length).length, ms = m.ms, left = dropped, engine = fast ? 'WebAssembly SIMD' : 'JavaScript'
    say(() => fa()
      ? `${n(words)} واژه در ${n(ms / 1000, 2)} ثانیه · ${n(hand.length)} خط · ${engine}، در مرورگر شما` +
        (left ? ' · تنها حرف‌ها و رقم‌های فارسی و چند نشانه را می‌شناسد، پس باقی کنار گذاشته شد' : '')
      : `${words} word${words === 1 ? '' : 's'} in ${(ms / 1000).toFixed(2)} s · ${hand.length} hands · ${fast ? 'WebAssembly SIMD' : 'plain JavaScript'}, in your browser` +
        (left ? ' · it knows only Persian letters, digits and a few signs, so the rest was left out' : ''))
  }
  worker.onerror = e => say(() => fa() ? 'مدل آغاز نشد: ' + (e.message || 'این مرورگر نمی‌تواند آن را اجرا کند') : `could not start the model: ${e.message || 'this browser cannot run it'}`)
  document.addEventListener('ro-lang', () => { status.textContent = said(); pause(paused); $('kg-eta').textContent = fa() ? 'بارگیری مدل (۵ مگابایت)' : 'Downloading the model (5 MB)' })

  text.value = START
  text.addEventListener('input', () => {
    clearTimeout(timer)
    timer = setTimeout(make, 250)
  })
  for (const id of ['kg-hand', 'kg-loose']) $(id).addEventListener('change', make)
  $('kg-pause').addEventListener('click', () => pause(!paused))
  $('kg-another').addEventListener('click', () => {
    hand.selectedIndex = Math.floor(Math.random() * hand.length)
    make()
  })
  $('kg-save').addEventListener('click', () => {
    const color = getComputedStyle(page).color
    const css = 'line{stroke:#bccadb;stroke-width:.008}path{fill:none;stroke:' + color + ';stroke-width:.016;stroke-linecap:round;stroke-linejoin:round}path.dot{stroke-width:.046}'
    const [, , w, h] = page.getAttribute('viewBox').split(' ').map(Number)
    const out = page.outerHTML.replace('>', ` width="${Math.round(w * 160)}" height="${Math.round(h * 160)}"><style>${css}</style>`)
    const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob([out], {type: 'image/svg+xml'})), download: 'kharchang.svg'})
    a.click()
    URL.revokeObjectURL(a.href)
  })
  addEventListener('resize', () => {
    clearTimeout(timer)
    timer = setTimeout(() => Math.abs(fits() - width) > 0.3 && make(), 300)
  })
  requestAnimationFrame(frame)
  if (fa()) $('kg-pause').textContent = 'مکث'
  wait(true)
  asked = performance.now()
  worker.postMessage({model: 'hand', file: FILE, id: 'hand'})
}
