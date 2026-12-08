# 小账本 · 源码

一个纯前端的个人记账网页（React + TypeScript + Vite + Tailwind CSS），数据全部存在浏览器 localStorage，无需后端。

## 运行方法

需要先安装 Node.js（18 或更高版本，https://nodejs.org 下载 LTS 版）。

```bash
# 1. 解压后进入文件夹
cd 小账本源码

# 2. 安装依赖（第一次运行需要，耐心等几分钟）
npm install

# 3. 启动
npm run dev
```

启动后终端会显示一个地址（一般是 http://localhost:3000），浏览器打开即可。

## 打包成静态网页

```bash
npm run build
```

生成的 `dist/` 文件夹就是完整网页，双击里面的 `index.html` 也能直接用（推荐用浏览器打开而不是双击，部分浏览器限制本地文件）。

## 说明

- `src/lib/ledger.ts`：所有数据结构和校历、奖状、心愿逻辑
- `src/pages/Home.tsx`：四个标签页（记一笔 / 账本 / 奖状 / 心愿）
- `src/index.css`：主题配色（蓝调色卡在文件头部可改）
- `public/bg.jpg`：背景图，换同名文件即可换背景
- 校历在 `ledger.ts` 的 `CALENDAR`，节假日在 `HOLIDAYS`，每年更新即可
