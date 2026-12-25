# Vila Japonesa

Jogo de navegador de construção de cidades, em pixel art isométrica, com casas, comércios e decorações de todas as épocas do Japão, muitas cerejeiras e o Monte Fuji. Roda no celular e no computador, não precisa de servidor e, depois da primeira visita, abre sem internet.

## Rodar no computador

É preciso ter o [Node.js](https://nodejs.org) LTS.

```bash
npm install
npm run dev
```

Abra http://localhost:5174 no navegador. Com `?debug=1` no fim do endereço, surge um painel para dar dinheiro, pular o tempo e mudar de nível.

| Comando            | O que faz                                                   |
| ------------------ | ----------------------------------------------------------- |
| `npm run dev`      | Abre o jogo para desenvolvimento                            |
| `npm run check`    | Confere tipos, estilo do código e testes                    |
| `npm run build`    | Gera a versão final na pasta `dist`                         |
| `npm run preview`  | Abre a versão final, para testar antes de publicar          |
| `npm run simulate` | Simula semanas de jogo, para conferir o balanceamento       |
| `npm run icons`    | Refaz os ícones do aplicativo a partir dos desenhos do jogo |
| `npm run font`     | Refaz a fonte da interface, depois de mudar as letras       |

Em desenvolvimento, `/sprites.html` mostra todos os desenhos ampliados.

Para conhecer o jogo e como os desenhos foram feitos, abra `docs/apresentacao.html` no navegador. Para dar manutenção no código, comece por `docs/manual-tecnico.html`: arquitetura, mapa dos arquivos, passo a passo de cada mudança, desenhos e testes. Os dois podem ser exportados em PDF, em A4 deitado.

## Publicar

1. Rode `npm run check` e `npm run build`.
2. Envie o conteúdo da pasta `dist` para qualquer hospedagem de arquivos estáticos (Netlify, Cloudflare Pages, GitHub Pages, itch.io).

Cuidados:

- O endereço precisa ser `https`; sem isso, o jogo funciona, mas não instala nem abre sem internet.
- Pode ficar em uma subpasta, como `site.com/jogo/`.
- Se a hospedagem permitir, use `Cache-Control: no-cache` para `index.html` e `sw.js`. Assim as versões novas chegam logo.
- O progresso fica salvo no navegador de cada pessoa e pertence ao endereço. Se o jogo mudar de endereço, a cidade não vai junto: é preciso exportar e importar em Ajustes.

## Criar uma construção

Acrescente um item em `src/data/buildings.json`. Se houver erro, o jogo mostra qual é ao abrir. Para trocar o desenho gerado por um feito à mão, coloque o PNG em `public/sprites/<id>.png` e inclua o `id` em `public/sprites/manifest.json`.

As regras, as tabelas e as decisões do projeto estão no [CLAUDE.md](CLAUDE.md).
