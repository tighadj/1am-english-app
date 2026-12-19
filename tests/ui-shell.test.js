import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseRoute, ROUTES } from '../src/app/router.js';

test('router resolves the four shell routes and activity parameters', () => {
  for (const name of ROUTES) assert.equal(parseRoute('#/' + name).name, name);
  assert.deepEqual(parseRoute('#/activity/sequence-1/s1-habits-frequency-01'), { name: 'activity', params: { sequenceId: 'sequence-1', activityId: 's1-habits-frequency-01' } });
});

test('unknown and malformed routes safely fall back to home', () => {
  assert.equal(parseRoute('#/unknown').name, 'home');
  assert.equal(parseRoute('#/activity/one').name, 'home');
});

test('UI renderers do not assign innerHTML', async () => {
  const files = ['src/ui/navigation/bottom-nav.js', 'src/ui/renderers/dom.js', 'src/ui/renderers/home.js', 'src/ui/renderers/learn.js', 'src/ui/renderers/activity.js', 'src/ui/renderers/portfolio.js', 'src/ui/renderers/profile.js'];
  for (const file of files) {
    const source = await readFile(new URL('../' + file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\\.innerHTML\\s*=/, file + ' must not assign innerHTML');
  }
});

test('app entry loads styles and the ES module bootstrap', async () => {
  const html = await readFile(new URL('../app.html', import.meta.url), 'utf8');
  assert.match(html, /type="module"/);
  assert.match(html, /styles\\/tokens\\.css/);
  assert.match(html, /src\\/app\\/main\\.js/);
});
