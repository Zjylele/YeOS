import { chromium, webkit, firefox } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { fixture } from './fixture.mjs'
const engine = process.env.BROWSER || 'chromium'
const f = await fixture({ chromium: 48320, firefox: 48321, webkit: 48322 }[engine])
mkdirSync('test-results', { recursive: true })
const errors = []
let b, p
try {
  b = await { chromium, webkit, firefox }[engine].launch(
    engine === 'chromium' && !existsSync(chromium.executablePath()) && process.platform === 'win32'
      ? { channel: 'msedge' }
      : {},
  )
  async function page(mobile = false) {
    const q = await b.newPage({
      viewport: mobile ? { width: 844, height: 390 } : { width: 1440, height: 900 },
      isMobile: mobile && engine !== 'firefox',
      hasTouch: mobile,
    })
    q.setDefaultTimeout(8000)
    q.on('pageerror', (e) => errors.push(e.message))
    q.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await q
      .context()
      .route('https://demo.invalid/**', (r) =>
        r.fulfill({ contentType: 'text/html', body: '<button onclick="this.innerText=42">demo</button>' }),
      )
    await q.goto(f.origin)
    await q.getByText('进入桌面').waitFor()
    assert.equal(await q.title(), 'YeOS · 个人作品桌面')
    assert.equal(await q.locator('.brand').innerText(), 'YeOS')
    assert.equal(await q.locator('h1').innerText(), 'YeOS')
    return q
  }
  const click = (text) => p.getByText(text, { exact: true }).first().click()
  const pic = async (name) => {
    await p.waitForTimeout(250)
    await p.screenshot({
      path: 'test-results/' + (engine === 'chromium' ? '' : engine + '-') + name + '.png',
    })
  }
  const title = (s) =>
    p
      .locator('[title="' + s + '"]')
      .first()
      .click()
  const guest = async () => {
    await p.fill('[aria-label=昵称]', '小叶')
    await click('进入桌面')
    await p.locator('.folder-tile').first().waitFor()
  }
  p = await page()
  await pic('login')
  await click('进入桌面')
  await p.getByRole('alert').waitFor()
  assert.equal(await p.locator('[aria-label=昵称]').evaluate((el) => el === document.activeElement), true)
  await guest()
  await pic('desk')
  const bar = await p.locator('.win .bar').boundingBox()
  await p.mouse.move(bar.x + 120, bar.y + 20)
  await p.mouse.down()
  await p.mouse.move(bar.x + 200, bar.y + 60)
  await p.mouse.up()
  assert.ok((await p.locator('.win .bar').boundingBox()).x > bar.x + 50)
  await title('最大化')
  await title('还原')
  await title('最小化')
  await p.locator('.dock [title="作品集"]').click()
  await title('显示桌面')
  assert.equal(await p.locator('.win:visible').count(), 0)
  await title('恢复窗口')
  assert.equal(await p.locator('.win:visible').count(), 1)
  await click('小游戏')
  await click('返回作品集')
  await title('退出登录')
  await click('管理员登录')
  await p.fill('[aria-label=一次性设置码]', f.code)
  await p.fill('[aria-label=管理员账号]', '小叶')
  await p.fill('[aria-label=管理员密码]', f.password)
  await click('创建并进入')
  await title('新建分类')
  await p.fill('.editor input', '试验')
  await click('保存')
  await click('试验')
  const beforeResize = await p.locator('.win.active').boundingBox()
  await click('添加作品')
  await p.setViewportSize({ width: 667, height: 345 })
  const saveBox = await p.getByText('保存', { exact: true }).boundingBox()
  assert.ok(saveBox && saveBox.y + saveBox.height <= 345)
  await pic('phone-editor')
  await p.setViewportSize({ width: 1440, height: 900 })
  assert.deepEqual(await p.locator('.win.active').boundingBox(), beforeResize)
  await p.fill('[placeholder=输入名称]', '测试网页')
  await title('关闭表单')
  await click('继续编辑')
  assert.equal(await p.locator('[placeholder=输入名称]').inputValue(), '测试网页')
  await p.fill('[type=url]', 'https://demo.invalid/')
  await p.locator('.editor select').nth(1).selectOption('frame')
  await p.locator('.editor input[type=checkbox]').check()
  await pic('edit')
  await click('保存')
  await p.locator('.work').first().waitFor()
  await title('返回作品集')
  await p.locator('.catalog .work').first().waitFor()
  await pic('all-works')
  await p.locator('.search input').fill('测试')
  await p.locator('.work').first().click()
  const frame = p.frameLocator('iframe')
  await frame.getByText('demo').click()
  await p.locator('.win.active [title=最小化]').click()
  await p.locator('.dock [title=测试网页]').click()
  await frame.getByText('42').waitFor()
  await title('返回目录')
  assert.equal(await p.locator('.search input').inputValue(), '测试')
  await p.locator('.dock [title=测试网页]').click()
  await frame.getByText('42').waitFor()
  await p.locator('.win.active [title=关闭]').click()
  await title('清空搜索')
  await title('编辑 测试网页')
  await p.locator('.editor select').nth(2).selectOption('private')
  await click('保存')
  await p.locator('.editor').waitFor({ state: 'hidden' })
  await p.reload()
  await p.getByText('试验', { exact: true }).waitFor()
  const admin = p
  p = await page(true)
  await pic('phone-login')
  await guest()
  await pic('mobile')
  await p.getByText('小游戏', { exact: true }).tap()
  await p.getByText('这个文件夹还是空的').waitFor()
  await p.getByText('返回作品集').tap()
  await p.locator('.search input').fill('测试网页')
  await p.getByText('没有匹配的作品').waitFor()
  await p.setViewportSize({ width: 390, height: 844 })
  await p.locator('.rotate').waitFor()
  await p.setViewportSize({ width: 844, height: 390 })
  await p.locator('.rotate').waitFor({ state: 'hidden' })
  await title('退出登录')
  p = admin
  await click('试验')
  await title('编辑 测试网页')
  await click('移除')
  await click('确定移除')
  await p.getByText('这个文件夹还是空的').waitFor()
  await title('返回作品集')
  await title('管理分类 试验')
  await click('移除')
  await click('确定移除')
  await p.locator('.editor').waitFor({ state: 'hidden' })
  const folders = (await (await p.request.get(f.origin + '/api/catalog')).json()).folders
  const samples = [
    ['协作白板', '用便签整理讨论，和队友一起画出思路。'],
    ['像素画板', '用 16 种颜色画一枚自己的桌面图标。'],
    ['云朵拼图', '移动碎片，拼出完整的天空。'],
  ]
  for (const [i, [name, description]] of samples.entries()) {
    const r = await p.request.post(f.origin + '/api/save', {
      headers: { Origin: f.origin },
      data: {
        folder: folders[i].id,
        title: name,
        description,
        icon: folders[i].icon,
        url: 'https://demo.invalid/' + i,
        mode: i === 1 ? 'tab' : 'frame',
        visibility: 'public',
        position: i,
        pinned: i === 0,
      },
    })
    assert.ok(r.ok())
  }
  await title('退出登录')
  await guest()
  await p.locator('.catalog .work').nth(2).waitFor()
  await pic('catalog')
  await p.locator('.dock [title=浏览器]').click()
  const browserSearch = p.locator('.win.active .search input')
  await browserSearch.fill('云朵')
  await browserSearch.press('Enter')
  await frame.getByText('demo').waitFor()
  await title('返回目录')
  assert.equal(await browserSearch.inputValue(), '云朵')
  await browserSearch.press('Escape')
  assert.equal(await browserSearch.inputValue(), '')
  await title('退出登录')
  assert.deepEqual(errors, [])
  console.log('PASS desktop, mobile, admin, private catalog, iframe state, logout')
} catch (e) {
  if (p) {
    console.log(errors)
    await p.screenshot({ path: 'test-results/' + engine + '-error.png' })
  }
  throw e
} finally {
  await b?.close()
  await f.cleanup()
}
