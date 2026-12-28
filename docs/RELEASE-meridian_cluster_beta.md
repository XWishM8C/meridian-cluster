**Meridian G22 Beta 0.2.7 — Night road 实验版**

- 独立 app id `meridian_cluster_beta`，标题 **Meridian G22 Beta**，可与正式版 `meridian_cluster` 同时安装；设置、地图 layout 和 cluster 注册也都是独立的。
- 基于 v0.2.7（手机地图开关、内容页逻辑、欢迎页两态等），加入 **Night road** 开场动画（约 5,000 字符的 `NIGHT` shader）。默认开场动画是 Night road，可在设置里切回 One light。
- **Start with the car 默认关闭**，避免和正式版同时自启动、抢主题。启动 beta 前先停止正式版；同一时间只运行一个主题。
- 这是实验包，不保证稳定；正式版及其设置不受影响。以后测试其他动画或实验改动可以继续用这个 app id，按版本更新。
- 需要 `cluster-render` 和 Maps on cluster；与正式版使用同一 Store 来源，同一个 `catalog.json` 中列出两个 component。

构建：`node tools/release.js --id meridian_cluster_beta`；发布时在 Release workflow 的 component id 填 `meridian_cluster_beta`。
