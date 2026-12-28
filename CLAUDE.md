# CLAUDE.md: Vila Japonesa

Jogo de navegador de construção de cidades, em pixel art 2D isométrica, estilo cartoon, com temática japonesa.
Nasceu como clone do Vila Pixel (pasta `vila-pixel`). Os dois são projetos separados: o que muda em um não muda no outro.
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
1. Criar a pasta `vila-japonesa` e abrir em **File → Open Folder**.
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
- [x] Construções e decorações com temática japonesa, lembrando todas as épocas do Japão
- [x] Várias decorações de cerejeira
- [x] Monte Fuji de 8x8 no mapa, que não pode ser demolido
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

Scripts: `npm run dev`, `npm run build`, `npm run preview`, `npm test`, `npm run check` (tipos + lint + testes), `npm run simulate` (balanceamento), `npm run icons` (refaz os ícones do aplicativo; a cena está em `scripts/icon-art.mjs`), `npm run font` (refaz a fonte da interface).

O servidor de desenvolvimento usa a porta 5174 e a prévia, a 4174, para rodar ao lado do Vila Pixel. O save tem chave própria.

### Metas de desempenho
- Build final abaixo de 500 KB compactado
- Carregamento abaixo de 2 s em 4G
- 60 fps em celular intermediário com 500 construções
- Redesenhar só quando algo mudar ou houver animação visível
- Desenhar apenas o que está na tela; pausar quando a aba estiver oculta

Medições feitas no Vila Pixel (Chrome sem placa de vídeo, build de produção, 500 construções; celular simulado com CPU 4x mais lenta). Os quadros foram medidos com o catálogo de 140 itens; o carregamento em 4G é da F9. O tamanho é o da Vila Japonesa:

| Meta | Medido |
|------|--------|
| Menos de 500 KB compactado | cerca de 140 KB no total |
| Menos de 2 s em 4G | 1,0 a 1,4 s com cidade nova; 1,6 a 1,9 s com 500 construções, com o computador de teste ocupado |
| 60 fps (até 16,7 ms de trabalho por quadro) | 95% dos quadros em até 6 ms no computador e 9 ms no celular com o zoom inicial. **No celular com o zoom mais distante, a meta não é cumprida**: metade dos quadros leva até 12 ms, mas os piores 5% passam de 30 ms |
| Cidade com 100 tipos diferentes | no celular, a tela trava no máximo 0,5 s ao abrir e se completa em cerca de 2 s |
| Aba oculta | nenhum quadro desenhado |

Comparando os dois jogos com 500 construções, na mesma medição, os quadros da Vila Japonesa levam o mesmo tempo. A abertura no celular lento demora cerca de 0,35 s a mais, que é o tempo de desenhar o Monte Fuji.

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
  input/             mouse, toque, teclado, controle
  ui/                HUD, loja, painéis
  data/              buildings.json, roads.json, terrains.json, levels.json, missions.json
public/sprites/      PNGs opcionais que substituem os sprites gerados
docs/                apresentacao.html (o jogo) e manual-tecnico.html (manutenção do código)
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
- Cartoon, alegre, ilha japonesa: telhados curvos com beirais levantados, madeira, papel, cerejeiras e, nas épocas recentes, neon e vidro
- Cada construção e decoração lembra uma época do Japão (ver "Épocas"). Nada de marcas, personagens ou obras protegidas: monstros, robôs e torres têm desenho próprio
- Contorno escuro de 1 px (nunca preto puro), luz vinda do alto à esquerda
- 3 tons por material (luz, base, sombra); sem degradês suaves, sem textura realista
- Paleta fixa de 32 cores em `art/palette.ts`; nenhuma cor fora dela
- Cada construção deve ser reconhecível pela silhueta e por um detalhe marcante
- Animações de 2 a 4 quadros: fumaça, água, bandeiras, balões de coleta, poeira de obra
- Exceção: os fogos de artifício são partículas calculadas a cada quadro (`art/fireworks.ts`), com subida, estouro, queda e cintilação; cada disparo sorteia tipo, altura e lado. O enfeite diz de onde saem com `launcher`
- Vida na cidade: pessoas e carros pequenos andando pelas ruas
- A animação de fundo roda a 10 quadros por segundo e para com a aba oculta ou com "menos movimento" ligado no aparelho
- Moradores olham para onde andam (quatro direções) e dão meia-volta no fim da rua
- Moradores andam só na calçada, contornando os quarteirões; nunca pisam no asfalto nem atravessam a rua
- Carros têm frente e traseira em quatro direções e ficam sempre no asfalto. Na tela, em geral só o cabelo de um morador na calçada da frente passa sobre a lateral do carro (um teste mede isso); quando dois carros se cruzam na rua simples, pode ser mais, por um instante

### Épocas
- São 15, em `game/eras.ts`: Jomon, Yayoi, Kofun, Asuka, Nara, Heian, Kamakura, Muromachi, Azuchi-Momoyama, Edo, Meiji, Taisho, Showa, Heisei e Reiwa.
- O campo `era` do catálogo é obrigatório para casas, empreendimentos e decorações. Um teste confere que toda época tem pelo menos um item de cada tipo.
- É só informação: não muda preço, nível nem rendimento. Aparece no balão da loja, com os anos, e no título do painel da construção.
- A ordem dos níveis é a da economia, não a da história: épocas diferentes se misturam na mesma cidade.

### Monte Fuji
- É um item do tipo `landmark` (marco): 8x8 tiles, o tamanho exato de um terreno. Fica no canto do fundo da primeira ilha, no bloco (0, 0), e ocupa 1 dos 9 blocos iniciais.
- Não pode ser vendido, movido, comprado, melhorado nem pintado. As regras ficam em `game/actions.ts` e valem para qualquer marco.
- **É paisagem, como as árvores nativas**: não tem contorno nem losango sob o mouse, não se seleciona e não abre painel. Tocar nele, também com Vender ou Mover, é como tocar no chão.
- **Não tem placa de chão**: a receita usa `"ground": "wild"`, que deixa ver a grama do mapa e desenha só as sombras. O sopé rareia em tufos até virar essa grama; pontos com `isClear` na pintura são transparentes e sem contorno. Um teste confere que as beiras do bloco ficam livres.
- Não rende, não dá bônus, não precisa de rua, não aparece na loja e não conta como construção da ilha. As outras ilhas não têm marco.
- O campo `at` do catálogo diz o tile onde o marco nasce. Se ele faltar em um save, volta ao abrir o jogo.
- A câmera inicial se afasta e sobe o necessário para mostrar o Fuji inteiro. A prévia de uma construção nova começa no lugar livre mais perto do centro da tela.

### Mar e praia
Tudo em `art/sea.ts`, só com cores da paleta; `render/ground.ts` guarda as imagens prontas.
- **Mar aberto**: textura de 512x256 pixels que se repete, com ciclo de 14 quadros. Cada onda sobe, ganha espuma, quebra e se abre em um momento próprio; o conjunto desliza devagar para o lado.
- **Praia**: em volta da ilha há água rasa, mais clara. Uma linha de espuma chega de longe, quebra, sobe na areia, deixa a beira molhada e volta, em cerca de 3 segundos.
- Com "menos movimento" ligado, o mar fica parado em um quadro.

### Terrenos
Ficam em `data/terrains.json`: Campo (o de toda ilha nova), Floresta, Deserto, Neve e Água. O tema muda só a aparência e o preço; dá para construir igual em todos. O Campo tem cerejeiras; a Floresta, pinheiros, bambus e bordos vermelhos.
- **Chão** (`art/ground-art.ts`): pintado ponto a ponto, uma imagem por bloco, com texturas que se repetem a cada dois blocos. Inclui enfeites rentes ao chão: flores, folhas, rachaduras, pegadas, conchas.
- **Divisas**: linha ondulada, com respingos de um chão no outro, só com cores da paleta. Cada terreno entra no máximo cerca de 1 tile no vizinho, então um bloco cercado de outros mantém quase todo o seu espaço. A água faz margem: areia molhada, espuma, raso e fundo, com o fundo aumentando para dentro da própria lagoa. Na beira da ilha, o terreno avança sobre a areia. Objetos e enfeites ficam sempre no bloco do seu terreno. Testes conferem o limite da mistura, o espaço de cada bloco e que não há emenda entre blocos.
- **Objetos** (`art/flora.ts` e `art/wilds.ts`): árvores, cactos, pedras, bonecos de neve, vitórias-régias. Nascem sozinhos nos tiles livres, sempre os mesmos no mesmo lugar, somem embaixo de ruas e construções e na visão das ruas. São só enfeite: não dão bônus nem respondem ao toque.
- **Água**: construções e ruas ganham um deck com estacas; a lagoa tem marolas.
- Um bloco novo leva alguns milissegundos para ser desenhado: aparece antes em uma cor só, e os que estão na tela ficam prontos primeiro, com limite de tempo por quadro.
- Criar um terreno com um chão que já existe (`surface`) é só acrescentar um item no JSON, com preço, densidade e objetos; cada bloco mostra os objetos do seu terreno. Um chão novo precisa de pintura em `art/ground-art.ts`.
- Se um terreno sair do JSON, os blocos dele em cidades salvas aparecem como Campo.

### Ruas e trânsito
As regras ficam em `game/roads.ts` (malha) e `game/traffic.ts` (quem anda nela). É só enfeite: não muda a economia nem entra no save.
- Rua sozinha é simples e estreita, sem linhas. Os carros andam pelo centro, nos dois sentidos; quando dois se encontram, cada um encosta na sua direita e eles passam lado a lado. Nas esquinas, um carro por vez.
- **Duas ruas lado a lado, por pelo menos 2 tiles, viram uma rua de mão dupla**: trânsito pela direita, linha amarela no meio e calçada só por fora. Com 3 ou mais, há várias faixas por sentido, separadas por tracejado claro. Isso vale também para ruas já feitas e se desfaz ao vender uma delas.
- Cruzamentos não têm linhas. No fim da rua dupla, o carro volta pela outra faixa.
- **Retorno**: na ponta de uma rua, o carro não vira de uma vez: faz a meia-volta em arco, pela esquerda, em 1 s, desenhado em 16 ângulos. Na rua simples, abre até o meio da pista; na dupla, faz meio círculo até a outra faixa. Só começa com o lugar livre, e ninguém entra ali enquanto dura.
- O movimento segue a hora (`streetActivity` em `game/daytime.ts`): cheio das 7h às 16h30, cai para 30% até as 18h, segue baixando até 10% na madrugada e volta entre 5h e 7h. Muda aos poucos, e sempre sobra ao menos um carro e um morador onde de dia haveria algum.
- Cada carro reserva o tile para onde vai (na rua simples, a metade do seu sentido), então dois nunca se tocam. Se um ficar preso por 6 s, some e outro aparece em outro lugar.

### Tipos de rua
- Ficam em `data/roads.json`; a aba Caminhos da loja mostra cada um com uma amostra do piso. Criar um tipo é só acrescentar um item ali, sem mexer no código.
- A pintura (`art/road-art.ts`) tem um piso (`smooth` liso, `worn` batido, com duas trilhas de roda e dois tons, `cobbles` com pedras miúdas, `flagstones` com pedras grandes e irregulares, que se repetem a cada 4 tiles, `planks` com tábuas atravessadas na rua ou `lilies` com folhas soltas sobre a água) e cores da paleta: pista, detalhe, calçada e borda. Só tipos com `lines: true` ganham as linhas da mão dupla: asfalto, terra, areia, pedra, lajes, neve e madeira. `divider` diz o que faz a divisão: `paint` (o padrão, tinta no asfalto) ou algo do próprio piso, irregular: `grass` (capim na terra), `gravel` (cascalho na areia), `snowbank` (neve amontoada) `beam` (viga, na madeira) e `kerb` (junta larga no tom das juntas do piso, na pedra) e `stones` (pedras maiores e soltas em fila, nas lajes). Entre faixas do mesmo sentido ela fica falhada.
- **Sem `border`**, como na terra, na areia e na neve, a rua não tem moldura nem calçada: a pista acaba em uma linha irregular e, nas beiras, aparece o chão do terreno (ou as tábuas do deck, sobre a água). O desenho dessas ruas se repete só a cada 4 tiles. No piso `worn`, a cor da calçada vira o segundo tom da pista. Os moradores andam por essa beira.
- Nas ruas, o tipo muda só a aparência. Trânsito, mão dupla e a regra de encostar valem igual para todas, inclusive misturadas.
- **Caminho de vitória-régia**: `"onlyOn": "water"` só deixa traçar em blocos de Água, e `"walkOnly": true` deixa passar só pessoas, que andam pelo meio das folhas. Carros não entram, ele não faz mão dupla, não ganha deck e conta como rua para as construções encostadas.
- **Caminho de pedregulhos**: pedras redondas de vários tamanhos, com o chão aparecendo entre elas. Também é `"walkOnly": true`, e `"notOn": "water"` não deixa traçar na água.

### Luz do dia
- A cor da luz (`art/daylight.ts`) multiplica o mapa inteiro e muda aos poucos, conforme a hora da cidade. É a única exceção à paleta: os sprites não mudam.
- Interface, balões, avisos e prévia não são tingidos, para continuarem legíveis.
- Há uma luminária para cada época, de Jomon a Reiwa (`art/lamps.ts`).
- A luz não é pintada por cima: ela clareia as cores originais em volta. Cada fonte tem um brilho junto dela e um clarão suave, que se mistura com os outros. Nas construções, o clarão no chão segue as fachadas e as janelas; nos postes, é uma oval da largura das luzes (`render/night.ts` e `render/light-art.ts`). A queda contínua da luz é, como a luz do dia, uma exceção à paleta e à regra de não ter degradês.
- À noite, janelas e postes acendem. Cada construção acende e apaga em um horário próprio; os postes e os letreiros (`isSign` em `art/details.ts`) ficam acesos até o amanhecer. As luzes dos letreiros animados se mexem junto com o desenho.
- Uma receita marca o que brilha com `glow` na pintura; construções com PNG próprio não têm luzes.

### Como produzir os assets
1. `art/generator.ts` desenha cada sprite pixel a pixel em um canvas fora da tela, a partir de uma receita em dados (área, altura, tipo de telhado, cores, janelas, enfeites).
2. Os sprites são gerados uma vez e guardados em cache. No mapa, só o que está na tela é gerado, com um limite de tempo por quadro; enquanto isso, a construção aparece como um canteiro de obra. Na loja, cada imagem é gerada quando o cartão está para aparecer.
   - Arte japonesa: `art/roofs.ts` (telhados `hogyo`, `irimoya` e `kirizuma`, de telha ou palha), `walls.ts` (paredes `shoji`, `lattice`, `timber`, `namako`, `rampart` e `keep`), `sakura.ts` (cerejeiras e pétalas), `shrine.ts` (torii, lanternas, santuários), `relics.ts` (peças antigas), `wares.ts` (objetos de lojas), `creatures.ts` (bichos e seres do folclore), `modern.ts` (do Showa em diante) e `fuji.ts` (o Monte Fuji). Os chãos `gravel` (cascalho rastelado) e `moss` (musgo) também são novos.
   - Enfeites herdados do Vila Pixel que continuam em uso: `props.ts`, `goods.ts`, `signs.ts`, `scenery.ts`, `landmarks.ts`, `garden.ts` e `monuments.ts`.
   - Os enfeites de `relics.ts` e `wares.ts` ficam no telhado se a receita não disser a altura; no chão, usar `"z": 1`.
   - Trocar a cor muda paredes, telhados e os enfeites que têm cor própria na receita. Telhas viram outras telhas, e palhas, outras palhas; plantas e bichos sem cor na receita não mudam.
3. Se existir `public/sprites/<id>.png`, ele substitui o gerado. Assim a arte pode ser refeita à mão (Piskel, LibreSprite, Aseprite) sem mudar código. Listar esses arquivos em `sprites/manifest.json`.
4. Manter uma página `sprites.html` que mostra todos os sprites ampliados, para revisão visual.

### Vegetação
- A aba Vegetação da loja vende as plantas que nascem sozinhas nos terrenos: flores, arbusto e cerejeira (Campo); carvalho, bambuzal, bordo, pinheiros, bétula e mirtilo (Floresta); cacto, figueira-da-índia, agave e árvore seca (Deserto); pinheiro nevado (Neve); vitórias-régias e taboas (Água). Pedras, barcos, tocos e bonecos de neve não são vegetação.
- São decorações comuns (mover, vender, girar e bônus de +1% em 2 tiles) com o campo `onlyOn`, o chão fora do qual não podem ficar, na compra e ao mover. A malha verde só marca o bioma certo, e a prévia vai até ele se estiver fora da tela.
- Não têm placa de chão: o `ground` `shade_<chão>` desenha só a sombra, na cor do bioma. Na água, boiam sem deck.
- Uma planta nova é só um item em `data/buildings.json` com `onlyOn` e `"volumes": []`.

### Cerejeiras
Tronco retorcido com raízes e galhos à mostra, copa larga em cachos e flores de cinco pixels com o miolo escuro (`art/sakura.ts`).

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
- Em Ajustes, "Relógio: do jogo" ou "Relógio: do aparelho" (`isClockSynced`, desligado de início). Sincronizado, a hora, a fase, a luz e o movimento das ruas seguem o relógio do aparelho, e o topo mostra minuto a minuto. O dia de 15 minutos continua contando por trás: ao desligar, a hora volta a ser a do jogo.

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
- Construções precisam estar encostadas em uma rua para render. Todos os tipos de rua (asfalto, terra, areia, pedra, lajes, neve e madeira) e os caminhos de vitória-régia e de pedregulhos custam o mesmo: 10 de dinheiro por tile. Todos existem desde o nível 1.
- Um caminho não sobrepõe outro: traçar por cima não muda nada e não cobra. Para trocar o piso, é preciso vender o atual e traçar o novo.
- Encostar vale só pelos quatro lados; contato na diagonal não conta.
- Qualquer trecho de rua serve; não precisa estar ligado a uma rede principal.
- Decorações (da muda de cerejeira à cachoeira e aos fogos de artifício) dão bônus de rendimento em um raio, até o máximo de +25%.

## 9. Catálogo: casas
Valores conferidos com o simulador (`npm run simulate`): nível 5 em cerca de 15 minutos; nível 30 em 9 dias para quem joga 20 min por dia, 6 dias com 1 h por dia e 4 dias com quase 3 h por dia; nível 64, o último do catálogo, em 3 a 4 semanas.
O XP cheio vale para as 5 primeiras cópias de cada tipo, então mais tipos dão mais XP e mais opções de renda. Para o ritmo não disparar, as 100 construções acrescentadas depois das 32 originais dão 35% do XP e 85% do rendimento da curva original. Depois do nível 30, o custo sobe 10% por nível.
O simulador joga sem errar; uma pessoa leva mais tempo que isso.
Estas tabelas e `data/buildings.json` precisam ter os mesmos números; um teste compara os dois.

| # | id | Nome | Nível | Área | Custo | Obra | Ciclo | Rende | Hab. | XP | Época |
|---|----|------|------:|------|------:|------|-------|------:|-----:|---:|-------|
| 1 | pit_house | Casa-Fossa Jomon | 1 | 2x2 | 100 | 5s | 30s | 10 | 4 | 16 | Jomon |
| 2 | hunter_hut | Cabana de Caçador | 1 | 2x2 | 160 | 10s | 1min | 25 | 5 | 21 | Jomon |
| 3 | shell_hut | Casa das Conchas | 2 | 2x2 | 240 | 20s | 2min | 57 | 6 | 27 | Jomon |
| 4 | yayoi_house | Casa-Fossa Yayoi | 2 | 2x2 | 240 | 20s | 1min | 32 | 6 | 9 | Yayoi |
| 5 | stilt_granary_home | Casa Suspensa | 3 | 2x2 | 370 | 30s | 3min | 100 | 7 | 35 | Yayoi |
| 6 | long_house | Casa Longa | 3 | 3x2 | 370 | 30s | 2min | 75 | 7 | 12 | Yayoi |
| 7 | chief_house | Casa do Chefe | 4 | 2x2 | 580 | 1min | 5min | 210 | 8 | 46 | Yayoi |
| 8 | haniwa_house | Casa Haniwa | 5 | 2x2 | 720 | 90s | 5min | 220 | 9 | 18 | Kofun |
| 9 | mound_house | Casa do Montículo | 5 | 2x2 | 720 | 90s | 8min | 270 | 9 | 18 | Kofun |
| 10 | asuka_house | Casa de Asuka | 6 | 2x2 | 890 | 2min | 8min | 390 | 10 | 59 | Asuka |
| 11 | snow_dome | Kamakura de Neve | 6 | 2x2 | 890 | 2min | 8min | 330 | 10 | 21 | Muromachi |
| 12 | nara_house | Residência de Nara | 7 | 2x2 | 1.400 | 3min | 10min | 600 | 12 | 77 | Nara |
| 13 | barrel_house | Casa do Barril de Saquê | 8 | 2x2 | 1.700 | 4min | 10min | 620 | 13 | 30 | Edo |
| 14 | pleasure_boat_home | Barco Yakatabune | 8 | 3x2 | 1.700 | 4min | 15min | 690 | 13 | 30 | Edo |
| 15 | poet_house | Casa do Poeta | 9 | 2x2 | 2.100 | 5min | 15min | 1.000 | 14 | 98 | Heian |
| 16 | watermill_house | Casa do Moinho d'Água | 9 | 2x2 | 2.100 | 5min | 15min | 850 | 14 | 34 | Edo |
| 17 | mountain_hermitage | Eremitério de Montanha | 10 | 2x2 | 2.600 | 8min | 12min | 990 | 16 | 39 | Muromachi |
| 18 | bamboo_house | Casa de Bambu | 10 | 2x2 | 2.600 | 8min | 20min | 1.100 | 16 | 39 | Edo |
| 19 | shinden_villa | Palacete Shinden | 11 | 3x2 | 3.300 | 10min | 20min | 1.700 | 18 | 129 | Heian |
| 20 | samurai_house | Casa do Samurai | 12 | 2x2 | 4.100 | 10min | 20min | 1.800 | 17 | 51 | Edo |
| 21 | warrior_lodge | Casa de Guerreiros | 12 | 3x2 | 4.100 | 10min | 25min | 1.900 | 17 | 51 | Kamakura |
| 22 | cherry_treehouse | Casa na Cerejeira | 13 | 2x2 | 5.200 | 15min | 30min | 3.100 | 16 | 170 | Reiwa |
| 23 | ainu_house | Casa Ainu | 13 | 3x2 | 5.200 | 15min | 30min | 2.600 | 16 | 59 | Edo |
| 24 | kettle_house | Casa Chaleira | 14 | 2x2 | 6.400 | 20min | 30min | 3.600 | 13 | 67 | Edo |
| 25 | ninja_house | Casa Ninja | 14 | 2x2 | 6.400 | 20min | 40min | 3.600 | 19 | 67 | Muromachi |
| 26 | shoin_villa | Vila do Lago | 15 | 3x3 | 8.000 | 30min | 45min | 5.500 | 22 | 220 | Muromachi |
| 27 | daruma_house | Casa Daruma | 16 | 2x2 | 9.200 | 30min | 40min | 5.100 | 27 | 84 | Edo |
| 28 | machiya | Machiya de Kyoto | 16 | 3x2 | 9.200 | 30min | 1h | 6.100 | 19 | 84 | Edo |
| 29 | edo_townhouse | Sobrado de Edo | 18 | 2x2 | 12.000 | 45min | 1h | 8.400 | 40 | 280 | Edo |
| 30 | fire_watch_house | Torre de Vigia | 19 | 2x2 | 14.000 | 45min | 45min | 9.200 | 25 | 108 | Edo |
| 31 | nagaya | Casas Geminadas | 19 | 4x2 | 14.000 | 45min | 1h | 7.100 | 53 | 108 | Edo |
| 32 | gassho_house | Casa Gassho | 21 | 3x3 | 19.000 | 1h | 1h30 | 15.000 | 30 | 369 | Edo |
| 33 | geisha_house | Casa da Gueixa | 22 | 2x2 | 22.000 | 1h30 | 1h30 | 17.000 | 29 | 141 | Edo |
| 34 | daimyo_residence | Residência de Daimyo | 24 | 3x3 | 30.000 | 2h | 2h | 25.000 | 80 | 486 | Edo |
| 35 | merchant_house | Casarão do Mercador | 25 | 4x3 | 35.000 | 2h30 | 2h | 25.000 | 90 | 186 | Edo |
| 36 | black_castle | Castelo Negro | 27 | 3x3 | 46.000 | 3h | 3h | 45.000 | 120 | 628 | Azuchi-Momoyama |
| 37 | zen_villa | Vila do Jardim Zen | 28 | 3x3 | 53.000 | 3h | 2h | 38.000 | 130 | 239 | Muromachi |
| 38 | white_castle | Castelo da Garça Branca | 30 | 4x4 | 72.000 | 4h | 4h | 72.000 | 150 | 821 | Azuchi-Momoyama |
| 39 | meiji_mansion | Casa Ocidental Meiji | 31 | 3x2 | 79.000 | 4h | 2h | 56.000 | 155 | 304 | Meiji |
| 40 | okinawa_village | Vila de Okinawa | 32 | 4x4 | 87.000 | 4h | 3h | 61.000 | 235 | 322 | Edo |
| 41 | red_bridge_towers | Torres da Ponte Vermelha | 33 | 4x3 | 96.000 | 4h | 4h | 69.000 | 245 | 342 | Heian |
| 42 | clock_house | Casa do Relógio | 34 | 2x2 | 110.000 | 4h | 3h | 100.000 | 120 | 371 | Meiji |
| 43 | taiko_house | Casa Taiko | 36 | 3x3 | 130.000 | 5h | 3h | 120.000 | 130 | 410 | Edo |
| 44 | ginza_flats | Edifício Dojunkai | 37 | 3x3 | 140.000 | 5h | 4h | 100.000 | 280 | 428 | Taisho |
| 45 | temari_house | Casa Temari | 38 | 3x3 | 150.000 | 5h | 4h | 130.000 | 200 | 446 | Edo |
| 46 | geta_house | Casa Geta | 39 | 3x2 | 170.000 | 5h | 3h | 160.000 | 145 | 481 | Edo |
| 47 | taisho_villa | Vila Taisho | 41 | 4x3 | 210.000 | 5h | 4h | 180.000 | 215 | 546 | Taisho |
| 48 | capsule_tower | Torre das Cápsulas | 42 | 3x3 | 230.000 | 5h | 4h | 200.000 | 220 | 577 | Showa |
| 49 | kokeshi_house | Casa Kokeshi | 43 | 2x2 | 250.000 | 6h | 3h | 230.000 | 160 | 607 | Edo |
| 50 | kofun_manor | Solar do Grande Kofun | 44 | 4x4 | 270.000 | 6h | 5h | 240.000 | 235 | 635 | Kofun |
| 51 | danchi | Conjunto Danchi | 46 | 3x3 | 330.000 | 6h | 5h | 250.000 | 355 | 716 | Showa |
| 52 | sakura_village | Vila das Cerejeiras | 47 | 4x4 | 360.000 | 6h | 4h | 260.000 | 365 | 755 | Heian |
| 53 | spiral_temple | Torre Sazae | 48 | 3x3 | 400.000 | 6h | 6h | 320.000 | 375 | 804 | Edo |
| 54 | red_seal_ship | Navio do Selo Vermelho | 49 | 4x3 | 440.000 | 6h | 5h | 440.000 | 185 | 851 | Azuchi-Momoyama |
| 55 | yokai_manor | Casa dos Yokai | 51 | 3x3 | 530.000 | 6h | 6h | 490.000 | 275 | 952 | Muromachi |
| 56 | wave_block | Edifício da Grande Onda | 52 | 4x3 | 590.000 | 7h | 6h | 470.000 | 410 | 1.015 | Edo |
| 57 | mecha_house | Casa Mecha | 53 | 2x2 | 640.000 | 7h | 4h | 610.000 | 200 | 1.066 | Heisei |
| 58 | canal_village | Vila de Kurashiki | 54 | 4x4 | 710.000 | 7h | 6h | 560.000 | 425 | 1.135 | Edo |
| 59 | brush_tower | Torre Pincel | 56 | 2x2 | 860.000 | 7h | 5h | 650.000 | 445 | 1.273 | Reiwa |
| 60 | origami_tower | Torre Origami | 57 | 3x3 | 940.000 | 7h | 8h | 820.000 | 450 | 1.343 | Reiwa |
| 61 | lucky_cat_block | Edifício Gato da Sorte | 58 | 3x3 | 1.000.000 | 7h | 6h | 790.000 | 460 | 1.393 | Heisei |
| 62 | heian_palace | Palácio de Heian | 59 | 4x4 | 1.100.000 | 7h | 8h | 1.100.000 | 325 | 1.475 | Heian |
| 63 | bonsai_tower | Torre dos Bonsais | 61 | 3x3 | 1.400.000 | 8h | 8h | 1.200.000 | 485 | 1.705 | Reiwa |
| 64 | cloud_castle | Castelo nas Nuvens | 62 | 3x3 | 1.500.000 | 8h | 6h | 1.600.000 | 240 | 1.777 | Reiwa |
| 65 | ice_palace | Palácio de Gelo | 63 | 4x4 | 1.700.000 | 8h | 8h | 1.700.000 | 350 | 1.916 | Showa |
| 66 | neo_tokyo | Neo-Tóquio Vertical | 64 | 4x4 | 1.800.000 | 8h | 12h | 1.900.000 | 515 | 1.983 | Reiwa |

## 10. Catálogo: empreendimentos

| # | id | Nome | Nível | Área | Custo | Obra | Ciclo | Rende | Exige hab. | XP | Época |
|---|----|------|------:|------|------:|------|-------|------:|-----:|---:|-------|
| 1 | chestnut_stand | Banca de Castanhas | 1 | 2x2 | 250 | 5s | 1min | 42 | 2 | 27 | Jomon |
| 2 | jomon_pottery | Olaria Jomon | 2 | 2x2 | 390 | 10s | 2min | 100 | 4 | 36 | Jomon |
| 3 | beach_fishery | Peixaria da Praia | 2 | 2x2 | 390 | 10s | 2min | 85 | 4 | 13 | Jomon |
| 4 | rice_granary | Celeiro de Arroz | 3 | 2x2 | 600 | 20s | 3min | 180 | 5 | 46 | Yayoi |
| 5 | magatama_workshop | Oficina de Magatama | 3 | 2x2 | 600 | 20s | 3min | 150 | 5 | 16 | Yayoi |
| 6 | yayoi_market | Feira de Yayoi | 4 | 3x2 | 930 | 30s | 5min | 350 | 6 | 60 | Yayoi |
| 7 | bronze_foundry | Fundição de Sinos | 4 | 2x2 | 930 | 30s | 4min | 270 | 6 | 21 | Yayoi |
| 8 | haniwa_studio | Ateliê de Haniwa | 5 | 2x2 | 1.400 | 1min | 10min | 820 | 8 | 77 | Kofun |
| 9 | dango_stand | Barraca de Dango | 6 | 2x2 | 1.800 | 90s | 10min | 900 | 9 | 31 | Edo |
| 10 | indigo_dyer | Tinturaria de Índigo | 6 | 2x2 | 1.800 | 90s | 15min | 1.000 | 9 | 31 | Edo |
| 11 | washi_mill | Oficina de Papel Washi | 7 | 3x2 | 2.200 | 2min | 15min | 1.500 | 10 | 101 | Asuka |
| 12 | scroll_house | Casa dos Pergaminhos | 7 | 2x2 | 2.200 | 2min | 20min | 1.300 | 10 | 35 | Nara |
| 13 | fan_shop | Casa de Leques | 8 | 2x2 | 3.500 | 3min | 20min | 2.400 | 10 | 134 | Heian |
| 14 | deer_house | Casa dos Cervos | 8 | 2x2 | 3.500 | 3min | 15min | 2.000 | 10 | 47 | Nara |
| 15 | wagashi_shop | Confeitaria Wagashi | 9 | 2x2 | 4.300 | 4min | 20min | 2.500 | 12 | 53 | Edo |
| 16 | rickshaw_shop | Oficina de Riquixás | 9 | 2x2 | 4.300 | 4min | 30min | 3.000 | 12 | 53 | Meiji |
| 17 | rice_terraces | Arrozal em Terraços | 10 | 4x4 | 5.400 | 5min | 30min | 4.400 | 14 | 174 | Yayoi |
| 18 | post_station | Posto da Estrada Tokaido | 10 | 3x3 | 5.400 | 5min | 20min | 3.100 | 14 | 61 | Edo |
| 19 | herbal_pharmacy | Botica de Ervas | 11 | 2x2 | 6.700 | 8min | 30min | 4.600 | 16 | 69 | Asuka |
| 20 | kendama_store | Loja de Brinquedos | 11 | 3x2 | 6.700 | 8min | 20min | 3.900 | 16 | 69 | Edo |
| 21 | tea_house | Casa de Chá | 12 | 3x3 | 8.300 | 10min | 45min | 7.700 | 18 | 225 | Azuchi-Momoyama |
| 22 | dojo | Dojô | 13 | 3x2 | 10.000 | 10min | 45min | 7.900 | 20 | 88 | Edo |
| 23 | sushi_house | Casa de Sushi | 13 | 3x2 | 10.000 | 10min | 40min | 7.600 | 20 | 88 | Edo |
| 24 | noh_theater | Teatro No | 14 | 3x3 | 13.000 | 15min | 1h | 12.000 | 22 | 294 | Muromachi |
| 25 | shamisen_store | Loja de Shamisen | 14 | 2x2 | 13.000 | 15min | 1h | 10.000 | 22 | 103 | Edo |
| 26 | archery_range | Campo de Arco Kyudo | 15 | 3x2 | 16.000 | 20min | 1h | 13.000 | 24 | 117 | Kamakura |
| 27 | ukiyoe_studio | Ateliê de Ukiyo-e | 15 | 2x2 | 16.000 | 20min | 45min | 13.000 | 24 | 117 | Edo |
| 28 | nanban_port | Porto Nanban | 16 | 4x3 | 20.000 | 30min | 1h30 | 22.000 | 26 | 381 | Azuchi-Momoyama |
| 29 | sake_brewery | Fábrica de Saquê | 18 | 4x3 | 27.000 | 45min | 2h | 26.000 | 32 | 160 | Muromachi |
| 30 | edo_mint | Casa da Moeda | 18 | 3x3 | 27.000 | 45min | 1h30 | 25.000 | 32 | 160 | Edo |
| 31 | ryokan | Ryokan | 19 | 3x3 | 31.000 | 45min | 2h | 35.000 | 35 | 495 | Edo |
| 32 | sumo_arena | Arena de Sumô | 21 | 3x3 | 41.000 | 1h | 2h | 39.000 | 44 | 205 | Edo |
| 33 | fish_market | Mercado de Nihonbashi | 22 | 4x4 | 48.000 | 1h | 3h | 63.000 | 50 | 644 | Edo |
| 34 | great_buddha_temple | Templo do Grande Buda | 24 | 4x3 | 65.000 | 1h30 | 3h | 73.000 | 56 | 270 | Nara |
| 35 | kabuki_theater | Teatro Kabuki | 25 | 4x4 | 75.000 | 2h | 4h | 100.000 | 60 | 841 | Edo |
| 36 | yabusame_track | Pista de Yabusame | 27 | 4x4 | 100.000 | 2h30 | 3h | 110.000 | 75 | 350 | Kamakura |
| 37 | matsuri_festival | Festival Matsuri | 28 | 4x4 | 120.000 | 3h | 6h | 190.000 | 80 | 1.116 | Edo |
| 38 | onsen_resort | Resort de Onsen | 30 | 4x4 | 180.000 | 4h | 8h | 290.000 | 100 | 1.423 | Edo |
| 39 | edo_observatory | Observatório de Edo | 31 | 3x3 | 200.000 | 4h | 4h | 230.000 | 105 | 531 | Edo |
| 40 | silk_mill | Tecelagem de Seda | 32 | 4x4 | 220.000 | 4h | 4h | 250.000 | 110 | 562 | Meiji |
| 41 | black_ships_port | Porto dos Navios Negros | 33 | 4x3 | 240.000 | 4h | 5h | 300.000 | 110 | 592 | Edo |
| 42 | iron_works | Fornalha de Ferro | 34 | 4x3 | 260.000 | 4h | 4h | 290.000 | 115 | 621 | Meiji |
| 43 | inari_shrine | Santuário das Raposas | 36 | 4x4 | 320.000 | 5h | 5h | 400.000 | 125 | 703 | Heian |
| 44 | red_tower | Torre de Rádio | 37 | 3x3 | 350.000 | 5h | 4h | 400.000 | 130 | 742 | Showa |
| 45 | whale_shark_aquarium | Aquário do Tubarão-Baleia | 38 | 4x4 | 390.000 | 5h | 5h | 480.000 | 130 | 792 | Heisei |
| 46 | brick_station | Estação de Tijolos | 39 | 4x3 | 420.000 | 5h | 6h | 570.000 | 135 | 828 | Taisho |
| 47 | taisho_hospital | Hospital Taisho | 41 | 4x3 | 510.000 | 5h | 6h | 690.000 | 145 | 930 | Taisho |
| 48 | twelve_story_tower | Torre de Doze Andares | 42 | 3x3 | 560.000 | 5h | 5h | 690.000 | 150 | 984 | Meiji |
| 49 | showa_street | Rua Retrô Showa | 43 | 4x3 | 620.000 | 6h | 3h | 690.000 | 150 | 1.046 | Showa |
| 50 | baseball_stadium | Estádio de Beisebol | 44 | 4x4 | 680.000 | 6h | 8h | 930.000 | 155 | 1.106 | Taisho |
| 51 | robot_factory | Fábrica de Robôs | 46 | 4x3 | 830.000 | 6h | 6h | 1.100.000 | 165 | 1.246 | Heisei |
| 52 | imperial_university | Universidade Imperial | 47 | 4x4 | 910.000 | 6h | 8h | 1.200.000 | 170 | 1.317 | Meiji |
| 53 | nagano_ski | Estação de Esqui | 48 | 4x3 | 1.000.000 | 6h | 6h | 1.300.000 | 170 | 1.393 | Heisei |
| 54 | floating_solar | Usina Solar Flutuante | 49 | 4x4 | 1.100.000 | 6h | 10h | 1.600.000 | 175 | 1.475 | Reiwa |
| 55 | budo_arena | Arena de Artes Marciais | 51 | 4x4 | 1.300.000 | 6h | 8h | 1.800.000 | 185 | 1.631 | Showa |
| 56 | lavender_wind_farm | Parque Eólico de Hokkaido | 52 | 4x4 | 1.500.000 | 7h | 12h | 2.400.000 | 190 | 1.777 | Heisei |
| 57 | akihabara_arcade | Fliperama de Akihabara | 53 | 3x3 | 1.600.000 | 7h | 5h | 2.000.000 | 190 | 1.847 | Heisei |
| 58 | wisteria_garden | Jardim de Glicínias | 54 | 4x4 | 1.800.000 | 7h | 8h | 2.500.000 | 195 | 1.983 | Heisei |
| 59 | otaku_center | Centro de Convenções | 56 | 4x4 | 2.100.000 | 7h | 10h | 3.100.000 | 205 | 2.175 | Heisei |
| 60 | bullet_train_terminal | Terminal do Trem-Bala | 57 | 4x4 | 2.400.000 | 7h | 12h | 3.800.000 | 210 | 2.356 | Showa |
| 61 | expo_pavilion | Pavilhão da Expo | 58 | 4x4 | 2.600.000 | 7h | 8h | 3.600.000 | 210 | 2.472 | Showa |
| 62 | island_airport | Aeroporto na Ilha | 59 | 4x4 | 2.900.000 | 7h | 12h | 4.600.000 | 215 | 2.639 | Heisei |
| 63 | kaiju_park | Parque dos Kaiju | 61 | 4x4 | 3.500.000 | 8h | 10h | 5.100.000 | 225 | 2.955 | Showa |
| 64 | floating_shrine | Santuário Flutuante | 62 | 4x3 | 3.800.000 | 8h | 10h | 5.600.000 | 230 | 3.104 | Asuka |
| 65 | space_center | Centro Espacial | 63 | 4x4 | 4.200.000 | 8h | 12h | 6.600.000 | 230 | 3.296 | Heisei |
| 66 | sky_tower | Torre do Céu | 64 | 4x4 | 4.600.000 | 8h | 12h | 7.200.000 | 235 | 3.481 | Heisei |

Antes do nível 10, o rendimento favorece sessões curtas; depois, visitas espaçadas.

### Construções exclusivas de gemas

| id | Nome | Tipo | Nível | Área | Gemas | Obra | Ciclo | Rende | Habitantes | XP |
|----|------|------|------:|------|------:|------|-------|------:|-----------:|---:|
| tanuki_house | Casa do Tanuki | casa | 5 | 2x2 | 25 | 1min | 10min | 700 | fornece 14 | 70 |
| lantern_balloon | Balão Lanterna | empreendimento | 12 | 2x2 | 40 | 10min | 30min | 6.000 | exige 10 | 240 |

### Decorações

São 105, do nível 1 ao 64, contando as 18 de vegetação (ver "Vegetação"); 23 delas têm cerejeiras ou pétalas. Ficam prontas na hora, não precisam de rua e não rendem sozinhas. O bônus vale para construções a até o alcance indicado, em tiles, contado de borda a borda.
O preço acompanha o dos empreendimentos do mesmo nível e cresce com a área. As maiores dão mais bônus e alcançam mais longe; as de 1x1 rendem mais por espaço ocupado. A soma nunca passa de +25%.
Várias se mexem, soltam pétalas ou fumaça, e várias acendem à noite.

| id | Nome | Nível | Área | Custo | Bônus | Alcance | XP | Época |
|----|------|------:|------|------:|------:|--------:|---:|-------|
| plant_wildflowers | Flores do Campo | 1 | 1x1 | 40 | +1% | 2 | 1 | Yayoi |
| plant_violets | Flores Roxas | 1 | 1x1 | 40 | +1% | 2 | 1 | Heian |
| plant_berry_bush | Arbusto de Frutinhas | 1 | 1x1 | 40 | +1% | 2 | 1 | Jomon |
| plant_sakura | Cerejeira do Campo | 1 | 1x1 | 60 | +1% | 2 | 1 | Nara |
| plant_oak | Carvalho | 1 | 1x1 | 60 | +1% | 2 | 1 | Jomon |
| plant_bamboo | Bambuzal | 1 | 1x1 | 60 | +1% | 2 | 1 | Kamakura |
| plant_maple | Bordo Vermelho | 1 | 1x1 | 60 | +1% | 2 | 1 | Heian |
| plant_matsu | Pinheiro em Nuvens | 1 | 1x1 | 60 | +1% | 2 | 1 | Muromachi |
| plant_pine | Pinheiro da Floresta | 1 | 1x1 | 60 | +1% | 2 | 1 | Edo |
| plant_birch | Bétula | 1 | 1x1 | 60 | +1% | 2 | 1 | Meiji |
| plant_blueberry | Arbusto de Mirtilo | 1 | 1x1 | 40 | +1% | 2 | 1 | Heisei |
| plant_cactus | Cacto | 1 | 1x1 | 60 | +1% | 2 | 1 | Taisho |
| plant_prickly_pear | Figueira-da-Índia | 1 | 1x1 | 40 | +1% | 2 | 1 | Meiji |
| plant_agave | Agave | 1 | 1x1 | 40 | +1% | 2 | 1 | Showa |
| plant_dead_tree | Árvore Seca | 1 | 1x1 | 40 | +1% | 2 | 1 | Kofun |
| plant_snow_pine | Pinheiro Nevado | 1 | 1x1 | 60 | +1% | 2 | 1 | Showa |
| plant_lily_pads | Vitórias-Régias | 1 | 1x1 | 40 | +1% | 2 | 1 | Asuka |
| plant_cattails | Taboas | 1 | 1x1 | 40 | +1% | 2 | 1 | Azuchi-Momoyama |
| japanese_pine | Pinheiro Japonês | 1 | 1x1 | 50 | +2% | 2 | 2 | Heian |
| cherry_sapling | Muda de Cerejeira | 1 | 1x1 | 60 | +2% | 2 | 2 | Reiwa |
| bamboo_clump | Moita de Bambu | 1 | 1x1 | 80 | +2% | 2 | 3 | Nara |
| jomon_campfire | Fogueira Jomon | 1 | 1x1 | 70 | +2% | 2 | 3 | Jomon |
| chrysanthemum_bed | Canteiro de Crisântemos | 2 | 1x1 | 120 | +3% | 2 | 4 | Heian |
| flame_vase | Vaso Jomon | 2 | 1x1 | 120 | +2% | 3 | 4 | Jomon |
| clay_idol | Boneco Dogu | 2 | 1x1 | 120 | +3% | 2 | 4 | Jomon |
| haniwa_guard | Guerreiro Haniwa | 3 | 1x1 | 190 | +3% | 3 | 6 | Kofun |
| petal_carpet | Tapete de Pétalas | 3 | 1x1 | 190 | +3% | 2 | 6 | Heian |
| tea_seat | Banco de Chá | 3 | 1x1 | 250 | +4% | 2 | 6 | Edo |
| yayoi_brazier | Braseiro de Vigia Yayoi | 3 | 1x1 | 220 | +3% | 3 | 6 | Yayoi |
| kakashi | Espantalho Kakashi | 4 | 1x1 | 300 | +4% | 2 | 8 | Yayoi |
| dotaku_bell | Sino Dotaku | 4 | 1x1 | 300 | +3% | 4 | 8 | Yayoi |
| white_cherry | Cerejeira Branca | 5 | 1x1 | 450 | +5% | 2 | 10 | Nara |
| stone_lantern | Lanterna de Pedra | 5 | 1x1 | 500 | +4% | 3 | 10 | Nara |
| bamboo_fountain | Fonte de Bambu | 5 | 2x1 | 770 | +6% | 2 | 15 | Edo |
| kofun_torch | Tocha Haniwa | 5 | 1x1 | 480 | +4% | 3 | 10 | Kofun |
| roadside_shrine | Altar de Estrada | 6 | 1x1 | 580 | +4% | 3 | 12 | Kamakura |
| cherry_tree | Cerejeira | 6 | 1x1 | 580 | +5% | 2 | 12 | Heian |
| paper_pinwheels | Cata-ventos de Papel | 7 | 1x1 | 700 | +5% | 3 | 14 | Edo |
| hanami_picnic | Piquenique Hanami | 7 | 2x2 | 1.800 | +9% | 3 | 27 | Heisei |
| asuka_oil_lamp | Lamparina de Asuka | 7 | 1x1 | 760 | +4% | 3 | 15 | Asuka |
| water_basin | Bacia Tsukubai | 8 | 1x1 | 1.100 | +5% | 3 | 19 | Muromachi |
| cherry_bonsai | Bonsai de Cerejeira | 8 | 1x1 | 1.100 | +5% | 3 | 19 | Muromachi |
| crane_pond | Lago dos Grous | 8 | 2x2 | 3.000 | +10% | 3 | 35 | Heian |
| edo_andon | Lampião Andon | 8 | 1x1 | 1.100 | +5% | 3 | 19 | Edo |
| snow_daruma | Daruma de Neve | 9 | 1x1 | 1.400 | +5% | 3 | 22 | Showa |
| old_well | Poço Antigo | 9 | 1x1 | 1.400 | +6% | 2 | 22 | Edo |
| palace_flower_cart | Carro de Flores do Palácio | 10 | 2x1 | 3.000 | +8% | 3 | 38 | Heian |
| drum_bridge | Ponte Arqueada | 10 | 2x2 | 4.300 | +11% | 3 | 49 | Heian |
| nara_bronze_lantern | Lanterna de Bronze de Nara | 10 | 1x1 | 1.800 | +5% | 4 | 27 | Nara |
| jizo_statue | Estátua Jizo | 11 | 1x1 | 2.100 | +6% | 3 | 30 | Kamakura |
| guardian_lion | Guardião Komainu | 11 | 1x1 | 2.100 | +5% | 4 | 30 | Heian |
| weeping_cherry | Cerejeira-Chorona | 12 | 2x2 | 6.600 | +12% | 3 | 66 | Heian |
| taiko_square | Praça do Taiko | 12 | 3x3 | 15.000 | +15% | 4 | 120 | Edo |
| heian_kagaribi | Braseiro Kagaribi | 12 | 1x1 | 2.500 | +6% | 3 | 30 | Heian |
| nodate_parasol | Chá sob o Guarda-Sol | 13 | 2x2 | 8.000 | +12% | 3 | 76 | Azuchi-Momoyama |
| new_year_bonfire | Fogueira de Ano-Novo | 13 | 2x2 | 8.000 | +11% | 4 | 76 | Heian |
| torii_gate | Portal Torii | 14 | 2x1 | 7.200 | +9% | 3 | 70 | Nara |
| samurai_armor | Armadura de Samurai | 14 | 2x2 | 10.000 | +13% | 3 | 88 | Azuchi-Momoyama |
| kamakura_torches | Tochas da Guarda | 14 | 2x1 | 7.200 | +8% | 3 | 70 | Kamakura |
| lucky_cat | Gato da Sorte | 15 | 1x1 | 5.100 | +7% | 3 | 55 | Edo |
| night_cherry | Cerejeira Iluminada | 15 | 2x2 | 13.000 | +13% | 3 | 106 | Edo |
| muromachi_yukimi | Lanterna Yukimi | 15 | 1x1 | 5.100 | +7% | 3 | 55 | Muromachi |
| chochin_line | Varal de Lanternas | 16 | 2x2 | 16.000 | +12% | 4 | 122 | Edo |
| koi_pond | Lago das Carpas | 16 | 3x2 | 22.000 | +15% | 3 | 145 | Edo |
| gas_lamp | Poste a Gás de Ginza | 17 | 1x1 | 7.400 | +7% | 4 | 72 | Meiji |
| cherry_avenue | Alameda de Cerejeiras | 18 | 4x1 | 26.000 | +14% | 4 | 159 | Edo |
| carp_streamers | Carpas ao Vento | 18 | 3x3 | 39.000 | +17% | 4 | 198 | Edo |
| wise_monkeys | Três Macacos Sábios | 19 | 1x1 | 9.900 | +8% | 3 | 88 | Edo |
| momoyama_gold_lantern | Lanternas Douradas | 19 | 2x1 | 18.000 | +11% | 4 | 122 | Azuchi-Momoyama |
| bon_odori_stage | Palco Bon Odori | 20 | 3x3 | 52.000 | +18% | 4 | 232 | Showa |
| temple_bell | Sino do Templo | 21 | 1x1 | 13.000 | +8% | 4 | 106 | Nara |
| zen_garden | Jardim Zen | 22 | 3x2 | 53.000 | +17% | 4 | 235 | Muromachi |
| cherry_bridge | Ponte das Cerejeiras | 22 | 3x2 | 53.000 | +17% | 4 | 235 | Edo |
| meiji_twin_lamp | Poste de Dois Lampiões | 22 | 1x1 | 17.000 | +9% | 4 | 122 | Meiji |
| dragon_fountain | Chafariz do Dragão | 23 | 2x2 | 45.000 | +15% | 4 | 215 | Edo |
| giant_shogi | Shogi Gigante | 24 | 3x3 | 94.000 | +19% | 4 | 322 | Edo |
| cherry_shrine | Santuário da Cerejeira | 25 | 2x2 | 60.000 | +16% | 4 | 251 | Heian |
| monkey_onsen | Onsen dos Macacos | 26 | 2x2 | 69.000 | +16% | 4 | 272 | Showa |
| lucky_daruma | Daruma da Sorte | 27 | 1x1 | 32.000 | +10% | 3 | 178 | Edo |
| taisho_lily_lamp | Poste Lírio | 27 | 1x1 | 32.000 | +10% | 4 | 178 | Taisho |
| bamboo_maze | Labirinto de Bambu | 28 | 4x4 | 240.000 | +22% | 5 | 539 | Heian |
| cherry_boat | Barco sob as Cerejeiras | 29 | 3x2 | 160.000 | +18% | 4 | 431 | Taisho |
| stone_pagoda | Pagode de Pedra | 30 | 2x2 | 140.000 | +17% | 4 | 401 | Asuka |
| double_cherry | Cerejeira de Flor Dobrada | 32 | 2x2 | 180.000 | +17% | 5 | 460 | Nara |
| showa_street_pole | Poste de Bairro Showa | 32 | 1x1 | 52.000 | +11% | 4 | 232 | Showa |
| great_wave | Grande Onda | 33 | 4x2 | 310.000 | +20% | 4 | 621 | Edo |
| samurai_statue | Estátua do Samurai | 35 | 2x2 | 230.000 | +18% | 5 | 527 | Kamakura |
| cherry_hill | Colina das Cerejeiras | 36 | 3x3 | 460.000 | +21% | 5 | 771 | Asuka |
| flower_fan | Leque de Flores | 37 | 3x3 | 510.000 | +21% | 5 | 816 | Taisho |
| heisei_vending | Máquina de Bebidas | 38 | 1x1 | 100.000 | +12% | 4 | 322 | Heisei |
| sacred_waterfall | Cachoeira Sagrada | 39 | 3x3 | 610.000 | +22% | 5 | 900 | Nara |
| thunder_gate | Portão do Trovão | 41 | 3x2 | 560.000 | +21% | 5 | 859 | Heian |
| cherry_tunnel | Túnel de Cerejeiras | 42 | 4x2 | 730.000 | +21% | 5 | 994 | Meiji |
| fuji_globe | Globo do Monte Fuji | 44 | 2x2 | 540.000 | +20% | 5 | 842 | Showa |
| reiwa_halo_lamp | Luminária de Aro Solar | 45 | 1x1 | 180.000 | +13% | 5 | 460 | Reiwa |
| thousand_torii | Mil Torii | 47 | 4x1 | 860.000 | +21% | 5 | 1.088 | Heian |
| cherry_lake | Lago das Cerejeiras | 48 | 4x4 | 2.000.000 | +24% | 6 | 1.730 | Heisei |
| ancient_cherry | Cerejeira Milenar | 50 | 3x3 | 1.700.000 | +23% | 6 | 1.582 | Yayoi |
| five_story_pagoda | Pagode de Cinco Andares | 53 | 4x4 | 3.200.000 | +25% | 6 | 2.241 | Asuka |
| petal_storm | Chuva de Pétalas | 55 | 3x3 | 2.800.000 | +24% | 6 | 2.082 | Reiwa |
| ryu_dragon | Dragão Ryu | 56 | 3x3 | 3.000.000 | +24% | 6 | 2.163 | Muromachi |
| horai_island | Ilha Flutuante Horai | 58 | 3x3 | 3.800.000 | +24% | 7 | 2.463 | Heian |
| neon_torii | Torii de Neon | 61 | 2x2 | 2.800.000 | +23% | 7 | 2.082 | Reiwa |
| golden_cherry | Cerejeira Dourada | 62 | 2x2 | 3.000.000 | +23% | 7 | 2.163 | Azuchi-Momoyama |
| hanabi | Fogos Hanabi | 64 | 3x3 | 6.700.000 | +25% | 8 | 3.364 | Edo |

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
  - Melhorias de 1 a 5 estrelas (+20% de rendimento cada, custo crescente; só a 2ª e a 3ª acrescentam enfeites; o chão não muda)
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
- **Baú raro**: o primeiro aparece alguns minutos depois de abrir o jogo no dia, só para quem já construiu algo (o Monte Fuji não conta); os outros, 30 minutos depois do anterior. Cada um dá 1 ou 2 gemas. O desenho (`art/chest.ts`) é em volume, ocupa um tile e brilha em 4 quadros.
- **Cores**: 4 combinações, de graça.

### Adicionar uma construção nova
Só editar `data/buildings.json` (e, se quiser, um PNG em `public/sprites/`). Nenhuma regra pode citar um id específico no código. Validar o JSON ao carregar e mostrar erro claro. O `era` é um id de `game/eras.ts`.

```json
{
  "id": "jomon_pottery", "type": "business", "name": "Olaria Jomon", "era": "jomon",
  "level": 2, "footprint": [2, 2],
  "cost": { "coins": 390 },
  "buildSeconds": 10, "cycleSeconds": 120,
  "income": 100, "populationRequired": 4, "xp": 36,
  "art": { "ground": "soil", "wall": "wood", "roof": "straw", "roofType": "irimoya", "details": [{ "type": "kiln", "at": [25, 9] }] }
}
```

## 12. Interface e controles
- Topo: dinheiro, nível e barra de XP com o valor escrito (XP atual/XP para o próximo nível), gemas, população livre/total, relógio da cidade com ícone e nome da fase (de 10 em 10 minutos; o número do dia aparece ao parar o mouse em cima)
- Canto superior direito: engrenagem dos Ajustes
- Base, na ordem dos números do teclado: Construir, Vender, Mover, Missões. Todos têm o mesmo tamanho. O nome sempre cabe no botão: abaixo de 500 px de largura ele pode ter duas linhas, e abaixo de 360 px a barra vira dois a dois. Com mouse, cada botão mostra o número da sua tecla; em telas de toque, o número não aparece
- Canto inferior direito: Coletar (só com mouse), Ver caminhos e Ocultar, com os números 5, 6 e 7 e o mesmo tamanho dos botões da base
- Loja com abas Casas, Empreendimentos, Decoração, Vegetação, Caminhos, Expansão e Ilhas; todo cartão tem uma imagem do item
- A janela da loja tem **sempre o mesmo tamanho**, em qualquer aba; só a lista rola. Nela cabem duas linhas de cartões da mesma altura, e a rolagem para sempre em linha cheia: cada clique da roda do mouse anda uma linha. Em telas largas e baixas, a imagem fica ao lado do texto. "Fechar" fica no alto, à direita
- Os textos dos cartões são curtos, para caber: rendimento e ciclo ("+61.000 / 3h"), habitantes com o ícone de pessoa ("+235" ou "Exige 110"). O que falta aparece em vermelho, e o nível exigido, em um selo sobre a imagem. A frase inteira aparece ao parar o mouse em cima
- **Expansão**: um cartão por terreno. Depois de escolher, tocar em um bloco marcado no mar mostra como ele fica, já misturado com os vizinhos, antes de comprar
- **Ilhas**: um cartão por ilha, com a miniatura do mapa dela, para visitar; o último compra a próxima, com confirmação. O botão com o nome da ilha, no topo, abre essa aba
- Ao posicionar: prévia fantasma, verde se válido e vermelho se não, com confirmar e cancelar
- Ao posicionar ou mover uma decoração, os tiles que o bônus alcança ficam azulados, com contorno nos mais distantes
- Com uma construção na mão (Mover), as demais ficam meio transparentes, sem balões nem avisos
- Ao construir ou mover, uma malha marca os tiles livres
- Com um caminho escolhido, a mesma malha marca onde dá para traçar: tiles livres da ilha cujo chão serve para aquele tipo (a vitória-régia, só na água; os pedregulhos, fora dela)
- Ao mover, o que está na mão aparece inteiro, com contorno (como depois de girar), e uma seta animada em cada um dos quatro lados. Onde não dá para pôr, o desenho fica vermelho
- Na interface, as ruas se chamam **caminhos**; no código, continuam `road`
- Toque em construção: nome com a época, rendimento, tempo restante, acelerar, girar, mover, melhorar, vender (devolve 50%, com confirmação)
- **Girar** (botão Girar, tecla G, X no controle): 90 graus para a direita por vez, em construções e decorações, de graça e sem nível exigido; o Monte Fuji não gira. Depois de girar, a prévia deixa o quadriculado e aparece inteira, com o contorno claro, até confirmar ou cancelar. Vale na prévia (ao construir e ao mover) e na construção selecionada, que gira em volta do próprio centro; se não couber assim, vai para a mão, já girada. Nas áreas que não são quadradas, largura e profundidade trocam (3x2 vira 2x3). O desenho gira de verdade (as formas são giradas antes de pintar) e a luz continua do mesmo lado; os enfeites das estrelas ficam sempre na frente. Um PNG próprio aparece espelhado nos giros de 90 e 270 graus
- Números sempre completos, com pontos (1.234.567), sem abreviação
- Tutorial curto: construir casa, abrir rua, coletar, construir comércio. O passo é deduzido do estado da cidade, dá para pular, e quem já tem cidade não o vê
- O jogo pode ser instalado e abre sem internet: o build gera um `sw.js` que guarda todos os arquivos e troca tudo a cada versão nova
- **Tempo de construção ao passar o mouse**: na loja, um balão ao lado do cartão diz quanto a obra leva (ou que fica pronta na hora), com o rendimento e os habitantes por extenso. No mapa, sobre uma obra, diz quanto falta. Em `ui/tooltip.ts`
- **Contorno ao passar o mouse**: a construção ou decoração sob o mouse ganha um contorno claro em volta do desenho inteiro, por cima dos vizinhos que a escondem. A selecionada tem o mesmo contorno. Nas animadas, ele acompanha cada quadro. Fica em `art/outline.ts`. Vale também com Vender e Mover ligados; na visão das ruas e no Monte Fuji, não
- **Decoração escondida**: tocar (ou passar o mouse) no tile de uma decoração sempre a escolhe, mesmo com um prédio alto na frente. Enquanto ela está escolhida ou debaixo do mouse, tudo o que a cobre fica meio transparente, também as árvores nativas e os moradores. O toque no resto do prédio continua valendo para o prédio. Se o painel dela cobrir o desenho, a câmera sobe o mapa até ela aparecer.
- **Ver caminhos** (botão no canto, tecla 6 ou R): as construções ficam meio transparentes e o toque passa por elas até o chão. Os balões somem; só o aviso de "sem rua" continua. Dá para traçar e vender ruas e construir; escolher Mover volta à visão normal. Não é salvo
- **Coletar ao passar o mouse** (botão Coletar, tecla 5 ou F): ligado, o mouse coleta tudo o que estiver pronto por onde passar, sem clicar; parado sobre uma construção, coleta quando ela ficar pronta. Não age com uma ferramenta ativa, na visão das ruas ou com uma janela aberta. Fica salvo
- **Ver ou ocultar botões** (botão Ocultar, tecla 7 ou O): somem a barra, a engrenagem, Presente, Ilha, Coletar e Ver caminhos. Ficam os contadores, o painel do que está em andamento e o botão Mostrar, que é o único jeito de voltar em telas de toque. As teclas continuam valendo. Fica salvo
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
| G | gira a prévia ou a construção selecionada |
| Enter | confirma |
| Esc | larga a ferramenta ou a seleção; sem nada em andamento, abre os Ajustes |

### Controle (joystick)
Pela Gamepad API (`input/gamepad.ts`, `input/pad-controls.ts`, `ui/focus.ts` e as regras puras em `core/gamepad.ts`). Os nomes são os do Xbox.

| Botão | Ação |
|-------|------|
| Analógico esquerdo | move o mapa; nas janelas, navega pelos botões (na loja, pelos itens) |
| A | seleciona, coleta ou confirma; segurado, traça rua |
| B | cancela, fecha a janela ou sai da visão das ruas |
| X | gira a prévia ou a construção selecionada; sem nada para girar, liga ou desliga a coleta ao passar |
| Y | abre a loja |
| LB e RB | percorrem a barra de baixo (A usa o botão escolhido); na loja, trocam de aba |
| LT e RT | zoom: LT afasta, RT aproxima |
| Direcional | navega pelos botões; na loja, só pelos itens, inclusive os bloqueados (as abas são do LB e RB) |
| Analógico direito | move o cursor (faz as vezes do mouse); perto da borda, ele empurra o mapa. Na loja, também escolhe itens; nas outras janelas, rola a lista |
| View | mostra as ruas |
| Menu | abre os Ajustes |
| R3 (clique do analógico direito) | mostra ou oculta os botões |

- Jogando com controle, o cursor do mouse some, os botões trocam o número do teclado pela marca do botão do controle, o botão escolhido ganha contorno e o tutorial e os painéis falam dos botões do controle. Mexer o mouse, tocar ou usar o teclado volta ao normal.
- Marcas: quem tem botão próprio mostra sempre o seu (Y, X, B, View, Menu, R3 e, no painel, A em Confirmar e Comprar). LB e RB ficam fora dos botões, um de cada lado da barra de baixo e das abas da loja. Os demais mostram A quando escolhidos; item bloqueado não mostra nada.
- O navegador só mostra o controle depois que um botão é apertado nele. Importar o save pode exigir mouse ou toque.

### Aparência da interface
- Toda a interface é pixel art: fonte, molduras, botões, barras e ícones.
- A medida básica é `--px`, um pixel desenhado. `ui/skin.ts` escolhe quantos pixels do aparelho ela ocupa, sempre um número inteiro. No CSS, usar `calc(N * var(--px))` para tamanhos e espaços.
- **Fonte**: as letras ficam em `art/ui-font.ts`; depois de mudar, rodar `npm run font`. Um teste acusa letra que faltar. Só há um tamanho de texto e o dobro dele nos títulos.
- **Molduras**: `art/frames.ts`, só com cores da paleta. Os ícones ficam em `art/icons.ts`.
- **Volume**: painéis de madeira chanfrada com cantoneiras douradas, contadores laqueados com filete dourado, botões com brilho e sombra, e títulos em placas de madeira.
- **Cartões da loja**: o desenho fica direto no cartão, sem fundo, o preço em uma etiqueta e a lista sobre uma bandeja.
- **Barra de cima**: tem ícones próprios, maiores (`hudCash`, `hudStar`, `hudGem`, `hudPerson`); o relógio mostra o Monte Fuji sob o céu de cada fase.
- **Cursor do mouse**: `art/cursors.ts`, até 16x16 pixels e só com cores da paleta. Seta dourada no geral, luva apontando sobre botões e cartões, luva fechada ao arrastar o mapa e círculo de proibido no que não dá para clicar. Na tela, nunca passa de 32 pixels, limite dos navegadores.

## 13. Áudio
Tudo é sintetizado com WebAudio, sem arquivos. Em Ajustes há dois botões salvos: "Música" e "Efeitos".
- **Efeitos** curtos; coletas em sequência sobem de tom.
- **Música**: composições próprias, calmas e em escalas japonesas, quatro para cada fase do dia, menos a madrugada. Elas se revezam, com 5 s de silêncio entre uma e outra; a roda começa em um ponto sorteado ao abrir o jogo e continua de onde parou quando a fase volta. Koto dedilhado, flauta, um acorde parado como o de um shō e sinos. **A noite é diferente**: só sopros (shakuhachi na melodia e no acompanhamento), sem cordas nem sinos, em escalas sem meio-tom, para soar macia. As notas ficam em `core/music.ts` e o som em `ui/music.ts`.
- **Madrugada**: sem música, só um coro suave de três grilos. O botão "Música" também o desliga.
- A melodia troca de instrumento a cada roda completa. Ao mudar de fase, uma música some enquanto a outra entra. Começa no primeiro toque ou tecla e para com a aba oculta.

## 14. Salvamento
- Estado com `version` e funções de migração (versão atual: 13; em saves antigos, construções ficam sem giro, ruas sem tipo viram asfalto, a rua de grama vira rua de terra e blocos sem terreno viram campo)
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
- [x] **F10 Vila Japonesa**: clone do Vila Pixel com arte, nomes e épocas do Japão, cerejeiras e o Monte Fuji.

## 16. Fora do escopo por enquanto
Multijogador, contas, servidor, compras reais, anúncios e 3D.
