import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { fixture } from './fixture.mjs'
const f = await fixture(48329)
let browser
try {
  browser = await chromium.launch(existsSync(chromium.executablePath()) ? {} : { channel: 'msedge' })
  const timings = []
  for (let i = 0; i < 5; i++) {
    const page = await browser.newPage({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    })
    const session = await page.context().newCDPSession(page)
    await session.send('Network.enable')
    await session.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 100,
      downloadThroughput: 1250000,
      uploadThroughput: 625000,
    })
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    const start = Date.now()
    await page.goto(f.origin, { waitUntil: 'domcontentloaded' })
    await page.locator('[aria-label="昵称"]').fill('访客')
    const ready = Date.now() - start
    await page.waitForLoadState('networkidle')
    const bytes = await page.evaluate(() =>
      performance
        .getEntries()
        .filter((e) => ['navigation', 'resource'].includes(e.entryType))
        .reduce((n, e) => n + e.transferSize, 0),
    )
    timings.push({ ready, bytes })
    await page.close()
  }
  console.log(timings)
} finally {
  await browser?.close()
  await f.cleanup()
}
