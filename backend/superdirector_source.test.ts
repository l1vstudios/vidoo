import { expect, test } from 'bun:test';
import { loadSuperDirectorSource } from './superdirector_source';

test('loads local SuperDirector core and selected lenses', async () => {
  const source = await loadSuperDirectorSource([
    'commercial-hooks',
    'emotional-realism',
  ]);
  expect(source.names).toEqual([
    'cinema-director',
    'ai-short-drama-director-kit',
    'wong-jing-commercial-hooks',
    'ang-lee-emotional-realism',
  ]);
  expect(source.text).toContain('wong-jing-commercial-hooks/SKILL.md');
  expect(source.text).toContain(
    'ang-lee-emotional-realism/references/method.md',
  );
});
