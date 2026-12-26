# 布布的风铃岛 · 项目架构说明

[返回 README](../README.md) · [需求开发进度](development-progress.md) · [游戏扩展开发约定](development-guidelines.md)

游戏在浏览器里运行，使用原生 JavaScript 模块。Three.js 渲染室内外场景，cannon-es 模拟可推动的物体，Canvas 2D 绘制地图、房间小游戏与井下矿场。Web Audio 播放内置角色配音、拟声、配乐和音效，其他对话可由设备上的中文语音朗读。HTML 与 CSS 负责操作界面。进度保存在当前浏览器的 `localStorage` 中。运行游戏无需后端服务。

## 入口与运行流程

[页面入口](../index.html) 提供画布和对话框。[main.js](../src/main.js) 插入 SVG 图标，显示加载画面后调用 [startGame()](../src/game/start.js)。它读取存档、创建场景，将同一份 `state` 交给角色控制、地图、图鉴、矿场、房间小游戏、滑雪、换装屋和界面，并启动主循环。

```mermaid
flowchart TD
  Entry["index.html → main.js"] --> Start["startGame · 组装与主循环"]
  Start --> Scene["场景与角色 · scene.js"]
  Start --> Play["输入与移动 · input.js / play.js"]
  Start --> Pads["手柄分配与面板导航 · gamepads.js"]
  Pads --> Play
  Start --> Fullscreen["网页全屏和画面尺寸 · fullscreen.js"]
  Play --> Pair["双人间距与取景 · coop.js"]
  Pair --> Body
  Start --> Shop["房主对话与试衣 · shop.js"]
  Shop -->|确认穿搭| Play
  Shop --> Preview["试衣镜与合照 · preview.js"]
  Start --> Field["采集与捕捉 · field.js"]
  Field -->|入包| Bag["背包与金币 · ledger.js"]
  Start --> Satchel["背包、商店与委托 · panel.js"]
  Satchel -->|交易与领奖| Bag
  Activities -->|钓鱼| Field
  Start --> Book["探索图鉴 · book.js / entries.js"]
  Play --> Realms["传送、城镇和攀登 · explore.js"]
  Start --> Ski["滑雪比赛 · ski.js / race.js"]
  Start --> Activities["室内小游戏 · pastimes.js"]
  Activities -->|最佳星级| Rules
  Shop -->|穿搭委托| Rules
  Start --> Mine["矿场对话与结算 · mine.js"]
  Start --> UI["地图、任务面板与界面提示"]
  Play --> Quest["航行、救援与跟随 · quest.js"]
  Play --> Rooms["房间、家具和室内镜头 · rooms.js"]
  Play --> Body["角色、攀爬与地形 · playerBody.js"]
  Body -->|角色位置| Physics["球、木箱与环境碰撞 · rigidBodies.js"]
  Play -->|户外每帧推进一次| Weather["天气 · weather.js"]
  Weather -->|风力、降水、雾和湿度| Scene
  Weather -->|船体起伏与风帆| Quest
  Play -->|拾取| Rules["进度与交互规则 · progress.js"]
  Mine -->|通关奖励| Rules
  Quest -->|判断互动| Rules
  UI -->|读取进度| Rules
  Play & Mine & Shop & Physics & Field --> Voice["角色发声与播放 · voice.js"]
  Voice --> Studio["离线配音 · studio.js"]
  Voice -->|分角色音量| Lips["小熊口型 · speech.js"]
  UI -->|试听与静音| Voice
  Voice -->|按需生成| Synth["音节与音色 · synthesis.js"]
  Voice --> Foley["地面与动作音效 · foley.js"]
  Voice --> Mixer["音乐、音效、角色声 · mixer.js"]
  Voice --> Narrator["本地朗读 · dialogue.js"]
  Start -->|读档与保存回调| Save["save.js ↔ localStorage"]
```

- **探索时**，[input.js](../src/game/input.js) 与 [gamepads.js](../src/game/gamepads.js) 把键鼠、触屏和手柄操作传给 [play.js](../src/game/play.js)。每帧先计算移动、碰撞、地点发现和蜂蜜拾取，再更新任务、角色动作、特效与镜头，最后由 [scene.js](../src/game/scene.js) 渲染。小地图和状态栏按较低频率刷新。
- **对话时**，`panelOpen()` 屏蔽探索输入，主线信件、岩叔、绒绒、阿梨和小松的交谈仍调用 `controls.frame()`。户外天气、角色动作、刚体和镜头继续更新，跳起的角色会落地。岛上对话期间跳过普通地点发现和拾取，图鉴仍能识别身边经过的动物。室内读信时房间动画照常运行。
- **地图、图鉴、背包与商店、传送菜单、设置、动作菜单、滑雪、房间游戏、试衣或下井时**，暂停外景，切换设置与调整窗口时仍可按零时间步重绘。房间游戏、矿场、滑雪和换装屋复用主循环，由 `activity.frame(now)`、`mineGame.frame(now)`、`ski.frame(now)` 和 `shop.frame(now)` 更新各自的画面和计时。隐藏页面会停止声音并清除计时基准。
- **航行时**，角色移动与传送暂时锁定。[quest.js](../src/features/rescue/quest.js) 控制船、角色和镜头，靠岸后由 `play.js` 的 `arrive()` 切换岛屿、放置角色并保存。

## 按改动定位代码

| 要改的内容 | 主要入口 | 需要一起检查的地方 |
| --- | --- | --- |
| 地点、蜂蜜和地形 | [locations.js](../src/world/locations.js)、[land.js](../src/world/land.js) | [地表绘制](../src/world/terrain.js)、[碰撞](../src/game/collision.js)、[蜂蜜模型](../src/world/honey.js) |
| 天气、光影与水面 | [天气状态](../src/world/weather.js)、[场景更新](../src/game/scene.js) | [设置](../src/ui/settings.js)、[天空](../src/render/sky.js)、[雨滴与光束](../src/render/weatherEffects.js)、[水面](../src/world/water.js)、[地表](../src/render/soil.js) |
| 布布、同伴、动物和镜头 | [角色模型与动作](../src/characters/)、[镜头](../src/game/camera.js) | [动物分布](../src/world/animals.js)、[遮挡与特效](../src/render/) |
| 全屏与双人探索 | [切换全屏](../src/ui/fullscreen.js)、[手柄](../src/game/gamepads.js)、[双人运动与取景](../src/game/coop.js) | [操作提示](../src/ui/gamepadHints.js)、[手柄测试](../tests/unit/gamepads.test.js)、[双人测试](../tests/unit/coop.test.js)、[浏览器测试](../tests/e2e/game.test.js) |
| 角色物理与手电 | [移动](../src/game/playerBody.js)、[刚体](../src/game/rigidBodies.js)、[手电](../src/game/flashlight.js) | [碰撞](../src/game/collision.js)、[攀爬](../src/game/climbing.js)、[瞭望台](../src/game/lookout.js)、[物理测试](../tests/unit/physics.test.js) |
| 房屋 | [正门](../src/features/houses/doors.js)、[进出与移动](../src/features/houses/rooms.js) | [内景](../src/features/houses/interior.js)、[陈设](../src/features/houses/furniture.js)、[外景](../src/world/decor.js)、[房间测试](../tests/unit/houses.test.js) |
| 表面材质与室内光照 | [几何合并](../src/render/art.js)、[材料与纹理](../src/world/surfaces.js)、[地面光影](../src/features/houses/lighting.js) | [建筑](../src/world/hamlet.js)、[材质测试](../tests/unit/artwork.test.js) |
| 采集与捕捉 | [动作分发](../src/features/trade/field.js)、[采集和落果](../src/features/trade/harvest.js)、[捕捉](../src/features/trade/capture.js) | [目标优先级](../tests/unit/field.test.js)、[采集测试](../tests/unit/harvest.test.js)、[捕捉测试](../tests/unit/capture.test.js) |
| 背包、商店与委托 | [物品](../src/features/trade/goods.js)、[委托](../src/features/trade/tasks.js)、[账本](../src/features/trade/ledger.js)、[界面](../src/features/trade/panel.js) | [交易与恢复](../tests/unit/trade.test.js)、[离线完整流程](../tests/e2e/trade.js) |
| 探索图鉴 | [目录](../src/features/guide/catalog.js)、[场景检测](../src/features/guide/entries.js)、[图鉴界面](../src/features/guide/book.js) | [插画入口](../src/features/guide/art.js)、[全图鉴收录测试](../tests/unit/guideEntries.test.js)、[交互测试](../tests/e2e/guide.js) |
| 风铃镇与白松雪山 | [场景管理](../src/features/realms/explore.js)、[登山](../src/features/realms/hike.js)、[传送与对话](../src/features/realms/visits.js) | [地形](../src/features/realms/art/terrain.js)、[路线](../src/features/realms/routes.js)、[区域地图](../src/features/realms/chart.js)、[往返测试](../tests/e2e/realms.js) |
| 滑雪 | [界面与控制](../src/features/ski/ski.js)、[比赛规则](../src/features/ski/race.js) | [雪道模型](../src/features/ski/piste.js)、[分屏绘制](../src/features/ski/view.js)、[计时测试](../tests/unit/ski.test.js) |
| 房间小游戏 | [玩法目录](../src/features/pastimes/catalog.js)、[状态与判定](../src/features/pastimes/rules.js)、[界面](../src/features/pastimes/pastimes.js) | [规则测试](../tests/unit/pastimes.test.js)、[触屏与存档测试](../tests/e2e/venues.js)、[穿搭委托](../src/features/wardrobe/orders.js) |
| 地图、指引和传送 | [map.js](../src/features/map/map.js) | [底图绘制](../src/features/map/cartography.js) 与 `play.js` 的 `travel()` |
| 主线和交互 | [进度判断](../src/game/progress.js)、[救援流程](../src/features/rescue/quest.js) | [任务面板](../src/features/rescue/mission.js)、[状态栏与按钮](../src/ui/hud.js)、[帆船和码头](../src/features/rescue/ship.js) |
| 井下玩法与奖励 | [矿层配置](../src/features/mining/levels.js)、[抓钩计算](../src/features/mining/dig.js)、[对话与结算](../src/features/mining/mine.js) | [矿口外景](../src/features/mining/mineArt.js)、[井下绘制](../src/features/mining/digArt.js)、[存档](../src/game/save.js) |
| 无尽矿井与双人抓钩 | [无尽关卡](../src/features/mining/endless.js)、[道具](../src/features/mining/tools.js)、[移动目标绘制](../src/features/mining/lootArt.js) | [手柄分配](../src/game/gamepads.js)、[无尽与双人测试](../tests/unit/miningEndless.test.js) |
| 星贝岛换装屋 | [店面与碰撞](../src/features/wardrobe/house.js)、[绒绒](../src/features/wardrobe/tailor.js)、[交谈与穿搭](../src/features/wardrobe/shop.js) | [试衣镜](../src/features/wardrobe/preview.js)、[地图目标](../src/world/locations.js)、[图标与头像](../src/features/wardrobe/art.js)、[样式](../src/styles/wardrobe.css) |
| 声音与对话 | [内置配音](../src/audio/studio.js)、[音色和音节](../src/audio/synthesis.js)、[事件和播放](../src/audio/voice.js)、[重听](../src/features/dialogue/line.js) | [设置与试听](../src/ui/settings.js)、[动作顺序](../src/characters/motion.js)、[合成测试](../tests/unit/voice.test.js)、[配音测试](../tests/unit/studio.test.js)、[配乐与朗读测试](../tests/unit/audio.test.js) |
| 界面、图标和设置 | [页面结构](../index.html)、[界面逻辑](../src/ui/)、[样式入口](../src/styles/index.css) | 按钮与对话框通过元素 ID 绑定，改名时检查事件监听、样式和浏览器测试 |

## 手柄、双人探索与全屏

- 主循环在省电模式的帧率限制前调用 `pads.poll(now)`。手柄按连接顺序分配，按键在按下边沿触发，摇杆用圆形死区。弹窗内方向键或左摇杆选择控件，左、右可切换下拉选项。失焦清除移动和按键状态，回到页面时忽略仍按住的按钮。
- `setP2()` 在单人跟随与双人输入间切换。单手柄加入 P2 后由键鼠或触屏控制布布，双手柄保持已加入玩家的设备分配。室外由两套 `createPlayerBody()` 驱动，室内使用两组独立的运动状态。每个物理步由 `walkPair()` 处理两人接触和 10 米水平活动范围，再按实际位移修正步速。攀爬时保留抓握位置。镜头根据两人相对方向、屏幕比例和高度差调整距离。
- 两人各自发现地点和拾取，`interaction(state, actor)` 按发起者的位置判断互动，共享主线、背包、所在房间和航行。救援前加入 P2 会使用一二的分身，星贝岛上的泡泡仍保留，只有完成救援才写入 `rescued`。救援后退出 P2 恢复跟随。
- 退出 P2 后，[同行路线](../src/features/rescue/companion.js)为一二独立选取短途目的地，探测障碍、岸线和坡度。距离超过约 4.8 米时追向布布，受阻时沿最近可达的路径点绕行，回到约 2.3 米处后停步。两岛、房间和传送区域共用 `createRoute()`，各自处理碰撞、房门和攀登等特殊状态。
- [全屏模块](../src/ui/fullscreen.js)对文档根元素请求全屏，保证画布、状态栏和弹窗同时可见。按钮、F11 和探索中的手柄方向键右共用切换逻辑。点击按钮后将焦点移回画布，F11 保留面板焦点。监听浏览器的全屏状态变化来更新图标、无障碍标签和画面尺寸。浏览器要求用户激活时，手柄操作会提示点击或按键。

## 地图标记、驾驶、营地与战斗

- [入口](../src/game/start.js)把营地和战斗模块挂在同一个场景上。[户外循环](../src/game/play.js)先处理移动和天气，再更新居民、怪群和手电，最后绘制画面。打开地图和任务手册会暂停探索。键鼠、触屏和手柄共用动作入口，[操作提示](../src/ui/adventure.js)按驾驶和战斗状态切换。
- [视口](../src/features/map/viewport.js)负责屏幕坐标与地图坐标互转、缩放锚点和平移边界。[标记工具](../src/features/map/atlasTools.js)处理滚轮、捏合、拖动和编辑，[旗标](../src/features/map/markers.js)按场景保存。放大[世界地图](../src/features/map/expedition.js)时仅生成与视口相交的高精度图块，优先画中心区域。居民和怪区能指向附近营地，旗标只能导航。
- [上下车与换驾](../src/game/ride.js)处理召车、座位、下车落点和 P2 退出。[行驶模拟](../src/game/driving.js)将每帧拆成不超过 1/120 秒的步长，按车轮位置取样地面，检查坡度、水深、桥面、障碍与救援边界。仅实际行驶增加里程。[车身](../src/world/buggyArt.js)、[车轮和乘员动画](../src/world/buggy.js)与[引擎声](../src/audio/motor.js)跟随行驶状态。
- [营地任务](../src/features/errands/data.js)集中定义 9 人、14 项任务及接取和交付条件。[居民模型](../src/features/errands/models.js)与[任务手册和交谈](../src/features/errands/errands.js)读取同一组记录。到访和累计拾取可追溯，交货需有实物。只有 `perform()` 在核对接收人、库存和奖励上限后扣物、发奖并记为已完成。
- [战斗](../src/features/combat/combat.js)按[固定区域](../src/features/combat/zones.js)缓存怪群。距中心 35 米内显示战斗界面，进入 19 米内会引起怪物注意。[遭遇规则](../src/features/combat/encounter.js)按区域和轮次选取 3 个互不挤占的落点，处理蓄力、碰撞、箭矢、元素状态和掉落。靠近战利品到 2.5 米内且高差不足 2 米时入包。全清后按游戏时间等待 90 秒再刷新。[模型](../src/features/combat/art.js)、[粒子](../src/features/combat/bursts.js)和[血条预览](../src/features/combat/hud.js)共用战斗状态。命中时将连击写入临时的 `model.combo`，按模拟时间保留 1.2 秒。战斗栏先显示最近的连击，再恢复剩余数量或刷新计时。拾取沿用顶部通知，离区清除连击。回归见[离线探险流程](../tests/e2e/adventure.js)。

## 从野外采集到商店结算

1. 键盘 **X**、手柄 **X** 和触屏共用 [field.js](../src/features/trade/field.js)。按玩家位置选定目标，落果优先于有工具可捕的动物，其次是植物、缺少工具的动物提示。手柄保留门口、码头和对话等原有交互优先级。同帧两人按 X 时，如果第一人已经进屋、登船、打开面板或完成救援，第二次按键不会反向触发场景切换。采集和捕捉在执行时再次检查距离、角色状态和目标身份，防止两人获得同一份物品。
2. [植株索引](../src/features/trade/plants.js)在每个 4 米方格内为每种可采花草选取至多一株。主岛野花会避开房屋、矿口和手柄互动区。[可采植株](../src/features/trade/cropArt.js)有独立花头、穗和叶片，成熟时合并绘制两人附近的金光。采后留下残梗，花草原地再生的基础时间为 45 秒。[小蘑菇](../src/features/trade/mushrooms.js)有 16 处生长区，每区 4 个点按存档种子打乱，采后留下菌柄，基础等待 90 秒后轮换到下一点。大型景观蘑菇和普通草木保留原有碰撞和图鉴功能。
3. [苹果树](../src/features/trade/harvest.js)按单棵计数。每次手摘减一，`setAppleStock()` 在远近两种细节下同步隐藏对应的果实组。冲撞比较角色移动距离、速度和高度差，按剩余数生成可以弹跳的落果。树空后恢复的基础时间为 90 秒。落果存在 45 秒，不写入存档。苹果每次只入包 1 个，其他可采植物按当时环境计算产量，采集竹篮再额外加 1。
4. 捕捉按物种和场景中的个体编号索引，使用当帧位置与昼夜状态。工具从已领取的委托推导，按物种自动选择，两名玩家可同时用不同的工具。成功后隐藏对应模型或萤火虫粒子并保存冷却。渔舍只在收线得分增加时入包，暂停、重绘或打开游戏不会重复入账。
5. 物种与图鉴共用 ID。收获会同时写入持有量、累计收获量和图鉴。委托按累计量、售出量、捡果数及已保存的探索进度判断，领取前校验前置任务和完成条件。购买、出售和兑换在界面确认后由账本再次检查数量、余额和升级状态。金币只用整数，售价加成按每份向上取整。
6. 每次交易和收获都走同一个保存回调。蜂蜜余额用累计收集量减去已兑换罐数，兑换不改变地图拾取、矿场奖励、首胜星级、救援和传送资格。商店入口从随身背包和风铃镇苹果摊共用同一个页面。

## 探索图鉴如何收录

- [目录](../src/features/guide/catalog.js)以稳定字符串 ID 关联名称、类别、地点、线索、简介和[矢量插画](../src/features/guide/art.js)。房屋名称和游戏名引用门口与玩法配置。新增物种需同步提供图鉴项、插画和场景标记，再检查全图鉴用例。
- [观察逻辑](../src/features/guide/entries.js)以场景为键缓存动物对象和植物实例批次。动物每次读取世界坐标，植被读取实例位置，靠近同类的任一株即可。夜间单独检查萤火虫。建筑、桥梁、旅途、房间和海湾垂钓按所在区域及活动判断，避免不同场景的同一坐标触发错误条目。
- [图鉴](../src/features/guide/book.js)在探索帧约每 260 毫秒扫描一次，互动、打开图鉴和房间小游戏时立即检查。双人合并两人的发现，只在新增条目时写入进度。按钮红点和当前选中页属于本次会话。图鉴只读探索结果，不改变主线、地图传送权限和蜂蜜数。

## 传送、登山与滑雪

- 救援后，星星拱门的交互从救援变为传送。任务面板可回到星贝岛传送阵。`realm` 仅标记风铃镇与白松雪山，保留 `onIsland` 用作返程岛屿。当地地图只允许传送回入口，其余目标提供步行指引。三枚风铃各用一位记录，只有首次摇响写入进度。
- [区域控制](../src/features/realms/explore.js)按需创建[风铃镇](../src/features/realms/art/town.js)或[白松雪山](../src/features/realms/art/mountain.js)，把两名角色、传送阵和手电移入当前场景。离开时先移回共享对象，再释放区域资源。回到同一区域的入口会重新放置角色并复用区域模型。当地光照和声音跟随夜景设置，岛上天气时钟暂停。
- 山体网格、行走、手电和镜头共用地形高度函数。三段绳道共升高 22 米，坡脚主动抓绳，向下自动接绳。平台间恢复步行。单人时一二沿绳道并排跟随，双人时分别采样输入，复用间距约束和镜头。
- [滑雪规则](../src/features/ski/race.js)按 1/120 秒步长计算 720 米赛道上的移动、过门、碰撞与冲线。各自计时，双人最后一人抵达后才结算。左右分屏共用同一雪道，视角各自跟随。手柄、键盘和触屏汇入每位选手的转向、控速与跳跃指令。退出或重开会清空输入。

## 连续地形、立体路线与世界地图

- [世界采样](../src/world/frontier.js)以米为单位，玩家在两轴各 ±4,096 米内移动。`sample()` 以世界坐标计算地貌、海岸、海拔与颜色权重。主岛和星贝岛继续使用原来的精细高度网格。外围地形在原岛下方压入海床，南北栈桥单独计算桥面与栏杆碰撞。救援前保留星贝岛半径 24 米的任务边界。
- [分块地形](../src/world/tiles.js)按 64 米划分，近处顶点间距 2 米，远处 8 米。远块四边保留 2 米顶点并接成三角扇。边界法线用相邻高度差计算，`outerGround()` 的插值与近景三角形一致。玩家跨过更新阈值时只创建新进入的块，移除离开的块并释放几何体。省电模式缩短范围。
- [路线剖面](../src/world/vertical/profile.js)共享地形、脚底、海水裁剪和洞顶遮蔽参数。[立体场景](../src/world/vertical.js)复用阶梯、石廊、风轮、钟乳石和晶簇实例。[洞顶与云海](../src/world/vertical/atmosphere.js)按位置更新。天阶和地下沿独立的连续谷地展开，地面高度取决于横纵坐标，洞顶供渲染。地下负海拔地形不触发游泳，手电、伙伴和镜头沿路线高度移动。
- [野外植被](../src/world/wilderness.js)按世界网格播种，移动到下一个 12 米采样中心时更新实例，移除旧碰撞并保留附近树干的攀爬引用。采集系统按 `revision` 刷新地块索引，冷却键使用 `p:wild:种类:格横坐标:格纵坐标`。静态岛屿索引跳过这组动态植株。[营地](../src/world/waystations.js)和[动物](../src/world/fauna.js)按距离启用，动物共用有限数量的模型，独立于原图鉴和捕捉顺序。
- [世界底图](../src/features/map/expedition.js)以 32 米间距采样全图，绘制晕渲和 20 米等高线，局部图以 2 米间距采样并留出移动缓冲。[地图](../src/features/map/map.js)结合相同地标坐标绘制标签与导航。远野用字符串 ID 和 `surveyed` 记录到访，不增加 `places` 或 `honeySpots` 的下标。传送及读档先更新落点附近的场景与碰撞，再安置镜头和伙伴。

## 四季与分区天气

[天气模块](../src/world/weather.js)将玩家的选择 `state.weather` 和当前天气 `game.weather` 分开。每帧移动结束后，`play.js` 调用一次 `advanceWeather(dt, choice, night, calendar, region, shelter)`，再更新航行、动物和场景。「自动」每段持续 48 至 98 秒，最后 15 秒逐渐过渡。手动切换立即改变天空，地面湿度另行缓动，雨停后逐渐变干。暂停重绘时 `dt` 为零，天气时钟、累计风量和湿度不前进。

- **年历与地貌**由[四季](../src/world/seasons.js)提供春夏秋冬四个权重。每季 360 秒，最后 30 秒混合，固定选择会暂停自动年历。地貌逐步调节湿雾、风力、雨转雪和风沙，洞顶遮蔽随下降渐强。室内、风铃镇和白松雪山保留独立布景，暂停户外年历。
- **天空、地面和近岸**共用[天空模块](../src/render/sky.js)生成的噪声纹理和着色器参数。太阳方向同时决定树影和林间光束。[雨滴与光尘](../src/render/weatherEffects.js)在两座岛的树冠都注册后创建。雨滴和涟漪共用落点，高度取自 `floor()` 与水面中较高的一方。
- **环境反应**由[反应规则](../src/world/reactions.js)从当前天气、地貌、季节和洞顶遮蔽计算。血条预览与命中结算共用 `strikeEffect()`，冰火连击优先消耗已有状态。潮湿能熄灭灼烧，干热加速解冻。采收时 `growth()` 一次确定数量和冷却时长，天气变化不重算旧记录。[营火](../src/world/hearths.js)按雨雪、风和雾调整火苗、白汽和照明。[岸边碎冰](../src/world/water.js)只影响浅水的颜色、霜线和波纹，沿用原有游泳边界。
- **水面**按[两岛地形](../src/world/land.js)生成的水深图绘制泡沫和浅滩。远野每隔 48 米重定位一张 129×129 的浅水深度图，裁去洞穴内的海面。靠岸时用 Three.js 的 `Reflector` 更新 448×256 的倒影。主相机额外启用 `mainView` 图层，镜面相机跳过雨滴、光束、草花与碎石。缺少浮点渲染支持或开启省电模式时，保留波纹和水色，跳过实时倒影。
- **植物和建筑**读取同一份风力和湿度。[树冠](../src/world/canopy.js)与[花草](../src/world/flora.js)按区域批量绘制，顶点和阴影共用[风摆代码](../src/world/wind.js)。[村落](../src/world/decor.js)更新风车、风铃、[营火和炊烟](../src/world/hearths.js)，[星贝岛](../src/world/islet.js)更新椰叶和海星。省电模式减少雨量特效、缩短小型植被的绘制距离，并关闭光束和向日葵投影。
- **动物**由[行为模块](../src/world/animals.js)根据角色距离、碰撞体、花朵位置、昼夜和天气选择行动，再由[动物模型](../src/characters/wildlife.js)驱动关节。[绒毛与羽翼](../src/characters/plumage.js)让纹理随局部关节运动。蝴蝶共享花朵占用记录，小鸭跟随前一只鸭，兔子检查落点和跳跃路径，海鸥在水域内起落。远离玩家的动物暂停自身时钟，重新进入范围后继续行动。
- **地图**由[底图绘制模块](../src/features/map/cartography.js)沿三维地形的网格和三角形对角线采样，缓存地形晕渲、海岸和地标。星贝岛底图按需创建。[地图控制](../src/features/map/map.js)在底图上叠加玩家、蜂蜜和目的地，全岛地图另绘指北针和比例尺。

## 物理、攀爬与手电

- 户外控制器把一帧分成最长 1/120 秒的步长。角色先在地形、桥面和码头上移动，再计算跳跃重力、离开支撑面的下落和入水浮力。碰撞记录包含水平中心、包围半径、顶面高度以及可选的树冠参数和旋转矩形。墙角用多轮接触修正，矮物接触脚部，高物接触上身。伙伴跟随也使用这些碰撞体。
- cannon-es 世界用地形高度场和邻近静态形状模拟地面、建筑、树木和桥栏。每个受控角色都有一对运动学球体，可以推动两岛的三只球和三个木箱。P2 离开后移除对应的运动学刚体。动态物体按材质处理摩擦、弹性、浮力和阻力，休眠时跳过无用计算。接触法向速度和玩家距离决定撞击声。船、动物和植被按各自的运动逻辑更新。
- 靠近符合条件的粗树或瞭望台梯子时，攀爬控制器接管跳跃输入。树干绘制和[攀爬](../src/game/climbing.js)共用[树干截面](../src/world/trunk.js)。胸部跟随弯曲的树干中心，[四肢定位](../src/characters/grip.js)在各自的高度和角度求树皮三角形上的接触点，再调整关节。低枝限制上爬高度，陡坡处爬到木质树干下缘后松手落地。同一棵树或同一架梯子一次只能由一人占用。
- 夜间由角色动作决定是否持灯。手电从手掌骨骼读取世界坐标，灯口的聚光灯使用平方反比衰减、柔和锥边与 512×512 阴影贴图。前方约 3.8 米处的地形高度决定俯角，转向和步态随角色更新。

## 物件材质和室内光照

[几何构建器](../src/render/art.js)按部件写入可选的 `surface` 顶点属性，在合并模型前记录木纹方向、端面和材质编号。室内外共享一张由固定种子生成的纹理，按部件选择木材、石材、金属、织物、玻璃、灰泥和釉面效果。户外使用 `weatheredSurface` 跟随雨水湿度，房间使用 `drySurface`。

进屋时，[lighting.js](../src/features/houses/lighting.js)根据家具和墙的朝向、位置及窗格形状生成局部地面贴图。红色通道用于家具下的阴影，绿色通道保留透窗光斑。切换昼夜时只更新光色、强度和窗面，退出时释放当前房间的贴图，保留共享材质纹理。

## 房间如何切换

十处门口位置由建筑坐标、朝向和局部偏移计算。地图用 `door:` 开头的临时目标指引步行，`interaction()` 判断能否进入。矿场和贝壳换装屋保留各自的对话和专用玩法。

进屋时保留户外坐标与朝向，将布布和同行的一二挂入当前室内场景。房间拥有独立的镜头和时钟，按家具朝向计算碰撞，并根据相机位置隐藏前景墙。室内按帧更新钟摆、传动轴和炉火等部件，户外时钟停在进屋时刻。出门或传送时先还原角色，再释放房间几何体、材质和阴影资源。

### 房间小游戏和穿搭委托

- `state.room.id` 同时关联房屋、小游戏目录与通关记录。地图、室内入口和对话框共用目录里的标题。`G`、手柄方向键左和屏幕按钮都调用 `playRoom()`，释放移动输入后才打开面板。
- `createRound` 生成局面，`move`、`act`、`advance` 分别处理移动、操作与计时。[绘制与点击区域](../src/features/pastimes/illustration.js)、[工坊玩法](../src/features/pastimes/workshop.js)和[户外主题玩法](../src/features/pastimes/landscape.js)共用 720 × 456 的逻辑画布。切换屏幕方向保留局面，失焦时自动暂停。返回后恢复原房间和角色位置。
- [无尽挑战](../src/features/pastimes/endless.js)以当前轮数生成目标、时限和操作容错。第 12 轮后沿用最高难度，轮数继续累计。每轮胜利更新该房的最高通过轮数，独立于经典模式的 `rewardRoom` 和蜂蜜奖励。重开从第 1 轮开始。
- 换装屋的委托走原有试衣预览。临时搭配只在副本中修改，完成三份订单后调用同一结算回调。正常试衣仍由「确认穿上」写入正式穿搭。

## 探索镜头如何跟随布布

- [输入分发](../src/game/input.js)区分摇杆和画布触点。鼠标与单指拖动以 CSS 像素计，双指按间距比例缩放。两指变回单指时，以留下的手指当前位置重新开始拖动。滚轮按像素、行、页分别换算，缩放量在同一帧合并后限制范围。
- [角色控制](../src/game/play.js)在每次移动前调用 [镜头控制器](../src/game/camera.js) 的 `steer()`，由 `state.yaw` 同时决定前进方向、地图箭头和镜头方位。手动拖动保留有符号的完整转角，避免超过半圈时反转。只有回正和救援双人镜头用最短路径转向。新的手动操作能中断过渡，暂停时清除残留输入。
- `follow()` 用地面高度和部分跳跃高度确定跟随点。双人模式以两人中点取景，检查各自到镜头的视线。遇树干时优先侧移，靠近墙面或两人前后站立时可抬高镜头，离开后平滑恢复。物体保留原有深度和外形。被挡住时，[熊脸标记](../src/render/sight.js)通过反向深度测试仅绘制遮挡部分，限定在主视角图层，避免出现在倒影中。见[遮挡测试](../tests/unit/occlusion.test.js)。对话和航行继续使用独立取景。

设计参考了 [Three.js OrbitControls](https://threejs.org/docs/pages/OrbitControls.html) 的轨道控制、[Cinemachine Orbital Follow](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineOrbitalFollow.html) 的分轴跟随和 [Cinemachine Deoccluder](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineDeoccluder.html) 的遮挡缓冲。实现沿用现有主循环与碰撞体，未增加依赖。回归用例见[镜头测试](../tests/unit/camera.test.js)。

## 两只小熊如何共用模型与穿搭

[角色骨架](../src/characters/bears.js)与用户提供的 `12bb` 项目 `17c8bbf` 同步，使用新版头身比例、下巴曲面、轮廓线与绒面材质。`createWorldBear()` 保留原世界缩放和外层碰撞坐标。世界坐标、朝向、碰撞和同伴路线由 `play.js` 和 `quest.js` 管理。[动作模块](../src/characters/motion.js)只改变骨架内部的关节、表情和特效。行走、跳跃、游泳、乘船和被困会接管普通动作。获救后，点头像触发的动作也会传给自动跟随的一二。P2 控制时，两人可以独立做动作。

眼睛、圆腮红和嘴型按脸部曲面定位。眼睛在睁眼、笑眼、眯眼和睡眼中切换，求助表情会隐藏另两种嘴型。[几何工具](../src/characters/geometry.js)让描边复用原网格，按整只小熊的比例控制线宽。坐下时躯干变短，颈部抵消这次缩放，头和头饰保持原比例。

[角色配置](../src/characters/looks.js)中的 `bearColors` 供三维模型、头像和井下两位矿工共用。`facePaths` 提供[头像与动作图标](../src/features/wardrobe/art.js)和[井下矿工](../src/features/mining/miner.js)共用的二维脸部轮廓、表情与眼镜。

1. [位置配置](../src/world/locations.js)中的 `boutique` 分别定义传送落点、店面中心和房主位置。地图和任务面板仅在星贝岛提供入口。救援交互优先，和房主交谈不会消耗蜂蜜或修改救援状态。
2. 进屋时，[穿搭校验](../src/features/wardrobe/outfits.js)逐项复制 `state.looks`。预览用独立的三维角色，首次进入时创建并复用渲染器。试衣镜的 18 个动作分两页，岛上原有的 7 个可选动作保持不变。贴贴、击掌和牵手共享起始时间，`turnBear()` 绕两人中点一起旋转。合照将室内 SVG 与当前渲染帧绘入同一张 PNG。
3. [服饰模块](../src/characters/wardrobe.js)按变化部位重建几何体，六套主题装展开为既有的三组款式和颜色。旧款下标保持不变。每帧更新关节后和单独换装时都调用 `fitWardrobe()`，按坐姿调整衣袖和双脚的位置。坐下或比心时挎包移到身侧。确认时 `controls.dress()` 同步两只世界角色，再刷新头像并保存。返回岛上或重新下井时，井下两位矿工也读取已确认的搭配。取消试衣直接丢弃副本。

## 角色配音、拟声、朗读和混音

[配音生成脚本](../scripts/island-voices.js)在断网 Chrome 中调用 `12bb` 录音棚（声音版本 `39753d1`），复用六步合成、音高修正、句间停顿和响度处理，生成 [28 段 24 kHz 单声道 μ-law WAV 与台词清单](../src/audio/studio/)。主线共用 [story.js](../src/audio/story.js) 的四段台词。ZipVoice-Distill（Han Zhu 等，k2-fsa）使用的 Emilia 预训练权重按 `12bb/public/zipvoice/THIRD-PARTY.md` 标注为 CC BY-NC，需署名、限非商业使用。游戏无需模型权重和原始参考录音。

[studio.js](../src/audio/studio.js)由 Vite 内联 WAV，首次播放时解码，随后使用混音器缓存。开启中文朗读后，主线仅在说话者与屏幕文字都匹配时使用录音，避免任务要求变动后仍播旧台词。其他对话继续用设备本地朗读或拟声。互唤、采蜜、出航和动作短句由角色声音开关控制。首次野外收获新物种时按操作者播放短句，两人共用 4 秒间隔，已有角色声音时跳过。

[合成器](../src/audio/synthesis.js)用 JavaScript 生成 24 kHz 单声道波形。每个音节按时间改变音高、口型和响度，将声门脉冲和气流噪声送入四组共振峰滤波器。布布和一二有各自的基频、声道长度参数、发声速度和气声比例。

调音时使用了用户提供的 `12bb/assets/一二布布声音/` 下的 `bubu_self_introduction.wav` 和 `yier_self_introduction.wav`，参考基频、共振峰和气声调整两套参数。布布和一二的基频中心分别为 285 Hz 和 365 Hz。早期音高参考来自 [BoxAudio-0](https://github.com/Boxjod/box2audio-0) 的同名样本。第三方样本仅用于分析。游戏内的拟声音节均由代码合成。

[播放控制器](../src/audio/voice.js)在首次按键或触摸时激活 Web Audio，短音按角色、动作和变体缓存。双人动作和重逢依次播放。起跳由脚下的蹬地声和轻呼气组成，距离上次起跳至少 3.4 秒且无人发声时才会播放呼气。[混音器](../src/audio/mixer.js)分别管理角色、音乐和环境音效。在角色发声期间压低其他声道，结束后平滑恢复。

[动作音效](../src/audio/foley.js)用噪声和共鸣滤波器合成脚掌接触、泥沙摩擦、草叶和木板等声音。两人分别累计步距，每类移动声音轮换四个版本，落地响度取决于跳跃最高点与落脚点的高度差。音效的时长、起音和衰减参考了 [Luanti 的 Minetest Game 音效说明](https://github.com/luanti-org/minetest_game/blob/master/mods/default/README.md#sounds)及对应素材，包含 Mito551 的草地、碎石、泥土和木板脚步，AGFX 的涉水声，sofar 整理的箱盖声，以及 mypantsfelldown、Iwan Gabovitch 和 Ogrebane 的金属声。构建不包含这些采样文件。

[配乐](../src/audio/score.js)按音频时钟提前排程，用钢琴、竖琴、钟琴和低音合成原创 6/8 拍旋律。[区域主题](../src/audio/themes.js)包含原野与其他八组地貌乐谱，各自记录小节进度。切换区域时在下一小节进入新主题，叠加春笛、夏季马林巴、秋季中提琴或冬季玻璃音。风雨、入夜、进屋和下井会改变速度或配器。[环境声与音效](../src/audio/effects.js)按岸线距离和天气混合风、雨、海浪，按实际移动距离和地面材质触发脚步。

[对话控件](../src/features/dialogue/line.js)统一触发台词与重听。[本地朗读](../src/audio/dialogue.js)只选 `localService === true` 的中文语音，优先增强声线，按六个角色的偏好、句意和标点调整语速与音高。没有可用语音、启动超时、报错或关闭朗读时，按角色和台词节奏合成拟声。切换台词、离开或隐藏页面会取消旧语音。`voice.speaking(actor)` 只返回当前角色的口型幅度。内置配音和拟声使用正在播放的波形能量，设备朗读按词边界事件校准，缺少边界事件时随语速估算。世界和试衣镜在每帧姿态计算后调用 [articulate()](../src/characters/speech.js)，保留求助、打盹和嘟嘴表情。

## 矿场如何结算

矿场有两组状态。[mine.js](../src/features/mining/mine.js) 管理对话、游戏、暂停和结算面板。[dig.js](../src/features/mining/dig.js) 管理抓钩与计时。每次进入新矿层都会创建新的抓钩状态，暂停时则保留原状态。

- 经典模式使用固定五层。无尽模式向 `createDig` 传入本趟随机种子，按层号推算布局和难度。矿车、星萤晶和补给箱使用同一移动时钟，冰晶会暂停移动和倒计时。重试重建同一层并重置道具，重新下井另选种子。
- 下井时的 `state.p2` 决定是否创建第二只钩。每只钩有独立的原点、角度、状态与载荷。判定在移动目标的参考系里计算最早接触时刻，两只钩碰到同一件物品时仅移除一次，另一只钩继续检查剩余目标。两人分别累计贡献，共用总分和道具。
- 手柄按已分配的玩家身份分发出钩操作。P2 断开时暂停并保留双钩，允许键盘和触屏接手。同一趟内重新接入匹配的手柄可恢复 P2，恢复连接后仍需手动继续。
- 抓钩在 `swing` 阶段摆动。第一次放钩进入 `down` 并开始倒计时，命中后进入 `haul`，落空或丢石则进入 `up`。
- 矿石回到绞盘才计分。倒计时结束时，已经钩住的矿石仍允许收回，收回后再判断是否过关。
- 通过一层先结算奖励，再展示通关动画和结果。重试会重新创建本层，离井会结束本趟挑战。处理动画或面板切换时，避免再次调用奖励函数。

## 从获得蜂蜜到救出一二宝

[progress.js](../src/game/progress.js) 统一计算 `honeyTotal(state) = state.got.size + state.mineHoney + roomHoney(state)`。当总数达到 `honeySpots.length` 时，`ready(state)` 返回真。当前门槛为 24 罐。背包保留超额蜂蜜，任务面板的进度最多显示 24 / 24。

1. **在岛上拾取蜂蜜时**，`play.js` 的 `discover()` 检测距离，调用 `collectHoney(state, index)` 将点位下标加入 `got`，隐藏对应罐子并调用保存回调。重复拾取不增加数量。
2. **在矿场挖矿时**，`dig.js` 计算抓钩运动、得分和胜负。`mine.js` 的 `finish()` 在通关时按玩法调用一次 `rewardMining` 或 `rewardEndless`，累加配置中的奖励、更新最高层并立即保存。领取奖励不会隐藏地图上的蜂蜜。离井和打开结算面板都不再发奖。
3. **首次完成房间经典挑战或穿搭委托时**，`rewardRoom` 只接受已知场所和 1 至 3 的整星。按最佳星级记录中的地点数计算蜂蜜，每个地点最多计一次。刷新纪录只更新星级。
4. **检查出航条件时**，三种来源共用 `unlockVoyage`。首次达标会清空手动目的地并开启任务指引，地图把目标切换到码头。
5. **出航和救援时**，`interaction(state)` 根据位置、游泳状态和任务进度决定当前操作。靠近码头可查看条件、出航或返航。到达星贝岛后，靠近一二宝并互动会移除泡泡碰撞体，写入 `rescued` 并启用同伴跟随。救援保留蜂蜜。

## 存档与兼容性

[save.js](../src/game/save.js) 使用键 `bubu-windbell-v1`。`loadState(storage)` 和 `saveState(state, storage)` 默认使用浏览器存储，测试可以传入模拟存储。读取失败时使用初始状态，写入失败时仍可在本次会话继续游玩。

| 数据 | 保存方式与恢复规则 |
| --- | --- |
| `got`、`seen` | 运行时为集合，保存时转为数组。读档过滤无效下标并去重，风铃草甸（下标 0）默认已发现。 |
| `bag` | 金币、已兑换罐数、持有物与累计收获、香草饵次数、已领和追踪的委托、采集与捕捉的到期时间。`appleStock` 只保存还剩 1 或 2 个果实的树，空树依靠冷却时间恢复。`seed` 与 `mushroomTurns` 保存蘑菇分布和轮次。旧档没有背包时从空背包开始，工具从已达成并领取的委托恢复。落果和挥网动画仅存在于当前场景。 |
| `mineHoney`、`mineBest`、`endlessBest` | 共用矿场累计奖励，经典与无尽分别保存最高层。旧存档的无尽纪录为 0。再次下井从第一层开始。 |
| `roomBest` | 按房间 ID 或 `boutique` 记录最佳星级。旧档默认为空对象，读档时先过滤未知地点与非法星级，再检查出航条件。 |
| `roomEndless` | 十个房间分开记录最高通过轮数，只读取正安全整数。失效的地点、星级和无尽成绩分别过滤。 |
| `guide` | 保存为条目 ID 数组，读取时过滤未知 ID、去重，再按可确认的主线和活动成绩补录。旧档没有野外观察记录，保留再次探索的过程。 |
| `realm`、`bells`、`summited`、`skiBest` | 救援后恢复三位风铃标记、登顶标记、最快完赛毫秒数。在星贝岛一侧且区域为 `town` 或 `mountain` 时从该地传送阵附近继续。没有区域记录时沿用原出生点。 |
| `onIsland`、`rescued` | 分别表示在星贝岛一侧和已救出一二宝。只有蜂蜜达标才恢复这两个标记。航行途中刷新会回到出发岛。 |
| `looks.bubu`、`looks.yier` | 每只按服装、头饰、配饰保存三组 `[款式下标, 颜色下标]`。旧存档采用[默认造型](../src/characters/looks.js)，损坏的款式或颜色单独回退。试穿、动作和旋转角度不保存。 |
| `night`、`quality`、`tipsOpt` | 分别控制夜景、省电模式和操作提示。 |
| `markers`、`miniZoom` | 读取最多 64 枚有效旗标，校验 ID、场景、坐标、名称和颜色。小地图用五档倍率，旧档默认为 1 倍。当前导航目标随会话结束清空。 |
| `errands`、`odometer`、`weapons` | 营地任务分已接、已完成和追踪项，去重后优先保留已完成。旧档从空任务、零米和一剑一弓开始。只存两人选择的武器，车速、座位、怪群、生命、战斗计时和未拾取掉落不保存。 |
| `surveyed`、`expedition` | 过滤未知地点。仅保存远野内有限、未越界的横纵坐标与朝向，海拔由地形还原。户外约每 15 秒和页面离开时检查存档，自动写入前比对上一份记录，避免覆盖其他页面已更新的进度。 |
| `season`、`yearTime` | 自动或固定四季，年内秒数范围为 [0, 1440)。旧档从自动春季开始。 |
| `weather` | 可选 `auto`、`sunny`、`cloudy`、`rain`、`mist`、`snow` 或 `dust`。缺失或无效时回退到自动。自动模式重载后从晴天开始，不保存阶段时长、风量、湿度或动物位置。 |
| `voices`、`narration`、`music`、`effects` | 分别控制角色声音、中文朗读（含主线配音）、背景音乐、环境与音效。仅接受布尔值，默认开启。若旧档关闭角色声音且没有单独的音乐或音效设置，相应声道默认静音。 |
| 手柄分配、P2、全屏、房间、攀爬、体力、角色跳跃速度与道具位置、`sailing`、`target`、`tracking`、本次抓钩状态 | 不写入存档。加载时依所在区域确定出生位置，并根据主线进度重新计算指引。 |

**扩建地图时注意旧存档。** `places` 和 `honeySpots` 的下标已经写入存档。新增条目优先追加，重排或删除前先设计下标迁移。即使只追加一个蜂蜜点，门槛也会从 24 变成 25，原有 24 罐的玩家可能在读档时失去获救标记。改动前先确定旧玩家的解锁规则，并用已通关的旧记录做回归测试。

## 从源码到线上游戏

[部署配置](../wrangler.jsonc) 将 Cloudflare Workers 的静态资源目录设为 `./dist`。`pnpm run deploy:check` 和 `pnpm run deploy:cf` 都先执行 `pnpm run build`，构建成功后才调用 Wrangler。前者只做本地预检，后者将游戏发布到 `bubu-island` 的公开 `workers.dev` 地址，关闭了每个版本单独的预览网址。

[Vite 配置](../vite.config.js) 将 Three.js、cannon-es、两者的许可声明、角色和声音来源、内置配音、游戏逻辑、样式和图标放入同一份 `dist/index.html`。Cloudflare 只分发静态内容。读写存档仍由浏览器完成，使用同一浏览器和同一线上地址更新版本时，游戏沿用原存档键。

## 常见迭代与验证

| 迭代 | 实现与验证要点 |
| --- | --- |
| 新增地点 | 在 `places` 中填写世界坐标 `x/z`、初始朝向 `angle` 和地图标签百分比 `label`。检查碰撞范围、传送落点、横竖屏标签及[可达性测试](../tests/unit/reachability.test.js)。 |
| 调整矿层 | 在 `floors` 配置目标分、限时、奖励和 4 行 5 列的布局。`N`、`H`、`G`、`O`、`.` 依次表示金块、蜜晶、蓝宝石、岩石、空位。`createDig` 接收从 0 开始的下标，`rewardMining` 接收从 1 开始的层号。同步检查[矿场测试](../tests/unit/mining.test.js)、界面奖励与 README 矿层表。 |
| 扩展任务或存档 | 在进度模块定义条件，玩法模块处理行动，界面读取结果。需要持久化时同步增加默认值、读取校验和写入字段，在[进度测试](../tests/unit/progress.test.js)中覆盖旧存档缺少字段的情况。 |

命令以 [package.json](../package.json) 为准。日常用 `pnpm dev`，逻辑改动可先跑 `pnpm test:unit`，完整回归用 `pnpm test`。[浏览器测试](../tests/e2e/game.test.js) 在临时目录构建测试版，只有测试模式会挂载 `window.__game`。需要离线文件时，`pnpm build` 按 [Vite 配置](../vite.config.js) 生成 `dist/index.html`。
