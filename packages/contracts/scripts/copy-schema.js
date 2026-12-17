// tsc doesn't copy existing .d.ts files into dist, so the generated schema is copied here.
import { copyFileSync } from 'node:fs';

copyFileSync('src/schema.d.ts', 'dist/schema.d.ts');
