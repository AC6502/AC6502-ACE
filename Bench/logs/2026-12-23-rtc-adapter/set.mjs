import { Ace } from '../../../../AC6502-FORGE/bench/lib/ace.mjs'
import { writeFileSync } from 'node:fs'
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
const lines = []; const say = (s) => { console.log(s); lines.push(s) }
const h = (b) => '$' + b.toString(16).toUpperCase().padStart(2, '0')
const p = (n) => String(n).padStart(2, '0')
const mac = (d) => `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3,'0')}`
const ace = Ace.open()
try {
  ace.write('\r'); await sleep(600); ace.drain()
  await ace.query('NEW').catch(() => {}); await sleep(300); ace.drain()
  await ace.query('POKE 781,PEEK(781)OR8')
  const d = new Date()
  await ace.query(`SETDATE 20,${d.getFullYear() % 100},${d.getMonth()+1},${d.getDate()}`)
  const t = new Date(Math.ceil((Date.now() + 2500) / 1000) * 1000)
  const cmd = `SETTIME ${t.getHours()},${t.getMinutes()},${t.getSeconds()}`
  await ace.type(cmd); await sleep(t - Date.now()); ace.write('\r'); await sleep(500); ace.drain()
  say(`set: SETDATE 20,${d.getFullYear() % 100},${d.getMonth()+1},${d.getDate()} and ${cmd}`)
  for (let n = 0; n < 4; n++) {
    if (n) await sleep(20000)
    const a = new Date(); const r = (await ace.query('DATE:TIME')).trim().replace(/\n/g, ' ')
    say(`Mac ${mac(a)} .. ${mac(new Date()).slice(11)}  ACE ${r}`)
  }
  say(`Control B: ${h((await ace.peek(0x880F))[0])}`)
  const data = Array.from({ length: 14 }, (_, i) => (i * 37 + 0x5B) & 255)
  await ace.poke(0x6000, data); await ace.poke(0x6010, new Array(14).fill(0))
  await ace.query('NVSAVE 15,90,24576'); await ace.query('NVLOAD 15,24592')
  const back = [...await ace.peek(0x6010, 14)]
  say(`slot 15, owner 90, saved:  ${data.map(h).join(' ')}`)
  say(`slot 15 loaded back:       ${back.map(h).join(' ')}  ${back.every((b, i) => b === data[i]) ? 'MATCH' : 'DIFFERENT'}`)
  say(`NVSTAT(15): ${await ace.value('NVSTAT(15)')} (1 is valid)`)
  const nv = await ace.query('FOR I=0 TO 255:PRINT NVRAM(I);:NEXT:PRINT', 30000)
  say('NVRAM: ' + nv.trim().split(/\s+/).map(x => h(+x).slice(1)).join(' '))
} catch (e) { say('ERROR ' + e.message) } finally { ace.close(); writeFileSync(process.argv[2], lines.join('\n') + '\n') }
