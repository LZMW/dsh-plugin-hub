// Client-half smoke test for dsh-plugin-hub (DSH 0.3.0).
//
// No browser: a fake module loader + fake React evaluate the bundle and a fake
// ctx captures the slot registrations. Guarded regressions:
//   * sidebar.panellist id == main key (otherwise the icon opens nothing)
//   * DSH 0.3.0 removed `settings.plugins.tab`; the settings card must target
//     the Plugins page's `plugins.item` slot instead
//   * the manifest tracks all five local plugins (including md2img)
//
//   node --test test/client.test.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'

const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')

function loadClient() {
  const loads = []
  const React = {
    useState: (value) => [typeof value === 'function' ? value() : value, () => {}],
    useEffect: () => {},
    useMemo: (factory) => factory(),
    useCallback: (fn) => fn,
    useRef: (value) => ({ current: value }),
    useSyncExternalStore: (subscribe, getSnapshot) => {
      subscribe(() => {})
      return getSnapshot()
    }
  }
  const jsxRuntime = {
    jsx: (type, props) => ({ type, props }),
    jsxs: (type, props) => ({ type, props })
  }
  const sandbox = {
    window: { __ModuleLoader__: { load: (entry) => loads.push(entry) } },
    document: undefined,
    console,
    setTimeout,
    clearTimeout
  }
  sandbox.globalThis = sandbox
  createContext(sandbox)
  runInContext(source, sandbox, { filename: 'client.js' })
  assert.equal(loads.length, 1, 'bundle must call __ModuleLoader__.load once')
  assert.equal(loads[0].id, 'dsh-plugin-hub')
  return loads[0].factory((name) => {
    if (name === 'react') return React
    if (name === 'react/jsx-runtime') return jsxRuntime
    throw new Error('unexpected require: ' + name)
  })
}

/** Walk a fake jsx tree and collect nodes matching `predicate`. */
function collectNodes(node, predicate, out = []) {
  if (node === null || node === undefined || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const child of node) collectNodes(child, predicate, out)
    return out
  }
  if (predicate(node)) out.push(node)
  if (node.props) collectNodes(node.props.children, predicate, out)
  return out
}

test('client bundle loads and declares the guarded inject set', () => {
  const exported = loadClient()
  const inject = Array.from(exported.inject)
  for (const name of [
    'slots',
    'locale',
    'configForms',
    'remote',
    'remote.pluginInventory',
    'remote.pluginManager'
  ]) {
    assert.ok(inject.includes(name), `missing inject: ${name}`)
  }
})

test('apply() registers sidebar entry, main page, and the 0.3.0 plugins.item settings card', () => {
  const exported = loadClient()
  const registrations = []
  const injections = []
  const ctx = {
    effect: (fn) => { fn() },
    locale: {
      register: () => () => {},
      bind: () => (key) => key
    },
    configForms: {
      get: () => ({
        getSnapshot: () => ({ value: {}, revision: 0 }),
        subscribe: () => () => {},
        set: async () => true,
        mutate: async () => true
      })
    },
    remote: {},
    slots: {
      inject(name, factory) {
        injections.push(name)
        return factory()
      },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      }
    }
  }
  exported.apply(ctx)
  assert.deepEqual(injections.sort(), ['main', 'plugins.item', 'sidebar.panellist'])
  assert.ok(!injections.includes('settings.plugins.tab'), 'removed 0.2.x slot must not be targeted')

  const sidebar = registrations.find((item) => item.options.name === 'sidebar.panellist')
  const page = registrations.find((item) => item.options.name === 'main')
  const settings = registrations.find((item) => item.options.name === 'plugins.item')
  assert.ok(sidebar && page && settings, 'all three registrations must exist')
  assert.equal(sidebar.options.id, 'plugin-hub')
  assert.equal(page.options.key, 'plugin-hub')
  assert.equal(sidebar.options.id, page.options.key)
  assert.ok(page.options.children && page.options.children['plugin-hub.sections'], 'sub-slot must be declared')
  assert.equal(settings.options.id, 'plugin-hub')
  assert.equal(typeof settings.component, 'function')
})

test('manifest covers all five local plugins and uses the consolidated D: paths', () => {
  for (const id of [
    'dsh-subagent-serializer',
    'team-delegate',
    'dsh-role-guard',
    'dsh-senior-adviser',
    'dsh-md2img-launcher'
  ]) {
    assert.ok(source.includes(`id: '${id}'`), `manifest missing ${id}`)
  }
  assert.ok(source.includes('D:\\\\dsh-plugins\\\\dsh-md2img-launcher'))
  assert.ok(source.includes("stateConditional"))
})

test('settings card subscribes to the form store and writes through mutate', async () => {
  const exported = loadClient()
  const snapshot = { value: { showContracts: true, showSource: true, compact: false }, revision: 4 }
  let subscriptions = 0
  const mutations = []
  const form = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      subscriptions += 1
      void listener
      return () => {}
    },
    mutate: async (ops, revision) => {
      mutations.push({ ops, revision })
      return true
    }
  }
  const registrations = []
  const ctx = {
    effect: (fn) => { fn() },
    locale: { register: () => () => {}, bind: () => (key) => key },
    configForms: { get: () => form },
    remote: {},
    slots: {
      inject: (_name, factory) => factory(),
      register: (options, component) => {
        registrations.push({ options, component })
        return () => {}
      }
    }
  }
  exported.apply(ctx)
  const settings = registrations.find((item) => item.options.name === 'plugins.item')
  const tree = settings.component({ form, t: (key) => key, view: 'page' })
  assert.ok(subscriptions > 0, 'settings card must subscribe to form changes')
  const toggles = collectNodes(
    tree,
    (node) => typeof node.type === 'function' && typeof node.props?.onChange === 'function'
  )
  assert.equal(toggles.length, 3)
  const firstToggle = toggles[0].type(toggles[0].props)
  const inputs = collectNodes(firstToggle, (node) => node.type === 'input')
  assert.equal(inputs.length, 1)
  inputs[0].props.onChange({ target: { checked: false } })
  await Promise.resolve()
  assert.equal(mutations.length, 1)
  assert.equal(mutations[0].revision, 4)
  // The bundle runs in a VM realm, so its objects have a different
  // Object.prototype; normalize before a structural assertion.
  assert.deepEqual(JSON.parse(JSON.stringify(mutations[0].ops)), [
    { op: 'set', path: ['showContracts'], value: false }
  ])
})

test('main page follows the config store and honors the order option', () => {
  const exported = loadClient()
  const snapshot = {
    value: { order: ['dsh-md2img-launcher', 'dsh-subagent-serializer'] },
    revision: 1
  }
  let subscriptions = 0
  const form = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      subscriptions += 1
      void listener
      return () => {}
    },
    mutate: async () => true
  }
  const registrations = []
  const ctx = {
    effect: (fn) => { fn() },
    locale: { register: () => () => {}, bind: () => (key) => key },
    configForms: { get: () => form },
    remote: {},
    slots: {
      inject: (_name, factory) => factory(),
      register: (options, component) => {
        registrations.push({ options, component })
        return () => {}
      }
    }
  }
  exported.apply(ctx)
  const page = registrations.find((item) => item.options.name === 'main')
  const inject = page.options.inject()
  const tree = page.component({ ...inject, t: (key) => key, renderSlot: () => null })
  assert.ok(subscriptions > 0, 'main page must subscribe to the config form')
  const ids = collectNodes(tree, (node) => node.props?.plugin?.id !== undefined)
    .map((node) => node.props.plugin.id)
  assert.deepEqual(ids, [
    'dsh-md2img-launcher',
    'dsh-subagent-serializer',
    'team-delegate',
    'dsh-role-guard',
    'dsh-senior-adviser'
  ])
})
