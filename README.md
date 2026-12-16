# dsh-plugin-hub（自制插件中心）

给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 加一个**左侧栏入口**，把本机自建的几个插件放在一页里管理：实时运行状态、依赖的宿主契约、失效症状速查，以及**启用/禁用开关**。

它本身不做任何"魔法"——所有状态都从宿主已有的接缝读取，所有开关都落到宿主已有的写入路径。

## 它解决什么问题

自制插件散落在不同挂载位置（有的在顶层 `- insert:`、有的在某个 preset 内部），失败时宿主往往**不报错**：

- 插件没挂上 → 工具静默消失
- 挂在 preset 里 → 只对某个模式的会话生效
- client bundle 出错 → 面板空白，控制台也没有明显提示

把这些信息集中到一屏，并且能直接开关，就不用每次翻 `cordis.patch.yml` 和会话日志。

## 功能

### `main` 面板（左侧栏「自制插件」）

| 区域 | 内容 |
|---|---|
| 状态行 | 已挂载 / 启动中 / 已失败 / 已禁用 / 未加载 / 未安装，带 diagnostic 原文 |
| 版本与位置 | 宿主 plugin metadata 提供版本时显示；显示挂载位置（顶层 or 具体 preset） |
| 依赖的宿主契约 | 该插件绑定的内部接缝 + 为什么重要 |
| 失效症状速查 | 现象 → 最可能根因 |
| 开关 | 顶层插件走宿主 `setPluginEnabled`；preset 内插件走本插件的运行时开关 |

**状态数据来自 `remote.pluginInventory.list()`** —— 与「设置 → 插件」同一份数据，直接读宿主 Loader，所以面板不会和真实状态脱节。

⚠️ 一个必须知道的事实：该接口返回**两个平面**

```
{
  entries: [...],        // Loader 自己的条目
  agentPresets: [{       // 每个 preset 的插件行
    id, name, rows: [...]
  }]
}
```

**preset 内部的插件（例如本机 `dsh-subagent-serializer`）只在 `agentPresets[].rows` 里**，只读 `entries` 会把它误报成"未安装"。本插件合并了两个来源。

### 开关的两种实现

**① 顶层插件** → 调宿主自带的方法：

```js
remote.pluginManager.setPluginEnabled(entryId, enabled)
```

`entryId` 是 **patch 条目 id**，不是模块名（本机 `senior-adviser`/`dsh-senior-adviser` 两者不同，传错报 `unknown-plugin`）。

**② preset 内插件** → 宿主对这类行返回 `readOnlyReason: 'unaddressable'`，没有可用的插件级开关。本插件改成**反向依赖**：

1. 本插件的 Config 里有一项 `serializerEnabled`（布尔）；
2. 面板上的复选框写这一项（走设置面板同一套持久化）；
3. 被控插件在每次工具调用时读一次 `settings.describe()` 里 `ns: 'plugin-hub'` 的 `value.serializerEnabled`（DSH 0.3.0 的 `describe()` 直接返回数组；旧版包在 `{namespaces}` 里，插件两种形状都认），为 `false` 就直接放行。

好处：**立即生效、不用重启、不写文件**。被控插件那边 fail-open（读不到就按自身配置运行），且**不把 `plugin-hub` 写进它的 `inject`**——本插件缺失不能让它加载失败。

### 设置卡片

- 设置 → （DSH 0.3.0）**插件** 页 → Built-in plugin settings → 「自制插件」：面板自身的显示选项（是否展开契约表、是否显示路径、紧凑模式）。DSH 0.2.x 的 `settings.plugins.tab` 槽在 0.3.0 已移除，卡片改注册到 `plugins.item`
- 「上级顾问」的配置卡仍在本面板底部（见下），不在设置/插件页

### 承接其他插件的设置卡

`main` 注册时声明了一个子 slot：

```js
children: { 'plugin-hub.sections': { kind: 'list', scope: 'root' } }
```

面板用 `renderSlot('plugin-hub.sections', {}, { only: 'plugin-hub.adviser' })` 渲染。`dsh-senior-adviser` 的配置卡就注册在这里（`id: plugin-hub.adviser`），所以它的下拉框、轮次上限、人设等设置都在这个面板里改。

## 安装

```powershell
# 1) 包放进 profile 的 node_modules
Copy-Item dsh-plugin-hub "$env:USERPROFILE\.dsh\profiles\<profile>\node_modules\dsh-plugin-hub" -Recurse

# 2) 在 profiles/<profile>/cordis.patch.yml 末尾加
# - insert:
#     - id: plugin-hub
#       name: dsh-plugin-hub
#       config:
#         serializerEnabled: false   # 可选：初始关闭 preset 内的单并发串行器

# 3) 重启 DeepSeek Harness（desktop profile 无 patch 热重载）
```

> **本机现状（2026-12-16 起）**：源码唯一存放处为 `D:\dsh-plugins\dsh-plugin-hub`，桌面 profile 的
> `node_modules\dsh-plugin-hub` 已是指向该目录的 **junction**（不再保留副本）；改完源码重启即可。
> 新机器可用 `New-Item -ItemType Junction -Path <profile>\node_modules\dsh-plugin-hub -Target D:\dsh-plugins\dsh-plugin-hub`
> 代替 `Copy-Item`。

重启后左侧栏出现「⧉ 自制插件」入口。

> ⚠️ `package.json` **绝不能带 UTF-8 BOM**：加载器校验声明的 `dsh` 需求时会 JSON 解析失败，整行插件被**静默禁用**，界面无任何报错。PowerShell 5.1 的 `Set-Content -Encoding UTF8` 会写 BOM，用 `[System.IO.File]::WriteAllText($p, $t, (New-Object System.Text.UTF8Encoding($false)))`。

## 配置项

| 字段 | 默认 | 说明 |
|---|---|---|
| `showContracts` | `true` | 展开「依赖的宿主契约」与「失效症状」两张表 |
| `showSource` | `true` | 显示本地工作副本与仓库地址 |
| `compact` | `false` | 紧凑模式：只留状态行与职责说明 |
| `order` | `[]` | 插件 id 的显示顺序；空 = 内置顺序 |
| `serializerEnabled` | `true` | 单并发串行器的运行时总开关（被控插件每 1 秒读一次） |

全部字段都标了 `.volatile()`——否则 `settings.describe()` 不返回该条目，设置卡绑不上。

## 它依赖的宿主接缝

| 接缝 | 用途 |
|---|---|
| `ctx.slots` + `sidebar.panellist` / `main` / `plugins.item` | 注册入口、面板页、设置卡（0.3.0 的 `plugins.item`；旧 `settings.plugins.tab` 已移除） |
| `ctx.remote.pluginInventory.list()` | 实时状态（Loader + preset 行；0.3.0 `enabled` 可为 `'conditional'`，已单独显示） |
| `ctx.remote.pluginManager.setPluginEnabled()` | 顶层插件的启用/禁用（写 patch 的 `disabled:`） |
| `ctx.configForms.get('plugin-hub')` | 本插件的配置读写（含运行时开关） |
| `renderSlot`（slot 组件自动提供的 props） | 渲染其他插件注册进子 slot 的卡片 |

## 已知限制

1. **`setPluginEnabled` 到不了 preset 内部的行**——这是宿主的判定（`listPlugins()` 把非 root 平面前缀标 `unaddressable`），不是本插件的选择。所以 preset 内插件用上面的"反向依赖"开关，且需要被控插件配合读那个值。
2. **禁用 `plugin-hub` 自己会让面板消失**——它不在自己的清单里，所以不提供自禁开关；要恢复得手改 patch。
3. **`GET /plugin-hub` 这类自建 HTTP 路由没有实现**——客户端 bundle 里 `fetch` 等全局名可能被求值器的影子参数替换，且自建路由要自己做 CSRF 防护，风险收益不成比例。

## 目录

```
package.json          dsh.client 声明（platform: web + inject）
lib/index.js          宿主面：Config schema + 五个本地插件的元数据
lib/client.js         浏览器面：sidebar.panellist 图标 + main 面板 + plugins.item 卡片
lib/types/*.d.ts      手写类型入口（package.json exports 的 types 目标）
test/client.test.mjs  客户端面冒烟测试（node --test test/client.test.mjs）
test/package.test.mjs exports 目标存在性测试
```

## DSH 0.3.0 适配（1.1.0，2026-12-16）

- 设置卡从已移除的 `settings.plugins.tab` 迁到 Plugins 页的 `plugins.item` 列表；卡片按页面传入的 `view` 区分 `summary`（列表描述）与 `page`（完整表单），不再重复渲染控件。
- `pluginInventory` 行的 `enabled` 新增取值 `'conditional'`（preset 组合里的 `!!js` 表达式），分类函数显式显示「条件启用」。
- 清单加入 `dsh-md2img-launcher`（第五个本地插件），并更新为 0.3.0 的契约说明。
- 所有本地源码路径统一迁到 `D:\dsh-plugins\<name>`。
- 客户端面冒烟测试 3/3 通过（1.1.1 起增至 6/6）。

## 维护（1.1.1，2026-12-16）

- 补齐 `lib/types/index.d.ts`、`lib/types/client.d.ts`，修复 `package.json` 的 `exports.types` 指向缺失文件的问题；新增 package exports 目标存在性测试。
- 设置卡改用 `form.subscribe` + `React.useSyncExternalStore`，点击开关后会随配置快照刷新；主面板同样订阅配置表单，配置变化能即时反映到状态行与显示选项。
- 实现 Config 的 `order` 字段：按给定插件 id 顺序展示，未列出的插件保持内置顺序排在后面。
- 单测 6/6 通过（client 5 项 + package metadata 1 项）。

## 许可

MIT
