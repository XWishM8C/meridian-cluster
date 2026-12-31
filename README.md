# Meridian G22

A gauge cluster theme calibrated for the **BMW G22 420i Coupé (iDrive 7)**, forked from the Meridian theme for the X5 (G05) by [Drake1804](https://github.com/Drake1804/meridian-cluster). The phone's map gets most of the screen. Speed and revs sit on two glass panels in the lower corners, with range and fuel use under the speed, and oil and water temperature under the revs. Outside temperature and mileage stand on the line at the bottom. The song, the next turn and calls come and go around them.

![Seventeen seconds with Meridian: a line of light rises, parts and becomes the edges of the panels, the numbers and the map come, a short drive, and the light closes again](docs/welcome.webp)

It welcomes you when you have got in and shut the door. When you switch the car off it shows the drive in numbers at once: how far, how long and, when it can be told, the fuel use. The goodbye light is kept for the Stop theme button.

Some things show only when they matter: a tire that loses air, an open door, the volume while you turn it, the lanes before a turn, the next speed limit, the minutes until the engine is warm.

![Meridian with a route](docs/meridian.jpg)

**This build targets one car:** a BMW G22 420i Coupé with the B48 2.0 litre four (184 PS / 135 kW) and iDrive 7. Upstream Meridian was developed and validated on an X5 xDrive40i (G05). The pictures are from the upstream test bench, with an invented map and invented songs; the G22 calibration is described below.

![Six states: with a route, without one, before the phone connects, cold engine, over the limit with cruise control, on a call](docs/states.jpg)

**当前版本：0.3.14** · 正式组件 `meridian_cluster` · 面向 BMW G22 420i（iDrive 7）

`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。Store 发布包使用简体中文；源码与 bench 保持英文。

动画开发规范与 Red line loss guard 事故记录：[docs/ANIMATION-RULES.md](docs/ANIMATION-RULES.md)。

## 0.3.14 歌词元数据不再替换歌曲名和封面

- **修复音频卡片被第二轮歌词信息冲掉**：部分 CarPlay 音乐软件会把当前歌词放进 TITLE、把作曲放进 ARTIST。现在同一 `trackId`、或播放进度连续时，标题和艺术家同时变化会被视为动态文本，不再当成新曲目；保留第一次拿到的歌曲名、艺术家和 `Track.key`，封面不重置，卡片不重新打开。
- **歌词仍正常显示**：新标题作为歌词行进入卡片/底部行；第一轮 1.4 秒保护期内到达的歌词标题和作曲也不会覆盖歌名。
- **新曲目仍正常切换**：换 `trackId`、换时长或进度真正重置时仍会切歌并重新取封面。
- **验证**：Track 单测 17；`songs: a lyric title plus composer payload keeps the song, card and cover`；原有歌词、晚到标题、封面归属测试；`check-es2017`、`check-node8`、`test-english` 15、`test-i18n` 114 通过。
- **版本：** `meridian_cluster` **0.3.14**；Beta 仍 0.2.7。

## 0.3.13 Red line 安全修复后重新开放

- **Red line 重新开放**：`Opening animation` 恢复 One light / Red line / Night road 三项；旧保存的 `opening=red` 不再回退到 One light。
- **去掉运行中图层属性变更**：Red line 入场/离场不再切换标准转速卡图层可见性，也不再修改 `veil` 的 `z`；改为保持图层栈固定，用 `u_redline` shader 门控（入场 1.6s 前隐藏，离场发送 `-2` 强制透明），地图遮挡改用创建时即存在的静态覆盖层，仅动画 `u_a`。
- **降低 RED shader 工作量**：14 格转速/数字循环与扫光增加区域包围盒，跳过无关像素；保持 64 / 64 图层，不新增 group/value。
- **验证**：`opening: Red line keeps its layer stack fixed and gates revs in the shader`、`start/stop: Red line hides revs in the shader, not by layer toggles`、Night road、主题配色、日常行车、Start/Stop 灯光、`check-es2017`、`test-english` 15、`test-i18n` 114 通过。
- **版本：** `meridian_cluster` **0.3.13**；Beta 仍 0.2.7。

## 0.3.12 撤回 Red line（实车 loss guard）

- **Red line 从正式入口撤回**：实车 0.3.11 QR 日志显示，`welcome light sent` 后 cluster display service/renderd 变为 unavailable，随后 `lost the cluster renderer`、HMI popup、`display service went away ... after a change on panel`，触发 **loss guard / paused**。在无法确认 Red line 全屏 shader 在实车稳定前，按 0.2.4 的处理原则撤回入口；保留 One light 与 Night road。
- **旧保存值迁移**：`opening=red` 通过 `aliases: { red: light }` 归一到 One light，并在 `main.js` 加同样的防御回退；Red line shader/代码暂时保留但不创建、不显示，待后续实车验证方案。
- **验证**：`opening: a saved Red line falls back to One light`、`opening: Night road`、`theme colors: copper...`、`check-es2017`、`test-english` 15、`test-i18n` 113 通过。
- **版本：** `meridian_cluster` **0.3.12**；Beta 仍 0.2.7。

## 0.3.11 驾驶模式配色渐变与欢迎页光晕

- **配色统一渐变**：驾驶模式切换保留 `feed.js` 的 1.2s 稳定等待（切换会经过中间模式）；提交后整套调色板用约 1.2s 渐变：左面板、左侧卡片玻璃/文字、强调条、`dusk`、卡片玻璃与右侧面板 `engine`（1.5s）、道路/导航（0.8s）一起变化，不再出现左面板瞬间跳色。
- **欢迎页底部光晕**：品牌模式下光晕/字标底色由硬编码铜色改为跟随 `accent`；COMFORT 铜色、ECO 蓝色、SPORT 红色。开场与离场仍保持原来的铜色光照。
- **版本：** `meridian_cluster` **0.3.11**；`meridian_cluster_beta` 仍为 0.2.7。
- **验证：** `theme colors: copper...`、`theme colors: Sport...`、`opening: Red line`、`opening: Night road`、`start: everything an everyday drive shows`、`check-es2017`、`check-node8`、`test-english`、`test-i18n` 通过。

## 0.3.10 Red line 逐帧校正与安全检查

- **转速格/数字同步**：恢复原型的一格一格 `fire(i)`（0.2 → 1.335s，间隔逐格缩短）；红色数字继续只随第 2、4、6… 格出现。修复红色数字按 57px 整块取样导致“数字 1 + 半个数字 2”：改为按像素判断所属数字后再取样。标准转速卡在 1.6s 前整层隐藏，避免它的 `u_grow` 数字提前半显。
- **卡片与黑场层级**：去掉 RED shader 里的整屏黑幕，改由现有 `veil` 层临时抬到地图之上、玻璃面板之下，卡片的左边框和底板按原型从下往上逐渐生长；地图网格不再透到右卡。面板 `grow`/`growL` 与红块共用 `u_red` 时钟（加 LEAD），颜色曲线改用原型 smoothstep；离场面板 `dim` 加 60ms lead，先完整变红再淡出。
- **运行中车辆的转速**：入场时把 `D.rpm` 复位为 0 并阻止实时转速提前接管；红块左→右加载、右→左淡出后，标准转速卡从 0 平滑加到实际转速，不再在 1.6s 直接跳到实际位置。
- **离场**：标准转速卡继续隐藏；红块、数字按原型逐格离开，第一格保留原型的停留效果。
- **Loss guard 检查**：切换开场重建主题的首个统计约 3.95 MB/s（三种开场一致）；稳定阶段 Red line 最高约 19.1 KB/s，日志无 refused / error / loss guard；`RED` shader 5,626 字符（Night road 5,112，0.2.4 重型开场约 9,300）；图层仍为 63 / 64，无新增 layer / 定时器。
- **版本：** `meridian_cluster` **0.3.10**；`meridian_cluster_beta` 仍为 0.2.7 实验组件。
- **验证**：`opening: Red line`、`start/stop: Red line goodbye`、`start: everything an everyday drive shows`、`start/stop: Start greets...`、`check-es2017`、`check-node8`、`test-english` 15、`test-i18n` 114 通过。

## 0.3.9 Red line 与 Night road 离场

- **新增 `Opening animation → Red line`（红线）**：`opening` 选项新增 `red`。转速条 14 格按原型 `STYLES.red.getIn` 的 `fire(i)` 时间逐格点亮，随后光带从右向左扫过（`X = 1480 → 40`），右/左面板按原型时刻生长，字标按 X 裁切后显现；离场按 `STYLES.red.bye` 让 14 格逐格熄灭、左右面板变红并收拢。实现为独立的 `RED` shader（`mode 1` 入场、`mode 2` 离场、`mode 0` 中性页字标），未新增 layer（仍为 63 / 64）。
  - **入场**：标准转速卡在红色转速块下方保持可见；红色块是这张未点亮卡片的“苏醒光”，淡出时普通转速条已经就位，不会再在动画结尾突然弹出。标准转速卡上的 1–7 数字按同一 `revFire` 时序点亮（`u_redline` 只在 Red line 入场时启用），与转速格同步。
  - **离场**：隐藏实时标准转速卡（白色格子、指针），只保留红色转速块与数字，避免实时转速与离场倒计时互相打架；大卡在 0–0.45s 从铜色变为红色并保持完整，0.82s 后转速块开始离开时，大卡才按原型 `dim`（对已离开转速块求和 `^1.25`）逐渐淡出。
- **Night road 离场衔接**：左右大面板保留到 2.08s 再淡出到停靠灯柱，随后尾灯按原型变为红色、向后退去；修正此前 `glass` 组在 0.56s 就被隐藏、看起来“所有卡片突然消失”的问题。灯柱/车道线数量、速度、间距不变。
- **Bench 主题开关**：bench 顶部新增「主题：关/开」开关，直接触发车机的 Start theme / Stop theme。关闭时点击播放开场，开启时点击播放离场；状态由 `theme: started/stopped` 日志同步，自动启动、门控和离场结束都会自动回到关。
- **Loss guard 检查**：切换开场动画会重建主题，第一次统计约有 3.95 MB/s 的瞬时峰值，One light / Night road / Red line 一致，不是 Red line 单独引入；动画稳定阶段 Red line 约 8.7–21.4 KB/s（One light 6.4–13.6、Night road 6.9–14.6），消息量没有增加，日志无 refused / error / loss guard。`RED` shader 5,895 字符，仅比 0.3.8 的 Night road（5,112）多约 783 字符，远低于 0.2.4 触发 loss guard 的重型开场（约 9,300 字符）；没有新增 layer 或定时器。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.9**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。
- **验证**：`opening: Red line`、`start/stop: Red line goodbye`、`start/stop`（Night road 面板保留/淡出检查）、Night road 入场、动画切换、`start: everything an everyday drive shows`、`test-english` 15、`check-es2017`、`check-node8` 通过。

## 0.3.8 Night road 灯柱与中性页 MERIDIAN

- **灯柱衔接：** Night road 最后一对移动灯柱不再按入场进度提前淡出，而是保持到停靠灯柱接管；停靠灯柱使用原型的 0.6 点亮值，顶部与面板上沿对齐，离场尾灯颜色也按原型统一。灯柱数量、车道线数量、移动速度和间距均未改变。
- **中性页 MERIDIAN：** Night road 与 One light 的中性页都改用开场动画结尾的同一张烘焙 54px 宽字标，字号、字距、位置和辉光一致；`Welcome! <名字>` 和音频页歌曲标题仍使用动态 `Q.title`。
- **右灯柱颜色自适应：** 左侧灯柱固定铜色；右侧灯柱跟随当前机油/冷却液温度，冷机为冰蓝，逐渐到银灰、铜色，过热为琥珀/红色；迎宾动画播放期间持续更新，不再使用旧颜色。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.8**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

## 0.3.7 左卡与默认值

- **移除 `Left card` 设置项**：左卡固定为三个状态，启动默认不显示；滚轮向上 `不显示 → 性能 → 胎压 → 不显示`，向下反向循环；性能与胎压不会同时显示。旧保存的 `left_cards` 值不再读取。
- **内容页按键保持不变**：滚轮上下不再操作集群内容页；滚轮按下仍切换 `Auto → Navigation → Audio → Auto`，菜单键返回 `Auto`，BC 键仍可切换内容页。
- **默认值：** `Rev limit while the oil is cold` 默认关闭，`Clock` 默认 24 小时制；两项都带一次性重置，旧保存的 `on` / `12h` 会升级为新默认值一次。
- **英文模式继续：** 0.3.6 的临时英文模式保持不变（语言设置隐藏、默认英文）。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.7**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

## 0.3.6 临时英文模式

- **临时方案：** 中文/日文字形问题原因未解决，本版把所有用户固定为英文：语言设置项隐藏（kit 与 HMI 都不显示），默认语言改为 `en`，旧的已保存语言会一次性重置为英文；app 和 kit 启动时都强制英文。
- **设置页英文审核：** 当前 kit 设置页共 26 行（Stop all、22 个可见设置、Welcome name、Settings history、QR log）。已检查英文模式下标签/值都能显示；`Settings history` 位于 `QR log` 正上方。
- **修复二维码上方设置项：** `Settings history`、`Stop all` 和 `QR log` 的 label/value 改为动态读取，不再固定为启动时的语言；此前从中文启动再切英文时，`Settings history` 会继续按中文绘制而变空白。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.6**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

## 0.3.5 回退 Renderer 优先级

- **回退 0.3.4 的 socket 优先级改动：** 0.3.4 让 Meridian 优先连接新版 Renderer（`/run/mgu-render/render.sock`），在目标车机上不可用；0.3.5 恢复为优先连接旧的 `/run/mgu-renderd/renderd.sock`，功能等同 0.3.3。
- **保留旧 GPU 渲染器：** `idrive7-apps` 的 `app.json` 依赖 `idrive7-renderd`，不要删除旧 GPU 渲染器；旧应用继续使用它。
- **中文/日文设置页**：本版不包含紧凑字体兜底；旧渲染器上的 CJK 图集问题暂不处理，后续单独修复。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.5**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

## 0.3.3 歌词与音频流修复

- **对照 CN-beta 补上曲目身份与歌词状态**：新增 `track.js`，同一曲目的歌词行、后到的标题/艺术家元数据不再被当成新曲目，不会反复展开音乐大卡；播放器明确清空当前歌词时立即清除旧行；多行歌词串不再拼成一行。
- **长文字滚动**：新增 `Scroll long text`（默认开）：歌名和歌词超宽时按 45 px/s 滚动显示；关闭时用 `…` 截断。此前滚动脚本已在 `han.js`，但设置项和把它接到音乐文字上的调用漏了。
- **封面恢复**：同一曲目的后到元数据不再重置封面；长时间中断后封面文件重新出现时继续找回，不会一直停在默认封面。
- **CarPlay 空流**：`Unknown` / `Unknown Artist` / `未知曲目` 等占位标题视为无音频流，不再显示未知曲目；暂停中的真实曲目仍算音频。
- **图层**：删除 Chassis 专用的 `gc` 层，当前为 **63 / 64**。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.3**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

## 0.3.2 修改

- **Left card 移除 Chassis 底盘页：** 左侧小卡现在只有 Performance 与 Tyres。设置选项为 Off / Performance / Tyres / Performance + Tyres / Performance + Tyres + Off（默认），滚轮仍循环所选的左卡；内容页由 BC 键或设置切换。
- **旧保存值迁移：** Chassis → Off，Performance + Chassis（`sport`）→ Performance，Performance + Chassis + Tyres（`all`）→ Performance + Tyres；默认 `all_off` 变为 Performance / Tyres / Off。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.2**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

## 0.3.1 修复

- 欢迎/离场灯期间不再隐藏原生挡位区：起步欢迎灯和手动 `Stop theme` 离场动画都不会再出现 GEAR 黑块；只在主题真正隐藏时交还原厂仪表。
- 设置页本地化补全：`Opening animation`、`One light`、`Night road` 以及 Left card、Live lyrics、Theme colors、Lower left distance、Speed limit sign 等 v0.2.9/v0.3.0 新设置项的中文/日文翻译均已补齐；同时补全中文构建/HMI 静态设置目录并重新烘焙所需字形。

## 0.3.0 新增

- **主题配色与 Sport 左右分色：** 新增 `Theme colors`：铜棕 / 跟随驾驶模式 / 固定 Sport 红 / 固定 ECO 冰蓝。默认铜棕；`Show the theme in` 仍默认“除 Sport 外的所有模式”。Sport 红模式下左侧小卡和左侧面板为蓝色，右侧面板、转向/车道卡和右侧卡片保持 Sport 红；固定铜棕/ECO 保持各自颜色。Night road 和欢迎灯保持原温度色。
- **实时歌词：** `Live lyrics`（默认关闭）显示播放器明确提供的歌词字段或歌曲第三行，复用艺术家行；不联网、无时间轴，文字保持约 18 秒以减少元数据短时中断造成的闪烁；无字段时显示艺术家。
- **左下里程：** `Lower left distance` 可选 `Odometer`（默认）/ `Since refueling` / `Current drive`；缺小计数据时显示 `--`；旧 `tank` 保存值迁移为 `Since refueling`。
- **限速牌形状：** `Speed limit sign` 可选 `Automatic`（默认）/ `Circle` / `Rectangle`；自动按牌面单位选择；三位数美国牌使用更宽牌面。
- **熄火立即结算：** 自动熄火后约 600 ms 直接显示行程总结（完整 10 秒），不再先播放离场灯；手动 `Stop theme` 仍播放离场灯。窄条结算与 I-001 黑块排查不在本版。
- **欢迎页与 Left card：** 欢迎/中性页的黄光在原生 GEAR 区域前自然淡出；Left card 在迎宾灯结束后、熄火/驻车/离车后继续显示；滚轮上下仍只循环 left card。ECO 字符串模式值可自动识别，数字 ECO 值仍取决于车辆 FES。
- **工程约束：** 0.3.0 发布时为 **64 / 64** 图层；移除 Chassis 专用 `gc` 层后，当前源码为 **63 / 64**。没有新增图层或 25 ms pump；配色和欢迎页修复复用现有图层/uniform，限速牌只扩展现有 `SIGN` shader 的 `u_wide`。

## 当前功能

- **中央内容页：** 地图优先；Auto 按「导航中的地图 > 音频 > 无导航地图 > 欢迎页」选择。支持 `Auto` / `Navigation` / `Audio` 手动页，BC 键短按循环；`Phone map` 可整项关闭。
- **欢迎与灯光：** 上车开场灯、`Welcome! <名字>` / 中性 `MERIDIAN` 两态、`Opening animation` 的 `One light` / `Night road`，以及手动 `Start theme` / `Stop theme`。
- **Left card 与滚轮：** 左侧 Performance / Tyres 小卡（Chassis 页已移除），`Left card` 设置选择卡组；滚轮上下循环左卡，内容页由 BC 键或设置切换；`Left card=Off` 时滚轮恢复切内容页。
- **安全与提示：** 低胎压大卡与右下角胎压状态、车门提示、来电与音乐卡、限速牌/下一限速、车门/音量/冷机油等按需出现。
- **语言与单位：** 运行时 `自动 / 简体中文 / 日本語 / English`；中文字形按需载入 `han.pack`，不增加图层或字体数。新装默认公制（km/h、km、°C、l/100 km），时钟默认 12 小时制。

## 常用入口

[安装到车机](#into-the-car) · [设置](#settings) · [仪表页说明](#what-its-page-tells-you) · [在电脑上运行 bench](#on-a-computer) · [发布流程](#making-a-release) · [完整发布说明](docs/RELEASE.md)

完整版本历史（0.2.9、0.2.8、0.2.7、0.2.2 等）已归档到 [docs/RELEASE.md](docs/RELEASE.md)。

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
4. **Install Meridian G22** (or update the existing Meridian; the app id is unchanged). The official 0.3.14 includes Night road, so the experimental Beta is no longer needed for the animation; it remains a separate 0.2.7 test component and can stay installed beside the official one. The Store brings Maps on cluster and the cluster renderer along if they are missing.
5. **Restart the head unit once, even if nothing asks for it**: Settings > Restart head unit in the Store. Connect the phone after that. Only then does CarPlay offer the map in the size of the theme. Before, it is small.
6. **Open Meridian G22 once.** Its page says what works and what is missing. The app id is the same as upstream Meridian, so settings should survive the update; a fresh install defaults to metric units, a 59 l tank and a 24-hour clock.

A fresh install defaults to the target car's metric units (km/h, km, °C, l/100 km); existing saved choices are kept apart from the one-time new defaults for the clock (24-hour) and the cold-engine rev limit (off). The `Phone map` setting is an on/off switch (default On); `Phone map = Off` disables the map window everywhere. With **Cluster content = Navigation**, the map is shown as soon as the phone map is available, even before a route starts; with Auto, a live route beats audio, and audio beats a map without a route. By default (`Show the theme in`: every mode except Sport) Sport mode shows BMW's own Sport instrument cluster instead of Meridian.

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
| Scroll long text | on (default), off |
| Speed in | km/h, mph |
| Distance in | kilometers, miles |
| Lower left distance | odometer (default), since refueling, current drive |
| Speed limit sign | automatic (default), circle, rectangle |
| Temperature in | Celsius, Fahrenheit |
| Fuel use in | l/100 km, mpg |
| Speed shown | as BMW shows it, true speed |
| Clock | 24-hour (default), 12-hour |
| Phone map | on, off |
| Turn card | on, off |
| Rev limit while the oil is cold | off (default), on |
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

`meridian_cluster_beta` is the experimental app, titled **Meridian G22 Beta**. It is based on 0.2.7 and adds the Night road opening animation. Official 0.3.14 now includes Night road as well; the Beta remains a separate 0.2.7 component for experiments. It has its own app id, settings and map layout, so it can be installed beside the official `meridian_cluster`; the Store shows both from the same source. The beta opens with Night road and its **Start with the car** setting defaults to off, so it does not compete with the official theme at boot. Stop the official theme before starting the beta, and use only one at a time.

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
