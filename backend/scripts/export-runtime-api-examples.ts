import { writeFileSync } from 'node:fs';
import { runtimeApiTestCollection } from '../docs/runtime-api-examples.js';

writeFileSync(
  new URL('../docs/runtime-api-test-examples.json', import.meta.url),
  `${JSON.stringify(runtimeApiTestCollection, null, 2)}\n`,
);
console.log(`Exported ${runtimeApiTestCollection.requests.length} API test examples`);
