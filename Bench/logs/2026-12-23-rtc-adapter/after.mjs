import { Ace } from '../../../../AC6502-FORGE/bench/lib/ace.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
const lines = []; const say = (s) => { console.log(s); lines.push(s) }
const h = (b) => '$' + b.toString(16).toUpperCase().padStart(2, '0')
const p = (n, w = 2) => String(n).padStart(w, '0')
const mac = (d) => `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(),3)}`
const ace = Ace.open()
try {
  ace.write('\r'); await sleep(600); ace.drain()
  say(`serial mirror: ${await ace.hasMirror()}`)
  for (let n = 0; n < 3; n++) {
    const a = new Date(); const r = (await ace.query('DATE:TIME')).trim().replace(/\n/g, ' ')
    say(`Mac ${mac(a)} .. ${mac(new Date()).slice(11)}  ACE ${r}`)
    if (n < 2) await sleep(5300)
  }
  say(`HW_PRESENT: ${h((await ace.peek(781))[0])}`)
  say(`$8800-$880F: ${[...await ace.peek(0x8800, 16)].map(h).join(' ')}`)
  const nv = (await ace.query('FOR I=0 TO 255:PRINT NVRAM(I);:NEXT:PRINT', 30000)).trim().split(/\s+/).map(x => h(+x).slice(1))
  const before = /^NVRAM: (.*)$/m.exec(readFileSync(process.argv[2], 'utf8'))[1].split(' ')
  const diff = nv.map((b, i) => b === before[i] ? null : `${i}: ${before[i]}->${b}`).filter(Boolean)
  say(`NVRAM: ${nv.join(' ')}`)
  say(`NVRAM against before the power cycle: ${nv.length} bytes read, ${before.length} before, ${diff.length} different ${diff.join(', ')}`)
  await ace.poke(0x6010, new Array(14).fill(0)); await ace.query('NVLOAD 15,24592')
  const want = Array.from({ length: 14 }, (_, i) => (i * 37 + 0x5B) & 255), back = [...await ace.peek(0x6010, 14)]
  say(`slot 15: NVSTAT ${await ace.value('NVSTAT(15)')}, loaded ${back.map(h).join(' ')} ${back.every((b, i) => b === want[i]) ? 'MATCH' : 'DIFFERENT'}`)
} catch (e) { say('ERROR ' + e.message) } finally { ace.close(); writeFileSync(process.argv[3], lines.join('\n') + '\n') }
