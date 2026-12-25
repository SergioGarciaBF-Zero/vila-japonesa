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
- [x] Duas moedas: Dinheiro (fácil) e Gemas (difícil)
- [x] Visão isométrica
- [x] Pixel art cartoon, não realista, adaptável a qualquer tela
- [x] No mínimo 15 casas e 15 empreendimentos (este documento define 66 de cada, mais uma casa e um empreendimento de gemas)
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

Medições (Chrome sem placa de vídeo, build de produção, 500 construções; celular simulado com CPU 4x mais lenta). Os quadros foram medidos com o catálogo de 140 itens; o tamanho, com 190; o carregamento em 4G é da F9:

| Meta | Medido |
|------|--------|
| Menos de 500 KB compactado | cerca de 120 KB no total |
| Menos de 2 s em 4G | 1,0 a 1,4 s com cidade nova; 1,6 a 1,9 s com 500 construções, com o computador de teste ocupado |
| 60 fps (até 16,7 ms de trabalho por quadro) | 95% dos quadros em até 6 ms no computador e 9 ms no celular com o zoom inicial. **No celular com o zoom mais distante, a meta não é cumprida**: metade dos quadros leva até 12 ms, mas os piores 5% passam de 30 ms |
| Cidade com 100 tipos diferentes | no celular, a tela trava no máximo 0,5 s ao abrir e se completa em cerca de 2 s |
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
  data/              buildings.json, roads.json, terrains.json, levels.json, missions.json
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
- Animações de 2 a 4 quadros: fumaça, água, bandeiras, balões de coleta, poeira de obra
- Vida na cidade: pessoas e carros pequenos andando pelas ruas
- A animação de fundo roda a 10 quadros por segundo e para com a aba oculta ou com "menos movimento" ligado no aparelho
- Moradores olham para onde andam (quatro direções) e dão meia-volta no fim da rua
- Moradores andam só na calçada, contornando os quarteirões; nunca pisam no asfalto nem atravessam a rua
- Carros têm frente e traseira em quatro direções e ficam sempre no asfalto. Na tela, em geral só o cabelo de um morador na calçada da frente passa sobre a lateral do carro (um teste mede isso); quando dois carros se cruzam na rua simples, pode ser mais, por um instante

### Mar e praia
Tudo em `art/sea.ts`, só com cores da paleta; `render/ground.ts` guarda as imagens prontas.
- **Mar aberto**: textura de 512x256 pixels que se repete, com ciclo de 14 quadros. Cada onda sobe, ganha espuma, quebra e se abre em um momento próprio; o conjunto desliza devagar para o lado.
- **Praia**: em volta da ilha há água rasa, mais clara. Uma linha de espuma chega de longe, quebra, sobe na areia, deixa a beira molhada e volta, em cerca de 3 segundos.
- Com "menos movimento" ligado, o mar fica parado em um quadro.

### Terrenos
Ficam em `data/terrains.json`: Campo (o de toda ilha nova), Floresta, Deserto, Neve e Água. O tema muda só a aparência e o preço; dá para construir igual em todos.
- **Chão** (`art/ground-art.ts`): pintado ponto a ponto, uma imagem por bloco, com texturas que se repetem a cada dois blocos. Inclui enfeites rentes ao chão: flores, folhas, rachaduras, pegadas, conchas.
- **Divisas**: linha ondulada, com respingos de um chão no outro, só com cores da paleta. Cada terreno entra no máximo cerca de 1 tile no vizinho, então um bloco cercado de outros mantém quase todo o seu espaço. A água faz margem: areia molhada, espuma, raso e fundo, com o fundo aumentando para dentro da própria lagoa. Na beira da ilha, o terreno avança sobre a areia. Objetos e enfeites ficam sempre no bloco do seu terreno. Testes conferem o limite da mistura, o espaço de cada bloco e que não há emenda entre blocos.
- **Objetos** (`art/flora.ts` e `art/wilds.ts`): árvores, cactos, pedras, bonecos de neve, vitórias-régias. Nascem sozinhos nos tiles livres, sempre os mesmos no mesmo lugar, somem embaixo de ruas e construções e na visão das ruas. São só enfeite: não dão bônus nem respondem ao toque.
- **Água**: construções e ruas ganham um deck com estacas; a lagoa tem marolas.
- Um bloco novo leva alguns milissegundos para ser desenhado: aparece antes em uma cor só, e os que estão na tela ficam prontos primeiro, com limite de tempo por quadro.
- Criar um terreno com um chão que já existe (`surface`) é só acrescentar um item no JSON, com preço, densidade e objetos. Um chão novo precisa de pintura em `art/ground-art.ts`.
- Se um terreno sair do JSON, os blocos dele em cidades salvas aparecem como Campo.

### Ruas e trânsito
As regras ficam em `game/roads.ts` (malha) e `game/traffic.ts` (quem anda nela). É só enfeite: não muda a economia nem entra no save.
- Rua sozinha é simples e estreita, sem linhas. Os carros andam pelo centro, nos dois sentidos; quando dois se encontram, cada um encosta na sua direita e eles passam lado a lado. Nas esquinas, um carro por vez.
- **Duas ruas lado a lado, por pelo menos 2 tiles, viram uma rua de mão dupla**: trânsito pela direita, linha amarela no meio e calçada só por fora. Com 3 ou mais, há várias faixas por sentido, separadas por tracejado claro. Isso vale também para ruas já feitas e se desfaz ao vender uma delas.
- Cruzamentos não têm linhas. No fim da rua dupla, o carro volta pela outra faixa.
- O movimento segue a hora (`streetActivity` em `game/daytime.ts`): cheio das 7h às 16h30, cai para 30% até as 18h, segue baixando até 10% na madrugada e volta entre 5h e 7h. Muda aos poucos, e sempre sobra ao menos um carro e um morador onde de dia haveria algum.
- Cada carro reserva o tile para onde vai (na rua simples, a metade do seu sentido), então dois nunca se tocam. Se um ficar preso por 6 s, some e outro aparece em outro lugar.

### Tipos de rua
- Ficam em `data/roads.json`; a aba Ruas da loja mostra cada um com uma amostra do piso. Criar um tipo é só acrescentar um item ali, sem mexer no código.
- A pintura (`art/road-art.ts`) tem um piso (`smooth` liso, `worn` batido, com duas trilhas de roda e dois tons, ou `cobbles` com pedras) e cores da paleta: pista, detalhe, calçada e borda. Só tipos com `lines: true` ganham as linhas da mão dupla.
- **Sem `border`**, como na terra e na areia, a rua não tem moldura nem calçada: a pista acaba em uma linha irregular e, nas beiras, aparece o chão do terreno (ou as tábuas do deck, sobre a água). O desenho dessas ruas se repete só a cada 4 tiles. No piso `worn`, a cor da calçada vira o segundo tom da pista. Os moradores andam por essa beira.
- O tipo muda só a aparência e o preço. Trânsito, mão dupla e a regra de encostar valem igual para todos, inclusive misturados.

### Luz do dia
- A cor da luz (`art/daylight.ts`) multiplica o mapa inteiro e muda aos poucos, conforme a hora da cidade. É a única exceção à paleta: os sprites não mudam.
- Interface, balões, avisos e prévia não são tingidos, para continuarem legíveis.
- À noite, janelas e postes acendem. Cada construção acende e apaga em um horário próprio; os postes ficam acesos até o amanhecer.
- Uma receita marca o que brilha com `glow` na pintura; construções com PNG próprio não têm luzes.

### Como produzir os assets
1. `art/generator.ts` desenha cada sprite pixel a pixel em um canvas fora da tela, a partir de uma receita em dados (área, altura, tipo de telhado, cores, janelas, enfeites).
2. Os sprites são gerados uma vez e guardados em cache. No mapa, só o que está na tela é gerado, com um limite de tempo por quadro; enquanto isso, a construção aparece como um canteiro de obra. Na loja, cada imagem é gerada quando o cartão está para aparecer.
   - Os enfeites ficam em `art/props.ts` (gerais), `giants.ts` e `goods.ts` (objetos gigantes de fachada), `signs.ts` (letreiros), `scenery.ts` (natureza e veículos), `landmarks.ts` (corpos inteiros de construções temáticas), `garden.ts` (decorações pequenas, de jardim, praça e praia) e `monuments.ts` (decorações grandes: monumentos, fontes e atrações).
   - Trocar a cor muda paredes e telhados. Com `"repaintDetails": true` na receita, muda também os enfeites que têm cor própria.
3. Se existir `public/sprites/<id>.png`, ele substitui o gerado. Assim a arte pode ser refeita à mão (Piskel, LibreSprite, Aseprite) sem mudar código. Listar esses arquivos em `sprites/manifest.json`.
4. Manter uma página `sprites.html` que mostra todos os sprites ampliados, para revisão visual.

## 8. Economia
### Moedas
- Na tela, a moeda comum se chama sempre **dinheiro** ("1.200 de dinheiro", com `money` de `ui/format.ts`), e o símbolo são cédulas verdes (`cash` em `art/icons.ts`). No código, ela se chama `coins`.
- **Dinheiro**: rendimento das construções, coletas e missões. Usado em construções e expansões.
- **Gemas**: +3 por nível, recompensa diária (1 a 5), missões especiais, baú raro na cidade (no máximo 3 por dia). Usadas para acelerar obras (1 gema a cada 5 min restantes, arredondando para cima), construções exclusivas e expansões grandes.
- Sem compras com dinheiro real.

Início: 1.000 de dinheiro, 10 gemas, nível 1.

### Dia da cidade
- Um dia dura **15 minutos reais** e tem 24 horas. Uma cidade nova começa às 7:00 do dia 1.
- Fases: madrugada (0h às 5h), manhã (5h às 11h), meio-dia (11h às 14h), tarde (14h às 18h) e noite (18h à meia-noite).
- O tempo passa também com o jogo fechado, igual aos ciclos. A hora é a mesma em todas as ilhas.
- É só visual: não muda rendimento, obras, missões nem a recompensa diária, que segue o calendário do aparelho.

### Regras de rendimento
- Cada construção pronta inicia um ciclo. Ao terminar, surge um balão com uma cédula.
- Guarda **um** ciclo pendente. O próximo só começa após a coleta.
- Toque coleta; arrastar sobre vários balões coleta em sequência. O valor ganho, em verde e com cifrão ("+$125"), e o XP, em roxo, sobem do lugar do balão em uma plaquinha escura e somem.
- Tempo calculado por `timestamp` salvo, então funciona com o jogo fechado.
- Se o relógio voltar no tempo, tratar o tempo decorrido como zero.
- Sem rua ou sem habitantes, o ciclo pausa e guarda o tempo já cumprido; continua de onde parou.
- Arrastar a partir de um balão coleta; de qualquer outro lugar, move o mapa.

### População
- Casas fornecem habitantes. Empreendimentos exigem habitantes livres (tabela abaixo).
- Casa em obra ainda não fornece habitantes; empreendimento em obra já os reserva.
- Se faltarem habitantes (casa vendida), param os empreendimentos mais novos.

### Ruas e decoração
- Construções precisam estar encostadas em uma rua para render. Cada tipo de rua tem um preço por tile: terra 5, areia 6, asfalto 10 e pedra 20 de dinheiro. Todos existem desde o nível 1.
- Traçar sobre uma rua de outro tipo troca o piso. Custa o preço novo menos metade do antigo (se a conta der negativo, devolve a diferença) e não conta como rua aberta nas missões.
- Encostar vale só pelos quatro lados; contato na diagonal não conta.
- Qualquer trecho de rua serve; não precisa estar ligado a uma rede principal.
- Decorações (da árvore e do canteiro à cachoeira e aos fogos de artifício) dão bônus de rendimento em um raio, até o máximo de +25%.

## 9. Catálogo: casas
Valores conferidos com o simulador (`npm run simulate`): nível 5 em cerca de 15 minutos; nível 30 em 9 dias para quem joga 20 min por dia, 6 dias com 1 h por dia e 4 dias com quase 3 h por dia; nível 64, o último do catálogo, em 3 a 4 semanas.
O XP cheio vale para as 5 primeiras cópias de cada tipo, então mais tipos dão mais XP e mais opções de renda. Para o ritmo não disparar, as 100 construções acrescentadas depois das 32 originais dão 35% do XP e 85% do rendimento da curva original. Depois do nível 30, o custo sobe 10% por nível.
O simulador joga sem errar; uma pessoa leva mais tempo que isso.
Estas tabelas e `data/buildings.json` precisam ter os mesmos números; um teste compara os dois.

| # | id | Nome | Nível | Área | Custo | Obra | Ciclo | Rende | Hab. | XP |
|---|----|------|------:|------|------:|------|-------|------:|-----:|---:|
| 1 | hut | Cabana de Palha | 1 | 2x2 | 100 | 5s | 30s | 10 | 4 | 16 |
| 2 | wood_house | Casinha de Madeira | 1 | 2x2 | 160 | 10s | 1min | 25 | 5 | 21 |
| 3 | beach_house | Casa de Praia | 2 | 2x2 | 240 | 20s | 2min | 57 | 6 | 27 |
| 4 | camp_tent | Barraca de Camping | 2 | 2x2 | 240 | 20s | 1min | 32 | 6 | 9 |
| 5 | brick_house | Casa de Tijolinhos | 3 | 2x2 | 370 | 30s | 3min | 100 | 7 | 35 |
| 6 | caravan | Trailer | 3 | 3x2 | 370 | 30s | 2min | 75 | 7 | 12 |
| 7 | chalet | Chalé | 4 | 2x2 | 580 | 1min | 5min | 210 | 8 | 46 |
| 8 | log_cabin | Cabana de Troncos | 5 | 2x2 | 720 | 90s | 5min | 220 | 9 | 18 |
| 9 | hill_home | Casa da Colina | 5 | 2x2 | 720 | 90s | 8min | 270 | 9 | 18 |
| 10 | townhouse | Sobrado | 6 | 2x2 | 890 | 2min | 8min | 390 | 10 | 59 |
| 11 | igloo | Iglu | 6 | 2x2 | 890 | 2min | 8min | 330 | 10 | 21 |
| 12 | stilt_house | Palafita Colorida | 7 | 2x2 | 1.400 | 3min | 10min | 600 | 12 | 77 |
| 13 | barrel_house | Casa Barril | 8 | 2x2 | 1.700 | 4min | 10min | 620 | 13 | 30 |
| 14 | houseboat | Casa-Barco | 8 | 3x2 | 1.700 | 4min | 15min | 690 | 13 | 30 |
| 15 | bungalow | Bangalô | 9 | 2x2 | 2.100 | 5min | 15min | 1.000 | 14 | 98 |
| 16 | windmill_home | Casa do Moinho | 9 | 2x2 | 2.100 | 5min | 15min | 850 | 14 | 34 |
| 17 | stone_cottage | Casinha de Pedra | 10 | 2x2 | 2.600 | 8min | 12min | 990 | 16 | 39 |
| 18 | bamboo_house | Casa de Bambu | 10 | 2x2 | 2.600 | 8min | 20min | 1.100 | 16 | 39 |
| 19 | duplex | Casa Geminada | 11 | 3x2 | 3.300 | 10min | 20min | 1.700 | 18 | 129 |
| 20 | shell_house | Casa Concha | 12 | 2x2 | 4.100 | 10min | 20min | 1.800 | 17 | 51 |
| 21 | container_house | Casa Contêiner | 12 | 3x2 | 4.100 | 10min | 25min | 1.900 | 17 | 51 |
| 22 | treehouse | Casa na Árvore | 13 | 2x2 | 5.200 | 15min | 30min | 3.100 | 16 | 170 |
| 23 | bus_home | Ônibus-Casa | 13 | 3x2 | 5.200 | 15min | 30min | 2.600 | 16 | 59 |
| 24 | teapot_house | Casa Bule | 14 | 2x2 | 6.400 | 20min | 30min | 3.600 | 13 | 67 |
| 25 | pagoda | Casa Pagode | 14 | 2x2 | 6.400 | 20min | 40min | 3.600 | 19 | 67 |
| 26 | villa | Vila com Piscina | 15 | 3x3 | 8.000 | 30min | 45min | 5.500 | 22 | 220 |
| 27 | pumpkin_house | Casa Abóbora | 16 | 2x2 | 9.200 | 30min | 40min | 5.100 | 27 | 84 |
| 28 | glass_house | Casa de Vidro | 16 | 3x2 | 9.200 | 30min | 1h | 6.100 | 19 | 84 |
| 29 | small_block | Predinho | 18 | 2x2 | 12.000 | 45min | 1h | 8.400 | 40 | 280 |
| 30 | lighthouse_home | Casa do Farol | 19 | 2x2 | 14.000 | 45min | 45min | 9.200 | 25 | 108 |
| 31 | row_houses | Casinhas Coloridas | 19 | 4x2 | 14.000 | 45min | 1h | 7.100 | 53 | 108 |
| 32 | mansion | Mansão | 21 | 3x3 | 19.000 | 1h | 1h30 | 15.000 | 30 | 369 |
| 33 | cactus_house | Casa Cacto | 22 | 2x2 | 22.000 | 1h30 | 1h30 | 17.000 | 29 | 141 |
| 34 | apartment | Edifício Residencial | 24 | 3x3 | 30.000 | 2h | 2h | 25.000 | 80 | 486 |
| 35 | colonial | Casarão Colonial | 25 | 4x3 | 35.000 | 2h30 | 2h | 25.000 | 90 | 186 |
| 36 | tower | Torre Panorâmica | 27 | 3x3 | 46.000 | 3h | 3h | 45.000 | 120 | 628 |
| 37 | garden_house | Casa Jardim | 28 | 3x3 | 53.000 | 3h | 2h | 38.000 | 130 | 239 |
| 38 | castle | Palacete Real | 30 | 4x4 | 72.000 | 4h | 4h | 72.000 | 150 | 821 |
| 39 | loft | Loft Industrial | 31 | 3x2 | 79.000 | 4h | 2h | 56.000 | 155 | 304 |
| 40 | palm_condo | Condomínio das Palmeiras | 32 | 4x4 | 87.000 | 4h | 3h | 61.000 | 235 | 322 |
| 41 | bridge_towers | Torres da Ponte | 33 | 4x3 | 96.000 | 4h | 4h | 69.000 | 245 | 342 |
| 42 | clock_house | Casa do Relógio | 34 | 2x2 | 110.000 | 4h | 3h | 100.000 | 120 | 371 |
| 43 | piano_house | Casa Piano | 36 | 3x3 | 130.000 | 5h | 3h | 120.000 | 130 | 410 |
| 44 | terrace_block | Prédio Terraço | 37 | 3x3 | 140.000 | 5h | 4h | 100.000 | 280 | 428 |
| 45 | bubble_house | Casa Bolha | 38 | 3x3 | 150.000 | 5h | 4h | 130.000 | 200 | 446 |
| 46 | boot_house | Casa Bota | 39 | 3x2 | 170.000 | 5h | 3h | 160.000 | 145 | 481 |
| 47 | cypress_villa | Vila dos Ciprestes | 41 | 4x3 | 210.000 | 5h | 4h | 180.000 | 215 | 546 |
| 48 | cube_house | Casa dos Cubos | 42 | 3x3 | 230.000 | 5h | 4h | 200.000 | 220 | 577 |
| 49 | rocket_house | Casa Foguete | 43 | 2x2 | 250.000 | 6h | 3h | 230.000 | 160 | 607 |
| 50 | pyramid_house | Casa Pirâmide | 44 | 4x4 | 270.000 | 6h | 5h | 240.000 | 235 | 635 |
| 51 | rainbow_block | Edifício Arco-Íris | 46 | 3x3 | 330.000 | 6h | 5h | 250.000 | 355 | 716 |
| 52 | tree_village | Vila nas Árvores | 47 | 4x4 | 360.000 | 6h | 4h | 260.000 | 365 | 755 |
| 53 | spiral_tower | Torre Caracol | 48 | 3x3 | 400.000 | 6h | 6h | 320.000 | 375 | 804 |
| 54 | galleon | Casa Caravela | 49 | 4x3 | 440.000 | 6h | 5h | 440.000 | 185 | 851 |
| 55 | spooky_manor | Solar Assombrado | 51 | 3x3 | 530.000 | 6h | 6h | 490.000 | 275 | 952 |
| 56 | wave_block | Edifício Onda | 52 | 4x3 | 590.000 | 7h | 6h | 470.000 | 410 | 1.015 |
| 57 | robot_house | Casa Robô | 53 | 2x2 | 640.000 | 7h | 4h | 610.000 | 200 | 1.066 |
| 58 | white_village | Vila Caiada | 54 | 4x4 | 710.000 | 7h | 6h | 560.000 | 425 | 1.135 |
| 59 | pencil_tower | Torre Lápis | 56 | 2x2 | 860.000 | 7h | 5h | 650.000 | 445 | 1.273 |
| 60 | crystal_tower | Torre de Cristal | 57 | 3x3 | 940.000 | 7h | 8h | 820.000 | 450 | 1.343 |
| 61 | donut_block | Edifício Rosca | 58 | 3x3 | 1.000.000 | 7h | 6h | 790.000 | 460 | 1.393 |
| 62 | onion_palace | Palácio das Cúpulas | 59 | 4x4 | 1.100.000 | 7h | 8h | 1.100.000 | 325 | 1.475 |
| 63 | garden_tower | Torre Jardim | 61 | 3x3 | 1.400.000 | 8h | 8h | 1.200.000 | 485 | 1.705 |
| 64 | cloud_house | Casa nas Nuvens | 62 | 3x3 | 1.500.000 | 8h | 6h | 1.600.000 | 240 | 1.777 |
| 65 | ice_palace | Palácio de Gelo | 63 | 4x4 | 1.700.000 | 8h | 8h | 1.700.000 | 350 | 1.916 |
| 66 | vertical_city | Cidade Vertical | 64 | 4x4 | 1.800.000 | 8h | 12h | 1.900.000 | 515 | 1.983 |

## 10. Catálogo: empreendimentos

| # | id | Nome | Nível | Área | Custo | Obra | Ciclo | Rende | Exige hab. | XP |
|---|----|------|------:|------|------:|------|-------|------:|-----------:|---:|
| 1 | juice_stand | Barraca de Suco | 1 | 2x2 | 250 | 5s | 1min | 42 | 2 | 27 |
| 2 | bakery | Padaria | 2 | 2x2 | 390 | 10s | 2min | 100 | 4 | 36 |
| 3 | coconut_kiosk | Quiosque de Coco | 2 | 2x2 | 390 | 10s | 2min | 85 | 4 | 13 |
| 4 | ice_cream | Sorveteria | 3 | 2x2 | 600 | 20s | 3min | 180 | 5 | 46 |
| 5 | flower_shop | Floricultura | 3 | 2x2 | 600 | 20s | 3min | 150 | 5 | 16 |
| 6 | market | Mercadinho | 4 | 3x2 | 930 | 30s | 5min | 350 | 6 | 60 |
| 7 | barber_shop | Barbearia | 4 | 2x2 | 930 | 30s | 4min | 270 | 6 | 21 |
| 8 | cafe | Cafeteria | 5 | 2x2 | 1.400 | 1min | 10min | 820 | 8 | 77 |
| 9 | burger_bar | Hamburgueria | 6 | 2x2 | 1.800 | 90s | 10min | 900 | 9 | 31 |
| 10 | laundry | Lavanderia | 6 | 2x2 | 1.800 | 90s | 15min | 1.000 | 9 | 31 |
| 11 | pizzeria | Pizzaria | 7 | 3x2 | 2.200 | 2min | 15min | 1.500 | 10 | 101 |
| 12 | bookshop | Livraria | 7 | 2x2 | 2.200 | 2min | 20min | 1.300 | 10 | 35 |
| 13 | surf_shop | Loja de Surf | 8 | 2x2 | 3.500 | 3min | 20min | 2.400 | 10 | 134 |
| 14 | pet_shop | Pet Shop | 8 | 2x2 | 3.500 | 3min | 15min | 2.000 | 10 | 47 |
| 15 | candy_shop | Doceria | 9 | 2x2 | 4.300 | 4min | 20min | 2.500 | 12 | 53 |
| 16 | bike_shop | Bicicletaria | 9 | 2x2 | 4.300 | 4min | 30min | 3.000 | 12 | 53 |
| 17 | farm | Fazendinha | 10 | 4x4 | 5.400 | 5min | 30min | 4.400 | 14 | 174 |
| 18 | gas_station | Posto de Gasolina | 10 | 3x3 | 5.400 | 5min | 20min | 3.100 | 14 | 61 |
| 19 | pharmacy | Farmácia | 11 | 2x2 | 6.700 | 8min | 30min | 4.600 | 16 | 69 |
| 20 | toy_store | Loja de Brinquedos | 11 | 3x2 | 6.700 | 8min | 20min | 3.900 | 16 | 69 |
| 21 | restaurant | Restaurante | 12 | 3x3 | 8.300 | 10min | 45min | 7.700 | 18 | 225 |
| 22 | gym | Academia | 13 | 3x2 | 10.000 | 10min | 45min | 7.900 | 20 | 88 |
| 23 | sushi_house | Casa de Sushi | 13 | 3x2 | 10.000 | 10min | 40min | 7.600 | 20 | 88 |
| 24 | cinema | Cinema | 14 | 3x3 | 13.000 | 15min | 1h | 12.000 | 22 | 294 |
| 25 | music_store | Loja de Música | 14 | 2x2 | 13.000 | 15min | 1h | 10.000 | 22 | 103 |
| 26 | bowling | Boliche | 15 | 3x2 | 16.000 | 20min | 1h | 13.000 | 24 | 117 |
| 27 | photo_studio | Estúdio de Fotografia | 15 | 2x2 | 16.000 | 20min | 45min | 13.000 | 24 | 117 |
| 28 | marina | Marina | 16 | 4x3 | 20.000 | 30min | 1h30 | 22.000 | 26 | 381 |
| 29 | winery | Vinícola | 18 | 4x3 | 27.000 | 45min | 2h | 26.000 | 32 | 160 |
| 30 | bank | Banco | 18 | 3x3 | 27.000 | 45min | 1h30 | 25.000 | 32 | 160 |
| 31 | hotel | Hotel | 19 | 3x3 | 31.000 | 45min | 2h | 35.000 | 35 | 495 |
| 32 | skate_park | Pista de Skate | 21 | 3x3 | 41.000 | 1h | 2h | 39.000 | 44 | 205 |
| 33 | mall | Shopping | 22 | 4x4 | 48.000 | 1h | 3h | 63.000 | 50 | 644 |
| 34 | museum | Museu | 24 | 4x3 | 65.000 | 1h30 | 3h | 73.000 | 56 | 270 |
| 35 | aquarium | Aquário | 25 | 4x4 | 75.000 | 2h | 4h | 100.000 | 60 | 841 |
| 36 | go_kart | Kartódromo | 27 | 4x4 | 100.000 | 2h30 | 3h | 110.000 | 75 | 350 |
| 37 | theme_park | Parque de Diversões | 28 | 4x4 | 120.000 | 3h | 6h | 190.000 | 80 | 1.116 |
| 38 | resort | Resort de Luxo | 30 | 4x4 | 180.000 | 4h | 8h | 290.000 | 100 | 1.423 |
| 39 | observatory | Observatório | 31 | 3x3 | 200.000 | 4h | 4h | 230.000 | 105 | 531 |
| 40 | circus | Circo | 32 | 4x4 | 220.000 | 4h | 4h | 250.000 | 110 | 562 |
| 41 | cargo_port | Porto de Cargas | 33 | 4x3 | 240.000 | 4h | 5h | 300.000 | 110 | 592 |
| 42 | chocolate_factory | Fábrica de Chocolate | 34 | 4x3 | 260.000 | 4h | 4h | 290.000 | 115 | 621 |
| 43 | zoo | Zoológico | 36 | 4x4 | 320.000 | 5h | 5h | 400.000 | 125 | 703 |
| 44 | tv_station | Estação de TV | 37 | 3x3 | 350.000 | 5h | 4h | 400.000 | 130 | 742 |
| 45 | water_park | Parque Aquático | 38 | 4x4 | 390.000 | 5h | 5h | 480.000 | 130 | 792 |
| 46 | train_station | Estação de Trem | 39 | 4x3 | 420.000 | 5h | 6h | 570.000 | 135 | 828 |
| 47 | hospital | Hospital | 41 | 4x3 | 510.000 | 5h | 6h | 690.000 | 145 | 930 |
| 48 | theater | Teatro | 42 | 3x3 | 560.000 | 5h | 5h | 690.000 | 150 | 984 |
| 49 | drive_in | Cinema ao Ar Livre | 43 | 4x3 | 620.000 | 6h | 3h | 690.000 | 150 | 1.046 |
| 50 | golf_club | Clube de Golfe | 44 | 4x4 | 680.000 | 6h | 8h | 930.000 | 155 | 1.106 |
| 51 | robot_factory | Fábrica de Robôs | 46 | 4x3 | 830.000 | 6h | 6h | 1.100.000 | 165 | 1.246 |
| 52 | university | Universidade | 47 | 4x4 | 910.000 | 6h | 8h | 1.200.000 | 170 | 1.317 |
| 53 | snow_park | Pista de Neve | 48 | 4x3 | 1.000.000 | 6h | 6h | 1.300.000 | 170 | 1.393 |
| 54 | solar_farm | Usina Solar | 49 | 4x4 | 1.100.000 | 6h | 10h | 1.600.000 | 175 | 1.475 |
| 55 | stadium | Estádio | 51 | 4x4 | 1.300.000 | 6h | 8h | 1.800.000 | 185 | 1.631 |
| 56 | wind_farm | Parque Eólico | 52 | 4x4 | 1.500.000 | 7h | 12h | 2.400.000 | 190 | 1.777 |
| 57 | game_arena | Arena de Games | 53 | 3x3 | 1.600.000 | 7h | 5h | 2.000.000 | 190 | 1.847 |
| 58 | botanical_garden | Jardim Botânico | 54 | 4x4 | 1.800.000 | 7h | 8h | 2.500.000 | 195 | 1.983 |
| 59 | convention_center | Centro de Convenções | 56 | 4x4 | 2.100.000 | 7h | 10h | 3.100.000 | 205 | 2.175 |
| 60 | cruise_terminal | Terminal de Cruzeiros | 57 | 4x4 | 2.400.000 | 7h | 12h | 3.800.000 | 210 | 2.356 |
| 61 | band_shell | Concha Acústica | 58 | 4x4 | 2.600.000 | 7h | 8h | 3.600.000 | 210 | 2.472 |
| 62 | airport | Aeroporto | 59 | 4x4 | 2.900.000 | 7h | 12h | 4.600.000 | 215 | 2.639 |
| 63 | dino_park | Parque dos Dinossauros | 61 | 4x4 | 3.500.000 | 8h | 10h | 5.100.000 | 225 | 2.955 |
| 64 | submarine_tour | Passeio de Submarino | 62 | 4x3 | 3.800.000 | 8h | 10h | 5.600.000 | 230 | 3.104 |
| 65 | space_center | Centro Espacial | 63 | 4x4 | 4.200.000 | 8h | 12h | 6.600.000 | 230 | 3.296 |
| 66 | world_tower | Centro Empresarial | 64 | 4x4 | 4.600.000 | 8h | 12h | 7.200.000 | 235 | 3.481 |

Antes do nível 10, o rendimento favorece sessões curtas; depois, visitas espaçadas.

### Construções exclusivas de gemas

| id | Nome | Tipo | Nível | Área | Gemas | Obra | Ciclo | Rende | Habitantes | XP |
|----|------|------|------:|------|------:|------|-------|------:|-----------:|---:|
| mushroom_house | Casa Cogumelo | casa | 5 | 2x2 | 25 | 1min | 10min | 700 | fornece 14 | 70 |
| balloon_ride | Balão Panorâmico | empreendimento | 12 | 2x2 | 40 | 10min | 30min | 6.000 | exige 10 | 240 |

### Decorações

São 56, do nível 1 ao 64. Ficam prontas na hora, não precisam de rua e não rendem sozinhas. O bônus vale para construções a até o alcance indicado, em tiles, contado de borda a borda.
O preço acompanha o dos empreendimentos do mesmo nível e cresce com a área. As maiores dão mais bônus e alcançam mais longe; as de 1x1 rendem mais por espaço ocupado. A soma nunca passa de +25%.
Quinze delas se mexem ou soltam fumaça, e várias acendem à noite.

| id | Nome | Nível | Área | Custo | Bônus | Alcance | XP |
|----|------|------:|------|------:|------:|--------:|---:|
| tree | Árvore | 1 | 1x1 | 50 | +2% | 2 | 2 |
| palm_tree | Palmeira | 1 | 1x1 | 80 | +2% | 2 | 3 |
| flower_bed | Canteiro | 2 | 1x1 | 120 | +3% | 2 | 4 |
| hydrant | Hidrante | 2 | 1x1 | 120 | +2% | 3 | 4 |
| mailbox | Caixa de Correio | 2 | 1x1 | 120 | +3% | 2 | 4 |
| garden_gnome | Gnomo de Jardim | 3 | 1x1 | 190 | +3% | 3 | 6 |
| bench | Banco | 3 | 1x1 | 250 | +4% | 2 | 6 |
| scarecrow | Espantalho | 4 | 1x1 | 300 | +4% | 2 | 8 |
| signpost | Placa de Direções | 4 | 1x1 | 300 | +3% | 4 | 8 |
| street_lamp | Poste de Luz | 5 | 1x1 | 500 | +4% | 3 | 10 |
| beach_chairs | Cadeiras de Praia | 5 | 2x1 | 770 | +6% | 2 | 15 |
| bird_house | Casa de Passarinho | 6 | 1x1 | 580 | +4% | 3 | 12 |
| cherry_tree | Cerejeira | 6 | 1x1 | 580 | +5% | 2 | 12 |
| pinwheels | Cata-ventos | 7 | 1x1 | 700 | +5% | 3 | 14 |
| picnic | Piquenique | 7 | 2x2 | 1.800 | +9% | 3 | 27 |
| bird_bath | Banho de Passarinho | 8 | 1x1 | 1.100 | +5% | 3 | 19 |
| fountain | Fonte | 8 | 2x2 | 3.000 | +10% | 3 | 35 |
| snow_buddy | Boneco de Neve | 9 | 1x1 | 1.400 | +5% | 3 | 22 |
| wishing_well | Poço dos Desejos | 9 | 1x1 | 1.400 | +6% | 2 | 22 |
| flower_cart | Carrinho de Flores | 10 | 2x1 | 3.000 | +8% | 3 | 38 |
| swing_set | Balanço | 10 | 2x2 | 4.300 | +11% | 3 | 49 |
| sundial | Relógio de Sol | 11 | 1x1 | 2.100 | +6% | 3 | 30 |
| phone_booth | Cabine Telefônica | 11 | 1x1 | 2.100 | +5% | 4 | 30 |
| park_square | Praça | 12 | 3x3 | 15.000 | +15% | 4 | 120 |
| hammock | Rede na Sombra | 13 | 2x2 | 8.000 | +12% | 3 | 76 |
| bonfire | Roda da Fogueira | 13 | 2x2 | 8.000 | +11% | 4 | 76 |
| flower_arch | Arco de Flores | 14 | 2x1 | 7.200 | +9% | 3 | 70 |
| sand_castle | Castelo de Areia | 14 | 2x2 | 10.000 | +13% | 3 | 88 |
| rabbit_topiary | Coelho de Folhas | 15 | 1x1 | 5.100 | +7% | 3 | 55 |
| lantern_string | Varal de Lanternas | 16 | 2x2 | 16.000 | +12% | 4 | 122 |
| koi_pond | Lago das Carpas | 16 | 3x2 | 22.000 | +15% | 3 | 145 |
| street_clock | Relógio de Praça | 17 | 1x1 | 7.400 | +7% | 4 | 72 |
| playground | Parquinho | 18 | 3x3 | 39.000 | +17% | 4 | 198 |
| animal_totem | Pilha de Bichos | 19 | 1x1 | 9.900 | +8% | 3 | 88 |
| bandstand | Coreto | 20 | 3x3 | 52.000 | +18% | 4 | 232 |
| golden_anchor | Âncora Dourada | 21 | 1x1 | 13.000 | +8% | 4 | 106 |
| zen_garden | Jardim Zen | 22 | 3x2 | 53.000 | +17% | 4 | 235 |
| dolphin_fountain | Chafariz dos Golfinhos | 23 | 2x2 | 45.000 | +15% | 4 | 215 |
| giant_chess | Xadrez Gigante | 24 | 3x3 | 94.000 | +19% | 4 | 322 |
| hot_spring | Fonte Termal | 26 | 2x2 | 69.000 | +16% | 4 | 272 |
| stone_face | Cabeça de Pedra | 27 | 1x1 | 32.000 | +10% | 3 | 178 |
| hedge_maze | Labirinto Verde | 28 | 4x4 | 240.000 | +22% | 5 | 539 |
| music_box | Caixa de Música | 30 | 2x2 | 140.000 | +17% | 4 | 401 |
| whale_bones | Ossada de Baleia | 33 | 4x2 | 310.000 | +20% | 4 | 621 |
| hero_statue | Estátua do Herói | 35 | 2x2 | 230.000 | +18% | 5 | 527 |
| flower_clock | Relógio Floral | 37 | 3x3 | 510.000 | +21% | 5 | 816 |
| waterfall | Cachoeira | 39 | 3x3 | 610.000 | +22% | 5 | 900 |
| city_arch | Arco da Vila | 41 | 3x2 | 560.000 | +21% | 5 | 859 |
| snow_globe | Globo de Neve | 44 | 2x2 | 540.000 | +20% | 5 | 842 |
| rainbow | Arco-Íris | 47 | 4x1 | 860.000 | +21% | 5 | 1.088 |
| ancient_tree | Árvore Milenar | 50 | 3x3 | 1.700.000 | +23% | 6 | 1.582 |
| dancing_fountain | Fonte Dançante | 53 | 4x4 | 3.200.000 | +25% | 6 | 2.241 |
| garden_dragon | Dragão do Jardim | 56 | 3x3 | 3.000.000 | +24% | 6 | 2.163 |
| floating_island | Ilha Flutuante | 58 | 3x3 | 3.800.000 | +24% | 7 | 2.463 |
| star_portal | Portal Estelar | 61 | 2x2 | 2.800.000 | +23% | 7 | 2.082 |
| fireworks | Fogos de Artifício | 64 | 3x3 | 6.700.000 | +25% | 8 | 3.364 |

## 11. Progressão e conteúdo infinito
- XP do nível L para L+1: `round(50 * L^1.6)`. Sem nível máximo.
- XP vem de construir (tabela), coletar (10% do XP da construção, mínimo 1) e missões.
- O XP de construir cai pela metade a cada 5 cópias da mesma construção (contando as vendidas), para comprar e vender em série não subir de nível.
- `data/levels.json` guarda só os prêmios especiais por nível (17, 20, 23, 26, 29 e, depois, a cada 5 níveis); o que cada nível libera vem do `level` das construções.
- Recompensa diária: 1 gema no primeiro dia, +1 por dia seguido até 5; pular um dia volta a 1. O dia segue o calendário do aparelho.
- Subir de nível: tela de celebração, gemas e lista do que foi liberado.
- Loja mostra itens bloqueados em cinza com o nível exigido.
- A loja começa pelos itens liberados mais recentes; os bloqueados vêm no fim, em ordem de nível.
- As construções novas vão até o nível 64. Além delas, depois do nível 30 o jogo continua com:
  - Melhorias de 1 a 5 estrelas (+20% de rendimento cada, custo crescente, visual com enfeites)
  - Variações de cor das construções
  - Missões geradas automaticamente, escaladas pelo nível
  - Novas ilhas, sem limite
- Mapa em blocos de 8x8 tiles, guardados só quando comprados. Começa com 3x3 blocos. O preço de cada expansão cresce 35%.

### Regras do conteúdo infinito
- Níveis que liberam recursos ficam em `features` de `data/levels.json`: cores no 3, melhorias no 10, ilhas no 30.
- **Melhorias**: a primeira estrela custa o preço da construção; cada outra, 50% mais. Construções de gemas pagam metade disso, em gemas. Vender devolve 50% de tudo o que foi gasto, com as estrelas.
- **Bônus**: estrelas, decorações (até +25%) e ilha se multiplicam.
- **Terrenos**: só blocos encostados por um lado. O primeiro custa 5.000 de dinheiro; a cada 5 compras, uma também custa gemas (5, 10, 15...). O tema escolhido multiplica o preço em dinheiro: Campo 1, Floresta 1,1, Deserto 1,2, Neve 1,5 e Água 1,6. Todos existem desde o nível 1, e o tema de um bloco não muda depois da compra.
- **Ilhas**: a segunda custa 2 milhões, e cada outra 4 vezes mais. Cada ilha tem terra, ruas e habitantes próprios; dinheiro, gemas e nível são os mesmos. Cada ilha rende 25% a mais que a primeira por posição (+25%, +50%...). As ilhas não visitadas continuam funcionando.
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
- Topo: dinheiro, nível e barra de XP com o valor escrito (XP atual/XP para o próximo nível), gemas, população livre/total, relógio da cidade com ícone e nome da fase (de 10 em 10 minutos; o número do dia aparece ao parar o mouse em cima)
- Canto superior direito: engrenagem dos Ajustes
- Base, na ordem dos números do teclado: Construir, Vender, Mover, Missões. Todos têm o mesmo tamanho. Com mouse, cada botão mostra o número da sua tecla; em telas de toque, o número não aparece
- Canto inferior direito: Coletar (só com mouse), Ver ruas e Ocultar, com os números 5, 6 e 7 e o mesmo tamanho dos botões da base
- Loja com abas Casas, Empreendimentos, Decoração, Ruas, Expansão e Ilhas; todo cartão tem uma imagem do item
- A janela da loja tem **sempre o mesmo tamanho**, em qualquer aba; só a lista rola. Nela cabem duas linhas de cartões da mesma altura, e a rolagem para sempre em linha cheia: cada clique da roda do mouse anda uma linha. Em telas largas e baixas, a imagem fica ao lado do texto. "Fechar" fica no alto, à direita
- Os textos dos cartões são curtos, para caber: rendimento e ciclo ("+61.000 / 3h"), habitantes com o ícone de pessoa ("+235" ou "Exige 110"). O que falta aparece em vermelho, e o nível exigido, em um selo sobre a imagem. A frase inteira aparece ao parar o mouse em cima
- **Expansão**: um cartão por terreno. Depois de escolher, tocar em um bloco marcado no mar mostra como ele fica, já misturado com os vizinhos, antes de comprar
- **Ilhas**: um cartão por ilha, com a miniatura do mapa dela, para visitar; o último compra a próxima, com confirmação. O botão com o nome da ilha, no topo, abre essa aba
- Ao posicionar: prévia fantasma, verde se válido e vermelho se não, com confirmar e cancelar
- Toque em construção: nome, rendimento, tempo restante, acelerar, mover, melhorar, vender (devolve 50%, com confirmação)
- Números sempre completos, com pontos (1.234.567), sem abreviação
- Tutorial curto: construir casa, abrir rua, coletar, construir comércio. O passo é deduzido do estado da cidade, dá para pular, e quem já tem cidade não o vê
- O jogo pode ser instalado e abre sem internet: o build gera um `sw.js` que guarda todos os arquivos e troca tudo a cada versão nova
- **Tempo de construção ao passar o mouse**: na loja, um balão ao lado do cartão diz quanto a obra leva (ou que fica pronta na hora), com o rendimento e os habitantes por extenso. No mapa, sobre uma obra, diz quanto falta. Em `ui/tooltip.ts`
- **Contorno ao passar o mouse**: a construção ou decoração sob o mouse ganha um contorno claro em volta do desenho inteiro, por cima dos vizinhos que a escondem. A selecionada tem o mesmo contorno. Nas animadas, ele acompanha cada quadro. Fica em `art/outline.ts`. Vale também com Vender e Mover ligados; na visão das ruas, não
- **Ver ruas** (botão no canto, tecla 6 ou R): as construções ficam meio transparentes e o toque passa por elas até o chão. Os balões somem; só o aviso de "sem rua" continua. Dá para traçar e vender ruas e construir; escolher Mover volta à visão normal. Não é salvo
- **Coletar ao passar o mouse** (botão Coletar, tecla 5 ou F): ligado, o mouse coleta tudo o que estiver pronto por onde passar, sem clicar; parado sobre uma construção, coleta quando ela ficar pronta. Não age com uma ferramenta ativa, na visão das ruas ou com uma janela aberta. Fica salvo
- **Ver ou ocultar botões** (botão Ocultar, tecla 7 ou O): somem a barra, a engrenagem, Presente, Ilha, Coletar e Ver ruas. Ficam os contadores, o painel do que está em andamento e o botão Mostrar, que é o único jeito de voltar em telas de toque. As teclas continuam valendo. Fica salvo
- Teclado (as teclas ficam em `core/shortcuts.ts`; com uma janela aberta, só Esc funciona, e fecha a janela):

| Tecla | Ação |
|-------|------|
| WASD ou setas | movem o mapa |
| + e - | zoom |
| 1 ou C | abre a loja (Construir) |
| 2 ou V | liga ou desliga Vender |
| 3 ou B | liga ou desliga Mover |
| 4 ou N | abre as Missões |
| 5 ou F | liga ou desliga a coleta ao passar o mouse |
| 6 ou R | mostra as ruas |
| 7 ou O | mostra ou oculta os botões |
| Enter | confirma |
| Esc | larga a ferramenta ou a seleção; sem nada em andamento, abre os Ajustes |

### Aparência da interface
- Toda a interface é pixel art: fonte, molduras, botões, barras e ícones.
- A medida básica é `--px`, um pixel desenhado. `ui/skin.ts` escolhe quantos pixels do aparelho ela ocupa, sempre um número inteiro. No CSS, usar `calc(N * var(--px))` para tamanhos e espaços.
- **Fonte**: as letras ficam em `art/ui-font.ts`; depois de mudar, rodar `npm run font`. Um teste acusa letra que faltar. Só há um tamanho de texto e o dobro dele nos títulos.
- **Molduras**: `art/frames.ts`, só com cores da paleta. Os ícones ficam em `art/icons.ts`.
- **Cursor do mouse**: `art/cursors.ts`, até 16x16 pixels e só com cores da paleta. Seta dourada no geral, luva apontando sobre botões e cartões, luva fechada ao arrastar o mapa e círculo de proibido no que não dá para clicar. Na tela, nunca passa de 32 pixels, limite dos navegadores.

## 13. Áudio
Efeitos curtos sintetizados com WebAudio (sem arquivos). Botão de silenciar salvo, em Ajustes.
Coletas em sequência sobem de tom. Não há música.

## 14. Salvamento
- Estado com `version` e funções de migração (versão atual: 10; em saves antigos, ruas sem tipo viram asfalto, a rua de grama vira rua de terra e blocos sem terreno viram campo)
- Salvar a cada ação relevante, a cada 30 s e ao ocultar a aba
- Exportar e importar o save como arquivo
- Save corrompido: guardar cópia e avisar antes de começar outro
- Modo de depuração (`?debug=1`): dar dinheiro, pular tempo, mudar nível, mostrar fps

## 15. Roteiro (critério de aceite em cada fase)
- [x] **F0 Base**: projeto Vite + TS, scripts, lint, testes. `npm run check` passa.
- [x] **F1 Mundo**: grade isométrica, câmera, zoom inteiro. Nítido no celular e no computador; testes das conversões.
- [x] **F2 Construção**: colocar, mover e remover em tiles válidos; ruas; ordenação correta.
- [x] **F3 Arte**: paleta, gerador, `sprites.html`, 3 casas e 3 comércios. **Parar para aprovação do visual.**
- [x] **F4 Economia**: obras, ciclos, coleta, dinheiro, gemas, população, salvamento.
- [x] **F5 Progressão**: XP, níveis, loja com bloqueios, recompensa diária.
- [x] **F6 Catálogo**: 16 casas e 16 empreendimentos com arte própria; simulador de balanceamento. (Depois da F9, passaram a 66 de cada.)
- [x] **F7 Conteúdo**: missões, decorações, expansões, melhorias, ilhas.
- [x] **F8 Acabamento**: animações, moradores, som, tutorial, PWA offline.
- [x] **F9 Publicação**: build otimizado e verificação das metas da seção 3.

## 16. Fora do escopo por enquanto
Multijogador, contas, servidor, compras reais, anúncios e 3D.
