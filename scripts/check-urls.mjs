// URL contract for the move from Jekyll: every URL of the old site (scripts/legacy-urls.txt) must
// exist in dist/, and every file in dist/ must be an old URL or a declared new one. Run after build.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';

const DIST = 'dist';
const NEW = [/^\/404\.html$/, /^\/robots\.txt$/, /^\/sitemap\.xml$/, /^\/_astro\//, /^\/Actividades\/assets\/Fundamentos_Iyengar\.pdf$/];

const legacy = readFileSync('scripts/legacy-urls.txt', 'utf8')
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

const built = [];
(function walk(rel) {
  for (const name of readdirSync(path.join(DIST, rel))) {
    const r = `${rel}/${name}`;
    if (statSync(path.join(DIST, r)).isDirectory()) walk(r);
    else built.push(r);
  }
})('');

const missing = legacy.filter((u) => !existsSync(path.join(DIST, u)));
const undeclared = built.filter((u) => !legacy.includes(u) && !NEW.some((re) => re.test(u)));

console.log(`legacy URLs: ${legacy.length} · built files: ${built.length}`);
for (const u of missing) console.error(`MISSING  ${u}`);
for (const u of undeclared) console.error(`NEW, NOT DECLARED  ${u}`);
// Internal links: every href/src of a built page that points at this site must exist in dist/.
// The activity template keeps its placeholders on purpose.
const PLACEHOLDERS = /(^|\/)(LINK_A_[A-Z_]+|IMAGEN\.jpg|URL_DEL_ARCHIVO_EN_GITHUB)$/;
const HOST = 'https://voluntariado.barranco.life';
const broken = [];
for (const page of built.filter((u) => u.endsWith('.html'))) {
  const html = readFileSync(path.join(DIST, page), 'utf8');
  for (const [, raw] of html.matchAll(/<(?:a|img|link|script|source)\b[^>]*?\s(?:href|src)="([^"]*)"/g)) {
    const url = new URL(raw.replace(/&amp;/g, '&'), HOST + encodeURI(page));
    if (url.origin !== HOST) continue;
    let target = decodeURIComponent(url.pathname);
    if (target.endsWith('/')) target += 'index.html';
    if (PLACEHOLDERS.test(target) || existsSync(path.join(DIST, target))) continue;
    broken.push(`${page} -> ${raw}`);
  }
}
for (const b of broken) console.error(`BROKEN LINK  ${b}`);

if (missing.length || undeclared.length || broken.length) process.exit(1);
console.log('URL contract: OK (every old URL is in dist/, every new file is declared, internal links resolve)');
