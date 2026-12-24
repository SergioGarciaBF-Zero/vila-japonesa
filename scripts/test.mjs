// Inicia o Vitest com o caminho real do projeto.
// No Windows, um terminal aberto em "c:\" (minúsculo) faz o Vitest ser carregado
// duas vezes, como "c:" e "C:", e os testes falham antes de começar.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';

const root = realpathSync.native(process.cwd());
const vitest = join(root, 'node_modules', 'vitest', 'vitest.mjs');

const result = spawnSync(process.execPath, [vitest, 'run', ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
