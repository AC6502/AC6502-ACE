// node align.mjs REFERENCE_K LABEL: the sector-read loop at eight addresses. It only reads the medium.
import { readFileSync, appendFileSync } from 'node:fs'
import { Ace } from '../../../../AC6502-FORGE/bench/lib/ace.mjs'
const refK = Number(process.argv[2])
const label = process.argv[3] ?? ''
const ace = Ace.open()
const hex = (b) => b.toString(16).padStart(2, '0')
const go = async (k, n, ref) => {
  await ace.query(`POKE 2816,${k}:POKE 2817,${n}:POKE 2821,${ref}`)
  await ace.query('SYS 2560', 60000)
}
try {
  await ace.query('NEW')
  await ace.poke(0x0a00, readFileSync(new URL('align.bin', import.meta.url)))
  await go(refK, 1, 1)
  console.log('reference starts', [...(await ace.peek(0x1400, 16))].map(hex).join(' '))
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) {
    await go(k, 100, 0)
    const r = await ace.peek(0x0b00, 7)
    const h = await ace.bsave(0x0c00, 256)
    const values = [...h].map((n, v) => [v, n]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 6)
      .map(([v, n]) => `$${hex(v)} x ${n === 255 ? '255+' : n}`)
    const run = {
      at: new Date().toISOString(), label, k, lastFetchLow3: (k + 2) & 7, bytes: 51200,
      wrong: r[2] + r[3] * 256 + r[4] * 65536, values, fail: r[6],
    }
    console.log(JSON.stringify(run))
    appendFileSync(new URL('align.jsonl', import.meta.url), JSON.stringify(run) + '\n')
  }
} catch (e) { console.log('STOPPED', e.message) } finally { ace.close() }
