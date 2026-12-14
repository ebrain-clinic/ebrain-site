import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const domain = 'https://www.ebrain.clinic';
const preview = process.argv.includes('--preview');
const buildFolder = preview ? 'dist-preview' : 'dist';
const defaultImage = '/assets/img/ebrain-og.jpg';
const html = (value) => String(value).replace(/[&<>"']/g, char => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
));
const absolute = path => new URL(path, domain).href;
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const template = (source, fields) => source.replace(/\{\{(\w+)\}\}/g, (_, key) => {
  if (!Object.hasOwn(fields, key)) throw new Error(`Campo de template desconhecido: ${key}`);
  return fields[key];
});
const layout = await readFile('src/templates/layout.html', 'utf8');
const header = await readFile('src/templates/header.html', 'utf8');
const footerTemplate = await readFile('src/templates/footer.html', 'utf8');
const integrations = await readFile('src/templates/integrations.html', 'utf8');
const searchTemplate = await readFile('src/templates/search.html', 'utf8');
const searchPages = {
  '/blog/': { label: 'Buscar no blog', placeholder: 'Ex.: agenda, estoque ou recepção' },
  '/faq/': { label: 'Buscar perguntas frequentes', placeholder: 'Ex.: implantação, suporte ou acesso' },
};
const allPages = await json('src/pages.json');
const faq = await json('faq/faq.json');
const posts = (await json('blog/posts.json')).filter(post => post.status !== 'draft');
const routes = new Set();
const index = [];
const nav = [
  ['/funcionalidades/', 'Funcionalidades'], ['/quem-somos/', 'Quem somos'],
  ['/blog/', 'Blog'], ['/faq/', 'FAQ'], ['/contato/', 'Contato'],
];
const socialProfiles = [
  { label: 'Instagram', icon: 'instagram', url: 'https://www.instagram.com/ebrainclinic/' },
  { label: 'LinkedIn', icon: 'linkedin', url: 'https://www.linkedin.com/company/ebrain-software-medico/' },
  { label: 'Facebook', icon: 'facebook', url: 'https://www.facebook.com/ebrainclinicsoft' },
  { label: 'YouTube', icon: 'youtube', url: 'https://www.youtube.com/channel/UCDxbfWfER-N1QXDWm-_GTxw' },
];
const socialLinks = [
  ...socialProfiles, { label: 'WhatsApp', icon: 'whatsapp', url: 'https://wa.me/553598296854' },
];
const footer = template(footerTemplate, {
  social: socialLinks.map(({ label, icon, url }) =>
    `<li><a href="${html(url)}" aria-label="${html(label)}"><img src="/assets/icons/flaticon/${icon}.svg" width="20" height="20" alt=""></a></li>`,
  ).join('\n'),
});
const organization = {
  '@type': 'Organization', '@id': absolute('/#organizacao'), name: 'ebrain',
  legalName: 'EBRAIN CLINIC LTDA', url: absolute('/'), logo: absolute('/assets/img/frame-2.svg'),
  email: 'suporte@ebrain.solutions',
  sameAs: socialProfiles.map(profile => profile.url),
};
const website = { '@type': 'WebSite', '@id': absolute('/#site'), url: absolute('/'), name: 'ebrain', inLanguage: 'pt-BR', publisher: { '@id': organization['@id'] } };
const isDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const routePattern = /^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/;
const assetPattern = /^\/assets\/img\/[\w.-]+$/;
const faqSelected = path => faq.filter(group => path === '/faq/' || group.pages.includes(path));
const faqItems = path => faqSelected(path).flatMap(group => group.items);
const faqHtml = path => faqSelected(path).map(group => `
  <section class="faq-group" id="${html(group.id)}">
    <${path === '/faq/' ? 'h2' : 'h3'}>${html(group.title)}</${path === '/faq/' ? 'h2' : 'h3'}>
    ${group.items.map(item => `<details id="${html(item.id)}"${path === '/faq/' ? ' data-search-item' : ''}><summary>${html(item.question)}</summary><p>${html(item.answer)}</p></details>`).join('\n')}
  </section>`).join('\n');

async function output(path, value) {
  const target = join(buildFolder, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, value);
}

function breadcrumbs(page) {
  if (page.landing || page.path === '/' || page.path === '/404.html') return [];
  return [
    { path: '/', name: 'Início' },
    ...(page.parent ? [page.parent] : []),
    { path: page.path, name: page.label },
  ];
}

async function render(page, content) {
  if ((!routePattern.test(page.path) && page.path !== '/404.html') || routes.has(page.path)) throw new Error(`Rota inválida ou duplicada: ${page.path}`);
  routes.add(page.path);
  const canonical = absolute(page.path);
  const title = page.seoTitle || `${page.label} | ebrain`;
  const image = absolute(page.image ?? defaultImage);
  const trail = breadcrumbs(page);
  const graph = [organization, website];
  if (!page.noindex) {
    graph.push({
      '@type': page.path === '/faq/' ? 'FAQPage' : 'WebPage', '@id': canonical,
      url: canonical, name: title, description: page.description, inLanguage: 'pt-BR',
      isPartOf: { '@id': website['@id'] },
      ...(page.path === '/faq/' ? { mainEntity: faqItems(page.path).map(item => ({
        '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })) } : {}),
    });
    if (trail.length) graph.push({
      '@type': 'BreadcrumbList', itemListElement: trail.map((crumb, i) => ({
        '@type': 'ListItem', position: i + 1, name: crumb.name, item: absolute(crumb.path),
      })),
    });
    graph.push(...(page.schema ?? []));
    index.push({ canonical, date: page.modified, image: page.image && image });
  }
  const head = `<title>${html(title)}</title>
  <meta name="description" content="${html(page.description)}">
  <meta name="robots" content="${page.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}">
  <link rel="canonical" href="${html(canonical)}">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:type" content="${page.post ? 'article' : 'website'}">
  <meta property="og:site_name" content="ebrain">
  <meta property="og:title" content="${html(title)}">
  <meta property="og:description" content="${html(page.description)}">
  <meta property="og:url" content="${html(canonical)}">
  <meta property="og:image" content="${html(image)}">
  <meta property="og:image:alt" content="${html(page.imageAlt ?? 'Painel do sistema de gestão ebrain')}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${html(title)}">
  <meta name="twitter:description" content="${html(page.description)}">
  <meta name="twitter:image" content="${html(image)}">
  <meta name="twitter:image:alt" content="${html(page.imageAlt ?? 'Painel do sistema de gestão ebrain')}">
  ${page.stylesheet ? `<link rel="stylesheet" href="${html(page.stylesheet)}">` : ''}
  ${Object.hasOwn(searchPages, page.path) ? '<script defer src="/assets/search.js"></script>' : ''}
  ${page.post ? `<meta property="article:published_time" content="${page.post.date}">
  <meta property="article:modified_time" content="${page.modified}">` : ''}
  <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
  const crumbList = trail.map((crumb, i) => (i < trail.length - 1
    ? `<li><a href="${crumb.path}">${html(crumb.name)}</a></li>`
    : `<li aria-current="page">${html(crumb.name)}</li>`)).join('');
  const active = path => page.path.startsWith(path) ? ' aria-current="page"' : '';
  await output(page.path === '/404.html' ? '404.html' : `${page.path.slice(1)}index.html`, template(layout, {
    head, header: template(header, { nav: `<ul>${nav.map(([path, label]) => `<li><a href="${path}"${active(path)}>${label}</a></li>`).join('')}</ul>` }),
    breadcrumbs: trail.length ? `<nav class="wrap crumbs" aria-label="Localização"><ol>${crumbList}</ol></nav>` : '',
    footer, content,
  }));
}

const seenFaq = new Set();
for (const group of faq) {
  for (const entry of [group, ...group.items]) {
    if (!slugPattern.test(entry.id) || seenFaq.has(entry.id)) throw new Error(`ID de FAQ inválido ou duplicado: ${entry.id}`);
    seenFaq.add(entry.id);
  }
  if (!group.title?.trim() || !group.items.length || group.items.some(item => !item.question?.trim() || !item.answer?.trim())) throw new Error(`FAQ incompleta: ${group.id}`);
  for (const path of group.pages) {
    if (!allPages[path]) throw new Error(`FAQ ${group.id}: página desconhecida ${path}`);
  }
}
const seenPosts = new Set();
for (const post of posts) {
  if (!slugPattern.test(post.slug) || seenPosts.has(post.slug)) throw new Error(`Slug de post inválido ou duplicado: ${post.slug}`);
  seenPosts.add(post.slug);
  for (const key of ['title', 'description', 'seoTitle', 'seoDescription', 'author', 'category', 'contentHtml']) {
    if (typeof post[key] !== 'string' || !post[key].trim()) throw new Error(`Post ${post.slug}: preencha ${key}`);
  }
  if (!isDate(post.date) || (post.modified && (!isDate(post.modified) || post.modified < post.date))) throw new Error(`Datas inválidas: ${post.slug}`);
  if (!assetPattern.test(post.image?.src) || !post.image.alt?.trim() || ![post.image.width, post.image.height].every(n => Number.isInteger(n) && n > 0)) throw new Error(`Imagem inválida: ${post.slug}`);
}
posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

const imageTag = (item, priority = false) => `<img src="${html(item.src)}" alt="${html(item.alt)}" width="${item.width}" height="${item.height}" ${priority ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
const postPath = post => `/blog/${post.slug}/`;
const dateLabel = date => new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(new Date(date));
const postCards = selected => selected.map(post => `<article class="post-card" data-search-item="${html((post.tags ?? []).join(' '))}">
  ${imageTag(post.image)}
  <div><p class="eyebrow">${html(post.category)}</p><h2><a href="${postPath(post)}">${html(post.title)}</a></h2><p>${html(post.description)}</p>
  <time datetime="${post.date}">${dateLabel(post.date)}</time></div></article>`).join('\n');

await rm(buildFolder, { recursive: true, force: true });
await mkdir(buildFolder);
await cp('src/assets', join(buildFolder, 'assets'), { recursive: true });
await cp('CNAME', join(buildFolder, 'CNAME'));
await output('.nojekyll', '');
for (const [path, page] of Object.entries(allPages)) {
  let content = await readFile(`src/pages/${page.source}.html`, 'utf8');
  const faqSlot = '<!-- faq -->';
  if (faqSelected(path).length && !content.includes(faqSlot)) throw new Error(`Ponto de inserção de FAQ ausente: ${path}`);
  content = content.replace(faqSlot, () => faqHtml(path))
    .replace('<!-- posts -->', () => postCards(posts))
    .replace('<!-- integrations -->', () => integrations);
  if (Object.hasOwn(searchPages, path)) {
    content = content.replace('<!-- search -->', () => template(searchTemplate, searchPages[path]));
  }
  const schema = path === '/' ? [{
    '@type': 'SoftwareApplication', name: 'ebrain', applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web', url: absolute('/'), description: page.description,
    publisher: { '@id': organization['@id'] },
  }] : [];
  await render({ path, ...page, schema }, content);
}
if (preview) {
  const content = await readFile('src/pages/proposta-layout.html', 'utf8');
  await output('proposta-layout/layout.css', await readFile('src/pages/proposta-layout.css', 'utf8'));
  await render({
    path: '/proposta-layout/', label: 'A clínica flui. Você cuida.',
    description: 'Explore o ebrain, sistema de gestão para clínicas de estética e dermatologia.',
    noindex: true, landing: true, stylesheet: '/proposta-layout/layout.css',
  }, content.replace('<!-- integrations -->', () => integrations));
}
for (const post of posts) {
  const path = postPath(post);
  const modified = post.modified ?? post.date;
  const schema = [{
    '@type': 'BlogPosting', mainEntityOfPage: absolute(path), url: absolute(path),
    headline: post.title, description: post.description, image: absolute(post.image.src),
    datePublished: post.date, dateModified: modified, inLanguage: 'pt-BR',
    articleSection: post.category, author: post.author === 'Equipe ebrain'
      ? { '@type': 'Organization', name: post.author, '@id': organization['@id'] }
      : { '@type': 'Person', name: post.author },
    publisher: { '@id': organization['@id'] }, keywords: post.tags ?? [],
  }];
  await render({
    path, label: post.title, seoTitle: post.seoTitle, description: post.seoDescription, post,
    modified, image: post.image.src, imageAlt: post.image.alt, schema,
    parent: { path: '/blog/', name: 'Blog' },
  }, `<article class="wrap article"><header><p class="eyebrow">${html(post.category)}</p><h1>${html(post.title)}</h1>
  <p class="lead">${html(post.description)}</p><p>${html(post.author)} · <time datetime="${post.date}">${dateLabel(post.date)}</time></p></header>
  ${imageTag(post.image, true)}<div class="prose">${post.contentHtml}</div><p><a href="/blog/">Todos os artigos do blog</a></p></article>`);
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${index.map(({canonical, date, image}) => `  <url><loc>${html(canonical)}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}${image ? `<image:image><image:loc>${html(image)}</image:loc></image:image>` : ''}</url>`).join('\n')}
</urlset>\n`;
await output('sitemap.xml', sitemap);
await output('page-sitemap.xml', sitemap);
for (const name of ['sitemap_index.xml', 'wp-sitemap.xml']) {
  await output(name, `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${domain}/sitemap.xml</loc></sitemap></sitemapindex>\n`);
}
await output('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${domain}/sitemap.xml\n`);
await output('blog/posts.json', JSON.stringify(posts, null, 2)+'\n');
await output('faq/faq.json', JSON.stringify(faq, null, 2)+'\n');
await output('blog/feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Blog ebrain</title><link>${domain}/blog/</link><description>Gestão de clínicas médicas, dermatologia e estética.</description><language>pt-BR</language>
<atom:link href="${domain}/blog/feed.xml" rel="self" type="application/rss+xml"/>
${posts.map(post => `<item><title>${html(post.title)}</title><link>${absolute(postPath(post))}</link><guid>${absolute(postPath(post))}</guid><pubDate>${new Date(post.date).toUTCString()}</pubDate><description>${html(post.description)}</description></item>`).join('\n')}
</channel></rss>\n`);
console.log(`${routes.size} páginas estáticas, ${posts.length} artigos e ${faqItems('/faq/').length} perguntas geradas em ${buildFolder}/.`);
