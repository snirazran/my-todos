// Server-render the actual editor without a browser, store account or campaign writes.
// Run with Node 24 from the project root.
import { createRequire, registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const source = new URL('../src/', import.meta.url);
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith('@/') || (context.parentURL?.startsWith(source.href) && name.startsWith('.'))) {
      const base = name.startsWith('@/') ? new URL(name.slice(2), source) : new URL(name, context.parentURL);
      for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
        const url = base.href + ext;
        if (existsSync(new URL(url)) && /\.(tsx?|css)$/.test(url)) {
          return { url, format: 'commonjs', shortCircuit: true };
        }
      }
    }
    return next(name, context);
  },
  load(url, context, next) {
    if (url.startsWith(source.href) && url.endsWith('.css')) {
      return { format: 'commonjs', shortCircuit: true, source: 'module.exports = {}' };
    }
    if (url.startsWith(source.href) && /\.tsx?$/.test(url)) {
      const result = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
        fileName: fileURLToPath(url),
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
      });
      return { format: 'commonjs', shortCircuit: true, source: result.outputText };
    }
    return next(url, context);
  },
});

const { CampaignCanvasEditor } = require('@/components/ui/admin/CampaignCanvasEditor');
const { CAMPAIGN_STARTERS } = require('@/components/ui/admin/campaigns/starters');
const { CountdownFields } = require('@/components/ui/admin/campaigns/BundleBuilder');
const { DEFAULT_CANVAS, DEFAULT_CAPS, DEFAULT_RIVE, createElement } = require('@/lib/campaigns/types');
const draft = CAMPAIGN_STARTERS.find((s) => s.key === 'choice').build({
  id: 'test', template: 'canvas', assets: [], canvas: DEFAULT_CANVAS, caps: DEFAULT_CAPS, rive: DEFAULT_RIVE,
});
draft.canvas.elements.push(createElement('button', 4));
const noop = () => {};
function editor(index) {
  const html = renderToStaticMarkup(h(CampaignCanvasEditor, {
    selectedId: draft.canvas.elements[index]?.id, campaign: draft, canvas: draft.canvas,
    onSelect: noop, onChange: noop, onUpload: noop, riveContents: {}, library: [],
    actionEnv: { offers: { products: [], rewardCatalog: [], catalog: null }, catalog: [] },
    renderTimer: (timer, update) => h(CountdownFields, { draft, timer, update, patch: noop }),
  }));
  const visible = html.replace(/<details[^>]*>[\s\S]*?<\/details>/g, '').replace(/<[^>]*>/g, ' ');
  assert.doesNotMatch(visible, /Reported in stats|Letter spacing|X %|Rotation|Typeface/);
  return visible;
}
test('artwork opens with both product slots', () => {
  assert.equal(draft.offer.customArtwork, true);
  assert.match(editor(-1), /Upload artwork.*Left bundle.*Choose product.*Right bundle.*Choose product/);
});
test('timer starts with duration presets and hides minute math', () => {
  const text = editor(1);
  assert.match(text, /Countdown.*24h.*48h.*72h.*Custom/);
  assert.doesNotMatch(text, /2880|Choose a product|When tapped/);
});
test('purchase and ordinary buttons have different primary controls', () => {
  assert.match(editor(2), /Choose a product.*Price only.*Tap area/);
  assert.match(editor(4), /Text.*When tapped/);
});
