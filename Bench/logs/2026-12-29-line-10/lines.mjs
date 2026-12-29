// NEW, 10 PRINT "HELLO", LIST over serial, N times; every LIST compared (AC6502-ACE #3).
// node lines.mjs N : stops at the first wrong LIST and reads the stored line back.
import { appendFileSync } from 'node:fs'
import { Ace } from '../../../../AC6502-FORGE/bench/lib/ace.mjs'
const N = Number(process.argv[2] ?? 3), LINE = '10 PRINT "HELLO"'
const ace = Ace.open()
const started = new Date().toISOString()
let done = 0, wrong = null
const say = async (text, end) => { ace.drain(); await ace.type(text + '\r'); const t = await ace.waitFor(end, 8000); return (typeof t === 'string' ? t : ace.rx.toString('latin1')).replace(/\r/g, '') }
try {
  await ace.query('PRINT 1')
  for (; done < N && !wrong; done++) {
    await say('POKE 774,PEEK(774)OR2:NEW', /\r\nOK\r\n/)
    const echo = await say(LINE, /HELLO"\r\n/)
    const list = await say('LIST', /\r\nOK\r\n/)
    if (echo !== `${LINE}\n` || list !== `LIST\n${LINE}\n\nOK\n`) wrong = { echo, list, stored: await ace.query('PRINT PEEK(2050);PEEK(2051);PEEK(2052)') }
  }
} catch (e) { wrong = { error: e.message } } finally { ace.close() }
const run = { command: 'lines', started, finished: new Date().toISOString(), asked: N, done, wrong }
if (N > 5) appendFileSync(new URL('lines.jsonl', import.meta.url), JSON.stringify(run) + '\n')
console.log(JSON.stringify(run))
