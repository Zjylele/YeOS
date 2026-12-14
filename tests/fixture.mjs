import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createDesktop } from '../server/desktop.mjs'
import { randomBytes } from 'node:crypto'
export async function fixture(port) {
  const dir = mkdtempSync(join(tmpdir(), 'yeos-test-'))
  const origin = 'http://127.0.0.1:' + port
  const server = createDesktop({ dir, origin })
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve))
  const code = readFileSync(join(dir, 'setup.txt'), 'utf8')
  return {
    origin,
    code,
    password: randomBytes(16).toString('hex'),
    dir,
    async stop() {
      await new Promise((resolve) => server.close(resolve))
    },
    async cleanup() {
      if (server.listening) await this.stop()
      rmSync(dir, { recursive: true })
    },
  }
}
