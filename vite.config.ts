import { defineConfig } from 'vitest/config';
import { serviceWorker } from './scripts/service-worker.mjs';

export default defineConfig({
  // Caminhos relativos: o build funciona em qualquer subpasta de hospedagem.
  base: './',
  plugins: [serviceWorker()],
  // Portas próprias, para rodar ao lado do Vila Pixel.
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
  build: {
    target: 'es2022',
  },
  test: {
    // A lógica do jogo não usa DOM, então os testes rodam direto no Node.
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Mantém o texto do CSS, para o teste que confere as cores.
    css: true,
  },
});
