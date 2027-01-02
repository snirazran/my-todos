import { readFile, writeFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve: (name, context, next) => next(name === './puzzleShape' ? `${name}.ts` : name, context),
});
const { composeScene, cutPuzzle } = await import('../src/lib/quests/puzzlePicture.ts');

const DIR = fileURLToPath(new URL('../public/gala/', import.meta.url));

const { scene, pieces } = await cutPuzzle(await composeScene(await readFile(`${DIR}frog.webp`)));
await writeFile(`${DIR}scene.webp`, scene);
await Promise.all(pieces.map((piece, tile) => writeFile(`${DIR}piece-${tile}.webp`, piece)));
console.log(`Cut ${pieces.length} pieces.`);
