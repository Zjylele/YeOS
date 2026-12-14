import { createDesktop } from './desktop.mjs'
const port = Number(process.env.PORT || 4317)
const origin = process.env.SITE_ORIGIN || 'http://127.0.0.1:' + port
const app = createDesktop({ origin, dir: process.env.DATA_DIR || '.data' })
app.listen(port, '127.0.0.1', () => console.log('YeOS  ' + origin))
