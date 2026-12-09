import { readFileSync } from 'node:fs';

export const fx = name =>
  JSON.parse(readFileSync(new URL('./fixtures/espn/' + name, import.meta.url), 'utf8'));
