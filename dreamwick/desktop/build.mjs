// Packs the static game and Electron into dist/<platform>, ready for SteamPipe. Usage: node build.mjs [win32] [linux]
import { packager } from '@electron/packager';
import { cp, mkdir, readFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), stage = path.join(here, '.stage'), dist = path.join(here, 'dist');
const pkg = JSON.parse(await readFile(path.join(here, 'package.json'))), electronVersion = JSON.parse(await readFile(path.join(here, 'node_modules/electron/package.json'))).version;
const targets = process.argv.slice(2).length ? process.argv.slice(2) : ['win32', 'linux'];

await rm(stage, { recursive: true, force: true }); await mkdir(path.join(stage, 'game'), { recursive: true }); await mkdir(dist, { recursive: true });
for (const f of ['main.cjs', 'preload.cjs', 'icon.png', 'package.json']) await cp(path.join(here, f), path.join(stage, f));
for (const f of ['index.html', 'css', 'js', 'vendor']) await cp(path.join(here, '..', f), path.join(stage, 'game', f), { recursive: true });
for (const platform of targets) {
  const [out] = await packager({ dir: stage, out: path.join(here, '.out'), platform, arch: 'x64', electronVersion, name: 'Dreamwick', executableName: 'Dreamwick', appVersion: pkg.version, icon: path.join(here, 'icon'), asar: true, overwrite: true, prune: false, win32metadata: { ProductName: 'Dreamwick', FileDescription: 'Dreamwick' } });
  const to = path.join(dist, platform); await rm(to, { recursive: true, force: true }); await rename(out, to); console.log('built', to);
}
await rm(stage, { recursive: true, force: true }); await rm(path.join(here, '.out'), { recursive: true, force: true });
