<h1 align="center">DSH Notify</h1>

<p align="center">为 DeepSeek Harness 提供页内任务通知：清晰状态色、可折叠通知堆叠、提示音与后台标签页提醒。只做实时投递，不保存通知历史。</p>

<p align="center">
  <a href="https://github.com/idoall/dsh-notify/actions/workflows/ci.yml"><img src="https://github.com/idoall/dsh-notify/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/@idoall/dsh-notify"><img src="https://img.shields.io/npm/v/@idoall/dsh-notify?label=npm&color=CB3837" alt="npm 版本"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0F172A" alt="MIT"></a>
  <img src="https://img.shields.io/badge/DSH-0.4.0--alpha.1-4B6BFB" alt="DSH 0.4.0-alpha.1">
</p>

<p align="center"><a href="README.md">English</a> | 中文</p>

<p align="center">
  <a href="#能做什么">能做什么</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#设置">设置</a> ·
  <a href="#兼容性">兼容性</a> ·
  <a href="#卸载">卸载</a> ·
  <a href="CHANGELOG.md">更新记录</a>
</p>

> DSH Notify 是 DeepSeek Harness 社区插件，只注册设置区块与页内浮层，不修改 DSH 源码。

会话真正停下、运行失败、向你提问或请求审批时，当前页面会话区的左上角会出现通知卡片。绿色**任务完成**卡以 DSH 原生 `agent/status: idle` 为准——这与左侧会话树转圈停止是同一个状态——而不是以右侧文字看起来已经结束的时刻推测。goal 自动续跑和排队的下一轮保持安静。一切发生在你已打开的页面内：没有 Service Worker、Web Push、宿主机系统通知或通知历史。

<p align="center">
  <img src="./assets/toast.png" width="70%" alt="增强版通知堆叠：最新的失败通知完整显示，较早的蓝色、橙色和绿色通知等距露出下边缘">
</p>

## 能做什么

- **增强版或柔和版通知样式**：默认的**增强版**使用清晰状态色与四秒短暂提醒条；提醒条只用于吸引注意，不负责关闭通知。**柔和版**提供更克制的视觉效果。卡片会保留到你关闭、打开对应会话或完成卡片内回答为止。
- **可折叠的页内通知栈**：开启默认的**多条通知折叠显示**后，从第 2 条起会折叠：最新卡片完整可读，早期卡片仍保留完整内容并在下方等距露出 `18px` 边缘。鼠标移入或键盘焦点进入时会展开。有两条及以上时，堆叠上方会出现**全部清除**，一次收走本页所有卡片；清除始终只发生在本页，宿主里等待回答或审批的交互仍留在会话中。本页最多保存 50 条活跃卡片；待处理通知优先，其余按最新优先。
- **可追溯的会话跳转**：点通知会打开对应会话并定位到来源轮次。宿主选中会话后，左侧会话树会自动平滑滚动并展示已选行，即使它位于另一个屏幕外工作区。跳转失败时卡片会留在原地说明原因。
- **在卡片内回答**：待回复问题或审批会显示可兼容的输入框选项；执行审批与计划待审沿用 DSH 的橙色决策语义，普通需要回复保持蓝色；卡片内回答与输入框操作同一份宿主交互。
- **提示音与后台提醒**：通知成功进入已启用的可视 Toast 队列后，才会播放内置 WebAudio 或经过校验的自定义提示音；页面在后台时也适用。同一轮轮询的一批通知只播放一次。后台标签有未查看通知时，标题和 favicon 会短暂提示。
- **完成以原生 idle 为准，并且每项任务只通知一次**：绿色完成卡等待 DSH 报告所属 Agent 为 `idle` 才发送，和左侧会话树转圈停止一致；不再依据已渲染的回答或计时器猜测。计划待审和执行审批是控制门：它们短暂进入 idle 不会额外生成完成卡，批准后的后续工作轮才产生唯一一张。普通需要回复不同：如果你的回答直接结束任务，该轮仍会产生一张绿色完成卡；若之后又继续运行，旧候选会被取消，最终只通知真正结束的 native-idle 状态。goal 自动续跑同理：只要 goal 仍处于 `armed`，每一轮结束都只是中间 idle，不会通知；直到 goal 解除自动续跑、收尾轮真正结束才出现一张卡。若 goal 因为模型或督导判定受阻而停下，会发一张带原因的「任务受阻」（错误色）；主动暂停或清除则保持安静。派出的子代理仍在运行时，主会话的完成卡会被压住：主会话醒来继续处理就取消，确实停住才补发。
- **任务噪声控制**：子任务、后台任务与工作流完成通知默认关闭，页面只通知主任务。开启后，每个结束的子代理会话（带 `subagent/catalog` 的可读标签，显示「子任务完成 / 子任务失败」）、后台任务与工作流各发一条。
- **在线版本检测**：设置页会显示当前版本与 npm 上最新版本，并提供**检查更新**、GitHub、更新日志、反馈 Issue 入口。检测只读：宿主只查询 registry 并汇报，同时给出可复制的升级命令，绝不自动安装、也绝不重启 DSH。registry 不可达时显示「检查失败」，而不会把当前版本谎称为最新。
- **无历史设计**：通知仅保存在当前页面内存中；刷新或 Toast 浮层重新挂载后，不会回放已结算历史；若宿主仍能报告未处理交互，则会静默恢复。

## 快速开始

环境要求：

- 带 Web profile 的 DeepSeek Harness
- 当前 DSH 需要 24.x 系列中的 Node.js 24.22.3 或更高，或 26.13.1 或更高（插件自身声明 Node.js 20+）
- 支持的 DeepSeek Harness：`>=0.1.7-rc.1 <0.4.0`（`0.4.0` 以下的所有版本，含预发布版）
- 已验证的 DeepSeek Harness：`0.4.0-alpha.1`

从 npm 安装：

```sh
dsh plugin --profile web add @idoall/dsh-notify@latest
```

从 GitHub 安装：

```sh
dsh plugin --profile web add "github:idoall/dsh-notify"
```

从本地克隆安装：

```sh
git clone https://github.com/idoall/dsh-notify.git
cd dsh-notify
npm install
dsh plugin --profile web add "link:$(pwd)"
```

若插件宿主没有热重载客户端，请重新加载 profile 或重启 DSH。客户端注册到 `settings.section` 与 `shell.overlay`，宿主通过 `cordis.patch.yml` 挂载。

> **命名提醒**：无 scope 的 npm 名 `dsh-notify` 属于另一位作者。请安装 **`@idoall/dsh-notify`**。内部 Cordis 名、挂载 id 和 `/plugins/dsh-notify/*` 路由仍保持 `dsh-notify`。

## 设置

**设置 → 通知**提供以预览为先的紧凑控制区：

<p align="center">
  <img src="./assets/settings.png" width="60%" alt="DSH 通知设置：增强版与柔和版选择、折叠通知开关、提示音与任务提醒">
</p>

| 设置项 | 默认 | 作用 |
| --- | --- | --- |
| Toast 位置 | 会话区左上（默认） | 浮层贴在聊天区左边缘，起点位于会话正文上沿下方，不遮挡上方的会话工具栏，并跟随左右侧栏布局变化；会话区右上、屏幕右上与关闭页面通知为备选。 |
| 通知样式 | **增强版** | 增强版使用清晰状态色和短提醒条；柔和版更克制。 |
| 多条通知折叠显示 | **开** | 从两条开始完整显示最新一条，旧卡叠在下方；悬停或聚焦即可展开。 |
| 页内提示音 | **开** | 一轮轮询只要有一条或多条新 Toast 成功进入可视队列，就播放一次提示音，即使 DSH 标签在后台。内置 chime / ping / alert / 静音，也可上传自定义声音。 |
| 子任务 / 后台任务完成时通知 | **关** | 默认只通知主任务。开启后，每个结束的子代理会话（正文取自 `subagent/catalog` 的标签）、后台任务与工作流也会各发一条。 |
| 预览与自测 | — | 仅发送当前页面的完成、确认、失败、信息示例；也可重播四种状态、折叠当前示例或清空。不会发系统通知，也不影响真实任务。 |

自定义提示音保存在 profile 数据目录的 `<dataDir>/sounds/`，而非插件安装目录。上传限制 1 MB，支持 `mp3 / m4a / aac / wav / ogg / flac`，文件名必须是单段路径。

卡片上方是版本检测行：显示当前版本与 npm 上最新版本的关系——`v0.5.2 ✓ 最新`、`v0.5.1 ➔ v0.5.2` 或 `v0.5.2 · 检查失败`。**检查更新**会强制重新查询（`GET /plugins/dsh-notify/update?force=1`，需通过鉴权）；页面加载则复用宿主 6 小时缓存。检测到新版本时，行下方会展开 `dsh plugin --profile web add @idoall/dsh-notify@<版本>` 与复制按钮——是否安装、以及随后是否重启 DSH，都由你决定。

<p align="center">
  <img src="./assets/version-check.png" width="60%" alt="DSH 通知设置中的版本检测行：v0.4.0 已是最新、检查更新、GitHub、更新日志与反馈 Issue 入口">
</p>

## 兼容性

当前发布：插件 **`0.6.7`** 声明支持 DeepSeek Harness **`>=0.1.7-rc.1 <0.4.0`**——`0.4.0` 以下的所有版本，含预发布版。已在 **`0.4.0-alpha.1`** 上实测启动。

兼容性由范围一次性声明：`0.3.0` 或 `0.4.0` 再发新的预发布版（alpha、beta、rc）都不需要插件跟着发版；同一条要求只写在 `dsh.engines.dsh` 一处，并由每个 `@deepseek-ai/dsh-*` peer 重复。`dsh.compatibility.dshReleases` 只记录实际启动实测过的版本——是证据，不是边界。

| 插件 | 声明的 DeepSeek Harness | 这一版是什么 |
| --- | --- | --- |
| **`0.6.7`** | `>=0.1.7-rc.1 <0.4.0` | 声明兼容 DeepSeek Harness `>=0.1.7-rc.1 <0.4.0`——`0.4.0` 以下的所有版本，含预发布版——`0.4.0-alpha.*` 与 `0.4.0-rc.*` 不需要 Plugin 跟着发版。已在 `0.4.0-alpha.1` 上实测启动。逐包比对了 `0.3.0-rc.4` → `0.4.0-alpha.1` 的 12 个绑定包：`dsh-client-ui-slots`、`dsh-settings` 只有文档、i18n 与依赖版本钉的变化；`dsh-client-ui-session` 另外把 `uiSession.x` 子服务键改成了 `uiSession:x`（本插件读取的是普通成员 `uiSession.pendingInteractions`，未变）；`dsh-jobs` 新增 `JobRegistry.detach()`、`'detached'` 事件与 `description`/`attached` 注册字段——都是增量，本插件使用的 `onJobDone` 未变；WebServer 的 `WebRoute` 契约（`kind`、`path`、`auth`、`handler`）、`settings.section` / `shell.overlay` 席位与 DOM 钩子均未变。Cordis `4.2.1` → `4.2.2-alpha.3`、schemastery `3.20.1` → `3.20.2-alpha.3` 由 peer 新增的预发布分支接纳。`v0.3.0-rc.4` 指南一节（13 条）——Agent 工厂 `start`、`agent/request-finish` 取代 `agent/request-error`、压缩、启动凭据、CUA `normalized` 坐标与系统输入、worktree 拆分、会话目录读取、持久化删除成员、SSH 超时、子代理结果、工具注册表选择器——都没有触及本插件监听或注册的表面；已安装的指南索引里没有 `v0.3.0-rc.5` 一节。通知逻辑无源码改动。 |
| **`0.6.6`** | `>=0.1.7-rc.1 <0.3.1` | 声明兼容 DeepSeek Harness `>=0.1.7-rc.1 <0.3.1`——`0.3.1` 以下的所有版本，含预发布版——官方再发 `0.3.0` 的 RC 不再需要插件跟着发版。已在 `0.3.0-rc.4` 上实测启动。逐包比对了 `0.3.0-rc.2` → `0.3.0-rc.4` 的 12 个包：除版本号外随包 `.js` 一处未变（`dsh-client-ui-settings-general` 的客户端包只带了它显示的宿主版本常量）；其余差异只有 `package.json` 里的版本号与依赖版本钉。`0.3.0-rc.2` → `0.3.0-rc.3` → `0.3.0-rc.4` 的升级指南新增 4 条——Chat 预设的工具集与工作目录提示、Computer Use 默认提供内置 `computer-use` 技能、Computer Use 默认开启、旧 CUA 构建产物清理——都不是本插件注册或读取的表面。Cordis `4.2.0` → `4.2.1`、schemastery `3.20.0` → `3.20.1` 是补丁版，源码未变。发版闸门改为范围式：`dshReleases` 只记录实测启动过的版本，是证据而不是边界，也不再要求它的最后一行就是实测运行时。通知逻辑无源码改动。 |
| **`0.6.5`** | `0.3.0-rc.2` | 声明兼容 DSH `0.3.0-rc.2`。`dsh.engines.dsh` 本来就接纳它——它是范围自身上限的预发布版本——所以本次只多一条 `dshReleases` 记录。逐包比对了 `0.3.0-rc.1` → `0.3.0-rc.2` 的 12 个包：绑定的 8 个客户端与宿主包，加上 `dsh-client-ui-slots`、`dsh-client-ui-primitives`、`dsh-settings` 与 `dsh-client-store`。除版本号外，随包发布的 `.js` 一处未变；其余差异只有 README 把失效的 `.agents/notes` 链接改指向 `docs/subsystems/slots.md`，以及随这些注释变化的 source map。宿主的 Cordis `4.2.0`、schemastery `3.20.0` 与 React `19.3.1` 均未变动。`0.3.0-rc.1` → `0.3.0-rc.2` 的升级指南只有一条：Computer use 从可选 bundle 改为内置 `ui-cua.enabled` 设置并退役 `@deepseek-ai/dsh-cua-bundle`，本插件从未引用其中任何一个。`npm test` 现在会把发版闸门跑在已提交的文件上，半完成状态的发版会直接让常规测试失败。通知逻辑无源码改动。 |
| **`0.6.4`** | `0.3.0-rc.1` | 声明兼容 DSH `0.3.0-rc.1`。`dsh.engines.dsh` 本来就接纳它——它是范围自身上限的预发布版本——所以本次只多一条 `dshReleases` 记录。8 个绑定包在 `0.3.0-alpha.1` → `0.3.0-rc.1` 之间除自身版本号外逐字节相同（`dsh-client-ui-settings-general` 的客户端包只改了它显示的版本常量），页面仍然提供 React `19.3.1`。宿主的 Cordis `4.2.0-alpha.4` → `4.2.0`、schemastery `3.20.0-alpha.4` → `3.20.0` 转为正式版，源码零改动：只有清单里的版本号变了。发版闸门现在会拒绝比 `scripts/host-runtime.mjs` 实测运行时更新的 `dshReleases` 行。通知逻辑无源码改动。 |
| `0.6.3` | `0.3.0-alpha.1` | 声明兼容 DSH `0.3.0-alpha.1`。`dsh.engines.dsh` 本来就接纳它——宿主用 `includePrerelease` 判定范围，`>=0.1.7-rc.1 <0.3.0` 因此接受它上限的预发布版本——所以只多一条 `dshReleases` 记录。绑定的 8 个包里有 5 个（`dsh-client-ui-renderer`、`dsh-client-ui-settings`、`dsh-client-connection`、`dsh-host-webserver`、`dsh-jobs`）在 `alpha.4` → `0.3.0-alpha.1` 之间除自身版本号外逐字节相同；`dsh-client-ui-session` 只差一个 source map。`dsh-client-ui-layout` 新增侧栏与右栏宽度持久化，并且不再为「没有离开原点」的拖拽上报位移，但它的 `shell.overlay` 注册与渲染逐字符相同，浮层量取的 DOM 钩子一个没变；`dsh-client-ui-settings-general` 去掉了内置「插件」导航图标，并在有新行注册到前面时保持首节选中。这两处都到不了本插件。发版闸门改用宿主自己的预发布规则判定实测版本，不再用本地近似。通知逻辑无源码改动。 |
| `0.6.2` | `0.2.3-alpha.4` | 声明兼容 DSH `0.2.3-alpha.4`。它绑定的 8 个客户端与宿主包在 `alpha.3` → `alpha.4` 之间除各自版本号外逐字节相同，页面仍提供 React `19.3.1`；只有 Cordis `4.2.0-alpha.3` 与 schemastery `3.20.0-alpha.3` 变动，而这两处破坏 —— `ctx.emit()` 隔离监听器错误、派发中被移除的监听器不再执行 —— 都到不了本插件：它不 emit 事件，也不会在派发中注销监听器。发版闸门现在还会在 README 快速开始行写旧了已验证 DSH 时报错。通知源码无改动。 |
| `0.6.1` | `0.2.3-alpha.3` | 声明兼容 DSH `0.2.3-alpha.3`，并让声明的运行时与宿主一致：peer 现在接受页面自 `0.2.3-alpha.2` 起提供的 React 19.3.1，以及宿主自带的 Cordis `4.2.0-alpha.2`、schemastery `3.20.0-alpha.2`；测试套件本身也跑在 React 19.3.1 上。修复折叠卡片仍留在 Tab 顺序里：React 19 把空字符串 `inert` 当作 false 并告警，取值现在跟随 React 主版本。通知触发逻辑未变。 |
| `0.6.0` | `0.2.3-alpha.2` | 只在主任务真正结束时通知。goal 仍在自动续跑时不再每轮弹一张完成卡；主会话还有子代理在跑时先压住，子代理结束而主会话确实停住才补发。设置里的「子任务 / 后台任务完成时通知」现在真正覆盖子代理会话：开启后每个结束的子会话都会生成一张带目录标签的「子任务完成 / 子任务失败」卡，默认保持关闭。 |
| `0.5.2` | `0.2.3-alpha.2` | 修复「通知已处理、标签页提示还在」：关闭/全部清除/回答/跳转卡片时立刻把它从未读集合里移除，并按仍在屏上的卡片重算提示；同时不再把宿主期间改过的会话标题回滚。 |
| `0.5.1` | `0.2.3-alpha.2` | 修复浮层盖住会话工具栏的问题：起点改为量取会话正文上沿（再下移 8px，56px 为下限），不再是写死的 56px 偏移，并随窗口尺寸与缩放跟随。屏幕右上仍用自己的变量定位。 |
| `0.5.0` | `0.2.3-alpha.2` | 通知浮层默认改到会话区**左上角**——设置页保留「会话区右上」「屏幕右上」「关闭页面通知」作为备选。新增左边缘锚点，并复用同一套跟随侧栏的观察器实时重定位。通知内容、提示音与触发时机均未变。 |
| `0.4.17` | `0.2.3-alpha.2` | **修复当前宿主上的两处断裂。** DSH 把 HTTP admission 移进 WebServer 并删除了 `Connection.requestRejection`——路由改为声明 `auth: 'required'`，仅在该方法仍存在时才调用；同时把 Session 状态快照移到需要注入的 `uiSession.sessionStatus` 服务，浮层改用无需注入的 `uiSession.pendingInteractions`。在本宿主上 `0.4.16` 的所有插件端点失败，卡片内回答也失效。 |
| `0.4.16` | `0.2.2-rc.5` | 声明兼容 DSH `0.2.2-rc.5`——第一个进入 npm `latest` 渠道的 RC。`rc.4` 以来唯一的破坏性变更是搜索提供方默认值，与本插件无关。它绑定的 15 个包里，决定接口的六个除自身版本号外逐字节相同；其余改动也只有同一次搜索调整与发布元数据（一个源码位置字符、界面显示的宿主版本号、上报的提交号）。通知源码无改动。 |
| `0.4.15` | `0.2.2-rc.4` | 声明兼容 DSH `0.2.2-rc.4`。`rc.3` 以来唯一的破坏性变更把 DeepSeek 拒答错误码改为 `CONTENT_REFUSED`，而本插件从不按该错误码分类。它绑定的 15 个包里，除各包 `package.json` 的版本号外全部逐字节相同；运行时只改了设置页显示的版本号与模块加载器上报的提交号。通知源码无改动。 |
| `0.4.14` | `0.2.2-rc.3` | 声明兼容 DSH `0.2.2-rc.3`，并逐条核对它与 `rc.1` 之间的全部破坏性变更。它绑定的 15 个包里，没有一处落在通知调用路径上：`dsh-host-webserver` 的 `register(route)` 半边与 `dsh-client-connection` 宿主半边逐字节相同，`hoc` 槽类型、`JobError` 与新事件声明都是叠加式的。通知源码无改动。 |
| `0.4.13` | `0.2.2-rc.1` | 声明兼容新版 DSH RC，保留既有支持，并同步双语发布信息与当前 DSH 的 Node.js 要求。通知源码无改动。 |
| `0.4.12` | `0.2.2-alpha.3` | 修复客户端入口的 Cordis 生命周期处理（构造器识别与清理返回值），声明兼容当前 DSH alpha，同步锁文件的 DSH peer 范围、更新锁定的 Zod，并新增中英文发布检查。通知逻辑不变；验证边界见发布说明。 |
| `0.4.11` | `0.2.2-alpha.2` | 声明兼容 DSH `0.2.2-alpha.2`——只加一行 `dshReleases`，因为 `>=0.1.7-rc.1 <0.3.0` 本来就接纳它。无源码改动：承载整个 `slots` 服务的 `dsh-client-ui-renderer` 逐字节相同，`dsh-client-ui-settings`、`dsh-jobs`、`dsh-client-ui-slots`、`dsh-tool-workflow` 以及 `dsh-client-connection` 的宿主半边也相同。有改动的六处都是叠加式、不经过通知调用路径——`dsh-host-webserver` 新增一种 `resource` 路由（`register(route)` 与 `{kind,path,handler}` 派发都未变）、`dsh-client-ui-session` 新增一个 `whenAccess()`、`dsh-client-ui-layout` 新增六份语言包、`dsh-client-modules` 新增 `require.asset` 与 `/plugins/<pkg>/assets` 路由、`dsh-client-ui-settings-general` 重排设置面板网格（挂载点的 `{close}` 参数未变）、`dsh-client-connection` 只新增一个浏览器传输类型 |
| `0.4.10` | `0.2.1-rc.4` | 声明兼容 DSH `0.2.1-rc.4`——只加一行 `dshReleases`，因为 `>=0.1.7-rc.1 <0.3.0` 本来就接纳它。无源码改动：它绑定的每个包在 `0.2.1-rc.3` → `0.2.1-rc.4` 之间都逐字节相同，只有 `dsh-client-ui-settings-general` 变了，而那里只替换了界面显示的宿主版本号 |
| `0.4.9` | `0.2.1-rc.3` | 通知堆叠上方新增**全部清除**——只清本页、不替你回答待处理交互；宿主要求与 DSH 兼容声明保持不变 |
| `0.4.8` | `0.2.1-rc.3` | 声明兼容 DSH `0.2.1-rc.3`；通知行为与现有宿主版本范围保持不变 |
| `0.4.7` | `0.2.1-rc.2` | 声明兼容 DeepSeek Harness `0.2.1-rc.2`——只加一行 `dshReleases`，因为 `>=0.1.7-rc.1 <0.3.0` 本来就接纳它。无源码改动：它绑定的包里只有 `dsh-client-ui-settings-general` 在 `0.2.1-alpha.5` → `0.2.1-rc.2` 之间有差异，且只差界面显示的宿主版本号。宿主侧 `cordis`、`schemastery` 同时转正为 `4.0.5` / `3.18.5`，与本插件此前运行的 alpha 版本逐字节相同 |
| `0.4.6` | `0.2.1-alpha.5` | 声明兼容 DeepSeek Harness `0.2.1-alpha.5`——只加一行 `dshReleases`，因为 `>=0.1.7-rc.1 <0.3.0` 本来就接纳它。无源码改动：它绑定的每个包在 `0.2.1-alpha.4` → `0.2.1-alpha.5` 之间都逐字节相同，只有两个包的改动不在本插件路径上——`dsh-tools`（`run_code` 的工具描述）与 `dsh-client-ui-settings-general`（界面显示的宿主版本号）。另修正了中文 README 的 DSH 徽章，它此前落后了两个版本 |
| `0.4.5` | `0.2.1-alpha.4` | 声明兼容 DeepSeek Harness `0.2.1-alpha.4`——只加一行 `dshReleases`，因为 `>=0.1.7-rc.1 <0.3.0` 本来就接纳它。无源码改动：它绑定的每个包在 `0.2.1-alpha.3` → `0.2.1-alpha.4` 之间都是逐字节相同的，只有 `dsh-client-ui-settings-general` 变了，而那里新增的只是宿主版本变更提示及其本地化文案 |
| `0.4.4` | `0.2.1-alpha.3` | 声明兼容 DeepSeek Harness `0.2.1-alpha.3`——只加一行 `dshReleases`，因为 `>=0.1.7-rc.1 <0.3.0` 本来就接纳它。无源码改动：它绑定的接口都没有变化，而且正在运行的 `0.4.3` 本来就已经在 `0.2.1-alpha.3` 上正常启动并投递通知 |
| `0.4.3` | `0.2.1-alpha.1` | 「通知位置」与「提示音」两个下拉框改为固定 13px，不再跟随宿主的正文字号而比自己的标签还大。只动客户端半边 |
| `0.4.2` | `0.2.1-alpha.1` | 走了审批的任务在完成时重新会通知（自 `0.3.2` 起这类完成通知被永久吞掉）；同时声明兼容 `0.2.0-rc.2` 与 `0.2.1-alpha.1`——各一行 `dshReleases`，因为 `>=0.1.7-rc.1 <0.3.0` 本来就接纳它们 |
| `0.4.1` | `0.2.0-rc.1` | 兼容性跟进：声明支持 DSH `0.2.0` 线（`>=0.1.7-rc.1 <0.3.0`），`0.2.0` 正式版发布时插件不会再在 profile 加载阶段被丢弃。无源码改动——它绑定的接口都没有变化 |
| `0.4.0` | `0.1.7-rc.2` | 设置 → 通知新增在线版本检测：当前版本 vs npm 最新版、手动**检查更新**（`?force=1`）、仓库/更新日志/Issue 入口，以及可复制的升级命令——只读、带缓存，绝不自动安装、绝不重启 |
| `0.3.4` | `0.1.7-rc.1` | 触发时序修复：失败在 `agent/error` 时即投递（与 `turn/end` 共用同一张卡）、同栈 `idle → running` 抖动不再误报完成、客户端在会话状态变化与标签页重新可见时立即拉取（保留 1.5s 兜底） |
| `0.3.3` | `0.1.7-rc.1` | 适配 DSH 0.1.7：后台任务完成走 `jobs.events.subscribe`，工具结果读取扁平化后的 tool-role 消息，卡片内回答读取 `uiSession.sessionStatus`，`@deepseek-ai/schemastery` 改为 peer |
| `0.3.2` | `0.1.6-alpha.1` | 完成通知跟随原生 `agent/status: idle`；连续任务只发一张绿色卡 |
| `0.3.1` | `0.1.6-alpha.1` | 提示音与可见投递对齐；浮层重挂载后恢复未处理交互 |
| `0.3.0` | `0.1.6-alpha.1` | 增强/柔和样式、折叠堆叠、页内自测 |
| `0.2.2` | `0.1.6-alpha.1` | 在 `0.3.3` 发布前仍是 npm `latest` |
| `0.2.1` | `0.1.6-alpha.1` | — |
| `0.2.0` | `0.1.6-alpha.1` | — |
| `0.1.2` | `0.1.6-alpha.1` | — |

- **`0.3.3` 只支持 DSH `0.1.7` 线。** DSH `0.1.7` 移除了 `jobs.onJobDone`，把工具结果身份扁平化到 tool-role 消息上，并用统一的 `sessionStatus` 快照替换了 `uiSession.pendingInteractions`。更早的 DSH（含 `0.1.6-alpha.1`）请继续用插件 **`0.3.2`**。
- 两处声明决定插件能否加载：`dsh.engines.dsh` 与每一个 `@deepseek-ai/dsh-*` peer 都写同一条要求，自 `0.4.1` 起为 `>=0.1.7-rc.1 <0.3.0`。DSH 会在 profile 加载时拒绝不兼容的 bundle，范围写错就会静默丢掉插件——旧的 `<0.2.0` 上限在 `0.2.0` 正式版上正是如此。
- **交互门禁只在「还没等到人回答」时压住完成通知。** DSH 的执行审批与计划审批都是在**提问的那个回合内**解决的（`approval.request()` 必须处于打开的回合中并原地等待结果；`exit_plan_mode` 把结论交回同一回合），所以接着干活的回合就是提问的那个回合，它的结束就是用户任务的完成。`0.4.2` 以此为规则；`0.3.2`–`0.4.1` 压掉了整个回合，于是每个带审批的任务都静默丢失完成通知。
- `@deepseek-ai/schemastery` 是 **peer**，不是普通依赖：DSH 只会把 **link 形态**插件的 peer 解析到当前安装；若仍写成普通依赖，`link:` 安装的 Host 半会导入失败。
- **声明的是「实测验证过的版本」，不是语义化猜测。** `dsh.compatibility.dshReleases` 列出真正启动验证过的每个版本（截至 `0.6.2`：`0.1.7-rc.1`、`0.1.7-rc.2`、`0.2.0-rc.1`、`0.2.0-rc.2`、`0.2.1-alpha.1`、`0.2.1-alpha.3`、`0.2.1-alpha.4`、`0.2.1-alpha.5`、`0.2.1-rc.2`、`0.2.1-rc.3`、`0.2.1-rc.4`、`0.2.2-alpha.2`、`0.2.2-alpha.3`、`0.2.2-rc.1`、`0.2.2-rc.3`、`0.2.2-rc.4`、`0.2.2-rc.5`、`0.2.3-alpha.2`、`0.2.3-alpha.3`、`0.2.3-alpha.4`），一旦其中某个落在声明范围之外，`npm run pack:check` 会直接失败。
- **测试跑在页面真正提供的运行时上。** `scripts/host-runtime.mjs` 记录一次发布实测过的 DSH 版本以及 React、Cordis、schemastery 版本；`npm run pack:check` 会拒绝无法接受这些版本的 peer 或 devDependency，因此「只支持 React 18 的 peer」「排除宿主 prerelease 的 Cordis 范围」不会再被当成兼容性声明发出去。同一组版本必须同时出现在 `dshReleases`、CHANGELOG 与中英文 README 中。

以下截图来自此前的浏览器验证，并非本次 RC 的新视觉测试；本次验证覆盖接口兼容性、自动化测试与实时浮层注册，不包含新的视觉或声音实测。此前在 390px 手机视口检查：设置控件会重排，Toast 会满宽显示且不会被移动端侧栏遮挡。

<p align="center">
  <img src="./assets/mobile.png" width="34%" alt="390px 手机视口：增强版通知栈满宽显示，最新通知下方有等距状态色边缘">
</p>

本次发布时 npm DSH 的 `latest` 与 `next` 都指向 `0.2.2-rc.5`，而本次实测的 `0.2.3-alpha.4` 在 `alpha` 渠道。两者都在已验证列表里，跑哪个都安全；只是 `latest` 还没跟上 `0.2.3` 这条线。

## 卸载

```sh
dsh plugin --profile web remove @idoall/dsh-notify
```

卸载不会删除 profile 数据目录里的自定义声音或 `settings.json`。通知记录从不写入磁盘。

## 开发

```sh
npm install
npm run verify     # typecheck + 测试 + 构建 + 打包检查
npm run test       # node --test test/*.test.js
npm run build      # dist/index.js、dist/client.js
npm run pack:check # 发布前置条件 + 客户端注册校验
npm run host:smoke -- /path/to/node_modules/@deepseek-ai/dsh  # 用该安装自带的依赖启动构建后的 Host 半边
```

## 发版

发版由 tag 驱动。更新 `package.json` 与锁文件根版本、同步中英文 README 和 DSH 声明、将对应 CHANGELOG 段落移出 `Unreleased`、编写 `release-notes/v<版本>.md` 后，推送发版提交与 tag：

```sh
git tag v0.6.7
git push origin v0.6.7
```

发版工作流会运行 `npm run verify`、打包插件、通过 npm trusted publishing（OIDC）发布，并创建附带 tarball 与 sha256 的 GitHub Release。

## 许可证

MIT，见 [LICENSE](LICENSE)。
