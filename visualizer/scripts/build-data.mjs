import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const out = path.resolve(here, '../src/workflows.json');
const sources = [
  ['content', 'RSS · Content Intelligence', '01-telegram-content-intelligence-orm.json'],
  ['moderation', 'Telegram · Moderation & Publish', '02-telegram-moderation-publish-orm.json'],
];
const forbidden = /(?:https?:\/\/|\b(?:api[_-]?key|password|secret|bearer|credential|authorization|token)\b|\$env\b|\b[A-Za-z0-9_-]{36,}\b)/i;
function safeName(text) {
  if (typeof text !== 'string' || text.length > 90 || forbidden.test(text) || /[\r\n<>]/.test(text)) {
    throw new Error('Unsafe node name detected; review workflow names before publishing.');
  }
  return text;
}
function category(type) {
  const value = String(type).toLowerCase();
  if (value.includes('trigger') || value.includes('rssfeed')) return 'source';
  if (value.includes('langchain') || value.includes('chatopenai')) return 'ai';
  if (value.endsWith('.if') || value.endsWith('.switch')) return 'decision';
  if (value.endsWith('.httprequest')) return 'api';
  if (value.endsWith('.code')) return 'logic';
  return 'other';
}
const workflows = sources.map(([id, title, filename]) => {
  const raw = JSON.parse(fs.readFileSync(path.join(root, 'workflows', filename), 'utf8'));
  if (!Array.isArray(raw.nodes) || typeof raw.connections !== 'object') throw new Error('Invalid workflow export');
  const names = new Set(raw.nodes.map(n => safeName(n.name)));
  if (names.size !== raw.nodes.length) throw new Error('Duplicate node names');
  const nodes = raw.nodes.map((n, i) => {
    if (!Array.isArray(n.position) || !n.position.every(Number.isFinite)) throw new Error('Invalid node position');
    return { id: i, name: safeName(n.name), category: category(n.type), type: String(n.type).split(".").pop().replace(/[^a-zA-Z0-9]/g,""), x: n.position[0], y: n.position[1] };
  });
  const byName = new Map(nodes.map(n => [n.name, n.id]));
  const edges = [];
  for (const [from, outputs] of Object.entries(raw.connections)) {
    if (!byName.has(from)) throw new Error('Unknown source node');
    for (const [kind, slots] of Object.entries(outputs)) {
      if (kind !== 'main' && !kind.startsWith('ai_')) continue;
      for (const [branch, targets] of slots.entries()) {
        if (!Array.isArray(targets)) continue;
        for (const link of targets) {
          if (!byName.has(link.node)) throw new Error('Unknown target node');
          edges.push({ from: byName.get(from), to: byName.get(link.node), branch, auxiliary: kind !== 'main' });
        }
      }
    }
  }
  return { id, title, nodes, edges };
});
fs.writeFileSync(out, JSON.stringify(workflows, null, 2) + '\n');
console.log('Generated sanitized graph:', workflows.map(w => w.title + ': ' + w.nodes.length + ' nodes, ' + w.edges.length + ' edges').join(' | '));
