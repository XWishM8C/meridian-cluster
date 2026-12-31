# 问题记录 / 待排查清单

> 这里记录已观察到、但暂不进入当前版本计划（如 v0.2.8）的问题与排查思路。

## I-001：熄火后重载的仪表右侧出现小黑块，约 10 秒后自动消失

- **状态**：待排查；**不进入 v0.2.8 计划**。
- **首次记录**：2026-12-29，实车测试 v0.2.6。
- **现象**：
  - 熄火后重新加载出来的仪表（不一定是总结页，截图时是地图页 + 底部歌曲卡）在右侧区域出现一个小黑块；
  - 约 10 秒左右后自动消失；
  - 熄火时存在原地启动后熄火、无行程总结的情况。
- **截图**：`C:\mgu\实机截图视频\黑块.PNG`（外部文件，未入库）。
  - 按 1920×720 坐标反推，黑块约在 `x≈1370–1550, y≈330–435`（宽约 180、高约 100，受照片透视影响）；
  - 位置压在右侧面板顶部左侧（转速刻度 1–3 和左段转速格区域），并向上延伸到手机地图区域；
  - 刻度 `4 5 6 7`、`OFF`、油温水温、底部 `P/COMFORT` 均正常可见；
  - 颜色与屏幕黑底一致（深黑偏蓝），直角矩形，不像 `S.CARD` 的圆角玻璃卡。
- **已排除/对照**：
  - 不是 Meridian 现有已知图层的矩形：`G.turn` / `G.lanes`、`dusk`、`shade`、`GEAR` cutout、`REVS` / `SCALE` 的坐标和形状都对不上；
  - 截图页面是地图页且没有路线内容，`V.turn` 应为 null；
  - 用户确认不是手机投射画面本身的问题。
- **当前怀疑方向（cluster-render 合成/场景恢复问题）**：
  1. **`preload` 恢复场景**（最可疑）：0.2.3 给 `ground` 加了 `preload: true`；熄火后 `show(false)` → `show(true)` 走预加载恢复路径，若 cluster-render 0.11.0 恢复时有局部脏矩形/图层未重新合成，可能残留旧黑色矩形，等地图/图层刷新（约 10 秒）后消失。
  2. **地图 host 窗口与 `veil`/`dusk` 切换时序**：熄火/重载期间 `cr.host` / `cr.unhost` 与黑色覆盖层切换之间可能触发服务局部刷新漏洞。
  3. **cutout 重发时序**：`GEAR`（id 0）/ `MESSAGE`（id 1）在 `leave()`、`dim()`、`show()` 中清除/重开；若服务恢复时 cutout 与图层不同步可能露出底层黑色（但坐标与当前 `GEAR`/`MESSAGE` 不符，暂列低概率）。
- **待做隔离实验**：
  1. 临时去掉 `ground` 的 `preload: true`，重新构建对照：黑块消失 → 确认 preload 恢复 bug；否则继续。
  2. 保持 preload，但简化熄火重载后的 `gear(1,60,440)` cutout 时序，观察黑块变化。
  3. 熄火期间保持地图 host 窗口状态（不反复 unhost/rehost），观察是否只在重挂时出现。
  4. 收集发生时的 cluster-render 日志/状态（`/var/opt/cluster-render/` 或 `journalctl`）及 Meridian QR log（`refused` / layer suspended / map window 异常）。
- **候选规避方案（确认原因后再定）**：
  - `show(true)`（尤其 preload 恢复）后前几帧强制一次全屏重绘（切换现有 `ground`/`veil` 可见性或重发 `u_a`），迫使服务重合成整个 panel；
  - 或暂时去掉 `preload`，牺牲少量恢复速度换稳定；
  - 或延后 cutout 清理/重开与地图重新 host 的时序。
  - 约束：不新增图层/shader，只调整现有层的可见性/刷新时序。

## I-002：Red line 实车触发 cluster-render loss guard（已记录到动画规范）

- **状态**：0.3.12 撤回 Red line；0.3.13 以去掉运行时 layer 可见性/z 变更的安全修复版重新开放，发布后持续观察实车 loss guard 日志。
- **首次记录**：2026-12-31，App 0.3.11，`opening=red`。
- **现象**：QR 日志 `welcome light sent` 后出现 `display service not available` → `lost the cluster renderer` → HMI popup → `display service went away ... after a change on panel` → `paused by the cluster renderer`（loss guard）。
- **已定位风险**：0.3.10 在 Red line 动画中运行中切换 `revLayer` 可见性、修改 `veil.z`；这些都已经被列为禁止动作。
- **完整记录/后续检查清单**：见 [ANIMATION-RULES.md](ANIMATION-RULES.md)。

## I-003：CarPlay 歌词覆盖 TITLE/ARTIST 导致歌名和封面丢失（0.3.14 修复）

- **状态**：已修复，0.3.14 发布。
- **现象**：带歌词的歌曲先显示正确歌名和封面，随后第二轮元数据到达时，歌名变成歌词开头，封面消失、音频卡片重开。
- **原因**：部分音乐软件把当前歌词作为 TITLE、作曲作为 ARTIST 传入；`track.js` 在标题和艺术家同时变化时直接判成新曲目，即使 `trackId` 与播放进度连续，导致 `Track.key` 变化、封面重新匹配。
- **修复**：同一 `trackId` 或连续进度下，标题+艺术家同时变化按动态文本处理，保留原歌名/艺术家/封面/卡状态，新标题作为歌词行显示；第一轮 1.4 秒内的同类载荷也保护。提交 `918ace1`。
- **验证**：Track 单测 17；`songs: a lyric title plus composer payload keeps the song, card and cover`；原有歌词/晚到标题/封面归属测试；`check-es2017`、`check-node8`、`test-english` 15、`test-i18n` 114。
