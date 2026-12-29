// node stcheck.mjs PASSES RUNS LABEL
import { readFileSync, appendFileSync } from 'node:fs'
import { Ace } from '../../../../AC6502-FORGE/bench/lib/ace.mjs'
const [passes, runs, label] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4] ?? '']
const ace = Ace.open()
try {
  await ace.query('NEW')
  await ace.query('DISK 5')
  await ace.type('FORMAT\r'); await ace.waitFor(/\(Y\/N\)/, 5000); await ace.type('Y'); await ace.waitFor(/OK\r\n/, 8000)
  await ace.poke(0x0a00, readFileSync(new URL('stcheck.bin', import.meta.url)))
  for (let i = 0; i < runs; i++) {
    await ace.query(`POKE 2832,${passes & 255}:POKE 2833,${passes >> 8}`)
    await ace.query('SYS 2560', 60000 + passes * 40)
    const r = await ace.peek(0x0b00, 11)
    const run = { at: new Date().toISOString(), label, passes, registerErrors: r[0] + r[1] * 256 + r[2] * 65536, registerBits: r[3].toString(2).padStart(8, '0'), dataErrors: r[4] + r[5] * 256 + r[6] * 65536, dataBits: r[7].toString(2).padStart(8, '0'), badSectors: r[8] + r[9] * 256, refused: r[10] }
    console.log(JSON.stringify(run)); appendFileSync(new URL('stcheck.jsonl', import.meta.url), JSON.stringify(run) + '\n')
  }
  await ace.query('DISK 0')
} catch (e) { console.log('STOPPED', e.message) } finally { ace.close() }
