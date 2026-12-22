/**
 * Сверяет коммит `openapi/schema.json` с живой схемой работающего стенда.
 *
 * `api:types:check` гарантирует, что типы не отстали от схемы; этот скрипт
 * гарантирует, что схема не отстала от API. Запускать при работающем Django:
 *
 *   npm run api:sync-check                       # http://localhost:8001/api/schema/
 *   API_SCHEMA_URL=http://localhost:8443/api/schema/ npm run api:sync-check
 */
import { readFile } from 'node:fs/promises';

const schemaUrl = process.env.API_SCHEMA_URL ?? 'http://localhost:8001/api/schema/';
const committedPath = new URL('../openapi/schema.json', import.meta.url);

const response = await fetch(schemaUrl, { headers: { Accept: 'application/json' } });
if (!response.ok) {
  console.error(`Стенд недоступен: ${schemaUrl} → ${response.status} ${response.statusText}`);
  process.exit(1);
}

const live = await response.json();
const committed = JSON.parse(await readFile(committedPath, 'utf8'));

const stable = (value) => JSON.stringify(value, Object.keys(value).sort(), 0);
const liveText = JSON.stringify(live, null, 2);
const committedText = JSON.stringify(committed, null, 2);

if (committedText !== liveText) {
  const livePaths = Object.keys(live.paths ?? {});
  const committedPaths = Object.keys(committed.paths ?? {});
  const added = livePaths.filter((path) => !committedPaths.includes(path));
  const removed = committedPaths.filter((path) => !livePaths.includes(path));
  console.error('Схема в репозитории расходится с API стенда.');
  if (added.length > 0) console.error(`  появились пути: ${added.join(', ')}`);
  if (removed.length > 0) console.error(`  исчезли пути: ${removed.join(', ')}`);
  if (added.length === 0 && removed.length === 0) {
    console.error(`  состав путей совпадает, отличается описание (${stable(live).length} байт).`);
  }
  console.error('Выполните: npm run api:refresh');
  process.exit(1);
}

console.error('Схема в репозитории совпадает со схемой API стенда.');
