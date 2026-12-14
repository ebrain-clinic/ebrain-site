import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from 'parse5';

const origin = 'https://www.ebrain.clinic';
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const pages = await json('src/pages.json');
const posts = await json('dist/blog/posts.json');
const faq = await json('faq/faq.json');
const baseline = await json('tests/legal-baseline.json');
const xml = await readFile('dist/sitemap.xml', 'utf8');
const attr = (node, name) => node.attrs?.find(a => a.name === name)?.value;
const nodes = node => [node, ...(node.childNodes ?? []).flatMap(nodes)];
const text = node => {
  if (node.nodeName === '#text') return node.value;
  if (['style', 'script', 'noscript'].includes(node.tagName)) return '';
  const value = (node.childNodes ?? []).map(text).join('');
  return /^(article|section|div|p|h[1-6]|li|ul|ol|details|summary|br)$/.test(node.tagName) ? ' '+value+' ' : value;
};
const normalized = node => text(node).replace(/\s+/gu, ' ').trim();
const routeFile = path => join('dist', path, path.endsWith('/') ? 'index.html' : '');
const expected = new Map(Object.entries(pages));
expected.set('/proposta-layout/', { noindex: true });
for (const post of posts) expected.set(`/blog/${post.slug}/`, { post });
const documents = new Map();

for (const [route] of expected) {
  const errors = [];
  const source = await readFile(routeFile(route), 'utf8');
  const document = parse(source, { onParseError: error => errors.push(error) });
  documents.set(route, { elements: nodes(document).filter(n => n.tagName), errors, source });
}

test('todo URL anunciado pelo sitemap antigo continua com uma página estática', async () => {
  const migrated = await json('tests/legacy-routes.json');
  for (const url of migrated) assert.ok(documents.has(new URL(url).pathname), url);
  const generatedPages = (await readdir('dist', { recursive: true })).filter(file => file.endsWith('.html'));
  assert.equal(generatedPages.length, expected.size);
});

for (const [route, page] of expected) {
  test(`HTML, SEO e links internos: ${route}`, async () => {
    const { elements, errors } = documents.get(route);
    const find = (tag, name, value) => elements.find(n => n.tagName === tag && (!name || attr(n, name) === value));
    assert.deepEqual(errors.map(e => e.code), [], 'HTML inválido');
    assert.equal(attr(find('html'), 'lang'), 'pt-BR');
    for (const landmark of ['main','footer','h1']) assert.equal(elements.filter(n => n.tagName === landmark).length, 1, landmark);
    assert.ok(normalized(find('title')));
    assert.ok(attr(find('meta', 'name', 'description'), 'content'));
    assert.equal(attr(find('link', 'rel', 'canonical'), 'href'), origin + route);
    assert.equal(attr(find('meta', 'property', 'og:url'), 'content'), origin + route);
    assert.ok(find('meta', 'property', 'og:image'));
    assert.ok(find('meta', 'name', 'twitter:card'));
    assert.equal(xml.includes(`<loc>${origin + route}</loc>`), !page.noindex);
    const graph = JSON.parse(normalized(find('script', 'type', 'application/ld+json').childNodes[0]))['@graph'];
    assert.ok(graph.some(n => n['@type'] === 'Organization'));
    if (!page.noindex && route !== '/') assert.ok(graph.some(n => n['@type'] === 'BreadcrumbList'));
    if (page.post) assert.ok(graph.some(n => n['@type'] === 'BlogPosting'));
    const ids = elements.map(n => attr(n, 'id')).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length, 'IDs de HTML repetidos');
    for (const node of elements) {
      if (node.tagName === 'img') assert.notEqual(attr(node, 'alt'), undefined, 'imagem sem alt');
      assert.ok(!['iframe','object','embed','form'].includes(node.tagName), `incorporação inesperada: ${node.tagName}`);
      assert.ok(!node.attrs?.some(a => /^on/i.test(a.name)), 'evento inline');
      if (node.tagName === 'script' && attr(node, 'type') !== 'application/ld+json') {
        const src = attr(node, 'src');
        assert.ok(src === '/assets/analytics.js' || (src === '/assets/search.js' && ['/blog/', '/faq/'].includes(route)));
        assert.equal(attr(node, 'defer'), '');
      }
      const srcset = attr(node, 'srcset')?.split(',').map(value => value.trim().split(/\s/)[0]) ?? [];
      const links = [attr(node, 'href'), attr(node, 'src'), ...srcset];
      if (node.tagName === 'meta' && ['og:image','twitter:image'].includes(attr(node, 'property') ?? attr(node, 'name'))) links.push(attr(node, 'content'));
      for (const link of links.filter(Boolean)) {
        const dest = new URL(link, origin + route);
        assert.ok(['http:','https:','mailto:','tel:'].includes(dest.protocol), link);
        if (dest.origin !== origin) continue;
        assert.ok((await stat(routeFile(dest.pathname))).isFile(), link);
        if (dest.hash && documents.has(dest.pathname)) {
          assert.ok(documents.get(dest.pathname).elements.some(el => attr(el, 'id') === decodeURIComponent(dest.hash.slice(1))), link);
        }
      }
    }
    if (route === '/') {
      assert.deepEqual(
        elements.filter(node => node.tagName === 'ul' && attr(node, 'class') === 'logos partner-logos')
          .flatMap(node => (node.childNodes ?? []).filter(child => child.tagName === 'li')
            .map(child => child.childNodes?.some(n => n.tagName === 'a'))),
        Array(11).fill(true),
      );
    }
  });
}

test('FAQ é renderizada por inteiro e os trechos correspondem à página', () => {
  for (const [route, { elements }] of documents) {
    const ids = new Set(elements.filter(el => el.tagName === 'details').map(el => attr(el, 'id')));
    for (const group of faq) {
      const visible = route === '/faq/' || group.pages.includes(route);
      for (const item of group.items) assert.equal(ids.has(item.id), visible, `${route} ${item.id}`);
    }
  }
});

test('blog tem os artigos e as datas no feed e na listagem estática', async () => {
  const feed = await readFile('dist/blog/feed.xml', 'utf8');
  for (const post of posts) {
    const url = `/blog/${post.slug}/`;
    assert.ok(documents.get('/blog/').elements.some(e => attr(e, 'href') === url));
    assert.ok(feed.includes(`<guid>${origin + url}</guid>`));
    assert.ok(documents.get(url).elements.some(e => e.tagName === 'time' && attr(e, 'datetime') === post.date));
  }
});

test('os três textos legais correspondem ao HTML de origem, ignorando espaços de layout', () => {
  for (const [slug, saved] of Object.entries(baseline)) {
    const route = `/${slug}/`;
    const article = documents.get(route).elements.find(n => attr(n, 'data-legal') === slug);
    const value = normalized(article);
    assert.equal(value.length, saved.characters, route);
    assert.equal(createHash('sha256').update(value).digest('hex'), saved.textSha256, route);
  }
});
