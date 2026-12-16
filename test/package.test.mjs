// Package metadata guard: every `exports` target (including `types`) must
// exist in the repository. The client bundle is plain JS, but the package
// advertises TypeScript entry points, so a missing declaration file is a
// broken contract for consumers and packagers.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))

test('every package export target exists, including types', () => {
  const targets = []
  for (const value of Object.values(pkg.exports)) {
    if (typeof value === 'string') {
      targets.push(value)
      continue
    }
    for (const target of Object.values(value)) targets.push(target)
  }
  for (const target of targets) {
    assert.ok(existsSync(resolve(root, target)), `missing export target: ${target}`)
  }
  assert.ok(targets.includes('./lib/types/index.d.ts'))
  assert.ok(targets.includes('./lib/types/client.d.ts'))
})
