// Simulador de balanceamento: npm run simulate [dias]
import console from 'node:console';
import process from 'node:process';
import { createServer } from 'vite';

const days = Number(process.argv[2]) || 30;
const server = await createServer({
  server: { middlewareMode: true, watch: null },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { loadGameData } = await server.ssrLoadModule('/src/core/data.ts');
  const { simulate, PROFILES, dailyReturn } = await server.ssrLoadModule('/src/game/simulator.ts');
  const data = loadGameData();

  console.log('Tempo para se pagar, em ciclos coletados, e retorno por dia em cada perfil:');
  console.table(
    Object.fromEntries(
      data.catalog.items
        .filter((def) => def.income > 0 && def.cost.coins > 0)
        .map((def) => [
          def.id,
          {
            nível: def.level,
            custo: def.cost.coins,
            'dinheiro/min': Math.round((def.income * 60 * 10) / def.cycleSeconds) / 10,
            ciclos: Math.round((def.cost.coins / def.income) * 10) / 10,
            ...Object.fromEntries(
              PROFILES.map((p) => [p.name, `${Math.round(dailyReturn(def, p) * 100) / 100}x`]),
            ),
          },
        ]),
    ),
  );

  const results = PROFILES.map((profile) => simulate(data, profile, days));
  const levels = [2, 3, 5, 7, 10, 13, 15, 18, 20, 22, 25, 28, 30, 35, 40, 50, 64];
  const format = (mark) =>
    !mark
      ? '-'
      : mark.hours < 24
        ? `${Math.round(mark.playedMinutes)} min jogados`
        : `dia ${Math.ceil(mark.hours / 24)} (${mark.buildings} prédios)`;
  console.log(`\nQuando cada perfil chega a cada nível (${days} dias simulados):`);
  console.table(
    Object.fromEntries(
      levels.map((level) => [
        level,
        Object.fromEntries(
          results.map((r) => [r.profile.name, format(r.marks.find((m) => m.level === level))]),
        ),
      ]),
    ),
  );
  for (const { profile, final, expansions, longestWait } of results) {
    console.log(
      `${profile.name}: nível ${final.level}, ${final.coins} de dinheiro, ` +
        `${final.cities[0].buildings.length} prédios, ${expansions} terrenos comprados, maior espera ${Math.round(longestWait)} min`,
    );
  }
} finally {
  await server.close();
}
