import { notices } from './notices.mjs'
import { build } from 'esbuild'
import { writeFileSync, mkdirSync } from 'node:fs'
const bundle = await build({
  stdin: {
    contents:
      "import React from 'react';import {createRoot} from 'react-dom/client';import '@xyflow/react/dist/style.css';import './app/style.css';import Studio from './components/Studio';createRoot(document.getElementById('root')).render(<Studio/>);",
    loader: 'tsx',
    resolveDir: process.cwd(),
  },
  define: { 'process.env.NEXT_PUBLIC_OFFLINE': '"true"', 'process.env.NODE_ENV': '"production"' },
  bundle: true,
  metafile: true,
  write: false,
  minify: true,
  outdir: 'dist',
  loader: { '.woff2': 'dataurl' },
  legalComments: 'inline',
})
const get = (ext) => bundle.outputFiles.find((f) => f.path.endsWith(ext)).text
mkdirSync('dist', { recursive: true })
writeFileSync(
  'dist/FlowForge.html',
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FlowForge · Offline studio</title><style>' +
    get('.css') +
    '</style></head><body><div id="root"></div><script>' +
    get('.js').replace(/<\/script/gi, '<\\/script') +
    '</script></body></html><!--' +
    notices(bundle.metafile.inputs).replaceAll('--', '- -') +
    '-->',
)
