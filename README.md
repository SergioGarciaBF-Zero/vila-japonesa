# Vila Japonesa

Jogo de navegador de construção de cidades, em pixel art isométrica, com casas, comércios e decorações de todas as épocas do Japão, muitas cerejeiras e o Monte Fuji. Roda no celular e no computador, não precisa de servidor e, depois da primeira visita, abre sem internet.

![Uma ilha avançada da Vila Japonesa, ampliada, com os 67 empreendimentos, casas, decorações e o Monte Fuji](docs/imagem-do-jogo.png)

**Versão atual: 1.1.0** · [Jogar no navegador](https://vila-japonesa.vercel.app) · [Baixar o APK para Android](../../releases/latest/download/vila-japonesa.apk)

## Instalar no Android

1. No celular, [baixe o APK](../../releases/latest/download/vila-japonesa.apk) da versão mais nova. As anteriores ficam em [Releases](../../releases).
2. Abra o arquivo baixado. Se o Android pedir, permita que o navegador instale aplicativos.
3. Toque em **Instalar**. O Play Protect pode avisar que não conhece o desenvolvedor, porque o aplicativo não vem da Play Store.

Este APK é de teste, assinado com uma chave de desenvolvimento. O jogo funciona sem internet, e a cidade fica salva no aparelho. Desinstalar o aplicativo apaga a cidade: antes, exporte-a em Ajustes.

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

## Versões

O número tem três partes, `MAIOR.MENOR.CORREÇÃO` (versionamento semântico):

- **MAIOR**: mudança que impede aproveitar cidades salvas em versões anteriores.
- **MENOR**: novidade no jogo, sem perder cidades salvas.
- **CORREÇÃO**: conserto de defeito.

Cada versão tem uma etiqueta no Git (`v1.0.0`) e uma página em [Releases](../../releases) com o APK. O formato do save tem uma numeração própria (hoje 13), e cidades de formatos antigos são atualizadas ao abrir.

### Histórico

| Versão | Data       | O que há                                                                                                                                                                                             |
| ------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1.0  | 28/12/2026 | Músicas originais para cada turno e grilos de madrugada, relógio sincronizado com o do aparelho, interface com mais volume, ícones novos e, no Android, as barras do sistema somem sozinhas          |
| 1.0.5  | 28/12/2026 | Malha quadriculada dos tiles livres ao traçar caminhos                                                                                                                                               |
| 1.0.4  | 28/12/2026 | Ícone novo do aplicativo: Monte Fuji, sol, torii e cerejeira                                                                                                                                         |
| 1.0.3  | 27/12/2026 | Aba Vegetação, luminárias de cada época, caminhos de pedregulhos e de lajes, retorno dos carros, luz da noite e fogos refeitos e ajustes para construir e mover                                      |
| 1.0.2  | 27/12/2026 | As construções melhoradas ficam com o chão original, sem o meio-fio amarelo                                                                                                                          |
| 1.0.1  | 27/12/2026 | Depois de girar, a construção aparece inteira, com contorno, até confirmar ou cancelar                                                                                                               |
| 1.0.0  | 26/12/2026 | Primeira versão publicada: 67 casas, 67 empreendimentos, 72 decorações e o Monte Fuji; ruas, terrenos e ilhas; missões; ciclo de dia e noite; toque, mouse, teclado e controle; giro das construções |

### Lançar uma versão nova

1. Mude o número: `npm version 1.1.0 --no-git-tag-version`.
2. No projeto Android, que fica fora deste repositório, aumente `versionCode` em 1 e ajuste `versionName`. Depois gere o APK.
3. Atualize neste arquivo a versão atual e o histórico.
4. Faça o commit, crie a etiqueta (`git tag -a v1.1.0 -m "Versão 1.1.0"`) e envie com `git push --follow-tags`.
5. No GitHub, crie a release dessa etiqueta e anexe o APK com o nome exato `vila-japonesa.apk`; o link de download depende dele.

## Criar uma construção

Acrescente um item em `src/data/buildings.json`. Se houver erro, o jogo mostra qual é ao abrir. Para trocar o desenho gerado por um feito à mão, coloque o PNG em `public/sprites/<id>.png` e inclua o `id` em `public/sprites/manifest.json`.

As regras, as tabelas e as decisões do projeto estão no [CLAUDE.md](CLAUDE.md).
