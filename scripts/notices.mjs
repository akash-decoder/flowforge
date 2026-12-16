import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
// Collect attribution for modules included by esbuild, including bundled fonts.
export function notices(inputs) {
  const roots = new Set(
    Object.keys(inputs)
      .map((p) => p.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0])
      .filter(Boolean),
  )
  const texts = []
  for (const root of roots) {
    const file = [
      'LICENSE',
      'LICENSE.md',
      'LICENSE.txt',
      'license',
      'LICENSE-MIT',
      'LICENSE-MIT.txt',
      'LICENSE.md.txt',
    ]
      .map((f) => join(root, f))
      .find(existsSync)
    if (file) texts.push(root.slice(13) + '\n' + readFileSync(file, 'utf8'))
    else console.warn('No license file found for ' + root)
  }
  return texts.join('\n\n')
}
