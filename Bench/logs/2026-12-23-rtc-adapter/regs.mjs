import { Ace } from '../../../../AC6502-FORGE/bench/lib/ace.mjs'
import { writeFileSync } from 'node:fs'
const out = process.argv[2]
const ace = Ace.open()
const h = (b) => '$' + b.toString(16).toUpperCase().padStart(2, '0')
const lines = []
const say = (s) => { console.log(s); lines.push(s) }
try {
  ace.write('\r'); await new Promise(r => setTimeout(r, 600)); ace.drain()
  say(`serial mirror: ${await ace.hasMirror()}`)
  say(`reset vector: ${await ace.peekWord(65532)} (BIOS 2.2.0 is 46645)`)
  say(`HW_PRESENT: ${h((await ace.peek(781))[0])}`)
  for (let n = 0; n < 2; n++) {
    const t = new Date()
    const r = await ace.peek(0x8800, 16)
    say(`${t.toISOString()} $8800-$880F: ${[...r].map(h).join(' ')}`)
  }
  for (let n = 0; n < 2; n++) {
    const t = new Date()
    say(`${t.toString().slice(0, 24)} (Mac)  DATE/TIME: ${(await ace.query('DATE:TIME')).trim().replace(/\n/g, ' ')}`)
  }
  const nv = await ace.query('FOR I=0 TO 255:PRINT NVRAM(I);:NEXT:PRINT', 30000)
  say('NVRAM as found: ' + nv.trim().split(/\s+/).map(x => h(+x).slice(1)).join(' '))
} catch (e) { say('ERROR ' + e.message) } finally { ace.close(); writeFileSync(out, lines.join('\n') + '\n') }
