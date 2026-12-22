/**
 * Проверяет, что `src/api/schema.d.ts` соответствует `openapi/schema.json`.
 *
 * Это и есть требование Ф2 «изменение API без обновления типов ломает сборку»:
 * `npm run build` начинается с этой проверки, поэтому правка схемы без
 * перегенерации типов останавливает сборку до компиляции.
 *
 *   npm run api:types:check
 */
import { readFile } from 'node:fs/promises';

import openapiTS, { astToString } from 'openapi-typescript';

const schemaUrl = new URL('../openapi/schema.json', import.meta.url);
const typesUrl = new URL('../src/api/schema.d.ts', import.meta.url);

const schema = JSON.parse(await readFile(schemaUrl, 'utf8'));
const generated = astToString(await openapiTS(schema));
const committed = await readFile(typesUrl, 'utf8');

const normalize = (text) => text.replace(/\r\n/g, '\n').trim();
if (normalize(generated) !== normalize(committed)) {
  console.error('Типы API устарели: src/api/schema.d.ts не совпадает с openapi/schema.json.');
  console.error('Выполните: npm run api:refresh');
  process.exit(1);
}

console.error('Типы API совпадают со схемой: src/api/schema.d.ts актуален.');
