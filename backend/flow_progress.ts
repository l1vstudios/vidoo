import { Database } from 'bun:sqlite';
import { homedir } from 'node:os';
import { join } from 'node:path';

export function progressPercent(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(100, Math.round(number))) : 0;
}

export function withFlowProgress<T extends { job_id: string; job_status: string; generation_progress: number }>(
  jobs: T[],
  path = process.env.FLOW_DB_PATH || join(homedir(), '.omp', 'agent', 'skills', 'google-flow-automation', 'jobs.sqlite'),
): T[] {
  let sqlite: Database | undefined;
  try {
    sqlite = new Database(path, { readonly: true });
    const flowRows = sqlite.query('SELECT job_id, progress FROM jobs ORDER BY updated_at DESC LIMIT 500').all() as { job_id: string; progress: number }[];
    const flowProgress = new Map(flowRows.map(row => [row.job_id, progressPercent(row.progress)]));
    return jobs.map(job => ({
      ...job,
      generation_progress: job.job_status === 'COMPLETED'
        ? 100 : Math.max(progressPercent(job.generation_progress), flowProgress.get(job.job_id) || 0),
    }));
  } catch {
    return jobs.map(job => ({ ...job, generation_progress: job.job_status === 'COMPLETED' ? 100 : progressPercent(job.generation_progress) }));
  } finally {
    sqlite?.close();
  }
}
