import { expect, test } from 'bun:test';
import { Database } from 'bun:sqlite';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { unlinkSync } from 'node:fs';
import { progressPercent, withFlowProgress } from './flow_progress';

test('Flow progress is bounded and numeric for the job table', () => {
  expect(progressPercent(42.6)).toBe(43);
  expect(progressPercent(130)).toBe(100);
  expect(progressPercent(-2)).toBe(0);
  expect(progressPercent('invalid')).toBe(0);
});

test('job rows include the progress recorded by the OMP executor', () => {
  const path = join(tmpdir(), `vidoo-progress-${crypto.randomUUID()}.sqlite`);
  const sqlite = new Database(path);
  try {
    sqlite.exec('CREATE TABLE jobs (job_id TEXT PRIMARY KEY, progress INTEGER, updated_at TEXT)');
    sqlite.query('INSERT INTO jobs VALUES (?, ?, CURRENT_TIMESTAMP)').run('active-job', 67);
    const rows = withFlowProgress([
      { job_id: 'active-job', job_status: 'SUBMITTED', generation_progress: 0 },
      { job_id: 'done-job', job_status: 'COMPLETED', generation_progress: 0 },
    ], path);
    expect(rows.map(row => row.generation_progress)).toEqual([67, 100]);
  } finally {
    sqlite.close();
    unlinkSync(path);
  }
});
