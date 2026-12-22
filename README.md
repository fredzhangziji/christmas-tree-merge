# 合成大圣诞树 🎄

一款面向微信与移动端竖屏体验的圣诞风格 H5 物理合成小游戏。

## 特性
- **11 阶手绘圣诞挂件**：金色小铃铛 → 红宝石彩球 → 薄荷拐杖糖 → 姜饼小人 → 圣诞布丁 → 胖雪人 → 红鼻驯鹿 → 冬青花环 → 圣诞老人 → 星光水晶球 → 璀璨大圣诞树。
- **零外部图片与音频依赖**：Canvas 2D 高分屏离线绘制精灵 + Web Audio API 合成八音盒《Jingle Bells》BGM 与铃铛音效，打包后 gzip 约 60 KB，弱网也能快开。
- **微信移动端适配**：防误下滑露底、安全区适配、点击开场解锁 iOS/Android 音频、120Hz 固定物理步长。
- **一键生成圣诞战绩二维码海报**：结算或游戏过程中均可生成带当前网址二维码的海报图片，微信内长按保存发朋友圈/微信群，好友扫码即可挑战。
- **专属祝福链接**：支持通过 `?from=昵称&wish=祝福语` 参数在顶部弹出定制圣诞祝福。

## 本地运行

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
```

## 发布到 GitHub Pages (`github.io`)

1. 在 GitHub 新建一个公开仓库（例如 `christmas-tree-merge`）。
2. 在本项目目录初始化并推送到 `main` 分支：
   ```bash
   git init
   git add .
   git commit -m "feat: add christmas tree merge game"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/christmas-tree-merge.git
   git push -u origin main
   ```
3. 打开 GitHub 仓库的 **Settings → Pages**：
   - 在 **Build and deployment → Source** 下拉选择 **GitHub Actions**。
4. 等待 Actions 中的 `Deploy Christmas Merge Game to GitHub Pages` 跑绿（约 30–60 秒），访问：
   `https://<你的用户名>.github.io/christmas-tree-merge/`
