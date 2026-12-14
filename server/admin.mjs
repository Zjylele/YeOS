import { prepare } from './auth.mjs'
const { owner, db } = prepare(process.env.DATA_DIR || '.data')
console.log(
  owner()
    ? '管理员已设置。'
    : '请在浏览器中选择管理员登录，使用数据目录内 setup.txt 的一次性设置码创建账号。',
)
db.close()
