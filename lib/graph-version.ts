import type { Graph } from './engine'

export function sameGraph(draft: Graph | undefined, published: Graph | undefined) {
  return JSON.stringify(draft) === JSON.stringify(published)
}

export function versionMatch(draft: Graph, published?: Graph): 'exact' | 'layout' | 'draft' {
  if (!published) return 'draft'
  if (sameGraph(draft, published)) return 'exact'
  // Coordinates affect the saved canvas, not which steps run or what they produce.
  const execution = (graph: Graph) => ({
    ...graph,
    steps: graph.steps.map(({ x: _x, y: _y, ...step }) => step),
  })
  return JSON.stringify(execution(draft)) === JSON.stringify(execution(published))
    ? 'layout'
    : 'draft'
}
