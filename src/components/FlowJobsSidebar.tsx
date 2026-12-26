import { useEffect, useState } from 'react';
import { Image as ImageIcon, X } from 'lucide-react';
import { api, type RunRow } from '../lib/api';
import { masterAssetName, storyboardAssetName } from '../lib/imageNaming';
import type { ImageJob } from './FlowJobMonitor';

const statusLabels: Record<string, string> = {
  PENDING: 'Belum dibuat',
  QUEUED: 'Antre',
  WAITING_FOR_REFERENCES: 'Menunggu referensi',
  CONFIGURING: 'Menyiapkan',
  UPLOADING_REFERENCES: 'Mengunggah referensi',
  SUBMITTING: 'Mengirim',
  SUBMITTED: 'Terkirim',
  GENERATING: 'Membuat gambar',
  COMPLETED: 'Selesai',
  FAILED: 'Gagal',
  TIMEOUT: 'Waktu habis',
  OUTPUT_VALIDATION_FAILED: 'Validasi gagal',
};

function jobTitle(job: ImageJob) {
  const fromOutput = job.output_path?.match(/(?:^|[/\\])((?:CHAR|PROP|LOC|STORYBOARD)_[A-Z0-9_]+?)(?:_[a-f0-9-]{36})?\.[a-z]+$/i)?.[1];
  const prefix = { MASTER_CHARACTER: 'CHAR', MASTER_PROPERTY: 'PROP', MASTER_LOCATION: 'LOC', STORYBOARD: 'STORYBOARD' }[job.asset_type];
  const fromPrompt = prefix && job.full_prompt?.match(new RegExp(`@(${prefix}_[A-Z0-9_]+)`))?.[1];
  return fromOutput || fromPrompt || job.asset_id;
}

export function pendingRows(run: RunRow | null) {
  if (!run) return [];
  const imageActions = new Map(run.actions
    .filter(action => action.kind === 'master_image' || action.kind === 'storyboard_image')
    .map(action => [action.target_id, action]));
  const masters = [
    ...(run.characters ?? []).map(asset => ({ ...asset, title: masterAssetName('CHAR', asset.name, asset.image_prompt) })),
    ...(run.properties ?? []).map(asset => ({ ...asset, title: masterAssetName('PROP', asset.name, asset.image_prompt) })),
    ...(run.locations ?? []).map(asset => ({ ...asset, title: masterAssetName('LOC', asset.name, asset.image_prompt) })),
  ];
  const shots = run.episodes.flatMap(episode => episode.shots.map(shot => ({
    ...shot,
    title: storyboardAssetName(episode.number, shot.number, shot.image_prompt),
  })));

  return [...masters, ...shots].flatMap(asset => {
    if (asset.image_path) return [];
    const action = imageActions.get(asset.id);
    const status = action?.status ?? 'pending';
    if (!['pending', 'allowed', 'queued', 'running'].includes(status)) return [];
    return [{
      id: `pending-${asset.id}`,
      assetId: asset.id,
      title: asset.title,
      status: status === 'queued' ? 'QUEUED' : status === 'running' ? 'CONFIGURING' : 'PENDING',
      progress: action?.generation_progress ?? 0,
    }];
  });
}

export function PendingJobBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span
      aria-label={`${count} item belum dibuat`}
      className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center gap-0.5 rounded-full bg-red-600 px-1.5 text-[11px] leading-none font-semibold text-white tabular-nums"
    >
      <span aria-hidden="true">!</span>
      {count}
    </span>
  );
}

export function FlowJobsSidebar({ runId, pending, onClose }: {
  runId: string | null;
  pending: ReturnType<typeof pendingRows>;
  onClose: () => void;
}) {
  const [jobs, setJobs] = useState<ImageJob[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    const poll = async () => {
      const rows = await api<ImageJob[]>('/image-jobs', { signal: controller.signal }).catch(() => null);
      if (stopped) return;
      if (rows) setJobs(rows);
      setUnavailable(!rows);
      timer = setTimeout(poll, rows ? 750 : 2500);
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const recorded = new Set(jobs?.filter(job => job.project_id === runId).map(job => job.asset_id));
  const pendingAssets = new Set(pending.filter(row => row.status === 'PENDING').map(row => row.assetId));
  const rows = [
    ...pending.filter(row => row.status === 'PENDING' || !recorded.has(row.assetId)),
    ...(jobs ?? []).filter(job => job.project_id !== runId || !pendingAssets.has(job.asset_id)).map(job => ({
      id: job.job_id,
      title: jobTitle(job),
      status: job.job_status,
      progress: job.generation_progress,
    })),
  ];

  return (
    <aside
      id="flow-jobs-sidebar"
      aria-labelledby="flow-jobs-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
      className="absolute inset-x-auto top-14 right-0 bottom-0 z-30 flex w-80 max-w-full flex-col border-l border-[#E5E7EB] bg-white shadow-xl"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-[#ECECEC] px-4 py-3">
        <h2 id="flow-jobs-title" className="text-sm font-semibold text-[#171717]">Vidoo Job</h2>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          aria-label="Tutup panel Vidoo Job"
          className="rounded-[5px] p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#171717]"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {unavailable && <p role="status" className="px-4 pt-4 text-xs text-[#92400E]">Daftar job belum bisa diperbarui.</p>}
      {!unavailable && jobs === null && <p role="status" className="p-4 text-xs text-[#6B7280]">Memuat job…</p>}
      {!unavailable && jobs !== null && rows.length === 0 && <p className="p-4 text-xs text-[#6B7280]">Belum ada job gambar.</p>}
      <ul aria-label="Daftar job" className="min-h-0 flex-1 divide-y divide-[#ECECEC] overflow-y-auto">
        {rows.map(({ id, title, status, progress }) => {
          const done = status === 'COMPLETED';
          const failed = ['FAILED', 'TIMEOUT', 'OUTPUT_VALIDATION_FAILED'].includes(status);
          const percent = done ? 100 : Math.min(100, Math.max(0, Math.round(Number(progress) || 0)));
          return (
            <li key={id} className="space-y-2 px-4 py-3">
              <div className="flex items-start justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[#171717]">
                  <ImageIcon size={14} aria-hidden="true" className="shrink-0 text-[#6B7280]" />
                  <span title={title} className="truncate">{title}</span>
                </span>
                <span className={`shrink-0 ${failed ? 'text-red-700' : done ? 'text-emerald-700' : 'text-[#6B7280]'}`}>
                  {statusLabels[status] ?? status}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div
                  role="progressbar"
                  aria-label={`Progres ${title}`}
                  aria-valuenow={percent}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-[#E5E7EB]"
                >
                  <div className={`h-full transition-[width] duration-500 motion-reduce:transition-none ${failed ? 'bg-red-600' : done ? 'bg-emerald-600' : 'bg-[#171717]'}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <span aria-hidden="true" className="w-9 text-right text-[11px] tabular-nums text-[#4B5563]">{percent}%</span>
              </div>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
