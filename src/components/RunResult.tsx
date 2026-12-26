import React, { useEffect, useState } from 'react';
import { Copy, Check, X, LoaderCircle, Download, Eye, Square, Images } from 'lucide-react';
import { api, imageUrl, RunRow, ActionRow } from '../lib/api';
import { masterAssetName, storyboardAssetName, taskFolder } from '../lib/imageNaming';
import { VidooEyes } from './VidooEyes';

interface Props {
  run: RunRow;
  onRefresh: () => Promise<void>;
}

export const RunResult: React.FC<Props> = ({ run, onRefresh }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [sendingImages, setSendingImages] = useState<Set<string>>(() => new Set());
  const [copied, setCopied] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [modalPrompt, setModalPrompt] = useState<{ title: string; text: string } | null>(null);
  const [modalImage, setModalImage] = useState<{ title: string; url: string } | null>(null);
  const [stopping, setStopping] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [dispatchingImages, setDispatchingImages] = useState(false);

  useEffect(() => {
    if (!modalImage) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModalImage(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [modalImage]);

  async function dispatchImages() {
    setDispatchingImages(true);
    setMessage('');
    try {
      await api(`/runs/${run.id}/images/dispatch`,{method:'POST'});
      setMessage('Job gambar dikirim bertahap ke Flow Agent. Master diproses sebelum storyboard.');
      onRefresh();
    } catch(e) {setMessage(e instanceof Error?e.message:'Gagal mengirim job gambar.');}
    finally {setDispatchingImages(false);}
  }

  async function dispatchImage(action:ActionRow) {
    setSendingImages(previous => new Set(previous).add(action.id));
    setMessage('');
    try {
      await api(`/actions/${action.id}/dispatch-image`,{method:'POST'});
      await onRefresh();
    } catch(e) {setMessage(e instanceof Error?e.message:'Gagal mengirim job gambar.');}
    finally {
      setSendingImages(previous => {
        const remaining = new Set(previous);
        remaining.delete(action.id);
        return remaining;
      });
    }
  }

  async function handleResume() {
    setResuming(true);
    setMessage('');
    try {
      await api(`/runs/${run.id}/resume`, {method:'POST'});
      onRefresh();
    } catch(e) {
      setMessage(e instanceof Error?e.message:'Gagal melanjutkan proyek.');
    } finally {setResuming(false);}
  }

  async function handleStop() {
    setStopping(true);
    try {
      await api(`/runs/${run.id}/stop`, { method: 'POST' });
      onRefresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Gagal menghentikan proses.');
    } finally {
      setStopping(false);
    }
  }
  const visualPoints =
    run.visual_bible
      ?.split(/[.;]\s+/)
      .map((point) => point.trim())
      .filter(Boolean) || [];
  const findAction = (target: string, kind: string) =>
    run.actions.find(
      (action) => action.target_id === target && action.kind === kind,
    );

  async function decision(action: ActionRow, value: 'allow' | 'deny') {
    setBusy(action.id);
    setMessage('');
    try {
      await api(`/actions/${action.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision: value }),
      });
      onRefresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Aksi gagal.');
    } finally {
      setBusy(null);
    }
  }

  async function copyPrompt(value: string, id: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setMessage('Clipboard tidak tersedia.');
    }
  }

  async function handleDownloadImage(url: string, defaultFolder: string, defaultFilename: string) {
    const apiBridge = (window as any).electronAPI;
    if (apiBridge && apiBridge.downloadImage) {
      const res = await apiBridge.downloadImage(url, defaultFolder, defaultFilename);
      if (res.ok) {
        setMessage(`Berhasil disimpan ke: ${res.filePath}`);
        setTimeout(() => setMessage(''), 3000);
      } else if (!res.canceled) {
        setMessage(`Gagal menyimpan: ${res.error}`);
      }
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = defaultFilename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }

  function imageThumbnail(path: string, title: string, size: string) {
    const url = imageUrl(path);
    return (
      <button
        type="button"
        onClick={() => setModalImage({ title, url })}
        aria-label={`Lihat gambar ${title}`}
        className="shrink-0 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]"
      >
        <img src={url} alt={title} className={`${size} object-cover`} />
      </button>
    );
  }

  function controls(
    action: ActionRow | undefined,
    prompt: string,
    label: string,
    episodeNumber?: number,
  ) {
    if (!action) return null;
    const waiting = sendingImages.has(action.id) || action.status === 'queued';
    return (
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[10px] text-[#6B7280]">
          {label}: {action.status === 'running'
            ? `proses${action.generation_progress === undefined ? '' : ` · ${action.generation_progress}%`}`
            : waiting ? 'antre' : action.status}
        </span>
        {action.status === 'running' && (
          <LoaderCircle size={13} className="animate-spin" />
        )}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => copyPrompt(prompt, action.id)}
            className="px-2 py-1 rounded-md border border-[#E5E7EB] text-[10px] flex items-center gap-1 bg-white hover:bg-[#F9F9F8]"
          >
            <Copy size={11} />
            {copied === action.id ? 'Copied' : 'Copy prompt'}
          </button>
          <button
            onClick={() => setModalPrompt({ title: `${label} (${action.status})`, text: prompt })}
            className="px-2 py-1 rounded-md border border-[#E5E7EB] text-[10px] flex items-center gap-1 bg-white hover:bg-[#F9F9F8]"
          >
            <Eye size={11} />
            Lihat prompt
          </button>
          {['master_image','storyboard_image'].includes(action.kind)&&(waiting || ['allowed','failed','done'].includes(action.status))&&
            <button onClick={()=>dispatchImage(action)} disabled={waiting || busy===action.id}
              className="px-2 py-1 rounded-md bg-[#171717] text-white text-[10px] disabled:opacity-50">
              {waiting?'Menunggu Job Selesai':action.status==='failed'?'Coba lagi via Flow Agent':action.status==='done'?'Generate Ulang':'Kirim ke Flow Agent'}
            </button>}
          {action.kind === 'master_image' && (() => {
            const targetChar = run.characters?.find(c => c.id === action.target_id);
            const targetProp = run.properties?.find(p => p.id === action.target_id);
            const targetLoc = run.locations?.find(l => l.id === action.target_id);
            const item = targetChar || targetProp || targetLoc;
            if (!item || !item.image_path) return null;
            const imgUrl = imageUrl(item.image_path);
            const prefix = targetChar ? 'CHAR' : targetProp ? 'PROP' : 'LOC';
            const defaultName = `${masterAssetName(prefix, item.name, item.image_prompt)}.png`;
            const folder = taskFolder(run.taskTitle);
            return (
              <button
                onClick={() => handleDownloadImage(imgUrl, folder, defaultName)}
                className="px-2 py-1 rounded-md bg-[#171717] text-white text-[10px] flex items-center gap-1 cursor-pointer"
              >
                <Download size={11} />
                Unduh Gambar
              </button>
            );
          })()}
        </div>
        {action.status === 'failed' && action.error_message && (
          <span className="text-[10px] text-red-600 block w-full">
            {action.error_message}
          </span>
        )}
      </div>
    );
  }

  return (
    <section className="w-full space-y-7 text-xs">
      <div className="ml-auto max-w-[85%] rounded-[5px] bg-[#F3F4F6] px-4 py-3 text-sm text-[#171717] whitespace-pre-wrap">
        {run.brief}
      </div>
      <div className="space-y-5 text-[#171717]">
        <div className="flex items-center gap-2.5 text-base font-medium">
          <VidooEyes compact />
          <span>Vidoo</span>
        </div>
        <p className="text-base md:text-lg leading-relaxed">
          {run.status === 'planning'
            ? 'Sedang menyusun master karakter, storyboard, dan prompt OmniFlash per detik.'
            : `Berikut storyboard ${run.episode_count} episode dengan master karakter dan prompt OmniFlash yang siap ditinjau.`}
        </p>
        <h2 className="text-xl md:text-2xl font-bold tracking-tight">
          STORYBOARD VIDEO
        </h2>
        {run.episodes[0] && (
          <div className="space-y-3 text-base leading-relaxed">
            <p>
              <strong>Judul:</strong> <em>{run.episodes[0].title}</em>
            </p>
            <p>
              <strong>Logline:</strong> {run.episodes[0].summary}
            </p>
          </div>
        )}
        {visualPoints.length > 0 && (
          <div className="text-base leading-relaxed">
            <h3 className="font-bold mb-2">Visual & Sinematografi:</h3>
            <ul className="list-disc pl-6 space-y-1">
              {visualPoints.map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          </div>
        )}
        {run.episodes.length > 0 && (
          <h3 className="text-lg font-bold pt-2">
            Struktur Episode (56 detik per episode):
          </h3>
        )}
      </div>
      <div className="rounded-[5px] border border-[#E5E7EB] bg-white p-4 space-y-3">
        <div className="flex justify-between gap-3">
          <h2 className="font-semibold">
            SuperDirector · {run.episode_count} episode
            {run.episode_count > 1 ? 's' : ''}
          </h2>
          <span className="text-[#6B7280]">
            {run.status === 'planning' ? 'Menyusun storyboard…' : run.status}
          </span>
        </div>
        <p className="text-[11px] text-[#6B7280]">
          Lensa: {run.style.split(',').join(' · ')}
        </p>
        {run.recovery && <div className="rounded-[5px] bg-[#F3F4F6] p-3 text-xs space-y-1" aria-live="polite">
          <div>Episode {run.recovery.episode_number}, shot {run.recovery.shot_number} · {run.recovery.stage}</div>
          <div>{run.episodes.reduce((total,episode)=>total+episode.shots.length,0)} shot tervalidasi · percobaan {run.recovery.attempt}</div>
          {run.recovery.stage==='Waiting for Provider' && <div>Percobaan ulang provider: {run.recovery.provider_retries}/2</div>}
          <div>Checkpoint tersimpan: {run.recovery.checkpointCount}</div>
          {run.recovery.strategy && <div>Strategi: {run.recovery.strategy}</div>}
          {run.recovery.root_cause && <div>Penyebab: {run.recovery.root_cause}</div>}
          {run.recovery.resolvedErrors.length>0 && <div>Kesalahan teratasi: {run.recovery.resolvedErrors.join(', ')}</div>}
          {run.recovery.remainingErrors.length>0 && <div>Masih perlu diperbaiki: {run.recovery.remainingErrors.join(', ')}</div>}
        </div>}
        {run.resumeAvailable && <button onClick={handleResume} disabled={resuming}
          className="px-3 py-1 rounded-lg bg-[#171717] text-white disabled:opacity-50">
          {resuming?'Melanjutkan…':'Resume / Auto Repair'}
        </button>}
        <div className="text-[11px] text-[#6B7280]">
          Provider gambar tersimpan: {run.imageEngine==='hermes'?'Hermes':'Flow Agent / Google Flow'} ·
          Otomatis: {run.autoImages?'aktif':'nonaktif'} · Job CDP: {run.imageJobCount||0}
        </div>
        {run.actions.some(action=>['master_image','storyboard_image'].includes(action.kind)&&action.status==='allowed')&&
          <button onClick={dispatchImages} disabled={dispatchingImages}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3 py-1 text-white hover:bg-[#303030] disabled:opacity-50">
            <Images size={14} aria-hidden="true" />
            {dispatchingImages ? 'Mengirim…' : 'Buat Semua Master'}
          </button>}
        {run.status === 'planning' && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#6B7280]">
              {run.recovery?.stage === 'Waiting for Provider'
                ? 'Menunggu provider storyboard.'
                : `Menyusun storyboard: ${run.episodes.reduce((total, episode) => total + episode.shots.length, 0)}/${run.episode_count * 7} shot tervalidasi.`}
            </div>
            <button
              onClick={handleStop}
              disabled={stopping}
              className="px-3 py-1 rounded-lg bg-red-600 text-white text-xs flex items-center gap-1.5 hover:bg-red-700 transition-colors"
            >
              <Square size={13} fill="currentColor" />
              {stopping ? 'Menghentikan...' : 'Stop Generate'}
            </button>
          </div>
        )}
        {run.error_message && (
          <p className="text-red-600">{run.error_message}</p>
        )}
        {message && <p className="text-red-600">{message}</p>}
      </div>
      {run.characters.length > 0 && (
        <div className="rounded-[5px] border border-[#E5E7EB] overflow-hidden">
          <h3 className="font-semibold px-4 py-3 bg-[#F9F9F8]">
            Master Karakter
          </h3>
          <div className="divide-y divide-[#E5E7EB]">
            {run.characters.map((character) => (
              <div key={character.id} className="p-3 flex gap-3">
                {character.image_path && imageThumbnail(character.image_path, character.name, 'w-16 h-20')}
                <div className="min-w-0 flex-1 space-y-1">
                  <strong>{character.name}</strong>
                  <p className="text-[#4B5563]">{character.description}</p>
                  {controls(
                    findAction(character.id, 'master_image'),
                    character.image_prompt,
                    'Gambar master',
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {run.properties && run.properties.length > 0 && (
        <div className="rounded-[5px] border border-[#E5E7EB] overflow-hidden">
          <h3 className="font-semibold px-4 py-3 bg-[#F9F9F8]">
            Master Properti
          </h3>
          <div className="divide-y divide-[#E5E7EB]">
            {run.properties.map((prop) => (
              <div key={prop.id} className="p-3 flex gap-3">
                {prop.image_path && imageThumbnail(prop.image_path, prop.name, 'w-16 h-20')}
                <div className="min-w-0 flex-1 space-y-1">
                  <strong>{prop.name}</strong>
                  <p className="text-[#4B5563]">{prop.description}</p>
                  {controls(
                    findAction(prop.id, 'master_image'),
                    prop.image_prompt,
                    'Gambar master',
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {run.locations && run.locations.length > 0 && (
        <div className="rounded-[5px] border border-[#E5E7EB] overflow-hidden">
          <h3 className="font-semibold px-4 py-3 bg-[#F9F9F8]">
            Master Lokasi
          </h3>
          <div className="divide-y divide-[#E5E7EB]">
            {run.locations.map((loc) => (
              <div key={loc.id} className="p-3 flex gap-3">
                {loc.image_path && imageThumbnail(loc.image_path, loc.name, 'w-16 h-20')}
                <div className="min-w-0 flex-1 space-y-1">
                  <strong>{loc.name}</strong>
                  <p className="text-[#4B5563]">{loc.description}</p>
                  {controls(
                    findAction(loc.id, 'master_image'),
                    loc.image_prompt,
                    'Gambar master',
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {run.episodes.map((episode) => (
        <div
          key={episode.id}
          className="rounded-[5px] border border-[#E5E7EB] overflow-hidden"
        >
          <div className="px-4 py-3 bg-[#F9F9F8]">
            <h3 className="font-semibold">
              Episode {episode.number} · {episode.title} · {episode.shots.reduce((total,shot)=>total+shot.duration_seconds,0)} detik tervalidasi
            </h3>
            <p className="text-[#6B7280] mt-1">{episode.summary}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[680px]">
              <thead className="bg-white text-[#6B7280]">
                <tr>
                  <th className="p-3 w-16">Shot</th>
                  <th className="p-3 w-20">Detik</th>
                  <th className="p-3">Storyboard / Aksi / Dialog</th>
                  <th className="p-3 w-40">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {episode.shots.map((shot) => (
                  <tr key={shot.id} className="align-top">
                    <td className="p-3 font-semibold">{shot.number}</td>
                    <td className="p-3 whitespace-nowrap">
                      {shot.start_second}–{shot.end_second}s<br />
                      <span className="text-[#9CA3AF]">
                        {shot.duration_seconds}s
                      </span>
                    </td>
                    <td className="p-3 space-y-1.5">
                      <p>
                        <strong>Perubahan:</strong> {shot.story_change}
                      </p>
                      <p>
                        <strong>Frame:</strong> {shot.storyboard}
                      </p>
                      <p>
                        <strong>Aksi:</strong> {shot.action_text}
                      </p>
                      <p>
                        <strong>Dialog:</strong> {shot.dialogue_text || '—'}
                      </p>
                      <p>
                        <strong>Kamera:</strong> {shot.camera_text}
                      </p>
                      <details className="text-[#4B5563]">
                        <summary className="cursor-pointer">
                          Mapping per detik
                        </summary>
                        <ol className="mt-1 space-y-1">
                          {shot.beats.map((beat) => (
                            <li key={beat.second}>
                              {shot.start_second + beat.second}–
                              {shot.start_second + beat.second + 1}s ·{' '}
                              {beat.action}
                              {beat.dialogue
                                ? ` · ${beat.speaker}: “${beat.dialogue}”`
                                : ''}
                            </li>
                          ))}
                        </ol>
                      </details>
                      {shot.image_path && (
                        <div className="space-y-2">
                          {imageThumbnail(shot.image_path, `Storyboard episode ${episode.number}, shot ${shot.number}`, 'w-28 h-40')}
                          <div>
                            {(() => {
                              const sbAction = findAction(shot.id, 'storyboard_image');
                              if (!sbAction || sbAction.status !== 'done') return null;
                              return (
                                <button
                                  onClick={() => {
                                    const defaultName = `${storyboardAssetName(episode.number, shot.number, shot.image_prompt)}.png`;
                                    handleDownloadImage(imageUrl(shot.image_path!), taskFolder(run.taskTitle), defaultName);
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#171717] text-white text-[10px] cursor-pointer"
                                >
                                  <Download size={11} />
                                  Unduh Gambar
                                </button>
                              );
                            })()}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="p-3 space-y-3">
                      {controls(
                        findAction(shot.id, 'storyboard_image'),
                        shot.image_prompt,
                        'Gambar storyboard',
                      )}
                      {controls(
                        findAction(shot.id, 'video_manual'),
                        shot.video_prompt,
                        'OmniFlash manual',
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      {modalImage && (
        <div
          role="presentation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setModalImage(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={modalImage.title}
            className="relative flex max-h-full max-w-full flex-col items-center"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              autoFocus
              onClick={() => setModalImage(null)}
              aria-label="Tutup gambar"
              className="absolute right-2 top-2 bg-black/70 p-2 text-white hover:bg-black focus-visible:outline-2 focus-visible:outline-white"
            >
              <X size={20} />
            </button>
            <img
              src={modalImage.url}
              alt={modalImage.title}
              className="max-h-[90vh] max-w-[95vw] object-contain"
            />
          </div>
        </div>
      )}
      {modalPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl border border-[#E5E7EB]">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">{modalPrompt.title}</h3>
              <button
                onClick={() => setModalPrompt(null)}
                className="p-1 rounded-md text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X size={16} />
              </button>
            </div>
            <pre className="p-3 bg-[#F9F9F8] rounded-xl text-xs whitespace-pre-wrap break-words max-h-96 overflow-auto border border-[#E5E7EB] select-text">
              {modalPrompt.text}
            </pre>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(modalPrompt.text);
                  setMessage('Prompt disalin ke clipboard.');
                  setTimeout(() => setMessage(''), 1500);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#171717] text-white text-xs flex items-center gap-1.5"
              >
                <Copy size={13} />
                Salin Prompt
              </button>
              <button
                onClick={() => setModalPrompt(null)}
                className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
