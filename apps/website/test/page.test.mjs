import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';

const publicDir = new URL('../public/', import.meta.url);
const read = (file) => readFileSync(new URL(file, publicDir), 'utf8');
const html = read('index.html').replace(/\s+/g, ' ');

test('every file that the page and its manifest use exists', () => {
  const links = [...html.matchAll(/ (?:href|src|srcset)="([^"]+)"/g)]
    .map(([, link]) => link)
    .filter((link) => !/^(#|[a-z]+:)/.test(link));
  const icons = JSON.parse(read('site.webmanifest')).icons;
  assert.ok(links.length > 0 && icons.length > 0);
  for (const file of [...links, ...icons.map((icon) => icon.src)])
    assert.ok(statSync(new URL(file, publicDir)).size > 0, `empty ${file}`);
});

test('every link within the page has a target', () => {
  const targets = [...html.matchAll(/ href="#([^"]*)"/g)].map(([, id]) => id);
  assert.ok(targets.length > 0);
  for (const id of targets) assert.ok(html.includes(` id="${id}"`), `#${id}`);
});

test('has a title, a description, brand icons and its styles', () => {
  assert.match(html, /<title>[^<]*Mireqo[^<]*<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]+"/);
  assert.match(
    html,
    /<link rel="icon" href="favicon.svg" type="image\/svg\+xml" sizes="any"/,
  );
  assert.match(
    html,
    /<link rel="icon" href="favicon.ico" sizes="16x16 32x32 48x48"/,
  );
  assert.match(
    html,
    /<link rel="apple-touch-icon" href="apple-touch-icon.png" sizes="180x180"/,
  );
  assert.match(html, /<link rel="manifest" href="site.webmanifest"/);
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<link rel="stylesheet" href="styles.css"/);
});

test('the logo is a named link to the top', () => {
  assert.match(html, /<header[\s>]/);
  assert.match(html, /<nav[\s>]/);
  assert.match(
    html,
    /href="#top"[^>]*aria-label="Mireqo — home"|aria-label="Mireqo — home"[^>]*href="#top"/,
  );
  assert.match(html, /src="mireqo-logo.svg"/);
});

test('the page says that the app is still in development', () => {
  assert.match(html, /In development for iOS and Android\./);
});

test('each feature preview shows and opens its own screenshot, and the demo is disclosed', () => {
  assert.match(
    html,
    /Actual development screens\. Events shown are fictional examples\./,
  );
  for (const [file, screen] of [
    ['discover', 'Discover'],
    ['event-details', 'event details'],
    ['saved', 'Saved'],
  ])
    assert.match(
      html,
      new RegExp(
        `<a href="screenshots/${file}\\.png" aria-label="[^"]*${screen}[^"]*full-size[^"]*" ?> <picture> <source type="image/webp" srcset="screenshots/${file}-preview\\.webp" /> <img src="screenshots/${file}-preview\\.png" alt="[^"]+"[^>]*> </picture>`,
      ),
    );
});

test('keeps public copy under the word budget and stays informational without JavaScript or API calls', () => {
  const words = html
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .split(/\s+/);
  assert.ok(
    words.length < 250,
    `public copy is ${words.length} words: ${words.join(' ')}`,
  );
  assert.doesNotMatch(html, /<script[\s>]/i);
  assert.doesNotMatch(html, /localhost:3000|\/v1\/|EXPO_PUBLIC_API_URL/);
});

test('styles respect reduced motion and mark keyboard focus', () => {
  const css = read('styles.css');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /:focus-visible/);
});
