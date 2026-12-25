# CLAUDE.md: Vila Pixel (nome provisório)

Jogo de navegador de construção de cidades, em pixel art 2D isométrica, estilo cartoon.
Inspirado no gênero de Little Big City, Paradise Island (Ilha Paraíso) e Coral City.
**Inspiração é de mecânica e clima. Nomes, artes, textos, sons e interface são 100% originais.**

## 0. Preparação do ambiente (para quem desenvolve)
Passos feitos uma única vez, por uma pessoa. O Claude só deve ajudar neles se for pedido.

### Passo 1: Preparar
- Instalar o VS Code, versão 1.94.0 ou mais recente.
- Instalar o Node.js LTS (nodejs.org) e, de preferência, o Git.
- Ter um plano pago do Claude (Pro ou superior) ou uma conta do Claude Console com cobrança por uso.

### Passo 2: Instalar o Claude Code
- No VS Code, apertar `Ctrl+Shift+X` (`Cmd+Shift+X` no Mac).
- Procurar por "Claude Code" (publicado pela Anthropic) e clicar em **Install**.

### Passo 3: Criar o projeto
1. Criar a pasta `vila-pixel` e abrir em **File → Open Folder**.
2. Colocar este `CLAUDE.md` na raiz da pasta.
3. Abrir qualquer arquivo, clicar no ícone laranja do Claude no canto superior direito e fazer login.
4. No terminal do VS Code, rodar `git init`.

## 1. Como trabalhar neste projeto
- Responda, comente e documente em português do Brasil. Identificadores de código em inglês.
- Implemente uma fase do roteiro (seção 15) por vez. Não adiante fases.
- Antes de codar uma fase, apresente um plano curto e os arquivos que vai tocar.
- Ao terminar: rode `npm run check`, confira o jogo no navegador, marque a fase aqui e resuma como testar.
- Não adicione dependências de runtime sem perguntar.

## 2. Requisitos obrigatórios
- [x] Construir casas e empreendimentos
- [x] Níveis que liberam novas construções
- [x] Duas moedas: Moedas (fácil) e Gemas (difícil)
- [x] Visão isométrica
- [x] Pixel art cartoon, não realista, adaptável a qualquer tela
- [x] No mínimo 15 casas e 15 empreendimentos (este documento define 16 de cada)
- [x] Casas e empreendimentos rendem dinheiro por tempo
- [x] Infinito e expansível por dados
- [x] Somente assets 2D, nada de 3D
- [x] Muito leve, roda no navegador (celular e computador)

## 3. Tecnologia
- TypeScript (modo strict) + Vite
- Canvas 2D puro para o mundo. Sem engine (sem Phaser, Three.js, WebGL)
- HTML + CSS para a interface (menus, loja, HUD)
- Vitest para testes da lógica; ESLint + Prettier
- Salvamento em localStorage; sem servidor
- Zero dependências de runtime

Scripts: `npm run dev`, `npm run build`, `npm run preview`, `npm test`, `npm run check` (tipos + lint + testes), `npm run simulate` (balanceamento), `npm run icons` (refaz os ícones do aplicativo a partir dos sprites), `npm run font` (refaz a fonte da interface).

### Metas de desempenho
- Build final abaixo de 500 KB compactado
- Carregamento abaixo de 2 s em 4G
- 60 fps em celular intermediário com 500 construções
- Redesenhar só quando algo mudar ou houver animação visível
- Desenhar apenas o que está na tela; pausar quando a aba estiver oculta

Medições da F9 (Chrome sem placa de vídeo, build de produção, 500 construções; celular simulado com CPU 4x mais lenta):

| Meta | Medido |
|------|--------|
| Menos de 500 KB compactado | 59 KB no total |
| Menos de 2 s em 4G | 1,0 a 1,4 s com cidade nova; 1,6 a 1,9 s com 500 construções, com o computador de teste ocupado |
| 60 fps (até 16,7 ms de trabalho por quadro) | 95% dos quadros em até 5 ms no computador e 11 ms no celular. Com o computador de teste ocupado, o celular no zoom mais distante passou do limite (cerca de 30 ms) |
| Aba oculta | nenhum quadro desenhado |

Ainda não foi medido em um celular de verdade.

## 4. Estrutura de pastas
```
src/
  main.ts            inicialização e loop
  core/              estado, eventos, relógio, salvamento
  iso/               conversões de coordenadas, câmera, ordenação
  render/            desenho do mapa, construções, efeitos
  art/               gerador de sprites, paleta
  game/              economia, construção, níveis, missões (sem DOM)
  input/             mouse, toque, teclado
  ui/                HUD, loja, painéis
  data/              buildings.json, levels.json, missions.json
public/sprites/      PNGs opcionais que substituem os sprites gerados
tests/
```
Regra: `game/` e `iso/` são funções puras, testáveis, sem acesso ao DOM. `render/` só lê o estado.

## 5. Isometria
- Losango 2:1, tile de **32x16 px** lógicos
- Grade → tela: `x = (col - row) * 16`, `y = (col + row) * 8` (vértice superior do tile)
- Tela → grade: `col = floor((x/16 + y/8) / 2)`, `row = floor((y/8 - x/16) / 2)`
- Sprites ancorados no vértice inferior da área ocupada
- Ordem de desenho: de trás para frente. Para construções maiores que 1x1, ordenar por sobreposição das áreas (ordenação topológica), não apenas por `col + row`
- Seleção por toque usa a grade; se o toque cair na parte alta de um prédio, testar o alfa do sprite

## 6. Escala e responsividade
- Canvas com tamanho interno = tamanho CSS x `devicePixelRatio`
- Zoom **sempre inteiro** em pixels do dispositivo. Inicial: `clamp(floor(min(larguraPx/320, alturaPx/240)), 1, 8)`
- `imageSmoothingEnabled = false`, `image-rendering: pixelated`
- Posições de câmera e sprites arredondadas para inteiros (sem tremor)
- Tela maior mostra mais mapa; nunca esticar a imagem
- Interface em unidades relativas, botões com pelo menos 44x44 px, respeitar `safe-area-inset`
- Funcionar em retrato e paisagem, de 320 px até 4K
- Arrastar move a câmera; pinça e roda do mouse mudam o zoom

## 7. Direção de arte
- Cartoon, alegre, ilha tropical: formas arredondadas, proporções exageradas, telhados coloridos
- Contorno escuro de 1 px (nunca preto puro), luz vinda do alto à esquerda
- 3 tons por material (luz, base, sombra); sem degradês suaves, sem textura realista
- Paleta fixa de 32 cores em `art/palette.ts`; nenhuma cor fora dela
- Cada construção deve ser reconhecível pela silhueta e por um detalhe marcante
- Animações de 2 a 4 quadros: fumaça, água, bandeiras, moedas, poeira de obra
- Vida na cidade: pessoas e carros pequenos andando pelas ruas
- A animação de fundo roda a 10 quadros por segundo e para com a aba oculta ou com "menos movimento" ligado no aparelho
- Moradores olham para onde andam (quatro direções) e dão meia-volta no fim da rua
- Moradores andam só na calçada, contornando os quarteirões; nunca pisam no asfalto nem atravessam a rua
- Carros têm frente e traseira em quatro direções e ficam sempre no asfalto. Na tela, em geral só o cabelo de um morador na calçada da frente passa sobre a lateral do carro (um teste mede isso); quando dois carros se cruzam na rua simples, pode ser mais, por um instante

### Ruas e trânsito
As regras ficam em `game/roads.ts` (malha) e `game/traffic.ts` (quem anda nela). É só enfeite: não muda a economia nem entra no save.
- Rua sozinha é simples e estreita, sem linhas. Os carros andam pelo centro, nos dois sentidos; quando dois se encontram, cada um encosta na sua direita e eles passam lado a lado. Nas esquinas, um carro por vez.
- **Duas ruas lado a lado, por pelo menos 2 tiles, viram uma rua de mão dupla**: trânsito pela direita, linha amarela no meio e calçada só por fora. Com 3 ou mais, há várias faixas por sentido, separadas por tracejado claro. Isso vale também para ruas já feitas e se desfaz ao vender uma delas.
- Cruzamentos não têm linhas. No fim da rua dupla, o carro volta pela outra faixa.
- Cada carro reserva o tile para onde vai (na rua simples, a metade do seu sentido), então dois nunca se tocam. Se um ficar preso por 6 s, some e outro aparece em outro lugar.

### Luz do dia
- A cor da luz (`art/daylight.ts`) multiplica o mapa inteiro e muda aos poucos, conforme a hora da cidade. É a única exceção à paleta: os sprites não mudam.
- Interface, balões, avisos e prévia não são tingidos, para continuarem legíveis.
- À noite, janelas e postes acendem. Cada construção acende e apaga em um horário próprio; os postes ficam acesos até o amanhecer.
- Uma receita marca o que brilha com `glow` na pintura; construções com PNG próprio não têm luzes.

### Como produzir os assets
1. `art/generator.ts` desenha cada sprite pixel a pixel em um canvas fora da tela, a partir de uma receita em dados (área, altura, tipo de telhado, cores, janelas, enfeites).
2. Os sprites são gerados uma vez e guardados em cache.
3. Se existir `public/sprites/<id>.png`, ele substitui o gerado. Assim a arte pode ser refeita à mão (Piskel, LibreSprite, Aseprite) sem mudar código. Listar esses arquivos em `sprites/manifest.json`.
4. Manter uma página `sprites.html` que mostra todos os sprites ampliados, para revisão visual.

## 8. Economia
### Moedas
- **Moedas**: rendimento das construções, coletas e missões. Usadas em construções e expansões.
- **Gemas**: +3 por nível, recompensa diária (1 a 5), missões especiais, baú raro na cidade (no máximo 3 por dia). Usadas para acelerar obras (1 gema a cada 5 min restantes, arredondando para cima), construções exclusivas e expansões grandes.
- Sem compras com dinheiro real.

Início: 1.000 moedas, 10 gemas, nível 1.

### Dia da cidade
- Um dia dura **15 minutos reais** e tem 24 horas. Uma cidade nova começa às 7:00 do dia 1.
- Fases: madrugada (0h às 5h), manhã (5h às 11h), meio-dia (11h às 14h), tarde (14h às 18h) e noite (18h à meia-noite).
- O tempo passa também com o jogo fechado, igual aos ciclos. A hora é a mesma em todas as ilhas.
- É só visual: não muda rendimento, obras, missões nem a recompensa diária, que segue o calendário do aparelho.

### Regras de rendimento
- Cada construção pronta inicia um ciclo. Ao terminar, surge um balão de moeda.
- Guarda **um** ciclo pendente. O próximo só começa após a coleta.
- Toque coleta; arrastar sobre vários balões coleta em sequência.
- Tempo calculado por `timestamp` salvo, então funciona com o jogo fechado.
- Se o relógio voltar no tempo, tratar o tempo decorrido como zero.
- Sem rua ou sem habitantes, o ciclo pausa e guarda o tempo já cumprido; continua de onde parou.
- Arrastar a partir de um balão coleta; de qualquer outro lugar, move o mapa.

### População
- Casas fornecem habitantes. Empreendimentos exigem habitantes livres (tabela abaixo).
- Casa em obra ainda não fornece habitantes; empreendimento em obra já os reserva.
- Se faltarem habitantes (casa vendida), param os empreendimentos mais novos.

### Ruas e decoração
- Construções precisam estar encostadas em uma rua para render. Ruas custam 10 moedas por tile.
- Encostar vale só pelos quatro lados; contato na diagonal não conta.
- Qualquer trecho de rua serve; não precisa estar ligado a uma rede principal.
- Decorações (árvore, fonte, praça, poste, banco, canteiro) dão bônus de rendimento em um raio, até o máximo de +25%.

## 9. Catálogo: casas
Valores conferidos com o simulador (`npm run simulate`): nível 5 em cerca de 15 minutos; nível 30 em 11 dias para quem joga 20 min por dia, 6 dias com 1 h por dia e 3 dias com quase 3 h por dia.
O simulador joga sem errar; uma pessoa leva mais tempo que isso.
Estas tabelas e `data/buildings.json` precisam ter os mesmos números; um teste compara os dois.

| # | id | Nome | Nível | Área | Custo | Obra | Ciclo | Rende | Hab. | XP |
|---|----|------|------:|------|------:|------|-------|------:|-----:|---:|
| 1 | hut | Cabana de Palha | 1 | 2x2 | 100 | 5s | 30s | 10 | 4 | 16 |
| 2 | wood_house | Casinha de Madeira | 1 | 2x2 | 160 | 10s | 1min | 25 | 5 | 21 |
| 3 | beach_house | Casa de Praia | 2 | 2x2 | 240 | 20s | 2min | 57 | 6 | 27 |
| 4 | brick_house | Casa de Tijolinhos | 3 | 2x2 | 370 | 30s | 3min | 100 | 7 | 35 |
| 5 | chalet | Chalé | 4 | 2x2 | 580 | 1min | 5min | 210 | 8 | 46 |
| 6 | townhouse | Sobrado | 6 | 2x2 | 890 | 2min | 8min | 390 | 10 | 59 |
| 7 | stilt_house | Palafita Colorida | 7 | 2x2 | 1.400 | 3min | 10min | 600 | 12 | 77 |
| 8 | bungalow | Bangalô | 9 | 2x2 | 2.100 | 5min | 15min | 1.000 | 14 | 98 |
| 9 | duplex | Casa Geminada | 11 | 3x2 | 3.300 | 10min | 20min | 1.700 | 18 | 129 |
| 10 | treehouse | Casa na Árvore | 13 | 2x2 | 5.200 | 15min | 30min | 3.100 | 16 | 170 |
| 11 | villa | Vila com Piscina | 15 | 3x3 | 8.000 | 30min | 45min | 5.500 | 22 | 220 |
| 12 | small_block | Predinho | 18 | 2x2 | 12.000 | 45min | 1h | 8.400 | 40 | 280 |
| 13 | mansion | Mansão | 21 | 3x3 | 19.000 | 1h | 1h30 | 15.000 | 30 | 369 |
| 14 | apartment | Edifício Residencial | 24 | 3x3 | 30.000 | 2h | 2h | 25.000 | 80 | 486 |
| 15 | tower | Torre Panorâmica | 27 | 3x3 | 46.000 | 3h | 3h | 45.000 | 120 | 628 |
| 16 | castle | Palacete Real | 30 | 4x4 | 72.000 | 4h | 4h | 72.000 | 150 | 821 |

## 10. Catálogo: empreendimentos

| # | id | Nome | Nível | Área | Custo | Obra | Ciclo | Rende | Exige hab. | XP |
|---|----|------|------:|------|------:|------|-------|------:|-----------:|---:|
| 1 | juice_stand | Barraca de Suco | 1 | 2x2 | 250 | 5s | 1min | 42 | 2 | 27 |
| 2 | bakery | Padaria | 2 | 2x2 | 390 | 10s | 2min | 100 | 4 | 36 |
| 3 | ice_cream | Sorveteria | 3 | 2x2 | 600 | 20s | 3min | 180 | 5 | 46 |
| 4 | market | Mercadinho | 4 | 3x2 | 930 | 30s | 5min | 350 | 6 | 60 |
| 5 | cafe | Cafeteria | 5 | 2x2 | 1.400 | 1min | 10min | 820 | 8 | 77 |
| 6 | pizzeria | Pizzaria | 7 | 3x2 | 2.200 | 2min | 15min | 1.500 | 10 | 101 |
| 7 | surf_shop | Loja de Surf | 8 | 2x2 | 3.500 | 3min | 20min | 2.400 | 10 | 134 |
| 8 | farm | Fazendinha | 10 | 4x4 | 5.400 | 5min | 30min | 4.400 | 14 | 174 |
| 9 | restaurant | Restaurante | 12 | 3x3 | 8.300 | 10min | 45min | 7.700 | 18 | 225 |
| 10 | cinema | Cinema | 14 | 3x3 | 13.000 | 15min | 1h | 12.000 | 22 | 294 |
| 11 | marina | Marina | 16 | 4x3 | 20.000 | 30min | 1h30 | 22.000 | 26 | 381 |
| 12 | hotel | Hotel | 19 | 3x3 | 31.000 | 45min | 2h | 35.000 | 35 | 495 |
| 13 | mall | Shopping | 22 | 4x4 | 48.000 | 1h | 3h | 63.000 | 50 | 644 |
| 14 | aquarium | Aquário | 25 | 4x4 | 75.000 | 2h | 4h | 100.000 | 60 | 841 |
| 15 | theme_park | Parque de Diversões | 28 | 4x4 | 120.000 | 3h | 6h | 190.000 | 80 | 1.116 |
| 16 | resort | Resort de Luxo | 30 | 4x4 | 180.000 | 4h | 8h | 290.000 | 100 | 1.423 |

Antes do nível 10, o rendimento favorece sessões curtas; depois, visitas espaçadas.

### Construções exclusivas de gemas

| id | Nome | Tipo | Nível | Área | Gemas | Obra | Ciclo | Rende | Habitantes | XP |
|----|------|------|------:|------|------:|------|-------|------:|-----------:|---:|
| mushroom_house | Casa Cogumelo | casa | 5 | 2x2 | 25 | 1min | 10min | 700 | fornece 14 | 70 |
| balloon_ride | Balão Panorâmico | empreendimento | 12 | 2x2 | 40 | 10min | 30min | 6.000 | exige 10 | 240 |

### Decorações

Ficam prontas na hora, não precisam de rua e não rendem sozinhas. O bônus vale para construções a até o alcance indicado, em tiles, contado de borda a borda.

| id | Nome | Nível | Área | Custo | Bônus | Alcance | XP |
|----|------|------:|------|------:|------:|--------:|---:|
| tree | Árvore | 1 | 1x1 | 50 | +2% | 2 | 2 |
| flower_bed | Canteiro | 2 | 1x1 | 120 | +3% | 2 | 4 |
| bench | Banco | 3 | 1x1 | 250 | +4% | 2 | 6 |
| street_lamp | Poste de Luz | 5 | 1x1 | 500 | +4% | 3 | 10 |
| fountain | Fonte | 8 | 2x2 | 3.000 | +10% | 3 | 35 |
| park_square | Praça | 12 | 3x3 | 15.000 | +15% | 4 | 120 |

## 11. Progressão e conteúdo infinito
- XP do nível L para L+1: `round(50 * L^1.6)`. Sem nível máximo.
- XP vem de construir (tabela), coletar (10% do XP da construção, mínimo 1) e missões.
- O XP de construir cai pela metade a cada 5 cópias da mesma construção (contando as vendidas), para comprar e vender em série não subir de nível.
- `data/levels.json` guarda só os prêmios especiais por nível (17, 20, 23, 26, 29 e, depois, a cada 5 níveis); o que cada nível libera vem do `level` das construções.
- Recompensa diária: 1 gema no primeiro dia, +1 por dia seguido até 5; pular um dia volta a 1. O dia segue o calendário do aparelho.
- Subir de nível: tela de celebração, gemas e lista do que foi liberado.
- Loja mostra itens bloqueados em cinza com o nível exigido.
- Depois do nível 30, o jogo continua com:
  - Melhorias de 1 a 5 estrelas (+20% de rendimento cada, custo crescente, visual com enfeites)
  - Variações de cor das construções
  - Missões geradas automaticamente, escaladas pelo nível
  - Novas ilhas, sem limite
- Mapa em blocos de 8x8 tiles, guardados só quando comprados. Começa com 3x3 blocos. O preço de cada expansão cresce 35%.

### Regras do conteúdo infinito
- Níveis que liberam recursos ficam em `features` de `data/levels.json`: cores no 3, melhorias no 10, ilhas no 30.
- **Melhorias**: a primeira estrela custa o preço da construção; cada outra, 50% mais. Construções de gemas pagam metade disso, em gemas. Vender devolve 50% de tudo o que foi gasto, com as estrelas.
- **Bônus**: estrelas, decorações (até +25%) e ilha se multiplicam.
- **Terrenos**: só blocos encostados por um lado. O primeiro custa 5.000 moedas; a cada 5 compras, uma também custa gemas (5, 10, 15...).
- **Ilhas**: a segunda custa 2 milhões, e cada outra 4 vezes mais. Cada ilha tem terra, ruas e habitantes próprios; moedas, gemas e nível são os mesmos. Cada ilha rende 25% a mais que a primeira por posição (+25%, +50%...). As ilhas não visitadas continuam funcionando.
- **Missões**: três por vez. Primeiro as de `data/missions.json`, conforme o nível; depois, automáticas sem fim, com valores na medida do nível. Uma em cada 4 automáticas dá gemas. Trocar uma missão custa 1 gema.
- **Baú raro**: o primeiro aparece alguns minutos depois de abrir o jogo no dia; os outros, 30 minutos depois do anterior. Cada um dá 1 ou 2 gemas.
- **Cores**: 4 combinações, de graça.

### Adicionar uma construção nova
Só editar `data/buildings.json` (e, se quiser, um PNG em `public/sprites/`). Nenhuma regra pode citar um id específico no código. Validar o JSON ao carregar e mostrar erro claro.

```json
{
  "id": "bakery", "type": "business", "name": "Padaria",
  "level": 2, "footprint": [2, 2],
  "cost": { "coins": 390 },
  "buildSeconds": 10, "cycleSeconds": 120,
  "income": 100, "populationRequired": 4, "xp": 36,
  "art": { "wall": "cream", "roof": "orange", "roofType": "gable", "details": ["awning", "bread_sign"] }
}
```

## 12. Interface e controles
- Topo: moedas, nível e barra de XP com o valor escrito (XP atual/XP para o próximo nível), gemas, população livre/total, relógio da cidade com ícone e nome da fase (de 10 em 10 minutos; o número do dia aparece ao parar o mouse em cima)
- Base: Construir, Mover, Vender, Missões, Ajustes
- Loja com abas Casas, Empreendimentos, Ruas, Decoração
- Ao posicionar: prévia fantasma, verde se válido e vermelho se não, com confirmar e cancelar
- Toque em construção: nome, rendimento, tempo restante, acelerar, mover, melhorar, vender (devolve 50%, com confirmação)
- Números sempre completos, com pontos (1.234.567), sem abreviação
- Tutorial curto: construir casa, abrir rua, coletar, construir comércio. O passo é deduzido do estado da cidade, dá para pular, e quem já tem cidade não o vê
- O jogo pode ser instalado e abre sem internet: o build gera um `sw.js` que guarda todos os arquivos e troca tudo a cada versão nova
- **Ver ruas** (botão no canto ou tecla R): as construções ficam meio transparentes e o toque passa por elas até o chão. Os balões somem; só o aviso de "sem rua" continua. Dá para traçar e vender ruas e construir; escolher Mover volta à visão normal. Não é salvo
- Teclado: setas/WASD movem, +/- zoom, R mostra as ruas, Esc cancela

### Aparência da interface
- Toda a interface é pixel art: fonte, molduras, botões, barras e ícones.
- A medida básica é `--px`, um pixel desenhado. `ui/skin.ts` escolhe quantos pixels do aparelho ela ocupa, sempre um número inteiro. No CSS, usar `calc(N * var(--px))` para tamanhos e espaços.
- **Fonte**: as letras ficam em `art/ui-font.ts`; depois de mudar, rodar `npm run font`. Um teste acusa letra que faltar. Só há um tamanho de texto e o dobro dele nos títulos.
- **Molduras**: `art/frames.ts`, só com cores da paleta. Os ícones ficam em `art/icons.ts`.

## 13. Áudio
Efeitos curtos sintetizados com WebAudio (sem arquivos). Botão de silenciar salvo, em Ajustes.
Coletas em sequência sobem de tom. Não há música.

## 14. Salvamento
- Estado com `version` e funções de migração (versão atual: 5)
- Salvar a cada ação relevante, a cada 30 s e ao ocultar a aba
- Exportar e importar o save como arquivo
- Save corrompido: guardar cópia e avisar antes de começar outro
- Modo de depuração (`?debug=1`): dar moedas, pular tempo, mudar nível, mostrar fps

## 15. Roteiro (critério de aceite em cada fase)
- [x] **F0 Base**: projeto Vite + TS, scripts, lint, testes. `npm run check` passa.
- [x] **F1 Mundo**: grade isométrica, câmera, zoom inteiro. Nítido no celular e no computador; testes das conversões.
- [x] **F2 Construção**: colocar, mover e remover em tiles válidos; ruas; ordenação correta.
- [x] **F3 Arte**: paleta, gerador, `sprites.html`, 3 casas e 3 comércios. **Parar para aprovação do visual.**
- [x] **F4 Economia**: obras, ciclos, coleta, moedas, gemas, população, salvamento.
- [x] **F5 Progressão**: XP, níveis, loja com bloqueios, recompensa diária.
- [x] **F6 Catálogo**: 16 casas e 16 empreendimentos com arte própria; simulador de balanceamento.
- [x] **F7 Conteúdo**: missões, decorações, expansões, melhorias, ilhas.
- [x] **F8 Acabamento**: animações, moradores, som, tutorial, PWA offline.
- [x] **F9 Publicação**: build otimizado e verificação das metas da seção 3.

## 16. Fora do escopo por enquanto
Multijogador, contas, servidor, compras reais, anúncios e 3D.
