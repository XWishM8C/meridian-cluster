**Meridian G22 0.3.14 — 歌词元数据不再替换歌曲名和封面**

- **修复：** 部分 CarPlay 音乐软件把当前歌词放在 TITLE、作曲放在 ARTIST。此前 `Track` 只要标题和艺术家同时变化就判成新曲目，导致封面重新查找、音频卡片重开、歌名变成歌词开头。
- **处理：** 同一 `trackId` 或播放进度连续、且没有换 ID/时长变化时，标题+艺术家同时变化按动态文本处理；保留原歌曲名、艺术家和 `Track.key`，封面不重置，卡片不重开；新标题作为歌词行显示。第一轮 1.4 秒内到达的同类载荷也不会覆盖歌名。
- **验证：** Track 单测 17；`songs: a lyric title plus composer payload keeps the song, card and cover`；原有歌词、晚到标题、封面归属测试；`check-es2017`、`check-node8`、`test-english` 15、`test-i18n` 114 通过。
- **版本：** `meridian_cluster` **0.3.14**；Beta 仍 0.2.7。

**Meridian G22 0.3.13 — Red line 安全修复后重新开放**

- **Red line 重新开放：** `Opening animation` 恢复 One light / Red line / Night road 三项；之前保存的 `opening=red` 不再回退到 One light。
- **安全修复：** Red line 入场/离场不再在运行中切换标准转速卡图层可见性，也不再修改 `veil` 的 `z`；图层栈固定，标准转速卡用 `u_redline` shader 门控（入场 1.6s 前隐藏，离场发送 `-2` 强制透明）。地图遮挡改用主题创建时即存在的静态覆盖层，只动画其 `u_a`。
- **Shader：** 14 格转速/数字循环和扫光增加区域包围盒，跳过无关像素；保持 64 / 64 图层，不新增 group/value。
- **验证：** Red line 入场、Red line Start/Stop、Night road、主题配色、日常行车、Start/Stop 灯光、`check-es2017`、`test-english` 15、`test-i18n` 114 通过。
- **版本：** `meridian_cluster` **0.3.13**；Beta 仍 0.2.7。

**Meridian G22 0.3.12 — 撤回 Red line（实车 loss guard）**

- **背景：** 实车 0.3.11 开启 Red line 后，QR 日志出现 `welcome light sent` → `display service not available` → `lost the cluster renderer` → `paused by the cluster renderer`；面板记录 `display service went away 2098 ms after a change on panel`，触发 loss guard。0.3.9/0.3.10 的速率与 shader 字符数检查不足以证明实车安全。
- **处理：** 从 `Opening animation` 移除 Red line；保留 One light / Night road。`opening=red` 旧保存值通过 alias 回退到 One light，`main.js` 再做一次防御回退。Red line 代码暂时保留，但正式入口不会创建该 shader；后续需要单独做 GPU/渲染器验证。
- **版本：** `meridian_cluster` **0.3.12**；Beta 仍 0.2.7。
- **验证：** `opening: a saved Red line falls back to One light`、`opening: Night road`、`theme colors...`、`check-es2017`、`test-english` 15、`test-i18n` 113 通过。

**Meridian G22 0.3.11 — 驾驶模式配色渐变与欢迎页光晕**

- **配色渐变：** 驾驶模式信号保留 1.2s 稳定等待；提交后左面板、左卡、强调条、`dusk`、卡片玻璃统一做约 1.2s 调色板渐变，右侧面板与道路/导航继续各自的过渡，不再局部跳色。
- **欢迎页光晕：** 品牌模式底部光晕与字标底色改为跟随当前 `accent`（COMFORT 铜、ECO 蓝、SPORT 红）；开场/离场不受影响。
- **版本：** `meridian_cluster` **0.3.11**；Beta 仍 0.2.7。
- **验证：** 模式配色、Sport 左右配色、Red line/Night road 开场、日常行车、`test-english`、`test-i18n`、`check-es2017`、`check-node8` 通过。

**Meridian G22 0.3.10 — Red line 逐帧校正与安全检查**

- **转速格/数字同步：** 恢复原型逐格加载（0.2 → 1.335s，加速曲线）；数字继续只随第 2、4、6… 格出现。修复红色数字 57px 整块取样带出“半个数字 2”的问题，改为按像素归属数字后取样；标准转速卡在 1.6s 前整层隐藏，避免标准数字半显。
- **卡片与黑场：** 去掉 RED shader 的整屏黑幕，改用现有 `veil` 临时抬到地图之上、玻璃面板之下，卡片左边框/底板从下往上生长，地图不再透出；面板生长与红块共用 `u_red` 时钟，smoothstep 对齐原型；离场面板 `dim` 加 60ms lead。
- **运行中车辆：** 入场把 `D.rpm` 复位为 0 并延迟实时接管；红块加载并回退后，标准转速卡从 0 平滑加到实际转速，不再在 1.6s 生硬跳到实际位置。
- **离场：** 标准转速卡隐藏，红块与数字逐格离开，保留原型第一格停留。
- **安全检查：** 切换开场首帧约 3.95 MB/s（三种开场一致）；稳定阶段 Red line 最高约 19.1 KB/s；`RED` 5,626 字符（Night road 5,112，0.2.4 重型开场约 9,300）；无新增 layer/定时器，日志无 refused / error / loss guard。
- **版本：** `meridian_cluster` **0.3.10**；`meridian_cluster_beta` 仍为 0.2.7。
- **验证：** Red line 开场/离场、日常行车、Night road 离场、`test-english` 15、`test-i18n` 114、`check-es2017`、`check-node8` 通过。

**Meridian G22 0.3.9 — Red line 开场与 Night road 离场衔接**

- **Red line：** `Opening animation` 新增 `Red line`；14 格转速条按原型 `fire(i)` 逐格点亮，光带从右向左扫过，左右面板按原型时刻生长；标准转速卡保留在红色转速块下方，1–7 数字按同一 `revFire` 时序显示；离场时隐藏实时转速卡，左右大卡先变为红色，0.82s 后按原型 `dim`（已离开转速块求和 `^1.25`）淡出。
- **Night road 离场：** 左右大面板保留到 2.08s 再淡出到停靠灯柱，随后尾灯按原型变红、后退；修正此前 `glass` 在 0.56s 就被隐藏、所有卡片突然消失的问题。
- **Bench 主题开关：** bench 顶部新增主题 Start/Stop 开关，可直接测试开场与离场；状态由 `theme: started/stopped` 日志同步。
- **Loss guard 检查：** 切换开场重建主题的首个统计约 3.95 MB/s（三种开场一致）；稳定动画阶段 Red line 约 8.7–21.4 KB/s；无新增 layer / 定时器；`RED` 5,895 字符，低于 0.2.4 重型开场约 9,300 字符；无 refused / error / loss guard 日志。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.9**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

**Meridian G22 0.3.8 — Night road 灯柱与中性页 MERIDIAN**

- **Night road 灯柱：** 修复最后一对移动灯柱被提前淡出导致与侧边脱节；停靠灯柱使用 0.6 的点亮值、顶部与面板上沿对齐；离场尾灯颜色按原型统一。灯柱 6 对、车道线 18 条、移动速度与间距保持不变。
- **中性页 MERIDIAN：** Night road 和 One light 都改用开场结尾的烘焙 54px 宽字标，中性页隐藏原动态 `Q.title`；`Welcome! <名字>` 与音频页标题继续使用动态 `Q.title`。
- **右灯柱温度色：** 右侧灯柱跟随当前机油/冷却液温度（冷机冰蓝 → 银灰 → 铜色 → 琥珀/红），左侧固定铜色；迎宾期间持续同步 `u_c`。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.8**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

**Meridian G22 0.3.7 — 左卡循环与默认值**

- **左卡：** 移除 `Left card` 设置项；启动默认不显示；滚轮上下双向循环 `不显示 → 性能 → 胎压`；两张卡不会同屏；旧保存的 `left_cards` 值忽略。
- **内容页：** 滚轮上下不再切换集群内容页；滚轮按下仍切 `Auto → Navigation → Audio → Auto`，菜单键回 `Auto`。
- **默认值：** `cold` 默认关闭、`clock` 默认 24 小时制，均一次性重置旧保存值。
- **英文模式：** 0.3.6 的临时英文模式和设置页修复保持不变。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.7**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

**Meridian G22 0.3.6 — 临时英文模式与设置页英文审核**

- **临时固定英文：** 中文/日文字形问题尚未解决。本版隐藏语言设置项（kit 与 HMI 都不可见），默认语言改为英文，旧保存语言一次性重置；app 与 kit 启动时强制英文。
- **设置页英文审核：** kit 设置页 26 行（Stop all、22 个可见设置、Welcome name、Settings history、QR log）标签/值均可显示；`Settings history` 在 `QR log` 正上方。
- **二维码上方设置项：** `Settings history`、`Stop all`、`QR log` 的 label/value 改为动态读取，修复从中文启动后切英文时 `Settings history` 仍按中文绘制而空白的问题。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.6**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

**Meridian G22 0.3.5 — 回退 Renderer 优先级**

- **回退 0.3.4：** 0.3.4 优先连接新版 Renderer（`/run/mgu-render/render.sock`）的改动在目标车机上不可用；本版改回优先旧的 `/run/mgu-renderd/renderd.sock`，功能等同 0.3.3。
- **旧 GPU 渲染器：** 保留 `idrive7-renderd` 2.1.20，`idrive7-apps` 应用继续使用；旧版共享字形图集问题本版不处理，后续单独修复。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.5**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

**Meridian G22 0.3.3 — 歌词/长文字滚动、封面恢复与 CarPlay 空流修复**

- **歌词与曲目身份：** 对照 CN-beta 的 `track_tc.js` 补上独立曲目身份；同一曲目的歌词更新、后到的标题/艺术家元数据不会再被当成新歌，不会反复展开音乐大卡；播放器明确清空当前歌词时立即清除旧行；多行歌词串不再拼接。歌词仍只使用播放器通过 CarPlay 发来的当前行，不联网、不做 LRC 时间轴推算。
- **滚动长文字：** 新增 `Scroll long text`（默认开）；歌名/歌词超宽时按 45 px/s 在可视窗口内滚动，关闭时以 `…` 截断。此前 `han.js` 已经有滚动函数，但缺少设置项与音乐文字的接线。
- **封面恢复：** 同一曲目的后到元数据不重置封面；长时间中断/恢复后封面文件重新出现时继续找回，不再一直停在默认封面。
- **CarPlay 空流：** `Unknown` / `Unknown Artist` / `未知曲目` 等占位曲目视为无音频流；暂停中的真实曲目仍保留。
- **图层：** 删除 Chassis 专用的 `gc` 层，当前 **63 / 64** 图层。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.3**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

**Meridian G22 0.3.2 — Left card 移除 Chassis 底盘页**

- **Left card：** 移除 Chassis（底盘）页，左侧小卡仅保留 Performance 与 Tyres。设置选项为 Off / Performance / Tyres / Performance + Tyres / Performance + Tyres + Off（默认）；滚轮仍只循环所选左卡。
- **旧设置迁移：** Chassis → Off，Performance + Chassis → Performance，Performance + Chassis + Tyres → Performance + Tyres；默认 `all_off` 变为 Performance / Tyres / Off。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.2**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

**Meridian G22 0.3.1 — 原生挡位显示与设置页本地化修复**

- **欢迎/离场灯：** 修复欢迎灯和手动 `Stop theme` 离场灯期间原生挡位区被黑色遮挡的问题；灯光期间保持 BMW 原生 `SPORT / D` 显示，只在主题真正隐藏、交还原厂仪表时关闭 GEAR 区域。自动熄火的立即结算流程不变。
- **设置页本地化：** 补齐 `Opening animation`、`One light`、`Night road`，以及 Left card、Live lyrics、Theme colors、Lower left distance、Speed limit sign 等 v0.2.9/v0.3.0 新设置项的中文/日文翻译；同时补全中文构建/HMI 静态设置目录，并重新烘焙所需字形。
- **版本：** App id 仍为 `meridian_cluster`，版本 **0.3.1**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。

**Meridian G22 0.3.0 — 驾驶模式配色、实时歌词、里程与限速牌选项、熄火立即结算**

- **主题配色 / Sport 左右分色：** 新增 `Theme colors`：铜棕（默认）/ 跟随驾驶模式 / 固定 Sport 红 / 固定 ECO 冰蓝。`Show the theme in` 默认仍是“除 Sport 外的所有模式”。Sport 红模式下左侧小卡和左侧面板为蓝色，右侧面板、转向/车道卡和右侧卡片保持 Sport 红；固定铜棕/ECO 保持各自颜色。Night road 和欢迎灯保留原温度色。
- **实时歌词：** 新增 `Live lyrics`（默认关闭）；显示播放器明确发送的歌词字段或歌曲第三行，复用艺术家行。不联网、无时间轴；无字段时回落艺术家，文字保持约 18 秒以减少闪烁。
- **左下里程：** 新增 `Lower left distance`：总里程（默认）/ 本次加油 / 本次行驶；缺小计数据显示 `--`；旧 `tank` 保存值迁移为本次加油。
- **限速牌形状：** 新增 `Speed limit sign`：自动（默认）/ 圆 / 长方形；自动按当前牌面单位选择；三位数美国牌支持更宽牌面。
- **熄火立即结算：** 自动熄火后约 600 ms 直接显示行程总结，完整 10 秒，不再先播放离场灯；手动 `Stop theme` 仍播放当前离场灯；`Stop all`/错误停止仍立即停止。窄条结算与 I-001 黑块排查不在本版。
- **欢迎页与 Left card：** 欢迎/中性页的黄光在原生 GEAR 区域前自然淡出，底栏过渡与导航页一致；Left card 在熄火/驻车/离车后继续显示（仅开场/离场灯期间隐藏），滚轮上下仍只循环 left card。ECO 字符串模式值可自动识别；数字 ECO 值和手动标记暂不在本版。
- **兼容与验证：** 仍为 **64 / 64** 图层，无新增图层或 25 ms pump；完整 bench 179 / 179 通过。App id 仍为 `meridian_cluster`，版本 **0.3.0**；`meridian_cluster_beta` 仍为 0.2.7 实验组件，不随本版发布。Store 包继续以简体中文构建。

**新版本 0.2.9 — Left card、Night road、音量映射与启动/停止灯效**

- **Left card：** 新增 `Left card` 设置（默认 `all_off`，即 Performance / Chassis / Tyres + Off）；显示 performance、chassis、tyres 三种左侧小卡片，数据来自扭矩/增压、纵横向加速度、转向角、路面坡度和胎压，缺值显示 `--`。Left card 独立于内容页，在迎宾灯、熄火/离车期间隐藏。
- **右侧滚轮：** `Left card` 不为 Off 时，右侧滚轮优先循环 left card；内容页仍可用 BC 键或设置切换；把 `Left card` 设为 Off 可恢复滚轮切换内容。
- **音量映射：** 头机 0..57 档映射为 0..100 显示（`round(n * 100 / 57)`），大于 57 的异常值丢弃。
- **空页提示：** 驻车/熄火时手动 Navigation/Audio 空页恢复显示原因；Auto 保持干净；提示在迎宾灯结束后淡入。暂停媒体仍算音频。
- **底部 shade：** 欢迎/中性页在迎宾灯结束后显示整层 shade（四边），软化底栏；地图模式保持完整 shade，层数不增加。
- **Night road：** 恢复 `Opening animation` 设置，提供 `One light`（默认）和 `Night road`；Night road 使用独立 `NIGHT` shader，复用现有 lamp 层，包含迎宾与离场动画。
- **启动/停止：** 点击 `Start theme` 播放一次迎宾灯；修改 `Opening animation` 时立即预览新动画；点击 `Stop theme` 先播放对应的离场灯，结束后停止并隐藏，不显示结算/中性页。`Stop all`、panic 和错误停止仍立即停止；车辆熄火时的自动离场、总结和中性页流程不变。
- **Layer：** left-cards 的四组合并使 64 → 57，left card 新增 7 层回到 64 / 64；Night road 不新增 layer。
- **Beta：** `meridian_cluster_beta` 仍为 0.2.7 实验组件，不随 0.2.9 发布；Night road 已可在正式版中选择。
- **版本：** App id 仍是 `meridian_cluster`，版本 **0.2.9**；Store 包继续中文构建，原有设置保留。

**新版本 0.2.8 — 默认公制、Sport 显示原厂仪表、熄火收尾与导航页修复**

- **全新安装默认公制：** 四个单位默认 `km/h`、`km`、`°C`、`l/100 km`，选项公制在前；已有保存的单项/整体单位选择保持不变（旧版 `units` 键迁移显式保留原选择）。时钟仍默认 12 小时制，油箱 59 L。
- **Sport 模式默认让位原厂仪表：** `Show the theme in` 默认改为“除 Sport 外的所有模式”；进入 Sport 时隐藏 Meridian、显示 BMW 原厂 Sport 仪表，切回其他模式恢复且不重播开场灯；仍可在设置中改回所有模式/仅 Sport。
- **熄火/驻车修正：** 原地启动后熄火不再出现 `Welcome!`；熄火后地图/音乐仍可用则保留，无内容回落中性 `MERIDIAN` 页并清空等待提示；迎宾态在熄火驻车时强制关闭，重新点火不重播欢迎。行程总结仍只在有效行驶后显示，约从完全可见起停留 10 秒；离车灯收尾时总结/中性页在光下提前淡入，衔接不再硬切。
- **导航页回归修复：** `内容页=导航` 且无地图（手机未连接、地图未出或地图关闭）时只显示欢迎页与提示，不再叠加音频大页、封面背景或覆盖欢迎标题；Auto/Audio 行为不变。
- **本版不包含 Night road 动画：** 动画仍在独立 Beta（`meridian_cluster_beta` 0.2.7）验证中，正式版本次只发布上述改动。
- **版本：** App id 仍是 `meridian_cluster`，版本 **0.2.8**；Store 包继续中文构建，原有设置保留。

**新版本 0.2.7 — 手机地图开/关；内容页优先级；欢迎页迎宾/中性两态**

- **手机地图改为开 / 关：** 删除“导航时显示”第三档，默认仍为开；旧版本保存的 `map: "nav"` 一律按开处理。`map=off` 时任何页面都不申请地图窗口；自动和导航在等待地图时保持地图窗口，音频页释放地图窗口（自动模式下有正在导航的路线时继续等待地图，以便恢复导航地图）。
- **Auto / Navigation / Audio 内容页：** Auto 依次选择「导航中的地图 > 音频 > 未导航地图 > 欢迎页」；暂停的曲目、电台、来电都算音频。Navigation 只显示地图或欢迎页，不再用音频顶替；没有手机时提示“等待手机连接”，地图关闭时提示“手机地图已在设置中关闭”。Audio 只显示音频/来电或欢迎页，不依赖手机连接；没有音频时提示“请在车机或手机上播放音乐”。
- **欢迎页两态：** 新上车后的欢迎页先显示 `Welcome! <名字>`；若 10 秒内没有出现内容且车辆未起步，保持迎宾态；出现内容、车辆起步或满 10 秒后，本次上车后续回到欢迎页一律显示 `MERIDIAN`。下一次真实上车重新进入迎宾态。开门/警告造成的 KOMBI 锁屏不会重置欢迎页状态或重新开始欢迎语。副标题固定为 `Enjoy the Great Journey`；完整开场后仍停留 1.5 秒。
- **不新增渲染负载：** 复用现有 `Q.title` / `Q.sub` 和欢迎页/wordmark 路径，不新增图层、fragment shader 或 25 ms pump；欢迎标题的 `layout` / `fit` 结果按文本缓存，halo 只在标题文本变化时重算上传。
- **本版不包含 night road 原型与开场动画实验：** v0.2.5 起已移除开场动画选项；这次只发布非动画改动，night road 仍在独立原型中验证。
- **版本：** App id 仍是 `meridian_cluster`，版本 **0.2.7**；Store 包继续中文构建，原有设置保留。

**新版本 0.2.6 — 默认持续显示欢迎页；自动内容优先级与导航页地图**

- **去掉原车透出窗口：** 删除 `nativeCenter`、原车窗口和 `u_native`/`u_reveal` 的透明开洞。没有投屏、音乐或来电时，仪表不再露出 BMW 原生区域，而是持续显示 Meridian 欢迎页；从内容页退出也回到欢迎页。欢迎页文案第二行改为 `Enjoy the Great Journey`。
- **自动（Auto）优先级：** 正在导航且地图可用 → 地图；否则有音频/来电 → 音频；否则“手机地图=开”的未导航地图 → 地图；都没有 → 欢迎页。
- **导航（Navigation）页：** 地图可用时显示地图，无论是否已开始导航；“手机地图=导航时显示”的限制在导航页被覆盖，“手机地图=关”仍然优先。音频（Audio）页仍只显示音频。
- **本版不包含车型图片和 M 标：** 先保持纯欢迎页，后续再评估。
- **版本：** App id 仍是 `meridian_cluster`，版本 **0.2.6**；Store 包继续中文构建，原有设置保留。

**Meridian G22** — a gauge cluster theme calibrated for the **BMW G22 420i Coupé (iDrive 7)**, forked from [Drake1804's Meridian](https://github.com/Drake1804/meridian-cluster) for the X5 (G05). The phone's map gets most of the screen, speed and revs sit on two glass panels, with range and fuel use under the speed, and oil and water temperature under the revs. Outside temperature and mileage stand on the line at the bottom. The song, the next turn and calls come and go around them.

![Meridian with a route](https://raw.githubusercontent.com/XWishM8C/meridian-cluster/main/docs/meridian.jpg)

This fork is calibrated for one car, a G22 420i with the B48 2.0 litre four (184 PS / 135 kW) and iDrive 7. Every version also goes through the upstream test bench, on the Node version the car has.

**0.2.5 — v0.2.4 的安全重发：去掉过重开场 shader，修复原车窗口**

- **背景：** 0.2.4 因新增的 `LIGHT` 开场 shader 对 KOMBI 过重，触发 cluster-render 的 loss guard：仪表/HUD 掉线、故障音，严重时需要重启车辆。0.2.4 已撤回。
- **保留 0.2.4 的其它修改：** 欢迎页/署名、导航/音频/自动内容模式、BC 键、方向盘滚轮设置、原车窗口、封面归属修复、字库修复等。
- **去掉：** `Red line`、`Night road` 两套开场动画和 `Opening animation` 设置；只保留 `One light`。`LIGHT` shader 从约 9,300 字符缩回约 3,500 字符（与 0.2.3 的 3,357 大致相当），不再包含内联的 29 个 `lane` 和 13 个 `post` 调用。
- **修复原车窗口：** 底部的 `ground` 黑色层也开出同一个原车窗口，透明窗口才能真正露出原车仪表/驾驶辅助显示区（此前只有 `veil` 开洞，仍被 `ground` 盖住）。
- **版本：** App id 仍是 `meridian_cluster`，版本 **0.2.5**；Store 包继续中文构建，原有设置保留。

**0.2.4（已撤回）— BC 切主画面、欢迎页与原车车模窗口**

- **BC 短按切主画面：** 每次短按松手按「自动 → 导航 → 音频 → 自动」循环，切换的是两侧仪表之间的导航投屏或大音乐页，不是悬浮卡片。长按交还原车，Meridian 不再接管。旧设置里的「行程」「欢迎」会回到自动。
- **欢迎页：** 开场收尾时 `MERIDIAN` 淡出，整句 `Welcome! Alizero` 在原位以同样的宽体字淡入，第二行是 `Enjoy a great journey`。完整开场后停留 1.5 秒，再进入可用内容。中控可改「启动页文字」，默认 `Alizero`。
- **无内容时透出原车：** 没有投屏、音乐或来电时，中央以 `(660, 210)`、`600 × 300` 的窗口透出 BMW 原生仪表，范围比原车车模略大。窗口不启动 BMW 地图或车模，只露出原车当时正在绘制的内容。欢迎页、原车窗口和熄火结算都不是 BC 档位。
- **版本：** App id 仍是 `meridian_cluster`，版本 **0.2.4**，Store 包继续中文构建，原有设置保留。

**0.2.3 发布记录 — BC 键/方向盘滚轮内容切换、行程页与场景预保留**

- **新增“仪表盘内容”设置：** `自动 / 导航 / 音频 / 行程`，默认自动，保存并跨重启保留。BC 键短按（≤1.2 s）切下一内容，长按（≥1.5 s）回自动；仪表顶部短暂显示 `Content: <模式>`（中文“内容：…”、日文“表示内容：…”）。
- **导航卡 / 音频卡：** “导航”显示转向卡与车道条、压掉自动弹出的大音频卡，地图与底部音频条保留；“音频”让歌曲/来电卡常驻并压掉转向卡/车道条；“行程”复用现有熄火总结画面显示本程距离、驾驶时间、平均油耗，暂时隐藏地图、音乐和转向卡。没有对应内容或来电/BMW 消息/警告出现时按优先级回落到自动或让安全/通信内容优先。
- **方向盘滚轮：** 新设置 `方向盘滚轮` 默认“切换内容”。Meridian 显示在仪表盘时通过 wheel gate 接管菜单键和右侧滚轮：滚轮上下切页、按下切下一页、菜单键回自动；此时原厂媒体/电话列表不弹出（切歌、音量、语音、电话键不受影响）。设为“原车列表”则交还滚轮，内容只由 BC 键/设置切换。需要 `mgu-renderd 2.1.20` + `mgu-inputgate 1.3.0`；gate 不可用时 `hold()` 不生效、BC 仍可用，日志会记录 `wheel: gate ...`。让原厂列表在交还滚轮时保持打开，可在 cluster-render 的 local conf 设置 `panel_yield_slots = 0x202`。
- **车门接管：** iDrive 7 的开门/警告是 KOMBI slot lock，应用无法覆盖，原厂仪表仍会在锁定期显示。本版给主题场景加了 `preload`，主题暂时隐藏时保留已取回的画面，锁解锁后可立即恢复，设计上缩短恢复时间（需实车确认）；这不能阻止原厂接管。
- **其他内容：** 本次已落地“行程”页；胎压页、续航/油耗摘要、保养信息、导航 ETA/无转向摘要都具备数据或可扩展，但 64 层已满，后续需要合并/复用层。温度、限速、巡航已常显，BMW 消息/来电应保持覆盖层，不建议做成手动页。
- **实现来源：** BC 状态机与 wheel gate 移植自 `robertnisipeanu/idrive7-apps`（PR #365 `bc_widget.js`、`kit/runtime/wheel.js`，GPL-3.0-or-later）；版本 **0.2.3**，Store 包继续中文构建，原有设置保留。

**新版本 0.2.2 — 运行时语言与中文/日文动态字形**

- **新增“仪表盘语言”设置：** `自动 / 简体中文 / 日本語 / English`，在设置里随时切换，无需重装。`自动` 跟随安装包语言：Store 发布包是简体中文，源码与测试台保持英文。
- **切换范围：** 中央页面、设置面板与选项、启动/停止按钮、启动耗时、地图状态，以及仪表的 `OFF / READY`、日期、等待提示、来电/音乐占位、行程与转向单位、低胎压、车门/后备箱/引擎盖提示；kit 的“全部停止”、设置历史、安全模式、二维码日志等自带页面也跟随切换。
- **任意中文、日文动态文本：** 歌曲名、歌手、来电人、道路名等不再受固定字库限制。仪表使用现有 5 个字体，在图集尾部按需写入 Noto Sans SC 分页字形（`han.pack`：20,976 个汉字 + 平假名/片假名/半角片假名/标点/全角字符，共 21,405 个 glyph）；不增加图层或仪表字体数量。中央页面新增日文字形表，含假名的文本自动使用它，汉字文本继续使用补齐的中文字形表。
- **版本与 Store：** 仍为 App id `meridian_cluster`、版本 **0.2.2**；由 `--language zh-CN` 构建，Store 标题保持 **Meridian G22**，描述为中文；已有 0.2.x 设置保留，可原地更新。
- **构建：** `node tools/release.js --out release/out` 默认构建中文发布包（Windows 下设置 `PYTHON=python`）；英文对照仍可用 `MERIDIAN_LANGUAGE=en` 构建。源码与 bench 默认英文，英文回归不改。
- **说明：** 本版解决的是“显示”语言与动态字形，不会自行联网获取歌词；若手机播放器把歌词写进 CarPlay 的标题或其他文本字段，仪表仍会按现有媒体逻辑显示对应文字。
- **保留 0.2.1 的动画修复与 G22 标定：** 卡片/迎宾灯 25 ms 服务驱动、6000 转红线、59 L 油箱等均保持不变。

**New in 0.2.1 — the animation path on the real car**

The dependency sources showed the likely cause of the song-card and welcome/goodbye-light problems: on iDrive 7, cluster-render can miss or only step a layer animation that is started before the layer is on screen. Another cluster theme (`ker_cluster`) measured the same thing and kept its layer animations away from its mode change, driving the uniform every 25–33 ms instead. In Meridian, both the opening card motion and the light were sent as renderer animations before their layers were shown; the opening was missed and only the closing animation, at the end of the 6 s card window, became visible.

- **The song card is now moved by the app every 25 ms** — position and scale of its parts, and the glass's brightness and rise — and its layers are shown first. Opening and closing no longer depend on the cluster's animation clock. The 6 s open window is unchanged.
- **The welcome and goodbye light is now sent as four uniforms every 25 ms**, after the light group is visible, using the same `light.js` curves. No renderer uniform animation is used for it any more.
- **Everything else is unchanged:** rpm, grow, dials and every other value animation, the show/hide rules, the map, the notice cards and the door behaviour. The light's timing (`4200 ms` in, `3460 ms` out) is the same.
- **Bench:** the light checks now verify that all four uniforms are present and move over the light's duration, and that the light keeps BMW's screen and timing. Cards, notices, doors, calls and summaries pass. The bench still cannot reproduce the real cluster's upload timing, so a real-car run of 0.2.1 is the confirmation.
- **A note on the GPU renderer:** it is not part of the instrument path. `idrive7-renderd` 2.1.20 draws the centre-screen app page; the instrument theme uses `cluster-render` only. Removing it or downgrading cluster-render is not the next thing to try for this issue.
- **Version 0.2.1**, same app id `meridian_cluster`, same G22 calibration and the "On while navigating" map option. The 0.2.0 diagnostic log lines are kept for the next real-car log.

**New in 0.2.0 — G22 420i edition**

- **G22 420i calibration.** The red zone starts at the owner-confirmed **6,000 rpm** (gauge still ends at 7,000; the 6 and 7 labels and the front edge are red); the **fuel tank defaults to 59 litres**; the cold-oil rev ceiling now rises from 3,500 rpm at 20 °C to the 6,000 rpm redline at 80 °C. The calibration lives in `apps/meridian_cluster/vehicle.js`.
- **The rest of the car data.** B48 2.0 l turbo four, 1,998 cm³, 184 PS / 135 kW at 5,000–6,500 rpm, 300 Nm at 1,350–4,000 rpm, 8-speed Steptronic, 0–100 km/h 7.5 s, top speed 240 km/h, 59 l tank, 5.25 l engine oil, 225/50 R17 98Y XL tyres. Official values are from BMW's 420i Coupé technical data (03/2021); the cold-rev curve and oil/coolant warning bands are engineering calibrations, not BMW specs.
- **Dependencies checked against the target car.** Screenshots show cluster renderer **0.11.0** (Meridian requires ≥ 0.10.0) and Maps on cluster app **0.11.3** (which requires `waze-on-cluster` ≥ 0.19.0; Meridian requires ≥ 0.18.0). No version mismatch was found. The installed GPU renderer **2.1.20** is an extra third-party component, not a Meridian dependency.
- **Phone map setting.** The G22-requested “On while navigating: music until a route starts” option is included; the default remains “On”.
- **Diagnostic logs for the real-car animation issue.** 0.2.0 logs `theme: show welcome|quick|boot`, `theme: welcome/goodbye light sent|ended`, `theme: card open/close requested` and `theme: card morph ...`. On the target car, the card's opening animation and the welcome/goodbye light still need follow-up; the bench passes, and the app log has no renderer refusal. These lines will show whether the app sends the changes and the real display fails to draw them. See the README's “Known on the target car”.
- **Same app id, same settings.** The package remains `meridian_cluster`, so the Store updates the existing Meridian in place; existing settings should survive. If the car starts a fresh install in US units, set the four units and the clock once. Title is now **Meridian G22**; version **0.2.0**.

The upstream history follows; the X5 notes below are kept for reference.

**New in 0.1.15**

- **Fixed: Meridian could stay away until the car rolled.** A parked car says its speed only when that changes. If the first reading failed at the start, BMW's gauges stayed until you drove off. Now Meridian asks again until it has a speed.
- **What a start waited for.** Meridian's page on the central display has a new line, "Last start": how long it took from switching the car on until Meridian was on the cluster, and what the time went to.

**New in 0.1.14**

- **Fixed: the welcome and the goodbye could not be seen in the car.** While a door is open, the cluster takes its screen back for about eight seconds and shows BMW's gauges. No app can draw there then, and both lights played in just those seconds. Now the welcome waits until the doors are shut. If somebody else gets in during it, it starts again.
- **The goodbye comes when you switch the car off**, before you open the door. After it you see the drive in numbers, and Meridian stays until you get out, as before.
- **The welcome plays on when you start the engine**, as long as the car stays in P. It is over at once when you put it in gear or BMW has something new to say.

**New in 0.1.13**

- **A tire that loses air.** A card shows the car from above with all four pressures, how much is missing and what it should be. After seven seconds a small car with the pressure stays on the bottom line. It turns amber from 0.2 bar (3 psi) too little, and red once a fifth is missing.
- **An open door, tailgate or hood.** Parked, a small car on the bottom line shows which one. If you drive like that, a card says it for six seconds, and the small car pulses until it is shut.
- **The volume**, while you turn it: a speaker and a number under the song, and the song's line shows how loud it is.
- **Lanes, and the turn after the next one.** Close to a turn, a strip under the turn card shows the lanes, the right ones in white. If another turn follows right after, a small arrow says so. Both come from the phone, where its maps have them.
- **The next speed limit**, small under the one that counts now, if the car sends it.
- **Minutes until the engine is warm**, beside the snowflake in the rev counter. The number comes after about two minutes of driving, once Meridian has seen how fast the oil warms up.
- **The drive in numbers.** Switch the car off, and for ten seconds you see how far you went and how long it took. Fuel use is there too when it can be told for this drive alone, which mostly means that BMW's trip computer was reset at its start.

**New in 0.1.12**

- **A welcome and a goodbye.** When you get in, a line of light rises in the dark and parts, and its two halves become the edges of the panels. Then the revs sweep, the numbers come, and last the map. It takes about four seconds. Start the engine earlier and it is over at once. When you leave the car, the edges close over the map and sink into a last spark.
- **Meridian comes up when you get in.** Until now BMW's gauges stayed until the ignition was on. Now Meridian takes over about two seconds after you get in, with OFF in the rev counter, and stays through the start. When the car counts as occupied is up to BMW. If you chose certain drive modes for Meridian, it only comes in those.

**New in 0.1.11**

- **Fixed: covers go to their own song.** After a station or song without a cover, the next one could be left without its own. A quick skip could keep the last song's cover, and a station could show the phone's.

**New in 0.1.10**

- **The car's mileage**, next to the outside temperature, in the unit you chose for distances. The car sends whole kilometers, so in miles it can be one off from BMW's own number.
- **Fewer words.** "Range", "Average" and "Outside" are gone: the icons and the units say it.

**New in 0.1.9**

- **Meridian stays when you switch the car off.** Until now BMW's gauges came back at once. Now the map, the music and all numbers stay, with OFF in the rev counter, until you have left the car or the cluster goes dark. When the car counts as left is up to BMW: when you lock it, after some minutes, or as soon as a front door opens, if "Turn off vehicle after opening door" is on in the car's settings.

**New in 0.1.8**

- **The song's cover fills the background** while there is no map: blurred, dimmed, and fading out like the map. From one song to the next the covers blend. A song or station without a cover keeps the black background, and so does a call.
- **Fixed:** after many songs the cover could be the one of an earlier song, or be missing.

**New in 0.1.7**

- **The size of the fuel tank is a setting.** It starts at 83 liters, the tank of the X5 xDrive40i. In a car with another tank, the line under the range was wrong until now.
- **Fixed:** right after the start, the app's page could say for a moment that Maps on cluster is not running.
- **Meridian has a license now:** GPL-3.0-or-later.

**New in 0.1.6**

- **A new app icon.** It is the same mark, larger and with smooth edges.

**New in 0.1.5**

- **The map fades out on every side.** At the top it follows the curve of the cluster's frame, which used to cut it off hard in both corners. The sides and the bottom run out more softly, so no edge of the map shows.

**New in 0.1.4**

- **Fuel use next to the range.** It is the average of the car's trip computer, in mpg or l/100 km.
- **Cruise control's set speed moved up**, to the right of the speed. It used to be where the fuel use is now.

**New in 0.1.3**

- **The phone's map is no longer stretched.** The theme asks the phone for a map in its own size, and CarPlay offers that only after a restart of the head unit (step 5). Until then the small map is shown as large as it is, and the app's page says what to do.
- **Units one by one.** Speed, distance, temperature and fuel use each have a setting of their own. The way to a turn follows the one for distance.
- **Fixed:** the map could go away while the car stood still.

## Install

The car has to be online. You don't need a GitHub account.

1. **Stop any other cluster theme**, in its own app, and turn off its start with the car. Meridian stays off the screen as long as another theme is on it.
2. In the car's settings, set **Instrument cluster > Central display area** to **Map view**.
3. In the Store, open **Sources > Add source**, type `XWishM8C/meridian-cluster` and pick **Releases**.
4. Install **Meridian G22** (or update the existing Meridian; the app id is unchanged). The Store brings Maps on cluster and the cluster renderer along if they are missing.
5. **Restart the head unit once, even if nothing asks for it**: **Settings > Restart head unit** in the Store. Connect the phone after that. Only then does CarPlay offer the map in the size of the theme.
6. Open Meridian G22 once. Its page says what works and what is missing.

**Stop theme** on that page plays the selected goodbye light, then gives you BMW's gauges back; the Store removes the app.

The [README](https://github.com/XWishM8C/meridian-cluster#readme) explains the page, the settings and what to do when something goes wrong. For another car than the G22 420i, read [Another car](https://github.com/XWishM8C/meridian-cluster#another-car) first. Problems go to [Issues](https://github.com/XWishM8C/meridian-cluster/issues).

## Source

This repository is the G22 fork's source, under GPL-3.0-or-later. The package holds no BMW code: the head unit adds BMW's part itself. Parts made by others are named in the [NOTICE](https://github.com/XWishM8C/meridian-cluster/blob/main/apps/meridian_cluster/NOTICE).
