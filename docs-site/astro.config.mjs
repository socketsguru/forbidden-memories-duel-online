import { globSync } from 'node:fs';
import { unified } from '@astrojs/markdown-remark';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { renderMermaidSVG } from 'beautiful-mermaid';
import { visit } from 'unist-util-visit';
import navigation from '../docs/docs.json' with { type: 'json' };

function mermaidDiagrams() {
  return (tree) => {
    visit(tree, 'code', (node, index, parent) => {
      if (node.lang !== 'mermaid') return;
      const svg = renderMermaidSVG(node.value, { bg: '#17131f', fg: '#f6f1e4', accent: '#f0c040' });
      parent.children[index] = {
        type: 'paragraph',
        children: [{ type: 'image', alt: node.meta || 'Diagrama Mermaid', url: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') }],
      };
    });
  };
}

const groups = navigation.navigation.groups.map(({ group, pages }) => ({
  label: group,
  items: pages.map((slug) => ({ slug })),
}));
const known = new Set(groups.flatMap(({ items }) => items.map(({ slug }) => slug)));
const extra = globSync('**/*.md', { cwd: new URL('../docs/', import.meta.url) })
  .map((path) => path.slice(0, -3))
  .filter((slug) => slug !== 'index' && !known.has(slug))
  .sort();

export default defineConfig({
  site: 'https://docs.yugi.durazno.org',
  markdown: { processor: unified({ remarkPlugins: [mermaidDiagrams] }) },
  integrations: [starlight({
    title: 'Forbidden Memories Online',
    defaultLocale: 'root',
    locales: { root: { label: 'Español', lang: 'es' } },
    social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/socketsguru/forbidden-memories-duel-online' }],
    customCss: ['./src/theme.css'],
    sidebar: [{ slug: 'index' }, ...groups, ...extra.map((slug) => ({ slug }))],
  })],
});
