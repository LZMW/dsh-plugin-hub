window.__ModuleLoader__.load({
  id: 'dsh-plugin-hub',
  factory: (require) => {
    // dsh-plugin-hub — browser half ("自制插件" left-sidebar entry).
    //
    // Why a client bundle at all: the left sidebar's panel list is a slot ledger
    // (`sidebar.panellist`), and the panel body is the `main` slot keyed by the
    // same id. Neither is reachable from cordis.patch.yml alone — an entry needs
    // a React component for the glyph and another for the page. So this file
    // registers both, then renders live data.
    //
    // Where the data comes from — every row is real, nothing is hardcoded state:
    //   live state  <- remote.pluginInventory.list()
    //                  (moduleName / enabled / fiberPhase / diagnostic, read
    //                   straight off the Loader on every call)
    //   the rest    <- the manifest below, mirrored from this package's host half
    //
    // The panel therefore cannot drift from reality: if a plugin stops mounting,
    // its row shows failed/missing here for the same reason it stopped working.
    //
    // NOTE: this file MUST begin with the `window.__ModuleLoader__.load({` call
    // on line 1 — the client loader evaluates the file as that expression, and
    // official bundles all start the same way. Keep header comments inside.

    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    const React = require('react')
    const { jsx, jsxs } = require('react/jsx-runtime')

    const NS = 'pluginHub'
    const PANEL_ID = 'plugin-hub'
    const EMPTY_OPTIONS_SNAPSHOT = Object.freeze({})

    // ── copy ────────────────────────────────────────────────────────────────
    const zh = {
      panel: '自制插件',
      title: '自制插件中心',
      intro:
        '本机自建的 DSH 插件总览。状态一列直接读宿主 Loader（remote.pluginInventory），不是配置文件里的字面量 —— 插件没挂上、还在挂但已失败、或根本没装，这里都会如实显示。',
      colPlugin: '插件',
      colState: '运行状态',
      colMount: '挂载位置',
      stateMounted: '已挂载',
      stateSwitchedOff: '已关闭',
      stateStarting: '启动中',
      stateFailed: '已失败',
      stateDisabled: '已禁用',
      stateConditional: '条件启用',
      stateNotLoaded: '未加载',
      stateUnknown: '未探测到',
      stateAbsent: '未安装',
      refresh: '刷新',
      refreshing: '读取中…',
      contracts: '依赖的宿主契约',
      symptoms: '失效症状速查',
      source: '本地工作副本',
      repo: '仓库',
      symptom: '现象',
      cause: '最可能根因',
      emptyInventory:
        '宿主没有返回插件清单（pluginInventory 不可用）。这不代表插件没装，只代表本次探测没能读到 Loader —— 请在桌面版里查看。',
      errorInventory: (m) => `读取插件清单失败：${m}`,
      notFound: (id) => `清单中没有 ${id} —— 该插件未挂载或未安装。`,
      contractCol: '契约',
      contractWhy: '为什么重要',
      // panel section containing another plugin's settings card
      sectionAdviser: '上级顾问设置',
      sectionAdviserHint: 'adviser 的完整配置卡——与设置页里那张是同一张，只是搬到了这里。',
      // settings card
      settingsIntro:
        '这里只控制"自制插件"面板怎么显示。上面这些插件自身的行为参数改 `cordis.patch.yml`（desktop 无热重载，改完要重启；serializer 可由本面板的总开关即时启停）。',
      showContracts: '展开契约与症状表',
      showContractsHint: '关掉 = 每张卡片只保留状态行与职责说明。',
      showSource: '显示源码与仓库路径',
      showSourceHint: '关掉 = 隐藏本地工作副本与 GitHub 地址。',
      compact: '紧凑模式',
      compactHint: '关掉表格与路径，只留插件名、状态、挂载位置。',
      settingsFootnote:
        '这些选项存进 profile 的 plugin-hub 配置条目，与其它插件设置同一套读写与冲突检测。',
      // enable/disable toggle
      toggle: '启用',
      toggleHint: '禁用后该插件的所有功能（工具 / 拦截 / 面板）立即停止；serializer 挂在 preset 内部，宿主不提供插件级开关。',
      toggleUnaddressable: 'preset 内插件：宿主开关到不了它，请改 cordis.patch.yml 里该 preset 的 plugins 行（disabled: true）后重启',
      toggleConfigHint: '这个开关写在本面板自己的设置里，serializer 每次工具调用都会读一次，所以立即生效、不用重启。',
      toggleLive: '已开启（每次委派都阻塞）',
      toggleLiveOff: '已关闭（委派直接放行，子代理并行）',
      toggleApplied: '已应用',
      toggleRestart: '需重启生效',
      toggleFailed: (m) => `操作失败：${m}`
    }

    const en = {
      panel: 'My plugins',
      title: 'Locally built plugins',
      intro:
        'Overview of the DSH plugins built on this machine. The state column reads the live Loader (remote.pluginInventory), not literals from a config file — a plugin that never mounted, mounted but failed, or is missing shows up honestly here.',
      colPlugin: 'Plugin',
      colState: 'State',
      colMount: 'Mounts at',
      stateMounted: 'mounted',
      stateSwitchedOff: 'switched off',
      stateStarting: 'starting',
      stateFailed: 'failed',
      stateDisabled: 'disabled',
      stateConditional: 'conditional',
      stateNotLoaded: 'not loaded',
      stateUnknown: 'not probed',
      stateAbsent: 'not installed',
      refresh: 'Refresh',
      refreshing: 'Reading…',
      contracts: 'Host contracts it depends on',
      symptoms: 'Failure symptoms',
      source: 'Local working copy',
      repo: 'Repository',
      symptom: 'Symptom',
      cause: 'Most likely cause',
      emptyInventory:
        'The host returned no inventory (pluginInventory unavailable). That does not mean the plugins are missing — it means this probe could not read the Loader.',
      errorInventory: (m) => `Could not read the plugin inventory: ${m}`,
      notFound: (id) => `${id} is not in the inventory — it is not mounted or not installed.`,
      contractCol: 'Contract',
      contractWhy: 'Why it matters',
      // panel section containing another plugin's settings card
      sectionAdviser: 'Senior adviser settings',
      sectionAdviserHint: "The adviser's full configuration card — the same one as in Settings, just moved here.",
      // settings card
      settingsIntro:
        'These options only control how the "My plugins" panel looks. To change what these plugins actually do, edit cordis.patch.yml (the desktop profile has no live reload — restart after; the serializer is switchable live from this panel).',
      showContracts: 'Show contract and symptom tables',
      showContractsHint: 'Off keeps only the status row and the role line.',
      showSource: 'Show source and repository paths',
      showSourceHint: 'Off hides the local working copy and the GitHub address.',
      compact: 'Compact mode',
      compactHint: 'Drops the tables and paths; keeps name, state, and mount point.',
      settingsFootnote:
        'Stored in the profile config entry for plugin-hub, using the same read/write and conflict detection as every other plugin setting.',
      // enable/disable toggle
      toggle: 'Enabled',
      toggleHint: 'Disabling stops every capability (tools / guards / panel) immediately; the serializer mounts inside a preset, so the host offers no per-plugin switch for it.',
      toggleUnaddressable: 'preset-mounted: the host switch cannot reach it. Set disabled: true on that row inside the preset in cordis.patch.yml, then restart.',
      toggleConfigHint: 'This switch is stored in this panel’s own settings; the serializer re-reads it on every tool call, so it applies immediately — no restart.',
      toggleLive: 'on (every delegation blocks)',
      toggleLiveOff: 'off (delegations pass through, children run in parallel)',
      toggleApplied: 'Applied',
      toggleRestart: 'Restart required',
      toggleFailed: (m) => `Failed: ${m}`
    }

    // ── the tracked plugins, mirrored from the host half ──────────────────
    // Kept here as well because the browser bundle cannot import the host
    // module graph; the host half remains the source of truth for prose.
    const PLUGINS = [
      {
        id: 'dsh-subagent-serializer',
        name: '单并发串行器',
        role: '前台阻塞 + 子代理串行闸门 + 等引擎空闲',
        mount: 'preset「基础模式」内部',
        note: '只有选择“基础模式”的会话才启用；标准模式没有它。',
        // Preset-mounted, so the host's setPluginEnabled cannot address it.
        // Instead this plugin reads a boolean setting uploaded by this panel
        // (`plugin-hub → serializerEnabled`) on every tool call. Live, no restart.
        configSwitch: 'serializerEnabled',
        source: 'D:\\dsh-plugins\\dsh-subagent-serializer',
        repo: 'LZMW/dsh-subagent-serializer',
        contracts: [
          ['tools/execute waterfall', '监听器可延迟 next()；0.3.0 仍在 dsh-tools 的 dispatch 路径'],
          ['exec.arguments 深冻结', '进 waterfall 之前已冻结，插件不能改写别的工具参数'],
          ['0.3.0 委派返回 {kind:"activation", name}', '不再有 subagentId；用 ctx.subagents.resolveName 反查 childId'],
          ['subagent/end 的 info.id = childId', '等不到就卡满 foregroundTimeoutMs'],
          ['send_message 参数 {agent}', '0.3.0 由 agent_id 改名；解析为 childId 后按 id 阻塞']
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
        source: 'D:\\dsh-plugins\\dsh-role-delegation',
        repo: 'LZMW/dsh-role-delegation',
        contracts: [
          ['ctx.subagents.startActivation', '0.3.0 增加 name；delivery 决定前台/后台'],
          ['agent/created 事件', '角色 persona 与工具白名单的唯一安装时机'],
          ['tools/pre-execute waterfall', 'role-guard 在这里做 allow/deny'],
          ['tools.getAll(scope)', '0.3.0 移除了 tools.schemas()，改用它枚举可见工具']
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
        source: 'D:\\dsh-plugins\\dsh-role-delegation',
        repo: 'LZMW/dsh-role-delegation',
        contracts: [
          ['tools/pre-execute waterfall', '0.3.0 仍在 dsh-tools 的 pipeline；deny 形状不变'],
          ['agent/created 事件', '按角色 frontmatter 安装权限表'],
          ['skill 目录过滤', '0.3.0 source 增 form/incomplete；文本按新模板重渲染，entries 保持完整以稳住 digest']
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
        source: 'D:\\dsh-plugins\\dsh-senior-adviser',
        repo: 'LZMW/dsh-senior-adviser',
        contracts: [
          ['ctx.llm.stream 不带 tools', '顾问没有手'],
          ['GenerateOptions.signal 接 exec.signal', '用户点停止能中止'],
          ['defineTool parameters.enum 进 execute 前校验', '非法 turn_kind 不发起请求'],
          ['设置字段 .volatile()', '否则 describe() 不返回该条目'],
          ['客户端 remote.models.catalog()', '0.3.0 移除了 remote.session.modelCatalog']
        ],
        symptoms: [
          ['工具列表里没有 ask_senior', 'package.json 带 UTF-8 BOM（静默禁用整个插件行）'],
          ['“自制插件”面板底部没有上级顾问设置卡', 'lib/client.js 没随包复制；或 plugin-hub 的 plugin-hub.sections 子 slot 没声明'],
          ['顾问说看不到图', '路由模型没被标成多模态'],
          ['report 一直返回 NO_PRIOR_GUIDANCE', '工具结果消息形状变了，或 guidance 被剪裁']
        ]
      },
      {
        id: 'dsh-md2img-launcher',
        name: '出图',
        role: '左栏「出图」面板：选 md 目录、调参数、跑 ComfyUI 出图与进度',
        mount: '顶层 - insert:（id: md2img）',
        note: '宿主面注册 /md2img/* 路由，浏览器面注册 sidebar.panellist + main。',
        source: 'D:\\dsh-plugins\\dsh-md2img-launcher',
        repo: 'LZMW/dsh-md2img-launcher',
        contracts: [
          ['ctx.webServer.register({kind, path, auth, handler})', '0.3.0 由 auth 声明做路由准入；connection.requestRejection 已移除'],
          ['handler(req, res, peer)', 'peer.principal.kind 必须是 owner，否则 403'],
          ['sidebar.panellist(id) + main(key)', 'id/key 必须同为 md2img'],
          ['settings.describe() 返回数组', '0.3.0 不再包在 {namespaces} 里']
        ],
        symptoms: [
          ['左栏没有「出图」图标', '插件没加载、没重启，或 patch 里 id: md2img 行缺失'],
          ['面板顶部红字找不到引擎脚本', 'launcherDir 配置指向的目录里没有 md2img_launcher.py'],
          ['所有请求 400 / 路由报错', '0.3.0 上仍调用已移除的 connection.requestRejection（旧版代码）'],
          ['改了插件设置不生效', '旧版按 describe().namespaces 读设置；0.3.0 是数组']
        ]
      }
    ]

    // ── styles ─────────────────────────────────────────────────────────────
    const css = `
      .ph-page { padding: 24px 28px 40px; max-width: 980px; overflow-y: auto; height: 100%; box-sizing: border-box; }
      .ph-head { display: flex; align-items: baseline; gap: 12px; margin-bottom: 6px; }
      .ph-title { font-size: 17px; font-weight: 600; }
      .ph-refresh { margin-left: auto; font-size: 12px; padding: 4px 10px; border-radius: 6px;
        border: 1px solid var(--color-border, #3a3a3a); background: transparent; color: inherit; cursor: pointer; }
      .ph-refresh:disabled { opacity: .5; cursor: default; }
      .ph-intro { font-size: 12px; line-height: 1.65; opacity: .72; margin: 0 0 18px; }
      .ph-card { border: 1px solid var(--color-border, #343434); border-radius: 10px;
        padding: 14px 16px; margin-bottom: 12px; }
      .ph-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .ph-name { font-size: 14px; font-weight: 600; }
      .ph-pkg { font-size: 11px; opacity: .55; font-family: ui-monospace, monospace; }
      .ph-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; }
      .ph-dot.ok { background: #3fb950; }
      .ph-dot.bad { background: #f85149; }
      .ph-dot.warn { background: #d29922; }
      .ph-dot.off { background: #6e7681; }
      .ph-state { font-size: 11px; padding: 1px 7px; border-radius: 999px;
        border: 1px solid currentColor; opacity: .9; }
      .ph-state.ok { color: #3fb950; } .ph-state.bad { color: #f85149; }
      .ph-state.warn { color: #d29922; } .ph-state.off { color: #8b949e; }
      .ph-role { font-size: 12px; opacity: .78; margin: 6px 0 0; line-height: 1.5; }
      .ph-meta { font-size: 11px; opacity: .55; margin-top: 4px; line-height: 1.6;
        font-family: ui-monospace, monospace; word-break: break-all; }
      .ph-section { font-size: 11px; font-weight: 600; text-transform: uppercase;
        letter-spacing: .05em; opacity: .5; margin: 12px 0 6px; }
      .ph-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
      .ph-table td { padding: 3px 8px 3px 0; vertical-align: top; line-height: 1.5; }
      .ph-table td:first-child { opacity: .82; white-space: normal; }
      .ph-table td:last-child { opacity: .6; }
      .ph-note { font-size: 11px; opacity: .6; margin-top: 8px; line-height: 1.6;
        border-left: 2px solid var(--color-border, #343434); padding-left: 8px; }
      .ph-banner { font-size: 12px; padding: 10px 12px; border-radius: 8px;
        background: rgba(210,153,34,.12); border: 1px solid rgba(210,153,34,.4); margin-bottom: 14px; }
    `
    const tagId = 'dsh-plugin-hub/page.css'
    if (typeof document !== 'undefined' &&
        document.querySelector(`style[data-plugin-css=${JSON.stringify(tagId)}]`) === null) {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-plugin-hub'
      tag.dataset.pluginCss = tagId
      tag.textContent = css
      document.head.appendChild(tag)
    }

    // ── state projection ────────────────────────────────────────────────────
    /**
     * Classify one plugin row against the live inventory.
     *
     * The inventory is the only truth here: `absent` means neither the Loader nor
     * any agent preset has a row for this module name.
     *
     * `fiberPhase` values come from the host's FIBER_PHASE table:
     *   pending / loading / active / failed / null(disposed) / unloading
     *
     * @param plugin - manifest entry from PLUGINS.
     * @param entry - the matching inventory or preset row, if any.
     * @returns the tone (for styling) and the localized state label key.
     */
    function classify(plugin, entry) {
      if (entry === undefined) return { tone: 'off', state: 'stateAbsent' }
      if (entry.enabled === false) return { tone: 'warn', state: 'stateDisabled' }
      if (entry.enabled === 'conditional') return { tone: 'warn', state: 'stateConditional' }
      if (entry.fiberPhase === 'failed') return { tone: 'bad', state: 'stateFailed' }
      if (entry.fiberPhase === 'pending' || entry.fiberPhase === 'loading') {
        return { tone: 'warn', state: 'stateStarting' }
      }
      if (entry.fiberPhase === undefined || entry.fiberPhase === null) {
        return { tone: 'off', state: 'stateNotLoaded' }
      }
      return { tone: 'ok', state: 'stateMounted' }
    }

    /** Render the two-column contract/symptom tables for one plugin. */
    function Details({ plugin, t, options }) {
      const showContracts = options?.showContracts !== false
      const showSource = options?.showSource !== false
      return jsxs('div', {
        children: [
          jsx('div', { className: 'ph-note', children: plugin.note }),
          showContracts
            ? jsxs('div', {
                children: [
                  jsx('div', { className: 'ph-section', children: t('contracts') }),
                  jsx('table', {
                    className: 'ph-table',
                    children: jsx('tbody', {
                      children: plugin.contracts.map(([contract, why]) =>
                        jsxs('tr', {
                          children: [
                            jsx('td', { children: contract }),
                            jsx('td', { children: why })
                          ]
                        }, contract)
                      )
                    })
                  }),
                  jsx('div', { className: 'ph-section', children: t('symptoms') }),
                  jsx('table', {
                    className: 'ph-table',
                    children: jsx('tbody', {
                      children: plugin.symptoms.map(([symptom, cause]) =>
                        jsxs('tr', {
                          children: [
                            jsx('td', { children: symptom }),
                            jsx('td', { children: cause })
                          ]
                        }, symptom)
                      )
                    })
                  })
                ]
              })
            : null,
          showSource
            ? jsxs('div', {
                children: [
                  jsx('div', { className: 'ph-meta', children: `${t('source')}: ${plugin.source}` }),
                  jsx('div', { className: 'ph-meta', children: `${t('repo')}: ${plugin.repo}` })
                ]
              })
            : null
        ]
      })
    }

    /**
     * Render one plugin card with its live state and reference tables.
     *
     * The enable/disable switch calls the host's own
     * `remote.pluginManager.setPluginEnabled(entryId, enabled)` — the same method
     * Settings → Plugins uses, which writes `disabled:` into cordis.patch.yml and
     * asks the runtime to reload. So this panel never invents a second control
     * path; it just surfaces the shipped one next to the status it changes.
     *
     * A preset-mounted plugin is NOT switchable: the host's listPlugins() marks
     * every row outside the root plane `unaddressable`, and setPluginEnabled
     * throws `unknown-plugin` for it. Rather than showing a dead switch, the card
     * states why (serializer is the one that hits this).
     *
     * @param props - plugin manifest, its inventory row, the toggle writer, translator.
     */
    function PluginCard({ plugin, entry, t, options, setEnabled, setConfigSwitch }) {
      const classified = classify(plugin, entry)
      const version = entry?.meta?.version
      const [pending, setPending] = React.useState(null)
      // Preset rows are addressed by the preset, not as standalone Loader entries.
      const addressable = entry !== undefined && entry.scope !== 'preset'
      const enabled = entry?.enabled !== false
      // A config-backed switch changes BEHAVIOUR, not mount state: the plugin
      // stays mounted and its row keeps reading `active`. Reporting that as
      // "已挂载" would be technically true and practically useless — the user is
      // toggling whether it does anything. So when such a switch is off, the
      // state label says so instead.
      const switchOff = plugin.configSwitch !== undefined && options?.[plugin.configSwitch] === false
      const tone = switchOff ? 'warn' : classified.tone
      const state = switchOff ? 'stateSwitchedOff' : classified.state
      // Preset-mounted plugins report where they live, since that decides which
      // sessions actually get them (a preset-only plugin is inert in any other
      // preset). Root-mounted ones just say so.
      const location =
        entry?.scope === 'preset'
          ? `${entry.presetName ?? entry.presetId} · ${plugin.mount}`
          : plugin.mount

      const toggle = async (next) => {
        setPending('saving')
        try {
          // setPluginEnabled addresses the PATCH ENTRY id, not the module name.
          // On this machine those differ for two of the tracked plugins
          // (`senior-adviser`/`dsh-senior-adviser`, `plugin-hub`/`dsh-plugin-hub`),
          // so passing the module name here would throw `unknown-plugin` — a
          // switch that looks wired and silently fails.
          const result = await setEnabled(entry.entryId, next)
          setPending(result?.ok === true ? 'saved' : 'failed')
        } catch (error) {
          setPending('failed')
          void error
        }
      }

      const toggleLine = () => {
        if (entry === undefined) return null
        // A plugin that carries a configSwitch is controlled through THIS
        // panel's own setting, not the host switch: the serializer lives inside
        // a preset, where pluginManager.setPluginEnabled reports
        // `unaddressable`. Its plugin half re-reads the flag on every tool call,
        // so flipping it takes effect immediately.
        if (plugin.configSwitch !== undefined) {
          const on = options?.[plugin.configSwitch] !== false
          return jsxs('label', {
            style: { display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, cursor: 'pointer' },
            title: t('toggleConfigHint'),
            children: [
              jsx('input', {
                type: 'checkbox',
                checked: on,
                onChange: (event) => void setConfigSwitch(plugin.configSwitch, event.target.checked)
              }),
              jsx('span', { style: { fontSize: 11.5 }, children: t('toggle') }),
              jsx('span', { className: 'ph-meta', children: on ? t('toggleLive') : t('toggleLiveOff') })
            ]
          })
        }
        if (!addressable) {
          return jsx('div', { className: 'ph-meta', children: t('toggleUnaddressable') })
        }
        return jsxs('label', {
          style: { display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, cursor: 'pointer' },
          title: t('toggleHint'),
          children: [
            jsx('input', {
              type: 'checkbox',
              checked: enabled,
              disabled: pending === 'saving',
              onChange: (event) => void toggle(event.target.checked)
            }),
            jsx('span', { style: { fontSize: 11.5 }, children: t('toggle') }),
            pending === 'saved'
              ? jsx('span', { className: 'ph-meta', children: t('toggleApplied') })
              : null,
            pending === 'failed'
              ? jsx('span', { className: 'ph-meta', children: t('toggleFailed')('见宿主日志') })
              : null
          ]
        })
      }

      return jsxs('div', {
        className: 'ph-card',
        children: [
          jsxs('div', {
            className: 'ph-row',
            children: [
              jsx('span', { className: `ph-dot ${tone}` }),
              jsx('span', { className: 'ph-name', children: plugin.name }),
              jsx('span', { className: 'ph-pkg', children: plugin.id + (version ? `@${version}` : '') }),
              jsx('span', { className: `ph-state ${tone}`, children: t(state) }),
              jsx('span', { className: 'ph-pkg', children: `→ ${location}` })
            ]
          }),
          jsx('p', { className: 'ph-role', children: plugin.role }),
          toggleLine(),
          entry?.diagnostic !== undefined
            ? jsx('div', { className: 'ph-meta', children: `diagnostic: ${entry.diagnostic}` })
            : null,
          options?.compact === true ? null : jsx(Details, { plugin, t, options })
        ]
      })
    }

    // ── page ───────────────────────────────────────────────────────────────
    /**
     * The panel body: a live inventory read plus one card per tracked plugin.
     *
     * `readInventory` is injected by `apply` and calls the host's
     * `remote.pluginInventory.list()` — the same seam the plugin manager itself
     * binds to, so this page cannot disagree with Settings → Plugins.
     *
     * @param props - injected `readInventory` and the translator.
     */
    function PluginHubPage({ readInventory, readOptions, subscribeOptions, setEnabled, setOption, renderSlot, t }) {
      const [inventory, setInventory] = React.useState({ status: 'idle', entries: [] })
      const [nonce, setNonce] = React.useState(0)

      // The config form is a snapshot store. Subscribe to it so the panel
      // follows edits made in the settings card (or another window) without
      // needing an unrelated state refresh.
      const optionsSnapshot = React.useSyncExternalStore(
        subscribeOptions ?? (() => () => {}),
        readOptions ?? (() => EMPTY_OPTIONS_SNAPSHOT),
        readOptions ?? (() => EMPTY_OPTIONS_SNAPSHOT)
      )
      const currentOptions = (() => {
        const values = optionsSnapshot?.value ?? optionsSnapshot?.values
        return values !== null && typeof values === 'object' ? values : {}
      })()

      const orderedPlugins = React.useMemo(() => {
        const order = Array.isArray(currentOptions.order)
          ? currentOptions.order.filter((id) => typeof id === 'string')
          : []
        if (order.length === 0) return PLUGINS
        const rank = new Map(order.map((id, index) => [id, index]))
        const fallback = order.length
        return [...PLUGINS].sort(
          (a, b) => (rank.get(a.id) ?? fallback) - (rank.get(b.id) ?? fallback)
        )
      }, [currentOptions.order])

      React.useEffect(() => {
        let live = true
        setInventory((prev) => ({ ...prev, status: 'loading' }))
        const read = async () => {
          try {
            const result = await readInventory()
            if (!live) return
            if (result?.ok !== true) {
              setInventory({ status: 'error', entries: [], message: String(result?.error?.code ?? 'unknown') })
              return
            }
            // Agent presets mount their own plugin rows (`standard-noworkflow`
            // holds dsh-subagent-serializer). Read both surfaces or a preset-only
            // plugin looks missing.
            setInventory({
              status: 'ready',
              entries: result.value?.entries ?? [],
              presets: result.value?.agentPresets ?? []
            })
          } catch (error) {
            if (!live) return
            setInventory({ status: 'error', entries: [], message: error?.message ?? String(error) })
          }
        }
        void read()
        return () => { live = false }
      }, [readInventory, nonce])

      const byName = React.useMemo(() => {
        // A plugin can live in one of two places, and both count as installed:
        //   1. the Loader's own entries        -> inventory.entries
        //   2. inside an agent preset          -> inventory.agentPresets[].rows
        // (2) is not hypothetical: dsh-subagent-serializer is mounted inside the
        // `standard-noworkflow` preset, so it never appears in `entries`. A panel
        // that only read `entries` would report it "not installed" even though it
        // is the most load-bearing plugin on this machine.
        const map = new Map()
        for (const entry of inventory.entries) map.set(entry.moduleName, { ...entry, scope: 'root' })
        for (const preset of inventory.presets ?? []) {
          for (const row of preset.rows ?? []) {
            const existing = map.get(row.moduleName)
            // A preset row wins over a root row of the same module only when the
            // root row is absent; a module can legitimately be mounted in both.
            if (existing === undefined) {
              map.set(row.moduleName, { ...row, scope: 'preset', presetId: preset.id, presetName: preset.name })
            }
          }
        }
        return map
      }, [inventory.entries, inventory.presets])

      const failedHere = inventory.entries.filter((entry) => entry.fiberPhase === 'failed')

      return jsxs('div', {
        className: 'ph-page',
        children: [
          jsxs('div', {
            className: 'ph-head',
            children: [
              jsx('span', { className: 'ph-title', children: t('title') }),
              jsx('button', {
                type: 'button',
                className: 'ph-refresh',
                disabled: inventory.status === 'loading',
                onClick: () => setNonce((n) => n + 1),
                children: inventory.status === 'loading' ? t('refreshing') : t('refresh')
              })
            ]
          }),
          jsx('p', { className: 'ph-intro', children: t('intro') }),
          inventory.status === 'error'
            ? jsx('div', { className: 'ph-banner', children: t('errorInventory')(inventory.message ?? '') })
            : null,
          inventory.status === 'ready' && inventory.entries.length === 0
            ? jsx('div', { className: 'ph-banner', children: t('emptyInventory') })
            : null,
          failedHere.length > 0
            ? jsx('div', {
                className: 'ph-banner',
                children: failedHere.map((e) => `${e.moduleName}: ${e.diagnostic ?? 'failed'}`).join(' · ')
              })
            : null,
          orderedPlugins.map((plugin) =>
            jsx(PluginCard, {
              plugin,
              entry: byName.get(plugin.id),
              t,
              options: currentOptions,
              // Re-read after a successful write so the status row reflects the
              // runtime's answer, not the checkbox the user just clicked.
              setEnabled: async (id, next) => {
                const result = await setEnabled(id, next)
                if (result?.ok === true) setNonce((n) => n + 1)
                return result
              },
              // Config-backed switches (the preset-mounted serializer): write
              // through the same settings form the card below uses.
              setConfigSwitch: async (field, next) => {
                try {
                  await setOption(field, next)
                } finally {
                  setNonce((n) => n + 1)
                }
              }
            }, plugin.id)
          ),
          // The senior-adviser settings card lives here, not in Settings →
          // Built-in plugins. renderSlot's `{ only }` addresses exactly that one
          // registration, so any other plugin joining the sub-slot later would
          // need a different id — or a list render instead.
          jsxs('div', {
            className: 'ph-card',
            children: [
              jsxs('div', {
                className: 'ph-row',
                children: [
                  jsx('span', { className: 'ph-name', children: t('sectionAdviser') })
                ]
              }),
              jsx('p', { className: 'ph-role', children: t('sectionAdviserHint') }),
              renderSlot('plugin-hub.sections', {}, { only: 'plugin-hub.adviser' })
            ]
          })
        ]
      })
    }

    // ── sidebar glyph ──────────────────────────────────────────────────────
    /**
     * The panel-list glyph. Uses a plain glyph because the icon set this build
     * ships is not part of the public client contract (only `primitives` is,
     * and its icon exports change between releases).
     * @param props - the sidebar's requested size and selection state.
     */
    function HubPanelIcon({ size = 18 }) {
      return jsx('span', {
        'aria-hidden': 'true',
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size,
          height: size,
          fontSize: Math.round(size * 0.82),
          lineHeight: 1
        },
        children: '⧉'
      })
    }

    // ── settings card ──────────────────────────────────────────────────────
    /**
     * One labelled checkbox bound to the hub's own config form.
     *
     * Writes go through `form.mutate([{ op: 'set', path: [...], value }])` with
     * the revision the snapshot came with — the same optimistic-concurrency
     * contract the generated forms use, so a stale panel cannot clobber a newer
     * write from another window.
     */
    function Toggle({ label, hint, checked, disabled, onChange }) {
      return jsxs('label', {
        style: {
          display: 'flex',
          gap: 8,
          alignItems: 'flex-start',
          padding: '6px 0',
          cursor: disabled ? 'default' : 'pointer',
          opacity: disabled ? 0.55 : 1
        },
        children: [
          jsx('input', {
            type: 'checkbox',
            checked: checked === true,
            disabled,
            style: { marginTop: 3, flex: 'none' },
            onChange: (event) => onChange(event.target.checked)
          }),
          jsxs('span', {
            style: { display: 'flex', flexDirection: 'column', gap: 2 },
            children: [
              jsx('span', { style: { fontSize: 12.5 }, children: label }),
              hint === undefined
                ? null
                : jsx('span', { style: { fontSize: 11, opacity: 0.55, lineHeight: 1.5 }, children: hint })
            ]
          })
        ]
      })
    }

    /**
     * The settings card registered into the Plugins page's `plugins.item` list
     * (DSH 0.3.0; the old `settings.plugins.tab` slot was removed).
     *
     * Every field maps 1:1 to a `.volatile()` entry in this package's Config
     * schema. The card only writes what the schema declares — no invented
     * options, no file writes, no key storage.
     *
     * @param props - injected `form` handle, the translator, and the Plugins
     *   page's `view` (0.3.0 renders `summary` in the list card and `page` on
     *   the item's detail page; the summary must not draw the controls twice).
     */
    function PluginHubSettings({ form, t, view }) {
      const snapshot = React.useSyncExternalStore(
        (listener) => form.subscribe(listener),
        () => form.getSnapshot(),
        () => form.getSnapshot()
      )
      if (view === 'summary') {
        return jsx('span', { style: { fontSize: 11.5, opacity: 0.65 }, children: t('settingsIntro') })
      }
      const values = snapshot?.value ?? snapshot?.values ?? {}
      const revision = snapshot?.revision
      const busy = snapshot?.state === 'saving' || snapshot?.saving === true

      const set = async (path, value) => {
        try {
          await form.mutate([{ op: 'set', path: [path], value }], revision)
        } catch (error) {
          // A conflict is recoverable: the form re-reads on the next snapshot.
          // Surfacing it as a thrown error would blank the card, so swallow and
          // let the refreshed revision show the winner's value.
          void error
        }
      }

      return jsxs('div', {
        style: { padding: '4px 2px 12px', maxWidth: 680 },
        children: [
          jsx('p', {
            style: { fontSize: 12, lineHeight: 1.65, opacity: 0.72, margin: '0 0 12px' },
            children: t('settingsIntro')
          }),
          jsx(Toggle, {
            label: t('showContracts'),
            hint: t('showContractsHint'),
            checked: values.showContracts !== false,
            disabled: busy,
            onChange: (next) => set('showContracts', next)
          }),
          jsx(Toggle, {
            label: t('showSource'),
            hint: t('showSourceHint'),
            checked: values.showSource !== false,
            disabled: busy,
            onChange: (next) => set('showSource', next)
          }),
          jsx(Toggle, {
            label: t('compact'),
            hint: t('compactHint'),
            checked: values.compact === true,
            disabled: busy,
            onChange: (next) => set('compact', next)
          }),
          jsx('p', {
            style: { fontSize: 11, opacity: 0.5, marginTop: 12, lineHeight: 1.6 },
            children: t('settingsFootnote')
          })
        ]
      })
    }

    // ── activation ─────────────────────────────────────────────────────────
    // Cordis resolves `ctx.<service>` through a proxy whose getter throws
    //   cannot get property "remote" without inject
    // unless `remote` itself is declared. Declaring only the sub-namespace
    // ('remote.pluginInventory') is NOT enough — the sub-path is a view onto the
    // same `remote` service, so the parent has to be in `inject` too. Both are
    // listed here: `remote` for the access to succeed, `remote.pluginInventory`
    // so this entry waits until that namespace has actually been published.
    //
    // `layout` is deliberately absent: the sidebar owns panel selection, so this
    // half never calls ctx.layout — injecting an unused service would only make
    // the bundle wait on something it does not need.
    const inject = ['slots', 'locale', 'configForms', 'remote', 'remote.pluginInventory', 'remote.pluginManager']

    /**
     * Register the dictionary, the sidebar entry, the panel page, and the
     * settings card.
     * @param ctx - browser context exposing slots, locale, configForms, remote.
     */
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'plugin-hub: dictionaries')
      const t = ctx.locale.bind(NS)

      // The hub's own config form. The namespace is the entry id (`plugin-hub`),
      // which is what the settings card binds to.
      const form = ctx.configForms.get(PANEL_ID)

      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 90,
        label: () => t('panel'),
        locale: NS
      }, HubPanelIcon))

      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
        // The page hosts other plugins' cards through one list slot; declaring
        // it in `children` is what makes `renderSlot('plugin-hub.sections', …)`
        // resolve inside PluginHubPage.
        children: {
          'plugin-hub.sections': {
            kind: 'list',
            scope: 'root'
          }
        },
        inject: () => ({
          // Live Loader + preset rows — the same seam Settings → Plugins binds to.
          readInventory: () => ctx.remote.pluginInventory.list(),
          // The hub's display options, live so the panel follows the card.
          readOptions: () => form.getSnapshot(),
          subscribeOptions: (listener) => form.subscribe(listener),
          // The host's own enable/disable path. Addresses root-plane patch rows
          // only; a preset row throws `unknown-plugin`, which the card avoids by
          // not rendering a switch for it.
          setEnabled: (id, enabled) => ctx.remote.pluginManager.setPluginEnabled(id, enabled),
          // Write one field of this panel's own config (used by config-backed
          // switches such as the serializer kill switch).
          setOption: (field, value) => form.set(field, value)
        })
      }, PluginHubPage))

      ctx.slots.inject('plugins.item', () => ctx.slots.register({
        name: 'plugins.item',
        id: PANEL_ID,
        order: 60,
        label: () => t('panel'),
        locale: NS,
        inject: () => ({ form })
      }, PluginHubSettings))
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  }
})
