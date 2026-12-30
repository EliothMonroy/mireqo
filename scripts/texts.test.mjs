import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const linter = new ESLint({
  cwd: fileURLToPath(new URL('../apps/mobile/', import.meta.url)),
});
async function reported(code, filePath = 'src/features/saved/Example.tsx') {
  const [result] = await linter.lintText(code, { filePath });
  return result.messages.filter((m) => m.ruleId === 'mireqo/text').length;
}

test('a text written in a screen or a store is reported', async () => {
  for (const code of [
    'export const A = () => <Text>Ended</Text>;',
    'export const A = () => <Action label="Save" />;',
    "export const A = ({ on }) => <Action label={on ? 'Save' : t.a} />;",
    'export const A = ({ name }) => <View accessibilityLabel={`Open ${name}`} />;',
    "export const A = () => <Text>{'Ended'}</Text>;",
    'export const A = ({ count }) => <Text>{`${count} saved`}</Text>;',
    'export const A = ({ count }) => <Text>{`Saved ${count}`}</Text>;',
    "export const A = ({ on }) => <Text>{on ? 'Saved events' : null}</Text>;",
    "export function A({ on }) { const status = on ? 'Ended' : null; return <Text>{status}</Text>; }",
    'export const A = () => <View aria-label="Close" />;',
    "export const A = ({ doneLabel = 'Done' }) => <Action label={doneLabel} />;",
    "export const choice = { label: 'Dark' };",
    "export const error = 'Your area could not be saved.';",
  ])
    assert.equal(await reported(code), 1, code);
});
test('texts from src/text, names of things and errors for developers are not', async () => {
  for (const code of [
    'export const A = () => <Text>{t.event.ended}</Text>;',
    'export const A = ({ count }) => <Text>{count} · {t.event.ended}</Text>;',
    "export const A = ({ on }) => <View>{on === 'saved' && <Text>{t.a}</Text>}</View>;",
    'export const A = () => <Text>MIREQO</Text>;',
    'export const A = () => <View testID="saved-list" />;',
    "export const fail = () => { throw new Error('Saved provider missing'); };",
  ])
    assert.equal(await reported(code), 0, code);
  assert.equal(
    await reported("export const en = { title: 'Saved' };", 'src/text/en.ts'),
    0,
  );
});
