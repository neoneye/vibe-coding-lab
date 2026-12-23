// Runs the page's own tests of its mechanics: node catapult-simulator/test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const core = vm.runInNewContext(code + '\n;CatapultCore;', { console, Math, performance });
process.exit(core.Tests.run() ? 0 : 1);
