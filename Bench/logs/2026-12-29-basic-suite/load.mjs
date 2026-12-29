// Type a BASIC program in over serial, and check it with LIST: node load.mjs hands.bas
import { readFileSync } from 'node:fs'
import { findPort, HardwareMachine, SerialLink } from '../../../../AC6502-BIOS/tests/lib/hardware.mjs'
const lines = readFileSync(process.argv[2], 'utf8').trim().split('\n')
const m = new HardwareMachine(new SerialLink(findPort()))
try {
  if (!(await m.recover())) throw new Error('no answer')
  await m.send('NEW\r', '^OK$')
  for (const line of lines) {
    const { output } = await m.send(line + '\r', '\\n')
    if (output !== line + '\n') throw new Error(`echo differs: ${JSON.stringify(output)}`)
  }
  const list = (await m.send('LIST\r', '^OK$')).output.replace(/^LIST\n/, '').replace(/\n+OK\n*$/, '').split('\n')
  const wrong = lines.filter((l, i) => l !== list[i])
  console.log(`${lines.length} lines typed, ${list.length} listed, ${wrong.length} differ`, wrong.slice(0, 3))
  await m.send('POKE 774,0:CLS\r', '\\n')
  await new Promise((r) => setTimeout(r, 300))
} catch (error) { console.log('STOPPED', error.message) } finally { m.close() }
