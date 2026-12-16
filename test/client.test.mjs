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
    useRef: (value) => ({ current: value })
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
