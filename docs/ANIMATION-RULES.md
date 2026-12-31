# 动画开发规范与事故记录

> 面向 Meridian G22 的 opening/goodbye 动画。**bench 通过不等于实车安全**；每次动画改动必须过本清单。最近一次事故：Red line 0.3.11 实车触发 cluster-render loss guard（0.3.12 撤回；0.3.13 安全修复后重新开放）。

## 1. 事故：Red line 实车 loss guard（2026-12-31）

- **版本**：`meridian_cluster 0.3.11`，`opening=red`。
- **证据**（车机 QR log，时间 UTC）：

```text
00:54:50 theme: welcome light sent
00:54:51 theme: the cluster's screen: unavailable (display service not available)
00:54:54 theme: welcome light ended
00:54:55 WARN theme: lost the cluster renderer
00:54:56 state MAIN covered by an HMI popup
00:54:56 theme: paused by the cluster renderer:
          the display service went away 2098 ms after a change on panel
          and 2155 ms after the mapping of panel within 38 s
```

更早 `00:15:53` 也出现同一序列：`welcome light sent → display service not available → lost renderer → HMI popup → loss guard`。

- **结论**：
  1. 不是发送字节速率过高。此前测到的稳定 ~19 KB/s、shader 字符数、bench `refused` 检查都不足以证明安全。
  2. 日志的 `change on panel` 指向**运行中修改面板图层属性**。0.3.10 在 Red line 动画中新增了：
     - 入场 1.6s 时切换标准转速卡 `revLayer` 的可见性；
     - 入场/离场时把现有 `veil` 的 `z` 从 1 改成 7，再改回 1；
     - 欢迎灯结束时恢复 `veil.z`，时间正好接近 `welcome light ended → lost renderer`。
  3. 真正确认需要 cluster-render/renderd 日志；但在无法证明安全前，RED shader 的实车稳定性也不能假设。
- **处理**：0.3.12 从正式入口撤回 Red line，保留 One light / Night road；`opening=red` 旧值通过 alias / main 防御回退到 One light。
- **0.3.13 重新开放（安全修复版）**：去掉 Red line 的运行中 layer 可见性/z 变更；标准转速卡保持可见、用 shader uniform 门控；地图遮挡改为创建时即存在的静态层，仅用 `u_a` 透明度；RED shader 增加区域包围盒。正式入口恢复 Red line；发布后继续以实车 loss guard 日志复核。

## 2. 动画开发硬规则

### 2.1 不在动画中改图层栈

- 禁止在播放中调用 `this.flag(layer, ...)`、改 layer `z`、增删图层、改 `others_fps`、切 shader。
- 需要让某层“晚点出现/隐藏”时，**优先在 shader 里用 uniform 门控**，例如 `u_redline`：
  - `>= 0`：按动画时间隐藏/淡入；
  - `-1`：正常主题；
  - `-2`：Red line 离场时强制输出透明。
- 地图遮挡需要额外黑色层时，先确认它**在主题创建时就存在**，运行时只改 `u_a` 透明度；不要用 z 值抬升现有 veil。
- **价值/图层预算**：新增 group 会新增 value；曾因新增 group 触发 `REFUSED value 107: too many values`。能用 plain layer + `u_a` 就不要新 group；Red line 的新静态遮挡层是 `E(null, S.VEIL, ...)`，不是 group。图层面板仍要控制在 64 内（Red line 为 64/64）。
- 所有主题共用的既有 z/可见性切换（例如 `brand()` 把灯层从 z20 切到 z4）是历史逻辑；若 Red line 去掉专属变更后仍触发 loss guard，下一处就是它，必须单独拆解验证。

### 2.2 loss guard / 实车验证

- 必须实车测试并用 QR log 或 `journalctl` 检查：
  - `theme: paused by the cluster renderer`
  - `display service went away`
  - `loss guard`
  - `renderd connection closed` / `lost the cluster renderer`
- 测试场景至少覆盖：车辆运行中 Start/Stop theme、Red line 入场与离场、开门/HMI popup 前后、地图/音乐/电话内容、连续切换主题、停车熄火。
- 只要出现 display service 消失或 loss guard，**立即撤回该动画入口**，不要用“字节速率正常”解释为安全。
- 真实 HMI popup 也会导致 renderd 不在屏；记录日志时必须把 `state MAIN covered by an HMI popup` 与 shader 崩溃区分开。不能确认时按最保守处理。
- 发布前要明确：bench 通过 ≠ 实车通过。撤回后等实车日志干净再重新打开入口。

### 2.3 时间基准与同步

- 渲染器 `cr.animate` 从创建时开始；shader 的 `u_red` 从 `play.at`（`now + LEAD`）开始。**两边必须加同一个 LEAD**，否则面板会提前跑。
- 数字/转速格的同步以**格**为单位，不要为了“看起来同步”改掉原型的单格加载：
  - 数字只跟偶数格（第 2、4、6…格）出现；
  - 用同一个 `fire(i)` 时间表；
  - 离场同样用同一套 `blockOut`。
- 统一时钟后仍要对关键时间点采样（例如 `t=0.8` 是多少格、几个数字），不要只看曲线公式。
- 离场 `dim` 关键帧必须加 play.at 的 60ms lead；否则面板比红块早开始淡。
- 面板生长曲线用原型的 smoothstep，不是 cubic inOut。
- 运行中车辆：入场必须把 `D.rpm` 复位 0、`glide.stop()`，用 `sweepTill` 阻止实时转速提前接管；红块完成加载/回退后，再从 0 平滑加到实际 rpm。否则标准转速卡一打开就生硬跳到实时转速。

### 2.4 标准转速卡与数字

- 标准转速卡的 1–7 数字通过 `u_grow` 渐显；如果它在红色数字附近提前可见，会露出“数字 1 + 半个数字 2”。
- Red line 入场时标准转速卡必须由 **shader 整个输出门控**隐藏到 1.6s，再按 0.4s 淡入；**不要用 `flag(revLayer,false/true)`**。
- 不要按 57px 矩形区域逐个采样红色数字 atlas；数字 1 的矩形会包含数字 2 的左半边。必须按像素判断所属数字（`v = floor((ps.x + 3.5) / 57) + 1`）再用该数字的 `blockIn/blockOut` 门控，最后采样 `rat(ps)`。
- 离场时标准转速卡由 `u_redline=-2` 隐藏；红块/数字单独按原型离开，第一格的特殊停留保持原型。

### 2.5 图层叠放与黑场

- 原型黑场在卡片下面。若把整屏黑幕放在 RED shader 顶层，会遮住 `G.glass` 的卡片生长，导致卡片 1.6s 才整块出现。
- 去掉黑幕后地图 host 会从右卡透出；遮挡层必须位于地图之上、玻璃面板之下，并保持静态 z。
- 不要靠运行中改 `veil.z` 解决地图透出；用静态遮挡层 + `u_a`。
- 面板 `grow`/`growL` 使用与红块相同的 `u_red` 时钟；左面板由 X 穿越 640px 触发。

### 2.6 配色/欢迎页

- 驾驶模式有 1.2s 稳定等待（`feed.js`），这是故意的，避免切换经过中间模式时闪色。
- 提交后整套调色板（左面板、左卡、强调条、`dusk`、卡片玻璃）统一渐变约 1.2s；右侧 `engine` 1.5s、道路/导航 0.8s。
- 欢迎页品牌模式的光晕/字标底色原来硬编码 `COPPER`，必须用 `u_brand` 跟随 `accent`；开场 `u_brand=0` 保持铜色，只有欢迎页 `u_brand=1`。
- 模式延迟 = 1.2s 稳定等待 + 过渡时间；优化时要区分“信号延迟”和“动画过渡”。

## 3. 每次动画改动的验收清单

### 开发前

- [ ] 列出涉及的所有图层、z、value、group、shader、uniform；确认不改运行中图层属性。
- [ ] 确认是否新增 layer/value；若接近 64/预算，先做减法。
- [ ] 新 shader 先加区域包围盒/早退，避免全屏循环和无效 `pow`/`sqrt`。
- [ ] 确认时钟统一：shader t、`cr.animate`、`LEAD`、离场 lead、`D.rpm`/`glide`。

### Bench

- [ ] 入场测试：可见卡片、数字与格子同步、实际 rpm、地图不透明/不露网格、标准卡不提前显示数字。
- [ ] 离场测试：标准卡由 shader 隐藏、红块/数字按原型、面板先变红再 dim、结束无残留。
- [ ] `opening: Night road`、`start/stop`、`start`、`theme colors` 回归。
- [ ] 检查日志无 `refused`、`error`、`layers > 64`、`value` 超限。
- [ ] 字节速率只作为附加指标，**不作为安全结论**。
- [ ] 至少检查 `t=0.8`、`t=1.6`、`t=2.75` 等关键时间点画面。

### 实车

- [ ] 运行中 Start theme / Stop theme 各一轮。
- [ ] 入场完整播放到中性页；离场完整播放到结束。
- [ ] 开门/HMI popup、地图、音乐、电话各一轮。
- [ ] QR log/journalctl 无 `welcome light` 后 display service unavailable / lost renderer / paused / loss guard。
- [ ] 若出现，撤回入口；不发布。

## 4. 已知待验证风险（截至 2026-12-31）

1. 0.3.13 已去掉 Red line 专属的运行时 layer 可见性/z 变更并重新开放入口；发布后仍需持续观察实车 loss guard 日志。
2. 所有开场共用的 `brand()` 会在欢迎灯结束时把灯层 z 从 20 切到 4；若上述改动后实车仍触发 loss guard，这处是下一优先排查点。
3. 真实 HMI popup 与 display service 消失的因果关系尚未由 cluster-render 日志完全确认；必须结合 `journalctl` 区分。
4. 0.3.11 的 QR log 缺少第 1 页（最新页）；已有 2–8 页 + 单独拍到的 page 1，事故片段完整。以后收集日志务必拍全“Page 1 of 8”，并同时拍仪表状态页。
