# 布布的风铃岛 · 项目架构说明

[返回 README](../README.md) · [需求开发进度](development-progress.md) · [游戏扩展开发约定](development-guidelines.md)

游戏在浏览器里运行，使用原生 JavaScript 模块。Three.js 负责可探索的三维世界，Canvas 2D 绘制地图和井下抓钩小游戏，Web Audio 播放角色声音，HTML 与 CSS 负责对话、任务和操作界面。进度保存在当前浏览器的 `localStorage` 中。运行游戏无需后端服务。

## 入口与运行流程

[页面入口](../index.html) 提供画布和对话框。[main.js](../src/main.js) 插入 SVG 图标，显示加载画面后调用 [startGame()](../src/game/start.js)。它读取存档、创建场景，将同一份 `state` 交给角色控制、地图、矿场、换装屋和界面，并启动主循环。

```mermaid
flowchart TD
  Entry["index.html → main.js"] --> Start["startGame · 组装与主循环"]
  Start --> Scene["场景与角色 · scene.js"]
  Start --> Play["输入与移动 · input.js / play.js"]
  Start --> Shop["房主对话与试衣 · shop.js"]
  Shop -->|确认穿搭| Play
  Shop --> Preview["试衣镜与合照 · preview.js"]
  Start --> Mine["矿场对话与结算 · mine.js"]
  Start --> UI["地图、任务面板与界面提示"]
  Play --> Quest["航行、救援与跟随 · quest.js"]
  Play -->|每帧推进一次| Weather["天气 · weather.js"]
  Weather -->|风力、降水、雾和湿度| Scene
  Weather -->|船体起伏与风帆| Quest
  Play -->|拾取| Rules["进度与交互规则 · progress.js"]
  Mine -->|通关奖励| Rules
  Quest -->|判断互动| Rules
  UI -->|读取进度| Rules
  Play & Mine & Shop --> Voice["角色发声与播放 · voice.js"]
  UI -->|试听与静音| Voice
  Voice -->|按需生成| Synth["音节与音色 · synthesis.js"]
  Start -->|读档与保存回调| Save["save.js ↔ localStorage"]
```

- **探索时**，[input.js](../src/game/input.js) 把键鼠和触屏操作传给 [play.js](../src/game/play.js)。每帧先计算移动、碰撞、地点发现和蜂蜜拾取，再更新任务、角色动作、特效与镜头，最后由 [scene.js](../src/game/scene.js) 渲染。小地图和状态栏按较低频率刷新。
- **打开面板时**，地图、设置、主线、动作面板、矿场和换装屋会暂停世界推进。窗口尺寸改变等情况仍可触发重绘。矿场打开且页面可见时，主循环继续调用 `mineGame.frame(now)`，由矿场自行管理对话、倒计时和暂停。换装屋也复用主循环，只有试衣期间才由 `shop.frame(now)` 推进预览角色。
- **航行时**，角色移动与传送暂时锁定。[quest.js](../src/features/rescue/quest.js) 控制船、角色和镜头，靠岸后由 `play.js` 的 `arrive()` 切换岛屿、放置角色并保存。

## 按改动定位代码

| 要改的内容 | 主要入口 | 需要一起检查的地方 |
| --- | --- | --- |
| 地点、蜂蜜和地形 | [locations.js](../src/world/locations.js)、[land.js](../src/world/land.js) | [地表绘制](../src/world/terrain.js)、[碰撞](../src/game/collision.js)、[蜂蜜模型](../src/world/honey.js) |
| 天气、光影与水面 | [天气状态](../src/world/weather.js)、[场景更新](../src/game/scene.js) | [设置](../src/ui/settings.js)、[天空](../src/render/sky.js)、[雨滴与光束](../src/render/weatherEffects.js)、[水面](../src/world/water.js)、[地表](../src/render/soil.js) |
| 布布、同伴、动物和镜头 | [角色模型与动作](../src/characters/)、[镜头](../src/game/camera.js) | [动物分布](../src/world/animals.js)、[遮挡与特效](../src/render/) |
| 地图、指引和传送 | [map.js](../src/features/map/map.js) | [底图绘制](../src/features/map/cartography.js) 与 `play.js` 的 `travel()` |
| 主线和交互 | [进度判断](../src/game/progress.js)、[救援流程](../src/features/rescue/quest.js) | [任务面板](../src/features/rescue/mission.js)、[状态栏与按钮](../src/ui/hud.js)、[帆船和码头](../src/features/rescue/ship.js) |
| 井下玩法与奖励 | [矿层配置](../src/features/mining/levels.js)、[抓钩计算](../src/features/mining/dig.js)、[对话与结算](../src/features/mining/mine.js) | [矿口外景](../src/features/mining/mineArt.js)、[井下绘制](../src/features/mining/digArt.js)、[存档](../src/game/save.js) |
| 星贝岛换装屋 | [店面与碰撞](../src/features/wardrobe/house.js)、[绒绒](../src/features/wardrobe/tailor.js)、[交谈与穿搭](../src/features/wardrobe/shop.js) | [试衣镜](../src/features/wardrobe/preview.js)、[地图目标](../src/world/locations.js)、[图标与头像](../src/features/wardrobe/art.js)、[样式](../src/styles/wardrobe.css) |
| 角色声音 | [音色和音节](../src/audio/synthesis.js)、[事件和播放](../src/audio/voice.js) | [设置与试听](../src/ui/settings.js)、[动作顺序](../src/characters/motion.js)、[合成测试](../tests/unit/voice.test.js) |
| 界面、图标和设置 | [页面结构](../index.html)、[界面逻辑](../src/ui/)、[样式入口](../src/styles/index.css) | 按钮与对话框通过元素 ID 绑定，改名时检查事件监听、样式和浏览器测试 |

## 天气如何影响两座岛

[天气模块](../src/world/weather.js)将玩家的选择 `state.weather` 和当前天气 `game.weather` 分开。每帧移动结束后，`play.js` 调用一次 `advanceWeather(dt, choice, night)`，再更新航行、动物和场景。「自动」每段持续 48 至 98 秒，最后 15 秒逐渐过渡。手动切换立即改变天空，地面湿度另行缓动，雨停后逐渐变干。暂停重绘时 `dt` 为零，天气时钟、累计风量和湿度不前进。

- **天空、地面和近岸**共用[天空模块](../src/render/sky.js)生成的噪声纹理和着色器参数。太阳方向同时决定树影和林间光束。[雨滴与光尘](../src/render/weatherEffects.js)在两座岛的树冠都注册后创建。雨滴和涟漪共用落点，高度取自 `floor()` 与水面中较高的一方。
- **水面**按[两岛地形](../src/world/land.js)生成的水深图绘制泡沫和浅滩。靠岸时用 Three.js 的 `Reflector` 更新 448×256 的倒影。主相机额外启用 `mainView` 图层，镜面相机跳过雨滴、光束、草花与碎石。缺少浮点渲染支持或开启省电模式时，保留波纹和水色，跳过实时倒影。
- **植物和建筑**读取同一份风力和湿度。[树冠](../src/world/canopy.js)与[花草](../src/world/flora.js)按区域批量绘制，顶点和阴影共用[风摆代码](../src/world/wind.js)。[村落](../src/world/decor.js)更新风车、风铃、[营火和炊烟](../src/world/hearths.js)，[星贝岛](../src/world/islet.js)更新椰叶和海星。省电模式减少雨量特效、缩短小型植被的绘制距离，并关闭光束和向日葵投影。
- **动物**由[行为模块](../src/world/animals.js)根据角色距离、碰撞体、花朵位置、昼夜和天气选择行动，再由[动物模型](../src/characters/wildlife.js)驱动关节。蝴蝶共享花朵占用记录，小鸭跟随前一只鸭，兔子检查落点和跳跃路径，海鸥在水域内起落。远离玩家的动物暂停自身时钟，重新进入范围后继续行动。
- **地图**由[底图绘制模块](../src/features/map/cartography.js)沿三维地形的网格和三角形对角线采样，缓存地形晕渲、海岸和地标。星贝岛底图按需创建。[地图控制](../src/features/map/map.js)在底图上叠加玩家、蜂蜜和目的地，全岛地图另绘指北针和比例尺。

## 探索镜头如何跟随布布

- [输入分发](../src/game/input.js)区分摇杆和画布触点。鼠标与单指拖动以 CSS 像素计，双指按间距比例缩放。两指变回单指时，以留下的手指当前位置重新开始拖动。滚轮按像素、行、页分别换算，缩放量在同一帧合并后限制范围。
- [角色控制](../src/game/play.js)在每次移动前调用 [镜头控制器](../src/game/camera.js) 的 `steer()`，由 `state.yaw` 同时决定前进方向、地图箭头和镜头方位。手动拖动保留有符号的完整转角，避免超过半圈时反转。只有回正和救援双人镜头用最短路径转向。新的手动操作能中断过渡，暂停时清除残留输入。
- `follow()` 用地面高度和部分跳跃高度确定跟随点。靠近一二和竖屏双人同行时，镜头和观察点一起横移。遇到墙面、树冠和地形时按遮挡程度缩短镜距，短暂保持后再缓慢恢复，保留玩家选定的缩放值。极近处仍由[遮挡材质](../src/render/sight.js)淡化视线前方物体。对话和航行继续使用独立取景。

设计参考了 [Three.js OrbitControls](https://threejs.org/docs/pages/OrbitControls.html) 的轨道控制、[Cinemachine Orbital Follow](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineOrbitalFollow.html) 的分轴跟随和 [Cinemachine Deoccluder](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineDeoccluder.html) 的遮挡缓冲。实现沿用现有主循环与碰撞体，未增加依赖。回归用例见[镜头测试](../tests/unit/camera.test.js)。

## 两只小熊如何共用模型与穿搭

[角色骨架](../src/characters/bears.js)用同一套关节构造一二和布布。世界坐标、朝向、碰撞和同伴路线由 `play.js` 和 `quest.js` 管理。[动作模块](../src/characters/motion.js)只改变骨架内部的关节、表情和特效。行走、跳跃、游泳、乘船和被困会接管普通动作。获救后，点头像触发的动作也会传给一二。

眼睛、圆腮红和嘴型按脸部曲面定位。眼睛在睁眼、笑眼、眯眼和睡眼中切换，求助表情会隐藏另两种嘴型。[几何工具](../src/characters/geometry.js)让描边复用原网格，按整只小熊的比例控制线宽。坐下时躯干变短，颈部抵消这次缩放，头和头饰保持原比例。

[角色配置](../src/characters/looks.js)中的 `bearColors` 供三维模型、头像和井下布布共用。`facePaths` 提供[头像与动作图标](../src/features/wardrobe/art.js)和[井下矿工](../src/features/mining/miner.js)共用的二维脸部轮廓、表情与眼镜。

1. [位置配置](../src/world/locations.js)中的 `boutique` 分别定义传送落点、店面中心和房主位置。地图和任务面板仅在星贝岛提供入口。救援交互优先，和房主交谈不会消耗蜂蜜或修改救援状态。
2. 进屋时，[穿搭校验](../src/features/wardrobe/outfits.js)逐项复制 `state.looks`。预览用独立的三维角色，首次进入时创建并复用渲染器。双人动作共享起始时间，贴贴使用固定的左右站位。合照将室内 SVG 与当前渲染帧绘入同一张 PNG。
3. [服饰模块](../src/characters/wardrobe.js)按变化部位重建几何体，每帧更新关节后和单独换装时都调用 `fitWardrobe()`，按坐姿调整衣袖和双脚的位置。坐下或比心时挎包移到身侧。确认时 `controls.dress()` 同步两只世界角色，再刷新头像并保存。返回岛上或重新下井时，井下布布也读取已确认的搭配。取消试衣直接丢弃副本。

## 两只小熊如何发声

[合成器](../src/audio/synthesis.js)用 JavaScript 生成 24 kHz 单声道波形。每个音节按时间改变音高、口型和响度，将声门脉冲和气流噪声送入四组共振峰滤波器。布布和一二有各自的基频、声道长度参数、发声速度和气声比例。

音高参考了第三方项目 [BoxAudio-0](https://github.com/Boxjod/box2audio-0) 中的 `assets/audio/bubu_self_introduction.wav` 和 `assets/audio/yier_self_introduction.wav`。两段样本的有声帧基频中位数约为 285 Hz 和 365 Hz。样本仅用于分析，无法确认是否为官方配音。游戏内所有音节由代码合成，无需录音文件、语音模型或在线服务。

[startGame()](../src/game/start.js) 把同一个[播放控制器](../src/audio/voice.js)传给探索、矿场、换装屋和设置。首次按键或触摸时激活音频，按角色和短音缓存生成的缓冲区。双人动作和重逢用同一条音频时间轴先后播放。连续起跳至少间隔 1.1 秒才会再次发声。切换动作、静音或隐藏页面会让当前声音淡出并取消排队的回应。浏览器不支持 Web Audio 时仍可游玩。

## 矿场如何结算

矿场有两组状态。[mine.js](../src/features/mining/mine.js) 管理对话、游戏、暂停和结算面板。[dig.js](../src/features/mining/dig.js) 管理抓钩与计时。每次进入新矿层都会创建新的抓钩状态，暂停时则保留原状态。

- 抓钩在 `swing` 阶段摆动。第一次放钩进入 `down` 并开始倒计时，命中后进入 `haul`，落空或丢石则进入 `up`。
- 矿石回到绞盘才计分。倒计时结束时，已经钩住的矿石仍允许收回，收回后再判断是否过关。
- 通过一层先结算奖励，再展示通关动画和结果。重试会重新创建本层，离井会结束本趟挑战。处理动画或面板切换时，避免再次调用奖励函数。

## 从获得蜂蜜到救出一二宝

[progress.js](../src/game/progress.js) 统一计算 `honeyTotal(state) = state.got.size + state.mineHoney`。当总数达到 `honeySpots.length` 时，`ready(state)` 返回真。当前门槛为 24 罐。背包保留超额蜂蜜，任务面板的进度最多显示 24 / 24。

1. **在岛上拾取蜂蜜时**，`play.js` 的 `discover()` 检测距离，调用 `collectHoney(state, index)` 将点位下标加入 `got`，隐藏对应罐子并调用保存回调。重复拾取不增加数量。
2. **在矿场挖矿时**，`dig.js` 计算抓钩运动、得分和胜负。`mine.js` 的 `finish()` 在通关时调用一次 `rewardMining(state, floor)`，累加配置中的奖励、更新最高层并立即保存。领取奖励不会隐藏地图上的蜂蜜。离井和打开结算面板都不再发奖。
3. **判断是否开启出航指引时**，`collectHoney` 和 `rewardMining` 的返回值都表示本次操作是否首次达到门槛。即使返回 `false`，背包数量也可能已经增加。首次达标会清空手动目的地并开启任务指引，地图把目标切换到码头。
4. **出航和救援时**，`interaction(state)` 根据位置、游泳状态和任务进度决定当前操作。靠近码头可查看条件、出航或返航。到达星贝岛后，靠近一二宝并互动会移除泡泡碰撞体，写入 `rescued` 并启用同伴跟随。救援保留蜂蜜。

## 存档与兼容性

[save.js](../src/game/save.js) 使用键 `bubu-windbell-v1`。`loadState(storage)` 和 `saveState(state, storage)` 默认使用浏览器存储，测试可以传入模拟存储。读取失败时使用初始状态，写入失败时仍可在本次会话继续游玩。

| 数据 | 保存方式与恢复规则 |
| --- | --- |
| `got`、`seen` | 运行时为集合，保存时转为数组。读档过滤无效下标并去重，风铃草甸（下标 0）默认已发现。 |
| `mineHoney`、`mineBest` | 保存累计奖励和最高通关层数。重新下井从第一层开始，已获得的蜂蜜保留。 |
| `onIsland`、`rescued` | 分别表示身处星贝岛和已救出一二宝。只有蜂蜜达标才恢复这两个标记。航行途中刷新会回到出发岛。 |
| `looks.bubu`、`looks.yier` | 每只按服装、头饰、配饰保存三组 `[款式下标, 颜色下标]`。旧存档采用[默认造型](../src/characters/looks.js)，损坏的款式或颜色单独回退。试穿、动作和旋转角度不保存。 |
| `night`、`quality`、`tipsOpt` | 分别控制夜景、省电模式和操作提示。 |
| `weather` | 仅保存 `auto`、`sunny`、`cloudy`、`rain` 或 `mist`。缺失或无效时回退到自动。自动模式重载后从晴天开始，不保存阶段时长、风量、湿度或动物位置。 |
| `voices` | 控制角色声音和试听按钮。仅接受布尔值，旧档缺少字段或值无效时默认开启。 |
| 位置、体力、`sailing`、`target`、`tracking`、本次抓钩状态 | 不写入存档。加载时依所在岛屿确定出生位置，并根据主线进度重新计算指引。 |

**扩建地图时注意旧存档。** `places` 和 `honeySpots` 的下标已经写入存档。新增条目优先追加，重排或删除前先设计下标迁移。即使只追加一个蜂蜜点，门槛也会从 24 变成 25，原有 24 罐的玩家可能在读档时失去获救标记。改动前先确定旧玩家的解锁规则，并用已通关的旧记录做回归测试。

## 从源码到线上游戏

[部署配置](../wrangler.jsonc) 将 Cloudflare Workers 的静态资源目录设为 `./dist`。`pnpm run deploy:check` 和 `pnpm run deploy:cf` 都先执行 `pnpm run build`，构建成功后才调用 Wrangler。前者只做本地预检，后者将游戏发布到 `bubu-island` 的公开 `workers.dev` 地址，关闭了每个版本单独的预览网址。

[Vite 配置](../vite.config.js) 将 Three.js、游戏逻辑、样式、图标和许可声明放入同一份 `dist/index.html`，线上与离线使用同一份文件。Cloudflare 只分发静态内容。读写存档仍由浏览器完成，使用同一浏览器和同一线上地址更新版本时，游戏沿用原存档键。

## 常见迭代与验证

| 迭代 | 实现与验证要点 |
| --- | --- |
| 新增地点 | 在 `places` 中填写世界坐标 `x/z`、初始朝向 `angle` 和地图标签百分比 `label`。检查碰撞范围、传送落点、横竖屏标签及[可达性测试](../tests/unit/reachability.test.js)。 |
| 调整矿层 | 在 `floors` 配置目标分、限时、奖励和 4 行 5 列的布局。`N`、`H`、`G`、`O`、`.` 依次表示金块、蜜晶、蓝宝石、岩石、空位。`createDig` 接收从 0 开始的下标，`rewardMining` 接收从 1 开始的层号。同步检查[矿场测试](../tests/unit/mining.test.js)、界面奖励与 README 矿层表。 |
| 扩展任务或存档 | 在进度模块定义条件，玩法模块处理行动，界面读取结果。需要持久化时同步增加默认值、读取校验和写入字段，在[进度测试](../tests/unit/progress.test.js)中覆盖旧存档缺少字段的情况。 |

命令以 [package.json](../package.json) 为准。日常用 `pnpm dev`，逻辑改动可先跑 `pnpm test:unit`，完整回归用 `pnpm test`。[浏览器测试](../tests/e2e/game.test.js) 在临时目录构建测试版，只有测试模式会挂载 `window.__game`。需要离线文件时，`pnpm build` 按 [Vite 配置](../vite.config.js) 生成 `dist/index.html`。
