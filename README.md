# Meridian G22

A gauge cluster theme calibrated for the **BMW G22 420i Coupé (iDrive 7)**, forked from the Meridian theme for the X5 (G05) by [Drake1804](https://github.com/Drake1804/meridian-cluster). The phone's map gets most of the screen. Speed and revs sit on two glass panels in the lower corners, with range and fuel use under the speed, and oil and water temperature under the revs. Outside temperature and mileage stand on the line at the bottom. The song, the next turn and calls come and go around them.

![Seventeen seconds with Meridian: a line of light rises, parts and becomes the edges of the panels, the numbers and the map come, a short drive, and the light closes again](docs/welcome.webp)

It welcomes you when you have got in and shut the door. When you switch the car off it shows the drive in numbers at once: how far, how long and, when it can be told, the fuel use. The goodbye light is kept for the Stop theme button.

Some things show only when they matter: a tire that loses air, an open door, the volume while you turn it, the lanes before a turn, the next speed limit, the minutes until the engine is warm.

![Meridian with a route](docs/meridian.jpg)

**This build targets one car:** a BMW G22 420i Coupé with the B48 2.0 litre four (184 PS / 135 kW) and iDrive 7. Upstream Meridian was developed and validated on an X5 xDrive40i (G05). The pictures are from the upstream test bench, with an invented map and invented songs; the G22 calibration is described below.

![Six states: with a route, without one, before the phone connects, cold engine, over the limit with cruise control, on a call](docs/states.jpg)

## 0.3.0：驾驶模式配色、实时歌词、里程选项与熄火立即结算

- **主题配色：** 新增 `Theme colors` 设置：默认 `Copper` 保持 v0.2.9 的铜棕；`Follow the drive mode` 下 Comfort 铜棕、Sport 红（左右分色）/ ECO 冰蓝；也可固定 `Sport red` 或 `ECO ice blue`。默认仍是铜棕，`Show the theme in` 的默认仍是“除 Sport 外的所有模式”，要在 Sport 中看到 Sport 红需把模式设为所有模式。Sport 红模式不再全部染红：左侧小卡和左侧面板为蓝色，右侧面板、转向/车道卡和右侧卡片保持 Sport 红；固定铜棕/ECO 配色保持各自颜色。配色复用现有图层和颜色 uniform，不新增图层；Night road / 欢迎灯保持原样。
- **驾驶模式：** `feed` 现在记录 Comfort / Sport / ECO；字符串模式值可自动识别 ECO。数字 ECO 值仍取决于车辆 FES 信号，未加入外部的“手动标记 ECO”流程。
- **实时歌词：** 新增 `Live lyrics`（默认关闭）。播放器通过 CarPlay 元数据提供 `CURRENT_LYRIC` / `LYRIC_LINE` / `LYRICS` / `LYRIC`，或把文字放在歌曲第三行时，Meridian 会把它显示在艺术家位置；没有网络歌词查询、没有时间轴。文字变化不改变歌曲 key，也不新增图层；无字段时回落艺术家。文字保持约 18 秒，避免元数据短暂中断造成闪烁。
- **左下里程：** 新增 `Lower left distance`：`Odometer`（默认）/ `Since refueling`（车辆 `wayPassed`）/ `Current drive`（主题统计）；无小计数据时显示 `--`，旧的 `tank` 保存值迁移为 `Since refueling`。
- **熄火立即结算：** 自动熄火不再先播放离场灯；约 600 ms 后直接显示行程总结，完整 10 秒。手动 `Stop theme` 仍播放当前样式的离场灯；`Stop all`/错误停止仍立即停止。结算版面仍是当前全屏暗底，中央窄条结算和 I-001 黑块排查不在此版本。
- **限速牌形状：** 新增 `Speed limit sign`：`Automatic`（默认）/ `Circle` / `Rectangle`；自动模式按当前数字牌单位选择圆/长牌；长方形三位数限速使用更宽的美国牌。只扩展现有 `SIGN` shader 的 `u_wide`，不新增图层或 shader。
- **欢迎页黄光/底栏过渡修复：** 修正 shade 的范围和叠放关系：欢迎/中性页的 shade 覆盖 `1920×660`，从 y≈564 渐隐到 y=660，正好在原车 `SPORT / D` 的 GEAR cutout（y=660..720）之前变成黑色，和导航页在地图底边（约 656）渐隐到黑的关系一致；品牌 lamp 的绘制矩形也从 `[340,250,1240,375]` 延伸到 y=660，`LIGHT` shader 的 floor glow 在 floor 下方对称延伸到 660，不再被 625 裁断。原车 GEAR 是矩形 cutout，会挖穿所有图层，不能直接在其上叠 shade；现在它落在与导航页相同的黑底上，边界不再明显。地图模式 shade 不变；`Theme colors` 不再改变欢迎灯颜色，欢迎灯保留原温度色。
- **Left card 熄火显示：** 修正 v0.2.9 中自行加入的 `rest`/`switchedOff` 隐藏条件：迎宾灯结束后，熄火、驻车和离车后 left card 继续显示；只有开场/离场灯播放期间隐藏。滚轮上下仍然只循环 left card，内容页不变。
- **测试台事件修复：** bench 的 "Happens → tire/door/warn" 在 `still` 冻结场景下原先只改仿真内部值、不改冻结真值，所以低胎压提示和车门/警告事件不会发到应用；现在会同步到冻结状态，行驶画面中触发也有效。
- **Layer：** 仍为 **64 / 64**；没有新增图层；没有新增 25 ms pump。
- **版本：** App id 仍是 `meridian_cluster`，版本 **0.3.0**；`meridian_cluster_beta` 仍是 0.2.7 实验组件，不随本版发布。
- **借鉴来源：** 配色、动态歌词、里程选项、限速牌形状与熄火立即结算的思路参考 CN-beta 0.2.14（`meridian_tc`，GPL-3.0-or-later，基于 upstream 0.1.15）；实现按本分支架构重写。

## 0.2.9：Left card、Night road 开场动画与启动/停止灯效

- **Left card：** 新增 `Left card` 设置，默认“All three + Off”（`all_off`）：Performance / Chassis / Tyres 三张小卡片在仪表左侧显示，可循环。数据来自扭矩/增压、纵横向加速度、转向角、路面坡度、胎压；缺值时显示 `--`。Left card 独立于内容页，只在迎宾灯期间隐藏；熄火/驻车/离车后仍显示（v0.3.0 起修正）。
- **右侧滚轮：** `Left card` 不为 Off 时，右侧滚轮优先循环 left card；内容页仍可用 BC 键或设置切换。把 `Left card` 设为 Off 可恢复滚轮切换内容页。
- **音量：** 头机音量原始 0..57 档映射显示为 0..100（`round(n * 100 / 57)`），大于 57 的异常值丢弃。
- **空页提示：** 驻车/熄火时，手动 Navigation/Audio 空页仍显示“等待手机连接”“请在车机或手机上播放音乐”等原因；Auto 仍保持干净。提示在迎宾灯结束后淡入；暂停的媒体仍算音频。
- **底部 shade：** 欢迎页/中性页在迎宾灯结束后显示整层 shade（四边），压暗边缘暖光、软化底栏过渡；地图模式保持完整 shade，层数不增加。
- **Night road：** 恢复 `Opening animation` 设置：`One light`（默认）和 `Night road`。Night road 使用独立 `NIGHT` shader，复用现有 lamp 层，包含迎宾与离场动画；Beta 中已验证的 Night road 已进入正式版。
- **Start / Stop：** 点击 `Start theme` 立即播放一次当前迎宾灯；修改 `Opening animation` 时立即预览新动画；点击 `Stop theme` 先播放当前样式对应的离场灯，结束后停止并隐藏，不显示结算/中性页。`Stop all`、panic 和错误停止仍立即停止；车辆熄火时的自动离场、总结和中性页流程不变（0.3.0 起自动熄火不再播放离场灯，改为立即结算；手动 Stop 的离场灯保留）。
- **Layer：** left-cards 分支已包含四组 layer 合并（shade 4→1、REVS+SCALE、quiet/foot cover+call、foot/card bar）；left card 新增 7 层，总数仍为 **64 / 64**。Night road 复用 lamp 层，不新增 layer。
- **Beta：** `meridian_cluster_beta` 仍为 0.2.7 实验组件，不随 0.2.9 发布；Night road 已可在正式版中设置。

## 0.2.8：默认公制、Sport 让位原厂仪表、熄火收尾与导航页修复

- **全新安装默认公制：** 车速/距离/温度/油耗四项默认改为 `km/h`、`km`、`°C`、`l/100 km`，设置选项公制在前；已有保存的单位选择（包括旧版统一 `units` 键的 US/metric 选择）保持不变。时钟默认仍为 12 小时制，首次可按需设为 24 小时；油箱默认 59 L。
- **Sport 模式默认显示原厂 Sport 仪表：** `Show the theme in` 默认改为“Every mode except Sport / 除 Sport 外的所有模式”（`modes = calm`）；进入 Sport 时隐藏 Meridian、显示 BMW 原厂 Sport 仪表，切回其他模式自动恢复（不重播开场灯）。设置里仍可改为所有模式或仅 Sport；模式信号未知时不误隐藏。
- **熄火/驻车修正：** 原地启动后熄火不再出现 `Welcome!`；熄火后地图/音乐仍可用则保留，无内容时回落中性 `MERIDIAN` 页（Auto 无等待提示；0.2.9 起手动 Navigation/Audio 空页恢复原因提示），迎宾态在熄火驻车时强制关闭；重新点火不重播欢迎，离开后再次上车才重新迎宾。行程总结仍只在有效行驶后显示（`fromDrive` 且本程 > 0.2 km），从完全可见起停留约 10 秒；离车灯收尾时总结页或中性页会在光下提前淡入，不再硬切（0.3.0 起自动熄火不再走离场灯，改为立即显示结算）。
- **修复导航页无地图时叠加音频页：** `内容页=导航` 且无地图（手机未连接、地图未出或手机地图关闭）时只显示欢迎页和对应提示，不再同时叠加音频大页、封面背景或被覆盖的欢迎标题；Auto/Audio 行为不变。
- **版本：** App id 仍是 `meridian_cluster`，版本 **0.2.8**，Store 包继续中文构建；本版**不包含** Night road 开场动画（独立 Beta `meridian_cluster_beta` 仍为 0.2.7 实验包）。

## 语言与动态字形（0.2.2）

0.2.2 增加运行时**仪表盘语言**设置：`自动 / 简体中文 / 日本語 / English`，在应用设置里随时切换，不需要重装或重新构建。

- **切换范围：** 中央页面、设置面板、按钮、启动耗时与地图状态、kit 的“全部停止 / 设置历史 / 安全模式”等自带文字，以及仪表的 `OFF / READY`、日期、提示、来电与音乐占位、行程/转向单位、低胎压与车门提示。`自动` 跟随安装包语言：Store 发布包为简体中文，源码与测试台保持英文。
- **任意中文/日文动态文本：** 歌曲名、歌手、来电人、导航道路名、提示等不再受固定字库限制。仪表使用现有的 5 个字体，在图画集尾部预留槽位，按需载入 `han.pack` 中的 Noto Sans SC 字形（21,405 个字形：20,976 个汉字、平假名、片假名、半角片假名、标点与全角字符）。每个字符第一次出现时才写入一小块图集，不增加图层，也不增加仪表字体数量。
- **中央页面：** kit 新增日文字形表 `kit/runtime/fonts/ja.json`，含假名的文本自动使用它；汉字文本继续使用补齐后的 `cjk.json`。
- **Store 元数据：** 发布包由 `--language zh-CN` 构建，标题保持 **Meridian G22**，描述为中文；App id 仍为 `meridian_cluster`，版本 **0.2.2**，可原地更新 0.2.x 并保留已有设置。
- **源码与测试：** 默认仍为英文，英文 bench 回归不改；`python kit/tools/build.py --without-sdk meridian_cluster --language zh-CN` 构建中文包，`node tools/release.js --out release/out` 默认即中文包（Windows 需 `PYTHON=python`）。
- **许可：** 分页字形来自 Noto Sans SC（SIL OFL 1.1），署名与许可文本见 [NOTICE](apps/meridian_cluster/NOTICE) 与 `kit/runtime/fonts/OFL-NotoSansSC.txt`。
- **仍然不是“歌词源”：** 中文/日文字形只解决文字显示；0.3.0 的可选 `Live lyrics` 仅显示播放器通过 CarPlay 元数据发送的文字，不会自己联网取歌词，也没有歌词时间轴。播放器不发送时显示艺术家。

## 仪表主画面、方向盘与 BC 键（0.2.7）

BC 键切换的是两侧仪表之间显示**导航投屏或大音乐页的同一块区域**。车速、转速等仪表继续显示；右侧转向卡和 BMW 消息不参与轮播。

- **自动（默认）：** 依次按「导航中的地图 > 音频 > 无导航地图 > 欢迎页」选择。正在导航且地图可用时显示地图；否则有曲目、电台或来电（暂停时也算音频）时显示音频/通话页；否则在“手机地图”为开时显示未导航地图；都没有时持续显示欢迎页。
- **手动选择：** 只有「导航」和「音频」；没有内容时回到欢迎页，不改走自动内容。**导航页**在地图可用时总是显示地图，即使尚未开始导航；地图关闭或不可用时显示欢迎页：手机未连接提示“等待手机连接”，手机地图关闭提示“手机地图已在设置中关闭”，不会再提示“请在手机上开始导航”。**音频页**有音频或来电就显示，不依赖手机连接；没有音频时显示欢迎页并提示“请在车机或手机上播放音乐”。行程结束后自动显示结算，不是可选页。
- **手机地图：** 只有「开 / 关」两档，默认开；旧版本保存的“导航时显示”按“开”处理。关闭后任何页面都不申请地图窗口；自动和导航在等待地图时保持地图窗口，音频页释放地图窗口（自动模式下若有正在导航的路线，会继续等待地图以便恢复导航地图）。
- **开场动画：** 0.2.7 时固定为一线光；0.2.9 起可通过 `Opening animation` 选择 `One light`（默认）或 `Night road`。欢迎页在完整开场后停留 1.5 秒。0.2.4 新增的红线、夜路及其重型 `LIGHT` shader 已在 0.2.5 移除，避免 KOMBI layer 过重触发 loss guard（仪表/HUD 掉线、故障音）；0.2.9 的 Night road 使用较轻的 `NIGHT` shader。
- **欢迎页两态：** 开场收尾时，`MERIDIAN` 先淡出，整句 `Welcome! Alizero` 再从同一个位置淡入，第二行固定为 `Enjoy the Great Journey`。新一次上车后的 10 秒内，只要仍显示欢迎页、没有出现内容且车辆未起步，保持“迎宾态”；一旦显示过任何内容、车辆起步或满 10 秒，本次上车后续回到欢迎页一律显示中性 `MERIDIAN`，直到下一次真实上车。开门/警告导致的 KOMBI 锁屏不会重置迎宾态或重新开始欢迎语。启动后第一次欢迎页也是迎宾态。欢迎页在完整开场后停留 **1.5 秒**，随后进入可用内容；**没有任何可用内容时，欢迎页持续显示**，不再退回原车仪表窗口。途中断开投屏且没有媒体时也回到欢迎页，不重播欢迎语。起步、来电或原车提示不必等待；欢迎页不占 BC 档位。
  - **修改署名：** 在 Meridian 中控图形设置 → **启动页文字**（英文界面：**Welcome name**）用触屏或旋钮输入署名，支持英文字母、数字、空格、短横线和撇号，最多 24 个字符。按“保存”生效；“恢复默认 → 保存”回到 `Alizero`。
  - 如需中文或日文署名，可在应用数据目录的 `settings.json` 中设置 `welcome_name`（例如 `"welcome_name": "小林"`），重启应用后读取。仪表使用已有的动态字库，超宽文字以省略号收尾。
- **BC 键：** 每次短按松手（≤1.2 秒）按「自动 → 导航 → 音频 → 自动」循环，不因有无投屏或音乐而跳档。如果自动模式已显示地图，第一次短按只把模式设为导航，第二次才是音频。顶部提示所选模式约 2 秒，重启后保留。BC 不依赖滚轮 gate；长按完全留给原车，Meridian 在按住和松手时都不执行操作。
- **方向盘滚轮：** `方向盘滚轮` 设为“切换内容”时，Meridian 真正显示在仪表盘期间会通过 kit 的 wheel gate 接管方向盘右侧的菜单键和滚轮：滚轮上下切上一/下一内容，按下切下一内容，菜单键回自动。0.2.9 起 `Left card` 不为 Off 时，滚轮优先循环 left card；要恢复滚轮切换内容页，把 `Left card` 设为 Off。此时原车自己的媒体/电话列表（右侧滚轮打开的那个列表）不会弹出；切歌键、音量、语音、电话键不受影响。设为“原车列表”则滚轮完全交还原车，内容只由 BC 键和设置切换。
  - 需要 GPU 渲染器 `mgu-renderd 2.1.20` 与 `mgu-inputgate 1.3.0`（目标车已装 2.1.20，inputgate 版本需实车确认）。没有 gate 或中央页面连接时，`hold()` 安全地不生效，BC 键仍然可用；应用日志会写 `wheel: gate available / not available`。
  - 想让原车媒体/电话列表在“原车列表”模式下完整显示，可把 cluster-render 的 `panel_yield_slots = 0x202` 写进 `/var/opt/cluster-render/cluster-render.local.conf`；这是 cluster-render 0.11.0 的配置，应用无法自己设置。
- **车门与原生接管：** 开门/警告时是 KOMBI 对 slot 的 lock，不是 HMI 内容竞争；应用侧没有任何选项能阻止它，原厂仪表仍会在锁定期显示。本版给仪表场景加上了 `preload`：主题暂时隐藏时（开门或熄火）场景保留已取回的画面，解锁后不再重新拉取而直接恢复，设计上减少恢复时的黑屏/重新加载时间（需实车确认）。开关门仍会出现原厂仪表，这是平台限制，不是应用可覆盖的。
- **版本与许可：** App id 仍是 `meridian_cluster`，版本 **0.2.7**，Store 包继续以中文构建；BC 状态机和 wheel gate 移植自 `robertnisipeanu/idrive7-apps`（PR #365 / kit/runtime/wheel.js，GPL-3.0-or-later），署名见 [NOTICE](apps/meridian_cluster/NOTICE)。

## G22 420i calibration

The G22 numbers live in [apps/meridian_cluster/vehicle.js](apps/meridian_cluster/vehicle.js), so a later owner can change them in one place.

| Item | Value in this build | Where it comes from |
|---|---|---|
| Engine | B48 2.0 l turbo four, 1,998 cm³, 184 PS / 135 kW at 5,000–6,500 rpm, 300 Nm at 1,350–4,000 rpm | BMW technical data, 420i Coupé, 03/2021 |
| Transmission / drive | 8-speed Steptronic, rear-wheel drive | same |
| Performance | 0–100 km/h 7.5 s, top speed 240 km/h | same |
| Fuel tank | **59 litres** (the setting starts at 59) | same |
| Engine oil capacity | 5.25 l | same |
| Tyres | 225/50 R17 98Y XL | same |
| Tachometer | 1–7 (7,000 rpm at the end); **red zone starts at 6,000 rpm** | 6,000 rpm confirmed by the owner on this car |
| Cold-oil rev ceiling | 3,000 rpm floor; 3,500 rpm at 20 °C; rises linearly to 6,000 rpm at 80 °C | engineering calibration, not a BMW specification |
| Oil temperature bands | warm 79 °C, high 122 °C, red 130 °C, scale end 138 °C | upstream values, consistent with the B48 oil temperatures seen on this car (about 100–110 °C) |
| Coolant temperature bands | warm 72 °C, high 112 °C, red 118 °C, scale end 124 °C | upstream values, consistent with observed B48 coolant temperatures (about 95–105 °C) |
| Warm-up model | 103 °C target | engineering estimate |

BMW quotes the 420i power peak up to 6,500 rpm; the **instrument red zone** shown here is the owner-confirmed 6,000 rpm. The cold-rev curve and warning colours are conservative calibrations, not BMW specs. Source for the official data: [BMW 4er Coupé 420i technical data, 03/2021](https://newsroom.bmwgroup.com/global/download/21ab690c-2a29-4b77-9c9d-1f6ebc4a092b/20260724092720868-0.pdf).

## Dependencies checked against the target car

Screenshots from the target car (2026-12-26) show:

| Component | Meridian requires | On the target car | Result |
|---|---|---|---|
| cluster renderer (`仪表盘渲染器`, from robertnisipeanu/idrive-apps) | `cluster-render >= 0.10.0` | **0.11.0** installed | Compatible. Meridian does not use the 0.11-only host turn-card fields; it checks `hostLayers` and `hostLayout` and the log reports no missing renderer features. |
| Maps on cluster engine (`waze-on-cluster`) | `waze-on-cluster >= 0.18.0` | The installed Maps on cluster app is **0.11.3**, whose own `release.json` requires `waze-on-cluster >= 0.19.0`; the provider is therefore at least 0.19.0 | Compatible. The screenshots do not show the provider's own version number, only the app that depends on it; the map working on the cluster confirms it is present. |
| GPU renderer (`GPU 渲染器`, mgu-render, cauliflowermossgrape) | Not a Meridian dependency | **2.1.20** installed | Extra third-party component. Meridian's instrument theme talks to cluster-render, not to this GPU renderer. It draws the centre-screen app page; removing it is not expected to change the instrument animation. Keep it for apps that use it. |

No dependency version mismatch was found. Meridian's `requires` stays at the upstream minimums (`cluster-render 0.10.0`, `waze-on-cluster 0.18.0`) so the car can also use an older renderer if needed. The car in the screenshots had upstream Meridian **0.1.15** from `Drake1804`; install this repository's release to get **0.2.8**.

### Animation path on the target car (0.2.1)

On the real car, the big song card was measured appearing only in the last ~0.7–0.8 s of its six-second window, and the welcome/goodbye light was not visible. The evidence points away from the GPU renderer and a version mismatch, and to cluster-render on iDrive 7: it can miss or only step an animation that is started on a layer that is not yet displayed. Another cluster theme (`ker_cluster`) measured the same thing and replaced its mode-change animation with service-driven uniform updates every 25–33 ms. Meridian's opening card motion and the light were both sent as renderer layer animations before the layers were shown — so the opening was missed and only the closing animation (at the end of the 6 s window) became visible.

**0.2.1** changes those two paths only:
- the song card is moved by the app every 25 ms (`x/y`, `sx/sy`, and the glass's opacity); its layers are shown before the values are set;
- the welcome/goodbye light is sent as uniforms every 25 ms, after the light group is visible;
- rpm, grow, dials and every other value animation stay as they were; the door takeover is still BMW's own and cannot be drawn over.

The bench checks the service-driven values, light timing, cards and notices across the full suite. It still cannot reproduce the real cluster renderer's upload/animation timing; a real-car confirmation of 0.2.1 is the next step. The 0.2.0 diagnostic log lines remain (`theme: show welcome|boot`, `theme: card open/close requested`, `theme: card morph ...`, `theme: welcome/goodbye light ...`).

If the card or light still fails on the car, the remaining candidates are the display's animation clock and the upload pacing; removing the GPU renderer or downgrading cluster-render is not the first thing to try.

## Into the car

You need the [MGU Store](https://github.com/robertnisipeanu/mgu-store) on the head unit, and the car has to be online. You don't need a GitHub account.

1. **Stop the theme you have now.** Open its app, stop it, and turn off its start with the car. Meridian stays off the screen as long as another theme is on it.
2. **In the car's settings, set Instrument cluster > Central display area to Map view.**
3. **Add this repository to the Store**: Sources > Add source (under Settings in older versions), type `XWishM8C/meridian-cluster`, pick **Releases**.
4. **Install Meridian G22** (or update the existing Meridian; the app id is unchanged). The official 0.2.9 includes Night road, so the experimental Beta is no longer needed for the animation; it remains a separate 0.2.7 test component and can stay installed beside the official one. The Store brings Maps on cluster and the cluster renderer along if they are missing.
5. **Restart the head unit once, even if nothing asks for it**: Settings > Restart head unit in the Store. Connect the phone after that. Only then does CarPlay offer the map in the size of the theme. Before, it is small.
6. **Open Meridian G22 once.** Its page says what works and what is missing. The app id is the same as upstream Meridian, so settings should survive the update; a fresh install defaults to metric units and a 59 l tank, while the clock still starts at 12-hour (set it to 24-hour once if wanted).

A fresh install defaults to the target car's metric units (km/h, km, °C, l/100 km); existing saved choices are kept. The clock still defaults to 12-hour, set it to 24-hour once if wanted. The `Phone map` setting is an on/off switch (default On); `Phone map = Off` disables the map window everywhere. With **Cluster content = Navigation**, the map is shown as soon as the phone map is available, even before a route starts; with Auto, a live route beats audio, and audio beats a map without a route. By default (`Show the theme in`: every mode except Sport) Sport mode shows BMW's own Sport instrument cluster instead of Meridian.

To take it off again: **Stop theme** on its page plays the selected goodbye light, then stops and gives you BMW's gauges back; the Store removes the app.

The branch `main` works as a source too. The car then builds the app itself, which takes a few minutes, and every change to the app counts as an update, even without a new version. Try it if the Store refuses the release because the app asks for something the head unit does not have: a build in the car can leave that out.

## What its page tells you

| Line | Good | If not |
|---|---|---|
| Theme | on the cluster | It says why BMW's gauges are showing, or which other theme to stop |
| Cluster renderer | connected | Install or update Maps on cluster in the Store |
| Phone map | on the cluster, in full size | Set Map view (step 2) and connect the phone. If the map is there but small, the line says what to do. Most often it is the restart in step 5 |
| Speed, revs | both have numbers | Without a speed the theme stays off |
| From the car | 17 of 17 kinds of values | The next line names the missing ones |
| Not seen yet | nothing is missing | Their places on the cluster stay empty |
| Song, turn, call | what is on right now | |

**Settings > QR log** shows the app's log as codes. Photos of them are enough to find out what went wrong: `kit/tools/qrlog_decode.py` turns them back into text (it needs `pip install zxing-cpp pillow`). Street names, destinations, callers and song titles are not in the log.

## Settings

| Setting | Choices, the first one is the default |
|---|---|
| Start with the car | on, off |
| Show the theme in | every mode except Sport, every drive mode, Sport only |
| Theme colors | copper (default), follow the drive mode, Sport red, ECO ice blue |
| Live lyrics | off (default), on: show text sent by the player |
| Speed in | km/h, mph |
| Distance in | kilometers, miles |
| Lower left distance | odometer (default), since refueling, current drive |
| Speed limit sign | automatic (default), circle, rectangle |
| Temperature in | Celsius, Fahrenheit |
| Fuel use in | l/100 km, mpg |
| Speed shown | as BMW shows it, true speed |
| Clock | 12-hour, 24-hour |
| Phone map | on, off |
| Turn card | on, off |
| Rev limit while the oil is cold | on, off |
| Room for BMW's messages | on, off |
| Fuel tank | 59 liters (G22 420i), or any size from 35 to 90 |

The way to a turn is in the unit you chose for distances, whatever the phone counts in. A speed limit stays the number on the sign. The date has the day before the month once all four units are metric.

The phone map is an on/off switch. With Auto, a live route map wins first, then audio (a paused song, radio or a call counts), then a phone map without a route, then the welcome page. Navigation shows the map whenever it is available, even without a route; when it is unavailable it stays on the welcome page and gives the reason. Audio shows media or a call from the car or the phone, even without a phone connection; with none it stays on the welcome page with a hint. `map=off` means no page hosts the map window. The map picture itself still comes from Maps on cluster, and a phone that sends no picture leaves the music/welcome page where it is.

## Another car

This build is calibrated for one car, a **G22 420i Coupé** with a gasoline engine. Upstream Meridian was made for an X5 xDrive40i; the G22 calibration is in [vehicle.js](apps/meridian_cluster/vehicle.js). If you try either build in another car:

- **Set the size of your fuel tank** in the settings, in liters (a US gallon is 3.8 liters). The car sends only how many liters are left. The line under the range counts from this size, and the range turns amber below 13% of it. The G22 default is 59 l.
- **The rev counter's red part starts at 6,000 rpm** in this build, and the red zone covers the 6 and 7 labels; the gauge still ends at 7,000. The colors of the oil and water temperature use the values in `vehicle.js`. None of that is a setting; for a diesel or another engine, adjust `redline`, `top`, `cold`, `oil`, `water` and `hot` in [vehicle.js](apps/meridian_cluster/vehicle.js). `model.js` and `shaders.js` read them.
- **Try it parked first**, and check that BMW's warning lamps still show. The G22 is outside upstream's validated X5 scope; this fork's calibration is an informed starting point, not a BMW specification.

Something is wrong, or it works in your car? Open an [issue](https://github.com/XWishM8C/meridian-cluster/issues) with the model, the year and what Meridian's page says. Before you add a photo, look for street names and other private things in it.

## On a computer

The bench builds the app as the Store does, runs it against a pretend car, and draws what it sends to the cluster. It needs Node 18 or newer and Python 3, nothing else.

```bash
node bench/server.js
BENCH_APP=meridian_cluster_beta node bench/server.js   # the beta app in the same bench
```

Then open http://localhost:8078. The buttons choose drives, events, modes and settings.

在仪表画面下方点击 **播放开场 → 欢迎页**，可以观看上车动画、个性化欢迎语和开场后的欢迎页。没有可用内容时欢迎页会一直显示。可以重复播放，不会重置署名或内容设置；点 **Drive → city** 可返回驾驶场景。

```bash
node bench/test.js
```

Runs every check: all settings, the app's own page, a phone that comes and goes, its map in every size, calls, tires, doors, lost signals, crashes, another theme. It takes about 25 minutes. A word after it picks the checks whose name has that word. The top of the file says how to split it over several copies.

```bash
node bench/drive.js 20
```

Drives for 20 minutes and prints memory, processor load and traffic.

With `REAL_SERVICE=<program>` in front, the bench also sends everything to the car's real drawing service. The program gets the path of a socket and has to start [cluster-render](https://github.com/robertnisipeanu/idrive-apps) on it.

The car runs Node 8.16.2. `APP_NODE=<path of that node>` in front runs the app itself on it. Two more checks find code that is too new for it:

```bash
node tools/check-es2017.js
```

```bash
node tools/check-node8.js
```

A car refuses the whole app when the app asks for one name the car does not have. So one check installs it on a pretend head unit, with the Store's own installer, which it fetches from GitHub. That head unit has the names in [car-services.json](tools/car-services.json), all of them seen in cars. The same check asks Maps on cluster's own code whether it finds the size of our map in the installed app:

```bash
node tools/test-install.js
```

With the path of a package after it, it installs that package instead.

GitHub runs the static checks and unit tests on every push and pull request, with the app on Node 8.16.2. The full bench is a separate **Bench** workflow: it runs on pull requests touching the app, bench, kit or tools, and can be started by hand from **Actions > Bench**. It is not part of the push gate because it takes about 35 minutes.

## Making a release

The Store reads the release named [catalog](https://github.com/XWishM8C/meridian-cluster/releases/tag/catalog). It holds the apps' packages, their icons, and one `catalog.json` that names the newest version of each component.

Every folder under `apps/` with an `app.json` is a component. `tools/release.js` builds all of them by default, and `catalog.json` lists each under its own app id. A publish can replace just one component: the other entries and their packages stay in the catalog.

1. Raise `version` in the relevant app's `app.json` ([official](apps/meridian_cluster/app.json), [beta](apps/meridian_cluster_beta/app.json)). The Store offers an update only when it goes up.
2. Change [docs/RELEASE.md](docs/RELEASE.md) for the shared page, or `docs/RELEASE-<id>.md` for a single component such as [docs/RELEASE-meridian_cluster_beta.md](docs/RELEASE-meridian_cluster_beta.md) if it no longer fits.
3. Push to `main`; the fast CI runs for the commit.
4. If full bench coverage is wanted, open **Actions > Bench** and press **Run workflow** for that commit. The Bench run is separate from the release gate, so schedule it before the release if you need it.
5. On GitHub, open **Actions > Release** and press **Run workflow**. Leave the optional component id empty to publish every app, or enter one id to publish only that component. This does the same:

```bash
gh workflow run Release -R XWishM8C/meridian-cluster
# only the beta
gh workflow run Release -R XWishM8C/meridian-cluster -f id=meridian_cluster_beta
```

It waits for the fast CI run of this commit and uploads only if that run passed. The full bench is not part of this gate. The Store in the car then shows the update.

A published version never changes, because a car may have it already. If a component differs from what is published under its number, the run stops and asks for a higher one. Publishing only one component keeps the other catalog entries and leaves their packages in place. To see what a run would do, without uploading anything:

```bash
node tools/publish.js --dry-run
node tools/publish.js --dry-run --id meridian_cluster_beta
```

## Beta app

`meridian_cluster_beta` is the experimental app, titled **Meridian G22 Beta**. It is based on 0.2.7 and adds the Night road opening animation. Official 0.2.9 now includes Night road as well; the Beta remains a separate 0.2.7 component for experiments. It has its own app id, settings and map layout, so it can be installed beside the official `meridian_cluster`; the Store shows both from the same source. The beta opens with Night road and its **Start with the car** setting defaults to off, so it does not compete with the official theme at boot. Stop the official theme before starting the beta, and use only one at a time.

Its package is built and published like the official app. The component id is `meridian_cluster_beta`; see [docs/RELEASE-meridian_cluster_beta.md](docs/RELEASE-meridian_cluster_beta.md) for its release text.

## What is where

| Path | What |
|---|---|
| `apps/meridian_cluster/main.js` | the app: starts and stops the theme, its page on the central display |
| `feed.js`, `media.js`, `messages.js`, `turns.js`, `nav.js` | listen to the car: gauges, song and calls, BMW's messages, turns |
| `phonemap.js` | whether the phone's map is on the cluster, and how large its picture is |
| `start.js` | how long a start took, and what it waited for |
| `vehicle.js` | the G22 420i calibration: redline, tank, cold-oil curve, temperature bands |
| `model.js` | decides what to show, in plain values |
| `theme.js`, `shaders.js`, `letters.js`, `motion.js` | draw it on the cluster |
| `light.js` | the light that welcomes and says goodbye. The one-light style is shared; the app sends the uniforms every 25 ms while it is visible |
| `backdrop.js` | the blurred cover behind the music |
| `art/` | lettering and icons, made by `bench/bake.js` |
| `app.json` | the signals it listens to, its settings |
| `icon.png` | the app's tile in the Apps menu, 140 × 140. Made from `bench/icon.svg` by `bench/bake.js` |
| `bench/` | the test bench. Nothing of it goes into the car. `film.js` and `clip.py` make the moving picture above |
| `prototype/` | the design as a page for the browser. The bench's pretend car drives by its simulation |
| `kit/` | the MGU App Kit the app is built with. My changes are marked "Meridian" |
| `tools/` | makes and uploads a release, installs it on a pretend head unit, and checks the code for the car's Node version |
| `mgu-repo.json` | tells the Store how to build the app from the branch |

## Rules the code keeps

- It only listens. It never sends anything to the car's control units.
- BMW's warnings come first: the foot line opens for them.
- A warning about a tire or a door shows only what the car itself sends. BMW's own warning comes first and still counts.
- A value that does not come leaves its place empty. Nothing is guessed, with one exception: a car that is switched off and sends no speed shows 0.
- The phone's map is never stretched. A small picture gets a small window.
- Switched off, Meridian comes onto the cluster only when somebody has just got in and the doors are shut, once, and never while the cluster is dark. It leaves when the car says that nobody is in it, when the cluster goes dark, or after half an hour.
- The welcome and the goodbye never hold anything back: put it in gear, or BMW has something new to say, and the light is over.
- While a door is open, the cluster takes its screen back for about eight seconds and shows BMW's own gauges. No app can draw there then, so Meridian's lights play before a door opens or after it is shut.
- No speed, no renderer, too many errors or another theme on the screen: Meridian leaves, and BMW's gauges are back.
- Nothing leaves the car.

## Licenses

Meridian's own code is under GPL-3.0-or-later ([LICENSE](LICENSE)).

The drawing client, the turn reader, the kit and the picture decoders are by others and keep their own licenses. [NOTICE](apps/meridian_cluster/NOTICE) names them. The lettering is Saira and Exo 2 (SIL Open Font License).

BMW has nothing to do with this app.
