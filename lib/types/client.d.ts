/**
 * dsh-plugin-hub — browser half type surface.
 *
 * A hand-written client bundle in the platform's `window.__ModuleLoader__`
 * factory format. It registers a sidebar entry (`sidebar.panellist`), the
 * panel body (`main`, with the `plugin-hub.sections` child list), and the
 * Plugins-page settings card (`plugins.item`).
 *
 * @module dsh-plugin-hub/client
 */
import type { Context } from '@deepseek-ai/cordis'

/** Required client services (services, not packages). */
export declare const inject: readonly [
  'slots',
  'locale',
  'configForms',
  'remote',
  'remote.pluginInventory',
  'remote.pluginManager'
]
/**
 * Register the sidebar entry, panel page, and settings card.
 * @param ctx - client context.
 */
export declare function apply(ctx: Context): void

export {}
