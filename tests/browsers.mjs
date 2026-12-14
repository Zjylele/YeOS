import { spawn } from 'node:child_process'
await Promise.all(
  ['chromium', 'webkit', 'firefox'].map(
    (engine) =>
      new Promise((resolve) => {
        const child = spawn(process.execPath, ['tests/ui.mjs'], {
          env: { ...process.env, BROWSER: engine },
          stdio: 'inherit',
        })
        child.on('exit', (code) => {
          console.log(engine, code)
          if (code !== 0) process.exitCode = 1
          resolve()
        })
      }),
  ),
)
