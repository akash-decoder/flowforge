import type { Step, Graph } from './engine'
export const example = {
  name: 'Alex Morgan',
  email: 'alex@example.com',
  budget: 4200,
  service: 'Web design',
}
export const config = {
  trigger: ['New inquiry', '', ''],
  condition: ['Check budget', 'budget', '3000'],
  transform: ['Format subject', 'subject', 'New request from {{name}}'],
  record: ['Save lead', '', 'Qualified leads'],
  notify: ['Notify team', '', 'New lead: {{name}} · {{service}}'],
}
export function makeStep(kind: Step['kind'], id: string, x: number, y: number): Step {
  const [label, field, value] = config[kind]
  return { kind, id, x, y, label, field, op: 'at least', value }
}
export function template(id: string, mode = 'leads'): Graph {
  const start = makeStep('trigger', 'start', 0, 145)
  if (mode === 'blank')
    return {
      name: 'Untitled workflow',
      id,
      steps: [{ ...start, label: 'Manual input' }],
      links: [],
    }
  if (mode === 'subject')
    return {
      name: 'Inquiry summary',
      id,
      steps: [
        start,
        makeStep('transform', 'subject', 318, 145),
        { ...makeStep('notify', 'send', 636, 145), value: '{{subject}}' },
      ],
      links: [
        { from: 'start', to: 'subject', port: 'next' },
        { from: 'subject', to: 'send', port: 'next' },
      ],
    }
  return {
    id,
    name: 'Lead qualification',
    steps: [
      start,
      makeStep('condition', 'budget', 310, 145),
      makeStep('record', 'save', 650, 0),
      makeStep('notify', 'team', 957, 0),
      { ...makeStep('record', 'follow', 650, 290), label: 'Add to nurture', value: 'Nurture list' },
    ],
    links: [
      { from: 'start', to: 'budget', port: 'next' },
      { from: 'budget', to: 'save', port: 'yes' },
      { from: 'budget', to: 'follow', port: 'no' },
      { from: 'save', to: 'team', port: 'next' },
    ],
  }
}
