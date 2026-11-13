// dsh-plugin-hub — host half.
//
// This half is deliberately tiny. The hub's *facts* come from the host's own
// `pluginInventory` Remote namespace (see `readPluginInventory()` in
// @deepseek-ai/dsh-host-plugin-inventory): it reads the live Loader on every
// call and reports `moduleName` / `enabled` / `fiberPhase` / `diagnostic`,
// plus each agent preset's rows (which is where `dsh-subagent-serializer` lives
// — a preset-mounted plugin never appears in the Loader's own entries).
//
// Re-implementing that here would create a second lifecycle truth that drifts
// the moment DSH changes, which is exactly the failure mode this hub reports on.
//
// What only this half can supply is the config schema (so the settings card has
// fields to bind) and the *knowledge* about the four locally built plugins:
// what each one is for, where it mounts, which host contracts it binds to, and
// what its failure symptoms look like.

import z from '@deepseek-ai/schemastery'

/**
 * Hub display options.
 *
 * Every field is `.volatile()`: without it `settings.describe()` omits the
 * entry entirely and the card cannot bind (see plugins.md, senior-adviser
 * contract #4 — same rule applies here).
 */
export const Config = z.object({
  showContracts: z
    .boolean()
    .default(true)
    .volatile()
    .description('在每张卡片下展开「依赖的宿主契约」与「失效症状」两张表'),
  showSource: z
    .boolean()
    .default(true)
    .volatile()
    .description('显示本地工作副本与仓库地址'),
  compact: z
    .boolean()
    .default(false)
    .volatile()
    .description('紧凑模式：只显示状态行，不展开契约与症状'),
  order: z
    .array(z.string())
    .default([])
    .volatile()
    .description('插件 id 的显示顺序；空 = 按内置顺序（serializer 在最前）'),
  // Runtime switch for the preset-mounted serializer. It cannot be a
  // pluginManager toggle (the host reports preset rows as `unaddressable`), so
  // the setting lives here and the serializer reads it per call — see
  // dsh-subagent-serializer `lib/index.js` `serializerEnabled()`.
  serializerEnabled: z
    .boolean()
    .default(true)
    .volatile()
    .description('单并发串行器总开关：关掉后 serializer 对每个工具调用直接放行（立即生效，无需重启）')
})

/**
 * The four locally built plugins this hub reports on.
 *
 * Kept in sync with `C:\Users\29493\.dsh\skills\dsh-docs\references\plugins.md`
 * (the manual the browser panel points at). When a plugin's contract table or
 * failure symptoms change there, mirror the change here.
 */
export const PLUGINS = [
  {
    id: 'dsh-subagent-serializer',
    name: '单并发串行器',
    role: '前台阻塞 + 子代理串行闸门 + 等引擎空闲',
    mount: 'preset「基础模式」内部',
    note: '只有选择“基础模式”的会话才启用；标准模式没有它。',
    source: 'H:\\采集数据存储\\网文大课产品\\dsh-subagent-serializer',
    repo: 'LZMW/dsh-subagent-serializer',
    contracts: [
      ['tools/execute waterfall', '监听器可延迟 next()；0.2.2 起实现在 dsh-tools/lib/pipeline.js'],
      ['exec.arguments 深冻结', '进 waterfall 之前已冻结，插件不能改写别的工具参数'],
      ['委派返回 {kind:"activation", subagentId}', '取不到 childId 就静默失效'],
      ['subagent/end 的 info.id = childId', '等不到就卡满 foregroundTimeoutMs'],
      ['waitForChildren 跳过 idle+inbox 排队', '所以刻意不用它当放行信号']
    ],
    symptoms: [
      ['派发立刻返回、主代理边跑边写', '插件没加载，或 lib/index.js 是旧版'],
      ['每次委派卡满 30 分钟', 'subagent/end 收不到且 agents.get 查不到'],
      ['延迟 5 秒后照常并发', 'foreground: false'],
      ['node_modules 下不见了', 'pnpm 剪枝删了，或从 preset 列表摘掉']
    ]
  },
  {
    id: 'team-delegate',
    name: '角色化委派',
    role: 'team_delegate / team_roles / team_find',
    mount: '顶层 - insert:',
    note: '所有 preset 都生效（与 serializer 只挂基础模式相反，这个不对称常被误判）。',
    source: 'L:\\超级工作间\\dsh-role-delegation',
    repo: 'LZMW/dsh-role-delegation',
    contracts: [
      ['ctx.subagents.startActivation', '0.2.1 起才有；delivery 决定前台/后台'],
      ['agent/created 事件', '角色 persona 与工具白名单的唯一安装时机'],
      ['tools/pre-execute waterfall', 'role-guard 在这里做 allow/deny']
    ],
    symptoms: [
      ['startActivation is unavailable', 'DSH < 0.2.1'],
      ['角色 tools/skills 限制不生效', 'dsh-role-guard 没加载'],
      ['team_roles / team_delegate 消失', 'team-delegate 未挂载'],
      ['派发报 no adapter registered for provider', '角色 frontmatter 写了不存在的 provider']
    ]
  },
  {
    id: 'dsh-role-guard',
    name: '角色权限守卫',
    role: '按角色白名单硬拦 TOOL/MCP/SKILL，并裁剪模型可见的 skill 目录',
    mount: '顶层 - insert:',
    note: '所有 preset 都生效；拦截发生在 tools/pre-execute。',
    source: 'L:\\超级工作间\\dsh-role-delegation',
    repo: 'LZMW/dsh-role-delegation',
    contracts: [
      ['tools/pre-execute waterfall', '0.2.2 实现搬到 pipeline.js，语义不变'],
      ['agent/created 事件', '按角色 frontmatter 安装权限表'],
      ['skill 目录过滤', '白名单外的 skill 对模型不可见，不只是调用被拒']
    ],
    symptoms: [
      ['受限子代理仍能调被禁工具', '插件未加载，或 agent/created 契约变了'],
      ['skill 目录没被裁剪', '同上']
    ]
  },
  {
    id: 'dsh-senior-adviser',
    name: '上级顾问',
    role: 'ask_senior：阻塞式一次性 LLM 咨询，顾问没有工具',
    mount: '顶层 - insert:',
    note: '条目 id 必须是 senior-adviser（= 设置命名空间），包名却是 dsh-senior-adviser。',
    source: 'L:\\超级工作间\\dsh-senior-adviser',
    repo: 'LZMW/dsh-senior-adviser',
    contracts: [
      ['ctx.llm.stream 不带 tools', '顾问没有手'],
      ['GenerateOptions.signal 接 exec.signal', '用户点停止能中止'],
      ['defineTool parameters.enum 进 execute 前校验', '非法 turn_kind 不发起请求'],
      ['设置字段 .volatile()', '否则 describe() 不返回该条目']
    ],
    symptoms: [
      ['工具列表里没有 ask_senior', 'package.json 带 UTF-8 BOM（静默禁用整个插件行）'],
      ['设置页没有“上级顾问”标签', 'lib/client.js 没随包复制过去'],
      ['顾问说看不到图', '路由模型没被标成多模态'],
      ['report 一直返回 NO_PRIOR_GUIDANCE', '工具结果消息形状变了，或 guidance 被剪裁']
    ]
  }
]

export const name = 'plugin-hub'

export const inject = []

/**
 * Activate the host half.
 *
 * Intentionally side-effect free: the browser half reads the live Loader through
 * `remote.pluginInventory`, and the config schema above is consumed by the
 * settings card through `configForms`. There is nothing to register here.
 */
export function apply() {}
