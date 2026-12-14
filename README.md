# YeOS · 个人作品桌面

这是一个运行在浏览器中的个人作品目录。网页、工具和游戏单独部署，目录只保存入口和展示信息。正式数据库不含示例作品。

[查看带示例作品的桌面截图](https://github.com/Zjylele/YeOS/blob/main/docs/catalog.png)

## 启动

使用 Node.js 24。从 [GitHub Releases](https://github.com/Zjylele/YeOS/releases) 下载并解压 `YeOS-<版本号>.tar.gz` 后，在解压目录直接启动。

```sh
npm start
```

从源码克隆时，先安装依赖并构建前端。

```sh
git clone https://github.com/Zjylele/YeOS.git
cd YeOS
npm ci
npm run build
npm start
```

浏览器打开 [本地桌面](http://127.0.0.1:4317)。请使用此地址，直接双击 HTML 无法连接登录服务。只运行发布版无须安装 npm 依赖。端口占用时先确认是否已在运行。退出服务后重新运行同一命令即可，之前保存的目录不会丢失。

### 首次使用

1. 游客输入昵称，按回车进入。登录后默认打开作品集，点击窗口的最小化按钮或底部显示桌面图标即可看到完整桌面。
2. 作者在登录页选择「管理员登录」。首次运行自动在数据目录生成 setup.txt。在本机打开这个文件，复制其中的一次性设置码，设置管理员账号和至少 12 个字符的独立密码。账号创建成功后设置码文件自动删除。请自行保管密码，首版没有邮件找回功能。
3. 在作品集点击「添加作品」，填写名称、独立 HTTPS 网址和分类。先试开，再决定打开方式和可见范围。图标按钮可选，排序数字越小越靠前。勾选「显示在桌面」可创建快捷方式。
4. 已验证支持嵌入的作品可以选择内置浏览器。其他作品推荐用新标签页。内置窗口保留新标签页入口。最小化不会主动销毁页面，关闭后页面状态由作品自己保存。
5. 分类上的铅笔管理分类，作品右侧的铅笔修改入口或下架。移除入口不修改实际应用。私人条目仅管理员可看，分类名对游客公开。门户可见范围不控制原网址，不能在链接里放密钥。
6. 顶部太阳按钮切换夜景。底部左侧星号打开开始菜单。手机或平板请横屏使用。建议退出管理员身份后再与其他人共用设备。

### 浏览与切换

- 作品集首页可以直接打开作品，固定到桌面的作品优先显示。点击分类可以缩小查找范围。
- 在作品集或浏览器内输入关键词，按回车打开第一条结果（已下架的作品除外），按 Esc 清空。内置窗口的返回按钮会回到原来的列表。
- 点击任务栏最右侧的显示器图标可收起窗口，再点一次恢复原先可见的窗口。
- 管理员编辑时，关闭未保存的表单会先询问是否放弃。横屏小屏幕上可以滚动表单，底部保留操作按钮。

## 开发与验证

工作区源代码使用 Vue 3、TypeScript、Vite。后端使用 Node.js 标准库和 SQLite。发布包只带运行所需文件。

```sh
npm ci
npm run build
npm test
npm run test:ui
npm run test:browsers
node tests/startup.mjs
```

开发时先启动 npm start，再在另一个终端运行 npm run dev 并访问 http://127.0.0.1:5173 。开发服务仅在本机使用。测试使用独立的临时数据库和本地拦截的测试网页。浏览器测试需 Playwright，可以执行 npx playwright install chromium firefox webkit 准备浏览器。Windows 缺少匹配的 Chromium 时会尝试已安装的 Edge。测试端口 48319 至 48322、48329 应空闲。

## 单机部署

发布包解压到非公开的应用目录。在这个目录用不具备管理员权限的系统账号运行单个 Node 进程。服务绑定回环地址，默认端口 4317。数据目录须可持久写入。服务器上的初始账号独立于本地预览。

- PORT 指定本机监听端口。
- DATA_DIR 默认是工作目录的 .data，生产环境建议设为 /var/lib/yeos 并限制为服务账号可访问。
- SITE_ORIGIN 默认是本地地址。公网使用完整 HTTPS 来源，例如 https://desk.example.com ，末尾不带斜杠。取得可用站点地址与受信任的证书后再公开登录。
- BACKUP_DIR 可指定独立的备份目录。未指定时备份写到数据目录下的 backups。

Nginx 配置片段放在已有证书的 HTTPS 站点内，使用独立主机名。不要将项目根目录或数据目录设为网站根目录。以下示例假设 Nginx 是直接面向公网的代理。

```nginx
location / {
    proxy_pass http://127.0.0.1:4317;
    proxy_set_header Host $http_host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    client_max_body_size 16k;
}
```

作品与管理页可以共用服务器，建议使用各自独立的 HTTPS 主机名。请勿把不受信任的第三方脚本或项目挂载在门户的来源下。登录会话保存在内存，8 小时后或服务重启时失效。多实例共享会话不在本版范围内。

### 备份与恢复

运行 npm run backup 可在线生成带时间戳的 SQLite 快照并校验。备份包含管理员密码哈希与私人作品地址，限制文件权限并将副本放到受保护的异机存储。需要恢复时，先停止服务并保留当前数据目录，使用全新目录，将已校验的快照复制为 desktop.sqlite，设置 DATA_DIR 指向新目录后启动并验证。目录备份不包含独立作品。

### 资源

像素桌面壁纸使用内置 imagegen 生成，原始提示词在 artwork/prompt.txt，原图在 artwork/meadow.png。像素应用图标定义在 src/Pixel.vue。界面使用 Press Start 2P 字体、Lucide 图标与 Vue，相关许可见 licenses 目录。
