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

test('uses product title, description, theme color, and brand icons', () => {
  assert.match(html, /<title>Mireqo — Discover local events<\/title>/);
  assert.match(
    html,
    /<meta name="description" content="Mireqo helps you discover things to do, explore the details, and save the events you want to come back to."/,
  );
  assert.match(html, /<meta name="theme-color" content="#93442C"/);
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

test('header uses the approved logo home link and in-page navigation', () => {
  assert.match(html, /<header[\s>]/);
  assert.match(html, /<nav[\s>]/);
  assert.match(
    html,
    /href="#top"[^>]*aria-label="Mireqo — home"|aria-label="Mireqo — home"[^>]*href="#top"/,
  );
  assert.match(html, /src="mireqo-logo.svg"/);
  assert.match(html, /<a href="#app">Features<\/a>/);
  assert.match(html, /<a href="#coverage">Coverage<\/a>/);
});

test('hero links to the features and has no store or download actions', () => {
  assert.match(html, /<a href="#app"[^>]*>See how it works<\/a>/);
  assert.match(html, /In development for iOS and Android\./);
  assert.doesNotMatch(html, /Download/i);
  assert.doesNotMatch(html, /App Store|Google Play|waitlist/i);
});

test('each feature preview shows and opens its own screenshot, and the demo is disclosed', () => {
  assert.match(html, /id="app"/);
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

test('only links are keyboard stops', () => {
  assert.doesNotMatch(html, /tabindex/i);
});

test('coverage names the exact initial geography and the footer uses the mark', () => {
  assert.match(html, /id="coverage"/);
  assert.match(
    html,
    /Initial coverage: Coacalco and Tultitlán in Estado de México, plus all of Mexico City\. Browse without an account or precise location permission\./,
  );
  assert.doesNotMatch(
    html,
    /throughout Estado de México|all of Estado de México|throughout Mexico(?! City)/,
  );
  assert.match(html, /src="mireqo-mark.svg"/);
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
  assert.doesNotMatch(html, /href="#"/);
  assert.match(html, /id="top"/);
});

test('styles respect reduced motion and mark keyboard focus', () => {
  const css = read('styles.css');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /:focus-visible/);
});
