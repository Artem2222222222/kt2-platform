/**
 * Забирает схему OpenAPI у запущенного Django и кладёт её в `openapi/schema.json`.
 *
 * Из этого файла команда `npm run api:types` генерирует типы (`src/api/schema.d.ts`).
 * Схема коммитится в репозиторий: сборка не должна зависеть от того, поднят ли
 * рядом бэкенд, а расхождение схемы с API ловит `npm run api:sync-check`.
 *
 *   npm run api:schema                     # http://localhost:8001/api/schema/
 *   API_SCHEMA_URL=http://host/api/schema/ npm run api:schema
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const schemaUrl = process.env.API_SCHEMA_URL ?? 'http://localhost:8001/api/schema/';
const target = fileURLToPath(new URL('../openapi/schema.json', import.meta.url));
await mkdir(dirname(target), { recursive: true });

const response = await fetch(schemaUrl, { headers: { Accept: 'application/json' } });
if (!response.ok) {
  console.error(`Не удалось получить схему: ${schemaUrl} → ${response.status} ${response.statusText}`);
  process.exit(1);
}

const raw = await response.text();
let document;
try {
  document = JSON.parse(raw);
} catch (error) {
  console.error('Ответ не является JSON. Проверьте Accept: application/json и адрес схемы.');
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

if (!document.openapi || !document.paths) {
  console.error('В ответе нет полей openapi/paths — это не схема OpenAPI.');
  process.exit(1);
}

await writeFile(target, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
const pathCount = Object.keys(document.paths).length;
console.error(`Схема OpenAPI сохранена: openapi/schema.json (${pathCount} путей, ${raw.length} байт)`);
