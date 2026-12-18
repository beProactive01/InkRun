# 破空 · 断谷自由域（InkRun / Skybreak）

> 一款基于 **Three.js + WebGL 2** 打造的漫画赛璐璐风格 3D 机甲高速飞行与动作射击开放沙盒游戏。

[![Play Online](https://img.shields.io/badge/▶%20在线试玩-GitHub%20Pages-ff9f2e?style=for-the-badge)](https://beproactive01.github.io/InkRun/)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-000000?style=for-the-badge&logo=threedotjs)](https://threejs.org/)
[![WebGL 2](https://img.shields.io/badge/WebGL%202-Cel%20Shading-42d7f6?style=for-the-badge)](https://beproactive01.github.io/InkRun/)

👉 **立即在线游玩**：<https://beproactive01.github.io/InkRun/>  
（推荐使用支持 WebGL 2 的桌面端 Chrome / Edge / Safari 浏览器，支持键鼠与 Xbox / DualSense 手柄即插即用）

---

## 游戏截图

### 舰桥出击界面
![舰桥出击界面](screenshots/title.jpg)

### 浮空母舰起飞 & 断谷巡航
![浮空母舰起飞](screenshots/flight.jpg)

### 相位光刃斩击
![相位光刃斩击](screenshots/blade.jpg)

### 贴水高速突防与瀑布峡谷
![贴水高速突防](screenshots/canyon.jpg)

### 3D 实时整备机库
![3D 实时整备机库](screenshots/hangar.jpg)

---

## 核心特色

- **漫画墨线与赛璐璐渲染管线**
  - 自定义分色着色、边缘描边、漫画网点、轮廓光与体积光散射（`ink.js`）。
  - 支持 4× MSAA + FXAA 抗锯齿、平面水面实时倒影与尾流波纹（`river.js` / `scenery.js` / `quality.js`），以及昼夜/黄金薄暮/雷暴天气动态切换。
- **广袤断谷开放沙盒**
  - **11 大风格流域**、**7 座中继信号塔**、**7 位区域首领**与终局轨道首领战。
  - 包含 **8 章剧情推进**、**16 项悬赏委托**、**7 条极速竞速赛道**、**22 处黑匣子收集**、**20 处晶核矿脉**、**25 枚荣誉勋章**与无尽死斗模式。
- **3D 实时整备机库（按 `G` 打开）**
  - **5 款专属机甲机架**（破空原型、疾风猎隼、苍穹铁壁、影刃幽灵、炽天使）。
  - **8 种主副武装**（脉冲步枪、散射炮、电磁轨道炮、转轮机炮、光束炮、奇点重力炮、相位光刃等）与 3 大元素属性（烈阳 / 电弧 / 虚空）。
  - **12 款核心模块芯片**、**6 件异域核心**、**4 套品牌套装**、**8 种涂装方案**与 6 条机甲改装升级路线。
- **高速立体机动与动作战斗**
  - 悬停、巡航、音障推进、翻滚闪避、多锁导弹齐射、相位光刃连斩/弹反、轨道舰炮支援与僚机协同。
  - 自建机甲骨骼动画（`Saber.blend` / `saber.js` / `motion.js`）与基于 `three-mesh-bvh` 的静态场景与关节胶囊体碰撞检测（`collision.js`）。
- **沉浸音画与自由摄影**
  - 内置中文舰桥语音播报与黄金薄暮 BGM（`audio.js`），按 `K` 可随时进入自由摄影模式并导出高清 PNG 截图。
- **单文件离线打包**
  - 通过 Vite 将全部代码、三维模型、纹理、音频与 UI 打包为单个离线可运行的 `破空.html`。

---

## 操作指南

### 键盘 + 鼠标

| 按键 | 功能 |
| :--- | :--- |
| `W` `A` `S` `D` | 前后左右飞行 |
| `鼠标移动` / `方向键` | 视角与航向转向（点击画面锁定视角，`Esc` 释放） |
| `Space` / `C` 或 `Ctrl` | 上升 / 下降 |
| `Left Shift` | 推进加速（突破音障） |
| `左键` | 主武器射击 / 切换光刃后挥斩 |
| `右键` / `1` `2` | 挥斩相位光刃 / 切换枪刃模式 |
| `长按 E` / `R` | 多锁导弹齐射 / 换弹 |
| `Q` / `F` | 翻滚极限闪避 / 处决 |
| `X` / `Z` | 呼叫苍穹号轨道舰炮 / 僚机指令 |
| `G` | 打开 / 关闭 3D 整备机库 |
| `K` / `T` | 自由摄影模式 / 切换昼夜天气 |
| `H` / `P` / `B` / `M` | 帮助提示 / 画质帧率面板 / 碰撞体调试 / 静音 |

### 手柄支持（Xbox / DualSense 即插即用）

- `LT` 瞄准 · `RT` 射击 · `RB` 推进 · `LB` 导弹 · `X` 处决/快装 · `Y` 切枪 · `十字键` 战术技能

---

## 本地开发与构建

需要 Node.js 20+：

```bash
# 安装依赖
npm install

# 启动本地开发服务器
npm run dev

# 构建单文件离线版 破空.html
npm run build
```

构建完成后，直接用支持 WebGL 2 的浏览器打开生成的 `破空.html` 即可离线游玩。

---

## 项目结构

```text
├── index.html          # 游戏页面与机库 / HUD / 菜单 UI
├── main.js             # 主循环、飞行物理、战斗逻辑与关卡流程
├── ink.js              # 漫画赛璐璐着色器、描边、网点与天气大气系统
├── quality.js          # 2K 分辨率缩放、MSAA + FXAA 后处理管线
├── scenery.js / river.js / canyon.js / foliage.js / clouds.js  # 地形、水体倒影与植被天空
├── world.js            # 11 大流域开放沙盒与中继塔/首领/赛道布局
├── progression.js      # 机架、武器、芯片、涂装、剧情与成就系统
├── hangar.js           # 3D 实时整备机库交互界面
├── weapons.js / enemies.js / vfx.js  # 武器库、敌机模型与特效系统
├── saber.js / motion.js / collision.js  # 自建机甲骨骼动画与 BVH 碰撞
├── cockpit.js          # 2D 矢量 HUD 与刀弧渲染
├── audio.js / gamepad.js  # 音频引擎与手柄驱动
├── build.mjs           # Vite 单文件离线打包脚本
└── .github/workflows/deploy.yml  # GitHub Pages 自动构建与部署
```

---

## 许可说明

项目依赖 [Three.js](THREE-LICENSE.txt) 与 [three-mesh-bvh](BVH-LICENSE.txt)（MIT License）。
