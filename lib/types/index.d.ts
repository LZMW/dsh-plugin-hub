/**
 * dsh-plugin-hub — host (Node) half type surface.
 *
 * The plugin is a Cordis function plugin: `{ name, inject, Config, apply }`.
 * `apply()` is intentionally side-effect free: the browser half reads the live
 * Loader through `remote.pluginInventory`, while the config schema is consumed
 * by the settings card through `configForms`.
 *
 * @module dsh-plugin-hub
 */
import type Schema from '@deepseek-ai/schemastery'

/** Hub display and runtime options; every field is `.volatile()`. */
export interface PluginHubConfig {
  /** Show the dependency-contract and failure-symptom tables under each card. */
  showContracts: boolean
  /** Show local working-copy paths and repository addresses. */
  showSource: boolean
  /** Compact mode: keep only status rows and role descriptions. */
  compact: boolean
  /** Plugin ids in display order; empty = built-in order. */
  order: string[]
  /** Runtime kill switch read by `dsh-subagent-serializer`. */
  serializerEnabled: boolean
}

/** One `[label, detail]` pair rendered in a card's contract/symptom table. */
export type PluginHubRow = readonly [label: string, detail: string]

/** Metadata for one locally built plugin shown in the hub. */
export interface PluginHubEntry {
  id: string
  name: string
  role: string
  mount: string
  note: string
  configSwitch?: string
  source: string
  repo: string
  contracts: readonly PluginHubRow[]
  symptoms: readonly PluginHubRow[]
}

/** Plugin name registered with the Loader. */
export declare const name: 'plugin-hub'
/** No host services are injected. */
export declare const inject: readonly []
/** Config schema (schemastery). */
export declare const Config: Schema<PluginHubConfig>
/** Metadata for the five locally built plugins tracked by the hub. */
export declare const PLUGINS: readonly PluginHubEntry[]
/** Intentionally side-effect free host activation. */
export declare function apply(): void

export {}
