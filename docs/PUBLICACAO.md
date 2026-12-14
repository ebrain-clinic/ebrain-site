# Publicação e migração do site

## GitHub Pages e domínio

Em **Settings → Pages → Build and deployment**, selecione **GitHub Actions**. O fluxo valida pull requests no Linux e no Windows e envia `dist/` ao GitHub Pages após a validação de `main`. O endereço final é `https://www.ebrain.clinic`. Configure o domínio personalizado em **Settings → Pages** e permita HTTPS. O `CNAME` versionado registra o domínio esperado no artefato. A configuração do domínio também precisa existir no GitHub.

Aponte o DNS somente quando a equipe estiver pronta para substituir o WordPress. Valide o domínio e siga as instruções do GitHub Pages para **www** e para o domínio sem **www**, caso queira redirecioná-lo. Preserve os registros de e-mail e de outros subdomínios. Para a prévia local use `npm run build` e `npm run serve`. O site usa caminhos a partir da raiz e espera o domínio final para publicação.

## Como o conteúdo vira páginas

`scripts/build.mjs` usa Node.js para gerar o HTML com um cabeçalho e rodapé compartilhados. A listagem de artigos, o detalhamento de cada post, as perguntas da FAQ e o feed são gerados durante o build. O comando `npm run serve` faz o primeiro build e observa alterações nos arquivos de páginas, templates, imagens, blog, FAQ e gerador. Ao concluir cada novo build, recarregue a prévia no navegador. Os editores podem atualizar `blog/posts.json` diariamente. Cada alteração aprovada e publicada em `main` recria o conteúdo. O build não produz artigos por conta própria. O JSON com os posts publicados e o da FAQ também ficam disponíveis para leitura.

## SEO e qualidade

- Cada página tem título, descrição, canonical, metadados sociais com imagem e instruções de indexação. Os cards sociais usam a imagem local e os artigos expõem datas editoriais.
- O JSON-LD inclui organização e site, e conforme a página, software, perguntas frequentes, artigo e trilha de navegação. Não incluímos avaliações, preços ou ofertas sem comprovação. Dados estruturados ajudam a interpretar a página sem garantir resultados especiais.
- Robôs encontram o sitemap em `/robots.txt`. Também há sitemap de compatibilidade nos endereços principais do WordPress e RSS em `/blog/feed.xml`. Páginas de confirmação, campanhas de arquivo, duplicatas e 404 ficam fora do sitemap e usam `noindex`.
- O build publica 404 própria, texto semântico, navegação por teclado, FAQ com controles nativos, imagens locais, CSS responsivo e metadados no HTML inicial.
- Os testes verificam a cobertura dos endereços antigos, links e âncoras internos, imagens, blog, FAQ, metadados, dados estruturados e os textos legais. Execute o Lighthouse localmente em mobile e desktop nas páginas principais, FAQ, um artigo e nos três documentos legais. Depois da troca do domínio, confirme as respostas HTTP, HTTPS e a indexação pelo Search Console.

## Conteúdo que veio do WordPress

O inventário em `tests/legacy-routes.json` contém os endereços dos seis mapas do site anterior. Mapeamos páginas de produto e institucionais, contato, demonstração, textos legais, campanhas, páginas de confirmação, equipe, indicação, vídeos, depoimentos e os endereços de pop-ups. Os detalhes de equipe, vídeos e depoimentos que já entregavam a página inicial no WordPress continuam com um caminho para a página inicial. As campanhas históricas preservam os materiais de apresentação que puderam ser recuperados, com contexto de arquivo. O vídeo da aula original é aberto no Vimeo por um link direto.

As imagens publicadas têm origem nos arquivos do site anterior. As versões raster usadas no layout foram preservadas ou otimizadas para WebP. O arquivo `ebrain-og.jpg` é um recorte composto da captura original do painel para compartilhamento.

Preservamos o texto da Política de Privacidade, Política de Cookies (BR) e Termos de Uso do WordPress. O teste compara o conteúdo textual dos documentos com a captura original de 14/12/2026. Estrutura HTML, estilos e comportamentos dependentes de plugins podem mudar. A política de cookies continua descrevendo a versão original do site. Esta versão estática não ativa rastreadores ou scripts do WordPress, nem coleta consentimento. Peça uma revisão jurídica se for necessário atualizar essa descrição para o ambiente publicado.

### Contato e campanhas

O envio pelo Elementor e a captação de formulários de campanhas com RD Station dependiam de código ou configuração fora deste repositório. As páginas de contato e demonstração encaminham para os canais públicos do ebrain via WhatsApp e e-mail. Campanhas históricas encaminham ao contato atual. Para restabelecer captação por formulário, escolha um endpoint com o time comercial, configure a destinação e a confirmação de envio e valide o fluxo, a privacidade e a proteção contra spam antes da troca do domínio.
