import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';

const root = process.cwd();
const outDir = path.join(root, 'node_modules', '.tmp', 'tests');

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const entries = [
  { in: 'src/utils/parseQuizPayload.ts', out: 'parseQuizPayload.mjs' },
  { in: 'src/utils/quizTiming.ts', out: 'quizTiming.mjs' },
  { in: 'src/utils/displayMode.ts', out: 'displayMode.mjs' },
  { in: 'src/services/storageService.ts', out: 'storageService.mjs' },
  { in: 'src/services/geminiService.ts', out: 'geminiService.mjs' },
  { in: 'src/services/audioService.ts', out: 'audioService.mjs' },
  { in: 'src/services/searchService.ts', out: 'searchService.mjs' },
  { in: 'src/data/sampleDecks.ts', out: 'sampleDecks.mjs' },
];

for (const entry of entries) {
  await build({
    entryPoints: [path.join(root, entry.in)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: path.join(outDir, entry.out),
    define: {
      'import.meta.env': '{}',
      'import.meta.env.VITE_GEMINI_API_KEY': '""',
    },
  });
}

const testFile = path.join(root, 'tests', 'regression.test.mjs');
const result = spawnSync(
  process.execPath,
  ['--test', testFile],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      TEST_BUNDLE_DIR: pathToFileURL(outDir).href,
    },
  }
);

await rm(outDir, { recursive: true, force: true });
process.exit(result.status ?? 1);
