import test from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig, withDefaults, defaultConfig } from '../src/config.js';
import { fallbackJql, todayJql, yesterdayJql } from '../src/jql.js';
import { selectItems } from '../src/jira.js';
import { buildSetupPrompt } from '../src/schedule.js';
import { configStore } from '../src/adapters/storage.js';

const jira = (over) => withDefaults({ jira: over });
const issue = (key, status = 'In Progress') => ({ key, summary: key, type: 'Task', status, category: status === 'Done' ? 'Done' : 'In Progress' });
const keys = (items) => items.map((i) => i.key);

test('today: defaults are limit 2, priority descending, To Do and In Progress', () => {
  const { jira: j } = defaultConfig();
  assert.deepEqual([j.todayLimit, j.todaySort, j.todaySortDirection, j.activeCategories], [2, 'priority', 'desc', ['To Do', 'In Progress']]);
});

test('today: sort field and direction apply to Today and fallback, never to Yesterday', () => {
  const c = jira({ todaySort: 'created', todaySortDirection: 'asc' });
  assert.match(todayJql(c), / ORDER BY created ASC, Rank ASC$/);
  assert.match(fallbackJql(c), / ORDER BY created ASC, Rank ASC$/);
  assert.match(yesterdayJql(c, { previousWorkday: '2026-12-18', today: '2026-12-21' }), / ORDER BY updated DESC$/);
});

test('today: excluded and done items are removed before the limit, order is kept', () => {
  const found = { yesterday: [issue('A-1', 'Done')], today: [issue('A-1'), issue('A-2', 'Blocked'), issue('A-3'), issue('A-4'), issue('A-5')], fallback: [] };
  assert.deepEqual(keys(selectItems(found, jira({ excludedStatuses: ['Blocked'] })).today), ['A-3', 'A-4']);
  assert.deepEqual(keys(selectItems(found, jira({ excludedStatuses: ['Blocked'], todayLimit: 1 })).today), ['A-3']);
  assert.equal(selectItems(found, jira({})).yesterday.length, 1);
});

test('today: fallback never exceeds the task limit', () => {
  const found = { yesterday: [], today: [], fallback: [issue('B-1'), issue('B-2'), issue('B-3')] };
  const c = jira({ todayLimit: 1, todoFallback: { maxItems: 5 } });
  assert.deepEqual(keys(selectItems(found, c).today), ['B-1']);
});

test('today: invalid settings are rejected', () => {
  for (const bad of [{ todayLimit: 3 }, { todayLimit: '1' }, { todaySort: 'updated' }, { todaySortDirection: 'up' }]) {
    assert.equal(validateConfig(jira(bad)).ok, false, JSON.stringify(bad));
  }
});

test('today: settings saved before this feature load with defaults and keep their categories', async () => {
  const old = defaultConfig();
  old.jira.activeCategories = ['In Progress'];
  for (const k of ['todayLimit', 'todaySort', 'todaySortDirection']) delete old.jira[k];
  const docs = new Map([['data/users/u1/config', old]]);
  const db = { doc: (p) => ({ get: async () => ({ exists: docs.has(p), data: () => docs.get(p) }), set: async (v) => docs.set(p, v) }) };
  const store = configStore({ db, userId: 'u1' });
  const { config } = await store.load();
  assert.deepEqual([config.jira.todayLimit, config.jira.todaySort, config.jira.activeCategories], [2, 'priority', ['In Progress']]);
  await store.save({ ...config, jira: { ...config.jira, todayLimit: 1 } });
  assert.equal((await store.load()).config.jira.todayLimit, 1);
  assert.equal((await configStore({ db, userId: 'u2' }).load()).config, null);
});

test('today: scheduled prompt carries the same query and limit', () => {
  const c = jira({ todayLimit: 1, todaySort: 'created' });
  const prompt = buildSetupPrompt(c, 'x');
  assert.ok(prompt.includes(todayJql(c)));
  assert.ok(prompt.includes(fallbackJql(c)));
  assert.match(prompt, /keep only the first 1 /);
});
