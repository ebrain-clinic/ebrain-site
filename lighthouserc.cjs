const [latestPost] = require('./dist/blog/posts.json');
const desktop = process.env.LHCI_FORM_FACTOR === 'desktop';
const slugs = [
  '', 'funcionalidades/', 'quem-somos/', 'contato/', 'agende-uma-demonstracao/',
  'blog/', ...(latestPost ? [`blog/${latestPost.slug}/`] : []), 'faq/',
  'politica-de-privacidade/', 'politica-de-cookies-br/', 'termos-de-uso/',
];
module.exports = {
  ci: {
    collect: {
      startServerCommand: 'npm run serve -- --static',
      startServerReadyPattern: '4173',
      url: slugs.map(slug => 'http://127.0.0.1:4173/' + slug),
      numberOfRuns: 1,
      settings: desktop ? { preset: 'desktop' } : {},
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.90 }],
        'categories:accessibility': ['error', { minScore: 1 }],
        'categories:best-practices': ['error', { minScore: 0.95 }],
        'categories:seo': ['error', { minScore: 1 }],
      },
    },
    upload: { target: 'filesystem', outputDir: '.lighthouseci/report' },
  },
};
