// Empty the medium that is in, disk by disk: list each directory, FORMAT the ones that hold anything, and
// list them all again. With --nvram, also zero the clock's 256 bytes. (Owner, 2026-12-29: nothing on them is wanted.)
import { findPort, HardwareMachine, SerialLink } from '../../../../AC6502-BIOS/tests/lib/hardware.mjs'
const m = new HardwareMachine(new SerialLink(findPort()))
const type = async (line, end = '^OK$') => (await m.send(line + '\r', end)).output
const dir = async (disk) => {
  const out = await type(`DISK ${disk}:DIR`)
  if (/ERROR/.test(out)) throw new Error(`DISK ${disk}: ${out}`)
  return out.split('\n').slice(2).filter((l) => l && l !== 'OK' && !/^DISK \d+$/.test(l))
}
try {
  if (!(await m.recover())) throw new Error('no answer')
  await type('NEW')
  // The built-in drive holds 16 disks and repeats after them; a card has all 256
  await type('DISK 0')
  await type('10 REM MARK', '\\n')
  await type('SAVE "MARKER.TMP"')
  const builtIn = (await dir(16)).some((l) => l.startsWith('MARKER'))
  const disks = builtIn ? 16 : 256
  console.log(`medium: ${builtIn ? 'the built-in drive, 16 disks' : 'a card, 256 disks'}`)
  const used = []
  for (let d = 0; d < disks; d++) {
    const files = await dir(d)
    if (files.length) { used.push(d); console.log(`DISK ${d}: ${files.map((f) => JSON.stringify(f)).join(' ')}`) }
  }
  for (const d of used) {
    await type(`DISK ${d}`)
    await type('FORMAT', `ERASE DISK ${d}\\? \\(Y/N\\)`)
    await m.send('Y', '^OK$')
  }
  let left = 0
  for (let d = 0; d < disks; d++) left += (await dir(d)).length
  console.log(`erased ${used.length} disks; files left on any disk: ${left}`)
  if (process.argv.includes('--nvram')) {
    await type('FOR I=0 TO 255:NVRAM I,0:NEXT')
    console.log('NVRAM, the sum of all 256 bytes:', /\n *(\d+)/.exec(await type('S=0:FOR I=0 TO 255:S=S+NVRAM(I):NEXT:PRINT S'))?.[1])
  }
  await type('NEW')
  await type('DISK 0')
} catch (error) { console.log('STOPPED', error.message) } finally { m.close() }
