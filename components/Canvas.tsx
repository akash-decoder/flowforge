import { useEffect, useRef, useState } from 'react'
import {
  Background,
  ReactFlow,
  ReactFlowProvider,
  Handle,
  Position,
  useReactFlow,
  useNodesState,
  Panel,
  MiniMap,
  type Node,
  type NodeProps,
  type Connection,
} from '@xyflow/react'
import {
  Database,
  Braces,
  Mail,
  GitFork,
  Zap,
  Plus,
  Minus,
  Maximize,
  Map as MapIcon,
  Trash2,
  Check,
  GripVertical,
  ChevronRight,
} from 'lucide-react'
import { kinds, type Graph, type Link, type Step } from '../lib/engine'
import { makeStep } from '../lib/templates'

export const meta = {
  trigger: { name: 'Trigger', icon: Zap, color: '#7950e8', bg: '#f0eaff' },
  condition: { name: 'Condition', icon: GitFork, color: '#cc7100', bg: '#fff1d8' },
  transform: { name: 'Transform', icon: Braces, color: '#ca4788', bg: '#fce7f1' },
  record: { name: 'Save record', icon: Database, color: '#216be3', bg: '#e6f0ff' },
  notify: { name: 'Notification', icon: Mail, color: '#008d73', bg: '#d9f7ed' },
}
export function SymbolBox({ kind }: { kind: Step['kind'] }) {
  const m = meta[kind],
    Icon = m.icon
  return (
    <span className="symbol" style={{ color: m.color, background: m.bg }}>
      <Icon size={21} strokeWidth={2} />
    </span>
  )
}
type CardNode = Node<{ step: Step; active: boolean; visited: boolean }, 'card'>
function Card({ data: { step: s, active, visited } }: NodeProps<CardNode>) {
  const m = meta[s.kind]
  const summary =
    s.kind === 'trigger'
      ? 'Manual or webhook'
      : s.kind === 'condition'
        ? s.field +
          ' ' +
          { equals: '=', below: '<', 'at least': '≥', contains: 'contains' }[s.op] +
          ' ' +
          s.value
        : s.kind === 'transform'
          ? s.field + ' ← ' + s.value
          : s.kind === 'notify'
            ? 'Message preview'
            : s.value
  return (
    <div className={'step ' + (active ? 'active ' : '') + (visited ? 'visited' : '')}>
      {s.kind !== 'trigger' && <Handle type="target" position={Position.Left} />}
      <div className="nodehead">
        <SymbolBox kind={s.kind} />
        <div>
          <small style={{ color: m.color }}>{m.name}</small>
          <b>{s.label || 'Untitled step'}</b>
        </div>
        {visited ? <Check size={16} color="#008d73" /> : <ChevronRight size={15} color="#9397a6" />}
      </div>
      <div className="summary">{summary}</div>
      {s.kind === 'condition' ? (
        (['yes', 'no'] as const).map((p, i) => (
          <Handle
            key={p}
            type="source"
            position={Position.Right}
            id={p}
            style={{ top: i ? '76%' : '24%', background: i ? '#e28584' : '#26ac89' }}
          />
        ))
      ) : (
        <Handle id="next" type="source" position={Position.Right} />
      )}
    </div>
  )
}
const nodeTypes = { card: Card }
type Props = {
  graph: Graph
  edit: (g: Graph) => void
  select: (id: string) => void
  selected: string
  visited: string[]
  fit: number
}
export default function Canvas(p: Props) {
  return (
    <ReactFlowProvider>
      <Board {...p} />
    </ReactFlowProvider>
  )
}
function Board({ graph: g, edit, select, selected, visited, fit }: Props) {
  const rf = useReactFlow<CardNode>()
  const [map, showMap] = useState(false),
    [palette, showPalette] = useState(false),
    [zoom, setZoom] = useState(1)
  const [edge, chooseEdge] = useState('')
  const [list, setList] = useState(false)
  useEffect(() => {
    if (window.innerWidth <= 720) setList(true)
  }, [])
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      void rf.fitView({ padding: 0.13, maxZoom: 1.15 })
    })
    if (wrap.current) observer.observe(wrap.current)
    return () => observer.disconnect()
  }, [rf])
  const wrap = useRef<HTMLDivElement>(null)
  const [nodes, setNodes, onNodesChange] = useNodesState<CardNode>([])
  useEffect(() => {
    setNodes(
      g.steps.map((step) => ({
        id: step.id,
        position: { x: step.x, y: step.y },
        type: 'card',
        data: { step, active: selected === step.id, visited: visited.includes(step.id) },
      })),
    )
  }, [g, visited, selected, setNodes])
  function center() {
    void rf.fitView({ padding: 0.13, maxZoom: 1.15, duration: 230 })
  }
  useEffect(() => {
    const t = setTimeout(() => {
      void rf.fitView({ padding: 0.13, maxZoom: 1.15 })
    }, 100)
    return () => clearTimeout(t)
  }, [g.id, fit, rf])
  function insert(kind: Step['kind'], px?: number, py?: number) {
    const box = wrap.current!.getBoundingClientRect()
    let { x, y } = rf.screenToFlowPosition({
      x: px ?? box.left + box.width / 2,
      y: py ?? box.top + box.height / 2,
    })
    x -= 112
    y -= 52
    while (g.steps.some((s) => Math.abs(s.x - x) < 240 && Math.abs(s.y - y) < 120)) y += 145
    const step = makeStep(kind, crypto.randomUUID(), Math.round(x), Math.round(y))
    if (g.steps.length >= 32) {
      alert('A workflow can have up to 32 steps.')
      return
    }
    edit({ ...g, steps: [...g.steps, step] })
    select(step.id)
    showPalette(false)
    setTimeout(center, 100)
  }
  function connect(c: Connection) {
    if (!c.source || !c.target || c.source === c.target) return
    const link: Link = {
      from: c.source,
      to: c.target,
      port: (c.sourceHandle || 'next') as Link['port'],
    }
    edit({
      ...g,
      links: [...g.links.filter((l) => l.from !== link.from || l.port !== link.port), link],
    })
  }
  const edges = g.links.map((l) => {
    const id = l.from + ':' + l.port
    const color = l.port === 'yes' ? '#23a683' : l.port === 'no' ? '#df8885' : '#969db6'
    return {
      id,
      source: l.from,
      target: l.to,
      sourceHandle: l.port,
      style: { stroke: edge === id ? '#694de5' : color, strokeWidth: edge === id ? 3 : 2 },
      label: l.port === 'next' ? undefined : l.port === 'yes' ? 'Yes' : 'No',
      labelBgStyle: { fill: l.port === 'yes' ? '#dcf7ec' : '#ffebeb' },
      labelStyle: { fill: l.port === 'yes' ? '#087455' : '#ae4150', fontWeight: 650, fontSize: 12 },
      labelBgBorderRadius: 6,
      labelBgPadding: [8, 4] as [number, number],
    }
  })
  function disconnect() {
    edit({ ...g, links: g.links.filter((l) => l.from + ':' + l.port !== edge) })
    chooseEdge('')
  }
  return (
    <div
      className="canvas"
      ref={wrap}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const kind = e.dataTransfer.getData('flow/step') as Step['kind']
        if (kind && kinds.includes(kind) && kind !== 'trigger') insert(kind, e.clientX, e.clientY)
      }}
    >
      <button
        className="mode raised"
        onClick={() => {
          setList(!list)
          setTimeout(center, 120)
        }}
      >
        {list ? 'Canvas' : 'List view'}
      </button>
      {list && (
        <div className="stepList">
          {g.steps.map((s) => (
            <button
              key={s.id}
              onClick={() => {
                showPalette(false)
                select(s.id)
              }}
            >
              <SymbolBox kind={s.kind} />
              <div>
                <b>{s.label}</b>
                <small>
                  {g.links
                    .filter((l) => l.from === s.id)
                    .map((l) => l.port + ' → ' + g.steps.find((x) => x.id === l.to)?.label)
                    .join(' · ') || 'End of branch'}
                </small>
              </div>
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
      <div className="adder">
        <button
          className="add raised"
          onClick={() => showPalette(!palette)}
          aria-expanded={palette}
        >
          <Plus size={17} />
          Add step
        </button>
        {palette && (
          <div className="palette raised">
            <h4>Choose a step</h4>
            {kinds.slice(1).map((k) => (
              <button
                key={k}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('flow/step', k)}
                onClick={() => insert(k)}
              >
                <SymbolBox kind={k} />
                {meta[k].name}
                <GripVertical size={15} />
              </button>
            ))}
          </div>
        )}
      </div>
      <ReactFlow<CardNode>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onConnect={connect}
        nodesConnectable
        minZoom={0.18}
        maxZoom={1.7}
        deleteKeyCode={null}
        onMove={(_, v) => setZoom(v.zoom)}
        onNodeDragStop={(_, node) => {
          if (g.steps.some((s) => s.id === node.id))
            edit({
              ...g,
              steps: g.steps.map((s) =>
                s.id === node.id
                  ? {
                      ...s,
                      x: Math.max(-5000, Math.min(5000, node.position.x)),
                      y: Math.max(-5000, Math.min(5000, node.position.y)),
                    }
                  : s,
              ),
            })
        }}
        onNodeClick={(_, n) => {
          select(n.id)
          chooseEdge('')
          showPalette(false)
        }}
        onEdgeClick={(_, e) => {
          chooseEdge(e.id)
          select('')
        }}
        onPaneClick={() => {
          select('')
          chooseEdge('')
          showPalette(false)
        }}
        onNodeDoubleClick={(_, n) => select(n.id)}
      >
        <Background gap={22} size={1.3} color="#ccd0df" />

        {edge && edges.some((e) => e.id === edge) && (
          <Panel position="top-center">
            <button className="raised danger" onClick={disconnect}>
              <Trash2 size={15} />
              Disconnect
            </button>
          </Panel>
        )}
        <Panel position="bottom-left">
          <div className="tools raised">
            <button aria-label="Zoom out" onClick={() => rf.zoomOut()}>
              <Minus />
            </button>
            <span>{Math.round(zoom * 100)}%</span>
            <button aria-label="Zoom in" onClick={() => rf.zoomIn()}>
              <Plus />
            </button>
            <i />
            <button aria-label="Fit workflow" onClick={center}>
              <Maximize />
            </button>
            <button aria-label="Toggle map" onClick={() => showMap(!map)}>
              <MapIcon />
            </button>
          </div>
        </Panel>
        {map && (
          <MiniMap
            pannable
            zoomable
            nodeColor={(n) => meta[(n as CardNode).data.step.kind].color}
          />
        )}
      </ReactFlow>
    </div>
  )
}
