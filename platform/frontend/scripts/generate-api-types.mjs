/**
 * Генерирует `src/api/schema.d.ts` из `openapi/schema.json` (Ф2).
 *
 * Тот же код генерации использует проверка `check-api-types.mjs`: если писать
 * типы через CLI, а сверять через API библиотеки, баннеры и порядок строк
 * расходятся, и сборка падает на ровном месте.
 *
 *   npm run api:types
 */
import { readFile, writeFile } from 'node:fs/promises';

import openapiTS, { astToString } from 'openapi-typescript';

const schemaUrl = new URL('../openapi/schema.json', import.meta.url);
const typesUrl = new URL('../src/api/schema.d.ts', import.meta.url);

const schema = JSON.parse(await readFile(schemaUrl, 'utf8'));
const output = astToString(await openapiTS(schema));

await writeFile(typesUrl, output, 'utf8');
console.error('Типы API перегенерированы: src/api/schema.d.ts');
