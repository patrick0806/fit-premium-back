import { defineConfig } from 'vitest/config';

const sourceRoot = new URL('./src/', import.meta.url).pathname;

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: {
    alias: {
      '@config': `${sourceRoot}config`,
      '@modules': `${sourceRoot}modules`,
      '@shared': `${sourceRoot}shared`,
    },
  },
  // Unit tests build the classes by hand. Without the metadata, the coverage
  // does not count a branch per injected type that no code of ours has.
  oxc: { decorator: { legacy: true, emitDecoratorMetadata: false } },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.schema.ts',
        'src/**/*.module.ts',
        'src/**/index.ts',
        'src/config/**',
        'src/**/*.controller.ts',
        'src/shared/polices/**',
        'src/shared/logging/**',
        'src/main.ts',
        'src/instrument.ts',
        'src/shared/dtos/**',
        'src/shared/utils/**',
        'src/shared/repository/**',
        'src/shared/constants/**',
        'src/shared/decorators/**',
        'src/shared/exceptions/**',
        'src/shared/interceptors/**',
        'src/shared/mail/**',
      ],
      // The goal of the project is for the service layer only.
      thresholds: {
        '**/*.service.ts': {
          statements: 90,
          branches: 90,
          functions: 90,
          lines: 90,
        },
      },
    },
  },
});
