# v0.3.0 修改计划

状态：**已合入 main 并推送；v0.3.0 已通过 Release 工作流发布；Beta 保持 0.2.7**

基线：`main` `54be226`（正式版 `meridian_cluster` 0.2.9；v0.2.9 已发布），合入提交 `2553c2e`  
工作分支：`feature/v0.3.0`，独立工作树 `C:\mgu\meridian-v030`  
借鉴来源：`C:\mgu\Meridian-CN-beta-0.2.14-Source`（`meridian_tc`，基于 upstream 0.1.15）  
分析依据：`C:\mgu\Meridian-v0.3.0-CN-beta-0.2.14-借鉴分析.md`

用户确认后已合入 main、完成本地发布验证并推送；Release 工作流 `52552558221` 已发布正式版 `meridian_cluster` 0.3.0（仅正式组件；Beta 保持 0.2.7）。首次 Release 运行 `52552217769` 因 CI 的 kit 字体覆盖检查失败而跳过发布；补齐新描述所需字形后，push CI 全通过，第二次 Release 成功。

后续 0.3.1 补丁（提交 `928e491` + `6f5cb2b`）：欢迎/离场灯期间保持原生 GEAR 挡位显示，修复手动 Stop theme 的黑块；补全 `Opening animation` 与 v0.2.9/v0.3.0 新设置项的中文/日文及中文构建目录翻译。Release 运行 `52567582711` 已发布正式版 **0.3.1**（`meridian_cluster@0.3.1.tgz`）；Beta 仍保持 `0.2.7`。

再后续 0.3.2（提交 `f727e70`）：Left card 移除 Chassis 底盘页，仅保留 Performance / Tyres；旧 `chassis`/`sport`/`all` 保存值分别迁移为 Off / Performance / Performance + Tyres。Release 运行 `52573235650` 已发布正式版 **0.3.2**（`meridian_cluster@0.3.2.tgz`）；Beta 仍保持 `0.2.7`。

0.3.3 歌词与音频流修复（提交 `55b5606` + `092e07b`）：对照 CN-beta 补 `track.js` 曲目身份、`Scroll long text` 长文字滚动、CarPlay metadata 数字 key 解析；歌词/后到元数据不再重开音乐大卡；封面长时间中断后可恢复；`Unknown`/`未知曲目` 占位标题按无音频流处理；删除 Chassis 专用 `gc` 层，63/64。完整 bench 186/186 通过；Release 运行 `52586483997` 已发布正式版 **0.3.3**（`meridian_cluster@0.3.3.tgz`）；Beta 仍保持 `0.2.7`。

0.3.4 Renderer 与设置修复（提交 `0a3b48f`）：中文/日文设置页空白的根因是旧 GPU 渲染器 `idrive7-renderd` 2.1.20 的共享字形图集容纳不下 0.3.0 后增大的 `cjk`/`ja` 字体（各 1024×1068，3 个 page）；英文小图集与独立 `han.pack` 的仪表不受影响。Meridian 改为优先连接新版 Renderer 0.8.9 的 `/run/mgu-render/render.sock`，旧 socket 仅作回退；旧 `idrive7-renderd` 保留给依赖它的 `idrive7-apps` 应用。同时 `Stop all` / `Settings history` 的 label 改为动态读取，运行时切语言即时更新。Release 运行 `52664702478` 已发布正式版 **0.3.4**（`meridian_cluster@0.3.4.tgz`）；Beta 仍保持 `0.2.7`。

0.3.5 Renderer 优先级回退（提交 `6abe184` + `3115bc6`）：0.3.4 的新版 Renderer 优先 socket 在目标车机上不可用。已回退 0.3.4 全部改动（包括 socket 顺序与运行时标签），恢复为旧 `/run/mgu-renderd/renderd.sock` 优先、功能等同 0.3.3；旧 GPU 渲染器继续保留给 `idrive7-apps`。Release 运行 `52671597543` 已发布正式版 **0.3.5**（`meridian_cluster@0.3.5.tgz`）；Beta 仍保持 `0.2.7`。

0.3.6 临时英文模式（提交 `c00f608`）：中文/日文字形问题尚未定位解决（外部开发者版本也出现，怀疑车机 GPU 字体路径）。临时隐藏语言设置项（kit/HMI 都不显示），默认语言改为 `en` 并一次性重置旧保存值，app 与 kit 强制英文；同时 `Stop all` / `Settings history` / `QR log` 的 label/value 改为动态读取，修复从中文启动再切英文后二维码上方 `Settings history` 仍按中文绘制而空白的问题。英文设置页审核通过：26 行（Stop all、22 个可见设置、Welcome name、Settings history、QR log）；新增 `tools/test-english.js` 12 checks。Release 运行 `52674034567` 已发布 **0.3.6**；Beta 仍 `0.2.7`。

0.3.7 左卡与默认值（提交 `195952d`）：移除 `left_cards` 设置项；左卡固定为不显示 / 性能 / 胎压，启动不显示，滚轮上下双向循环，两张卡不叠加，旧保存值忽略。集群内容页仍由滚轮按下向前切、菜单键回 Auto、BC 切换，滚轮上下不操作内容页。`cold` 默认关闭、`clock` 默认 24 小时制，并一次性重置旧保存值。英文模式保持。Release 运行 `52685491365` 已发布 **0.3.7**（`meridian_cluster@0.3.7.tgz`）；Beta 仍 `0.2.7`。验证：左卡/cold/clock/内容滚轮相关 9 项、test-english 15、test-input 67、CI 通过；完整 bench 重跑遇到 Windows 临时文件 rename EPERM 中断，不是应用断言失败。

0.3.8 Night road 灯柱与中性页 MERIDIAN（提交 `d8b39f3`）：Night road 最后一对移动灯柱不再按进度提前淡出，停靠灯柱点亮值 0.6、顶部 142q 对齐面板上沿，离场尾灯颜色统一；灯柱 6 对、车道线 18 条、速度/间距不变。中性页 MERIDIAN 在 Night road 和 One light 下都改用烘焙 54px word 字标（`Q.title` 隐藏）；`Q.title` 仍用于 Welcome! 名字和音频标题，layer 仍为 63/64。右灯柱 `u_c` 在 apply 前按当前发动机温度解析并持续同步：冷机冰蓝、暖机铜色。bench/eyes 识别烘焙字标为 big.title MERIDIAN。验证：定向测试通过，并行 bench 因本机 EPERM/时序抖动未完整通过（失败项单独复跑通过）；CI 与 Release 通过。Release 运行 `52713283312` 已发布 **0.3.8**（`meridian_cluster@0.3.8.tgz`）；Beta 仍 `0.2.7`。

0.3.9 Red line 与 Night road 离场（提交 `1dc2350`、`367723c`）：新增 Red line 开场/离场（独立 RED shader，1–7 数字与 14 格共用 `revFire`，离场隐藏实时转速卡、大卡先变红再按原型 `dim` 淡出）；Night road 离场大卡保留到 2.08s；bench 新增主题开关，修正 24 小时制测试。Loss guard 检查：切换主题首帧约 3.95 MB/s（三种开场一致），稳定动画 Red line 约 8.7–21.4 KB/s，无新增 layer/定时器，RED 5,895 字符（0.2.4 重型开场约 9,300），无 refused/error/loss guard。验证：定向 Red/Night/start 测试、check-es2017/node8、test-english 15、test-i18n 114、CI 通过；本地 test-release 因 Windows 无 gcc 未完成，GitHub CI 通过。Release 运行 `52763906416` 已发布 **0.3.9**（`meridian_cluster@0.3.9.tgz`）；Beta 仍 `0.2.7`。

0.3.10 Red line 逐帧校正与安全检查：修复红色数字 atlas 按 57px 整块取样带出半个数字 2（改为按像素归属数字再取样）；恢复原型逐格 `fire(i)` 加速加载；标准转速卡 1.6s 前整层隐藏，避免 u_grow 数字半显；去掉 RED shader 整屏黑幕，改用现有 veil 抬高盖住地图、面板在其上生长，修复地图网格透出；面板 grow 与红块共时钟（LEAD）、smoothstep 曲线与离场 dim 的 60ms lead 对齐原型。修复运行中车辆 Red line 实际转速生硬出现：入场复位 D.rpm/sweepTill，红块加载/回退后从 0 平滑加到实际 rpm（实测 0→3.20）。验证：Red line/Night road/日常行车定向测试、check-es2017/node8、test-english 15、test-i18n 114；Red line 稳定速率最高约 19.1 KB/s、首帧约 3.95 MB/s（三种一致），RED 5,626 字符，无新增 layer/定时器，无 refused/error/loss guard。版本 **0.3.10**（提交 `2711d0a`）；Release 运行 `52785911014` 已发布 `meridian_cluster@0.3.10.tgz`；Beta 仍 0.2.7。

0.3.11 驾驶模式配色渐变与欢迎页光晕（提交 `b15914b`）：保留 feed 1.2s 模式稳定等待；提交后左面板/左卡/强调条/dusk/卡片玻璃统一 1.2s 调色板渐变，右侧 engine 与道路/导航继续各自过渡；欢迎页品牌模式底部光晕/字标底色由硬编码 COPPER 改为跟随 accent（u_brand 控制，COMFORT 铜、ECO 蓝、SPORT 红，开场/离场不变）。验证：模式配色、Sport 左右配色、Red line/Night road 开场、日常行车、check-es2017/node8、test-english 15、test-i18n 114 通过；CI 通过。Release 运行 `52792067618` 已发布 **0.3.11**（`meridian_cluster@0.3.11.tgz`）；Beta 仍 0.2.7。

0.3.12 撤回 Red line（实车 loss guard）：实车 0.3.11 QR 日志显示 welcome light sent 后 display service unavailable → lost cluster renderer → HMI popup → paused，loss guard 记录 display service went away after a change on panel；0.3.9/0.3.10 的速率与 shader 字符数检查不能证明实车安全。正式入口移除 Red line，保留 One light / Night road；旧 opening=red 通过 alias 回退 One light，main 再做防御回退；Red 代码暂时保留但不创建。验证：fallback、Night road、主题配色、check-es2017、test-english 15、test-i18n 113 通过。版本 **0.3.12**（提交 `204aebd`）；Release 运行 `52876107359` 已发布 `meridian_cluster@0.3.12.tgz`；Beta 仍 0.2.7。

0.3.13 Red line 安全修复后重新开放：恢复 Red line 入口；去掉运行时 revLayer 显隐与 veil.z 修改，标准转速卡改用 u_redline shader 门控（入场隐藏/离场强制透明），地图遮挡改静态覆盖层只动画 u_a；RED shader 增加区域包围盒。验证：Red line 入场/Start-Stop、Night road、主题配色、日常行车、Start/Stop、check-es2017、test-english 15、test-i18n 114 通过。版本 **0.3.13**（提交 `36938f6`）；Release 运行 `52942640668` 已发布 `meridian_cluster@0.3.13.tgz`；Beta 仍 0.2.7。

0.3.14 歌词元数据修复：CarPlay 部分音乐软件把当前歌词写入 TITLE、作曲写入 ARTIST；同一 trackId 或连续播放进度下标题+艺术家同时变化不再判成新曲目，保留原歌名、艺术家、Track.key 与封面，卡片不重开；新标题作为歌词行显示，1.4 秒保护期内的同类载荷也不会覆盖歌名。验证：Track 单测 17、歌词/封面 bench、原有晚到标题与歌词测试、check-es2017/node8、test-english 15、test-i18n 114 通过。版本 **0.3.14**（修复提交 `918ace1`，发布提交 `70cd09f`）；Release 运行 `52948874651` 已发布 `meridian_cluster@0.3.14.tgz`；Beta 仍 0.2.7。

本地发布前验证：8 项工具检查通过；`test-release.js` / `test-install.js` 在 Windows 本机因无 `gcc` / `mgu-deploy` 存储测量未完成，push 后的 GitHub Ubuntu CI 已全部通过；完整 bench **179 / 179** 通过；`release/out` 已构建 `meridian_cluster@0.3.0.tgz` 和 `meridian_cluster_beta@0.2.7.tgz`。发布后的 catalog：`meridian_cluster` 0.3.0 / `meridian_cluster_beta` 0.2.7。

已实现决定（与初稿的差异）：

- `palette` 默认 **铜棕**，`mode` 为可选；`modes` 默认仍是 `calm`。要在 Sport 中看 Sport 红，需把 `Show the theme in` 设为所有模式。
- `lyrics` 默认 **关闭**；只读播放器明确字段或歌曲第三行，保持 18 秒，无联网/时间轴。
- 自动熄火立即结算、**取消自动离场灯**；手动 `Stop theme` 保留离场灯；**不做** 10 秒后补离场灯；结算仍为全屏暗底，窄条不做。
- `signStyle` 已纳入，修改现有 `SIGN` shader（`u_wide`），不新增图层/shader。
- 未加入：手动 ECO learn、卡片大小、滚动/切歌动画开关、`tripSummary` 开关、地图来源重写。
- 追加行为修正（用户反馈）：`theme.js` 的 left card 不再用 `V.rest`/`V.switchedOff` 隐藏，只在开场/离场灯播放期间隐藏；否则熄火/驻车后左卡消失。`bench/car.js` 的 "Happens" 事件在 `still` 冻结场景下同步 `frozen.tires/open/message`，修复 bench 行驶画面里低胎压大卡和右下角胎压状态不弹的问题；应用本身低胎压触发链验证正常。
- 追加配色修正（用户反馈）：Sport 红模式左蓝右红：左小卡（`leftAccent`/`leftGlass`）、左侧面板（`leftPanel`）为 ECO blue；右侧面板仍跟 `engine`、转向/车道卡仍跟 `navAccent`（Sport red）。左卡和左面板改为直接 uniform，不新增 value/layer；`D.road` 仍保持 Sport red。固定铜棕/ECO 不变。
- 追加视觉修复（用户反馈，最终版）：欢迎/中性页 shade 覆盖 `1920×660` 并位于品牌黄光之上（z6 > lamp z4 > title z5），在原生 GEAR cutout（y=660）之前渐隐到黑，匹配导航页约 656 的底边处理；品牌 lamp 和 `LIGHT` floor glow 也延伸到 y=660。原车 GEAR 是矩形 cutout、挖穿所有图层，不能直接叠加 shade；现在与导航页一样落在黑底上。此前把 shade 放到灯下或把灯延到 720 都会让黄光冲入原生挡位块，已回退。`Theme colors` 不再改欢迎灯颜色；因 scene 的 value 上限已到 32，欢迎灯颜色用 theme 内部 `lampColor` 传递，不新增 value/layer。

## 1. 决策摘要

v0.3.0 纳入以下项目：

| 编号 | 项目 | 优先级 | 说明 |
|---|---|---|---|
| A | 驾驶模式配色 | P1 | 借鉴 CN-beta `palette`；Comfort 铜棕 / Sport 红 / ECO 冰蓝 |
| B | 动态歌词/动态文字 | P1 | 借鉴 `track_tc.js` 与 `lyrics`；可选、非歌词服务 |
| C | 左下里程三选一 | P1 | 总里程 / 本次加油 / 本次行驶 |
| D | 熄火立即结算 | P1（用户指定） | 参照外部：取消自动离场灯前置；结算立即显示 |
| E | 限速牌形状 | 用户指定 | 自动 / 圆形 / 长方形；虽然视觉收益较低，本次纳入 |

### D 的明确决策

用户观察到外部 0.2.14 熄火后立即显示结算，且中途没有离场灯造成的画面中断；分析确认其真实做法是：

```js
// 外部 apps/meridian_tc/main.js:83
feed.bye = false; // No departure sequence, even for legacy settings.
```

v0.3.0 采用：

1. **自动熄火后立即显示结算**，不再先播放 One light / Night road 离场灯；
2. 结算仍完整显示约 **10 秒**（从可见起算）；
3. **手动 `Stop theme` 保留离场灯**（点击 Stop 仍先播放当前样式的 goodbye，结束后隐藏）；
4. **不将离场灯默认延后到结算 10 秒后**：延迟后置会与开门/KOMBI 接管、重新点火冲突，且不是外部行为；如以后需要，另做可选设置，并只在确认乘员仍在车内时播放；
5. 本版**先保留当前全屏暗底结算**，用短淡入过渡；外部那种中央窄条结算不在 v0.3.0 范围，待 `docs/ISSUES.md` I-001「熄火后右上方小黑块」定位后再评估。

需要修改的时序点：

- `main.js`：自动 `feed.bye && feed.resting()` 不再调用 `theme.leave`；手动 Stop 分支保留；
- `model.js`：结算从熄火后约 600 ms 开始，从首次可见起 10 秒结束，不再把 `sumVisibleAt` 绑定到离场灯结束；
- `theme.js`：自动流程不再走 `leavingView`/`sumLead` 前置；结算通过正常的 `apply` 立即淡入；
- 测试：现有 `summary:`、`light: the goodbye` 等依赖自动离场灯/总结顺序的用例要按新时序更新或拆分。

## 2. 范围明细

### A. 驾驶模式配色（P1）

外部依据：`palette` 设置 + `V.accent` / `V.navColor` / `V.light`；`theme.js` 用 accent 控制道路、导航卡、卡片玻璃、结算等。

目标：

- 新增 `Theme colors`（三语）设置，候选：`跟随驾驶模式` / `铜棕` / `Sport 红` / `ECO 冰蓝`；是否保留外部「原版动态」另定；
- 先在现有 `feed.mode` 基础上扩展驾驶模式分类：Comfort / Sport / ECO；不向车辆写任何值；
- 外部手动「标记当前 ECO」只在 G22 实车确认无法识别 ECO 时作为后备，不进入默认 UI；
- 默认配色待确认：推荐先保持铜棕，再把「跟随驾驶模式」作为可选，避免改变 v0.2.9 现有视觉；若默认改为跟随模式，必须先处理 `modes` 默认 `calm` 导致 Sport 下主题隐藏的问题。

改动面（不新增图层）：

- `feed.js`：保留/扩展 `driveMode`、ECO 识别和 1.2 s 去抖；
- `model.js`：`V.accent`、`V.navColor`、`V.light`（沿用外部的 accent 思路）；
- `theme.js`：`D.road`、转向/车道、卡片玻璃、`dusk`、quiet bar、left card 的强调色；Night road/欢迎灯/欢迎页保持独立；
- `app.json`、`page-words.js`、README、测试。

风险：改动面广；不要把外部的「切模式颜色延迟」照搬进来。验收以颜色切换及时、无卡顿、无额外 shader/图层为准。

### B. 动态歌词/动态文字（P1）

外部依据：`track_tc.js` + `media.js` 的 `P.line` + `model.js` 的 `V.song.lyric` + `theme.js` 的 `s.lyric || s.artist`。

目标：

- 新增 `Live text / 实时歌词` 可选设置，建议**默认关闭**，避免把播放器第三行/标题误当歌词；
- 只读取 CarPlay 元数据里明确的歌词字段，以及第三行变化；**不联网、不做时间轴/歌词源**；
- 稳定 Track key：歌词字段变化不能改变 `song.key`、`M.count`，也不能触发卡片重新展开/封面重新载入；
- 显示复用现有副标题行（`Q.sub` / foot/card 的 artist 行），**不新增图层**；
- 无字段时不显示；超时后回落艺术家行；
- 在 `han.js` 分页字形下控制长度与更新频率，避免频繁装载和滚动抖动。

改动面：可能新增轻量 `track` 辅助模块；`media.js` 扩展元数据；`model.js`/`theme.js` 显示；`app.json`/`page-words.js`/文档/测试。不要替换现有媒体/封面流水线。

### C. 左下里程三选一（P1）

外部依据：`distanceMode` 的 `odo` / `bc`（`wayPassed`）/ `drive`（`F.trip.km`）；旧 `tank` 迁移到 `bc`。

目标：

- 新设置 `Lower left distance`：`Odometer`（默认）/ `Since refueling` / `Current drive`；
- `odo` 用 `car.mileage`，`bc` 用已有 `feed.car.way`，`drive` 用 `feed.trip.km`；
- 无数据时显示 `--`；单位仍跟随现有距离单位；
- 兼容旧 `tank` 值；
- 复用现有 `mileage` 文本层，不新增图层。

### E. 限速牌形状（用户指定）

外部依据：`signStyle`（auto / circle / rect）与 `SIGN` shader 的 `u_wide`。

目标：

- 新设置 `Speed limit sign`：自动（默认）/ 圆形 / 长方形；
- 自动：保持当前按 `V.limit.us` 选择圆/长牌的规则；
- 强制长方形时使用现有 `SIGN` shader 的宽度参数（修改现有 shader，不新增 shader、不新增图层）；
- 验证 1–3 位限速、下一限速、US/公制单位、字体大小与左右边缘。

## 3. 明确不进入 v0.3.0

- 结算中央窄条（先解决 I-001 黑块）；
- 音乐卡片 `large/small/auto` 设置；
- 切歌动画开关、长文本滚动开关；
- `tripSummary` 开关（本版结算常开）；
- 地图来源 `auto/WOC/off` 重写（我方现有 `map on/off` + 原厂导航时隐藏手机地图已覆盖，不降级）；
- 手动 ECO「learn/clear」流程（除非 G22 实车确认无法识别 ECO，再单独设计）；
- 自启动 off、24 小时制默认、83 L 油箱、仅中英双语、独立 app id 等对方默认/架构；
- 把「离场灯延后到结算 10 秒后」作为默认行为（见 D）。

## 4. 验收与测试

本版必须继续满足 v0.2.9 的约束：

- **64/64 图层**：不新增图层；不修改 `LIGHT`/`NIGHT` 复杂度；
- 新功能不新增 25 ms 定时 pump；
- 保留 night road、left card、欢迎页两态、三语、G22 标定、BC/滚轮、地图 on/off 和现有原生接管流程。

新增/调整 bench：

1. `palette`：默认/固定/跟随模式；Sport 下是否可见；模式切换及时；未识别 ECO 的行为；
2. `lyrics`：有字段/无字段/歌词字段更新/切歌；不新增图层；文本保持与回落；
3. `distanceMode`：odo/bc/drive 切换、单位、缺失 `--`、旧 `tank` 迁移；
4. 结算：熄火后约 600 ms 内出现、无自动离场灯、完整 10 秒、手动 Stop 仍有离场灯、开门/重新点火/无有效行程等边界；
5. `signStyle`：自动/圆/长；US/公制；多位数限速；直接检查原始 `sign` layer 的 `u_us`/`u_wide`；
6. 全量 bench 回归；本分支新增用例后的全量约 177 项，须全部通过或按新决策更新后再全绿。

本地已完成的针对性验证（2026-12-29）：

- 新增功能定向：`theme colors`、`mileage: odometer`、`mileage: an old tank`、`speed limit sign`、`lyrics:`、`summary:`、`light: switching off`、`door: switching off` 均通过；
- `node tools/test-i18n.js` 45 项通过；
- `node tools/check-es2017.js` OK（87 files）；`node tools/check-node8.js` OK；
- `node tools/check-kit-fonts.js` 通过；新增设置标签的 20 个汉字已通过 `python tools/bake_kit_cjk.py` 加入 `kit/runtime/fonts/cjk.json` 与 `ja.json`；
- 4 分片全量最终结果：**177 项，175 通过，2 项失败**——`door: getting in, somebody else gets in too` 与 `door: getting in, the car does not tell about its doors`；两者都在分片顺序下进入 `away()` 时前置状态未稳定，单独重跑均通过（43.2 s / 27.8 s）。此前一次并行还遇到 Windows 临时 map 文件 `EPERM`（非测试断言失败）和同类时序偶发；新功能用例全部通过。
- 结论：**v0.3.0 新增功能和修改点本地通过；全量并行仍有既有上车灯光用例的分片顺序依赖，需在干净单进程 run 或后续测试隔离中复验；不是新功能的失败。**

真实车辆验证：

- FES 驾驶模式值（Comfort/Sport/ECO 是字符串还是数字）；
- CarPlay 播放器是否实际发送歌词字段；
- 结算立即显示后 I-001 黑块是否变化；
- 模式颜色变化是否有外部那种延迟。

## 5. 已决定 / 待实车确认

已按初稿建议实现：

1. `palette` 默认铜棕；`mode` 可选；`modes` 默认仍 `calm`。需要 Sport 红时把 `Show the theme in` 设为所有模式。
2. ECO 目前由字符串模式值自动识别；数字 ECO 与手动标记待实车确认。
3. `lyrics` 默认关闭；打开后只显示播放器明确字段/第三行。
4. 结算 10 秒后沿用现有中性/内容流程，不额外加动画。
5. 不把自动离场灯后置到 10 秒；`Stop theme` 保留离场灯。

待实车确认（不阻塞本地分支）：

- G22 FES 是否返回字符串 Comfort / Sport / ECO；
- 目标 CarPlay 播放器是否实际发送歌词字段；
- 立即结算后 I-001 黑块是否变化；
- 驾驶模式配色切换是否有外部那种延迟。

## 6. 相关文件

- `apps/meridian_cluster/app.json`、`page-words.js`
- `apps/meridian_cluster/main.js`、`model.js`、`theme.js`、`feed.js`、`media.js`、`shaders.js`
- `bench/test.js`、`README.md`、`docs/RELEASE.md`
- `docs/ISSUES.md` I-001
- `C:\mgu\Meridian-v0.3.0-CN-beta-0.2.14-借鉴分析.md`
