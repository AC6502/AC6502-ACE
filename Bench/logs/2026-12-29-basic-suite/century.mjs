// Which centuries the clock keeps: SETDATE each one, and read it back with DATE and PEEK.
import { findPort, HardwareMachine, SerialLink } from '../../../../AC6502-BIOS/tests/lib/hardware.mjs'
const m = new HardwareMachine(new SerialLink(findPort()))
const type = async (line) => (await m.send(line + '\r', '^OK$')).output
try {
  if (!(await m.recover())) throw new Error('no answer')
  for (const cc of [0, 19, 20, 39, 40, 59, 63, 64, 79, 80, 99]) {
    await type(`SETDATE ${cc},26,12,29`)
    const date = /\n(\d+-\d+-\d+)/.exec(await type('DATE'))?.[1]
    const reg = Number(/\n *(\d+) *\n/.exec(await type('PRINT PEEK(34823)'))?.[1])
    console.log(`SETDATE ${cc},26,12,29  DATE ${date}  $8807 = $${reg.toString(16).padStart(2, '0')}`)
  }
  const now = new Date()
  const p = (n) => String(n).padStart(2, '0')
  await type(`SETDATE ${Math.floor(now.getFullYear() / 100)},${now.getFullYear() % 100},${now.getMonth() + 1},${now.getDate()}`)
  const t = new Date()
  await type(`SETTIME ${t.getHours()},${t.getMinutes()},${t.getSeconds()}`)
  console.log('set to the Mac:', (await type('DATE:TIME')).replace(/\n+/g, ' '), `(the Mac says ${p(new Date().getHours())}:${p(new Date().getMinutes())}:${p(new Date().getSeconds())})`)
} catch (error) { console.log('STOPPED', error.message) } finally { m.close() }
