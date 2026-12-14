# Site público do ebrain

Site estático de [ebrain.clinic](https://www.ebrain.clinic/). O mesmo conteúdo funciona no Windows, no macOS e no Linux.

## Editar e conferir

Instale o Node.js 22. No terminal, dentro da pasta do site, rode:

```text
npm ci
npm run validate
npm run serve
```

Abra [a prévia local](http://127.0.0.1:4173/). O comando `npm run serve` compila o site em `dist-preview/` ao iniciar e refaz o build quando você altera páginas, templates, imagens, blog, FAQ ou o gerador. Atualize o navegador para ver as mudanças. Encerre-o de outro terminal com `make stop` ou `npm run stop`. No PowerShell, se o Windows bloquear o script `npm.ps1`, use `npm.cmd` no lugar de `npm`. Em sistemas com Make, os atalhos são `make build`, `make validate`, `make serve`, `make stop` e `make lighthouse`.

A [proposta de layout da página inicial](http://127.0.0.1:4173/proposta-layout/) está disponível na prévia local e em `/proposta-layout/` na publicação. O build de publicação gera as páginas em `dist/`; a proposta não é indexada por buscadores.

| Quero editar | Onde |
| --- | --- |
| Texto de uma página | `src/pages/`, com título e descrição em `src/pages.json` |
| Artigos do blog | `blog/posts.json` |
| Perguntas frequentes | `faq/faq.json` |
| Cabeçalho ou rodapé | `src/templates/` |
| Imagens | `src/assets/img/` |

Ao usar um assistente de IA, indique o arquivo, descreva a alteração e peça para executar `npm run validate`. Exemplo: “Adicione este artigo a `blog/posts.json`, salve a imagem fornecida em `src/assets/img/`, use como modelo o artigo existente e valide o site.” O build gera a listagem, a página de cada artigo, o feed RSS e o sitemap sem precisar de JavaScript no navegador. Para guardar um artigo antes de publicar, use `"status": "draft"`; retire esse campo quando estiver pronto. Cada alteração aprovada em `main` gera uma nova versão. A publicação diária depende de preparar e aprovar o conteúdo editorial.

Use `npm run lighthouse` com Chrome instalado para a auditoria móvel e `LHCI_FORM_FACTOR=desktop npm run lighthouse` para desktop. Os detalhes técnicos, o inventário de migração e as pendências para a troca do domínio estão em [docs/PUBLICACAO.md](docs/PUBLICACAO.md).
