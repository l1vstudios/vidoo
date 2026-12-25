import React, { useState } from 'react';
import { Copy, Check, X, LoaderCircle, Download, Eye, Square } from 'lucide-react';
import { api, imageUrl, RunRow, ActionRow } from '../lib/api';

interface Props {
  run: RunRow;
  onRefresh: () => void;
}

export const RunResult: React.FC<Props> = ({ run, onRefresh }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [modalPrompt, setModalPrompt] = useState<{ title: string; text: string } | null>(null);
  const [stopping, setStopping] = useState(false);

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
      const folderName = window.prompt('Masukkan nama folder di Downloads:', defaultFolder) || defaultFolder;
      const res = await apiBridge.downloadImage(url, folderName, defaultFilename);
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

  function controls(
    action: ActionRow | undefined,
    prompt: string,
    label: string,
    episodeNumber?: number,
  ) {
    if (!action) return null;
    return (
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[10px] text-[#6B7280]">
          {label}: {action.status === 'running' ? 'proses' : action.status}
        </span>
        {(action.status === 'pending' || action.status === 'failed') && (
          <>
            <button
              onClick={() => decision(action, 'allow')}
              disabled={busy === action.id}
              className="px-2 py-1 rounded-md bg-[#171717] text-white text-[10px] flex items-center gap-1"
            >
              <Check size={11} />
              Allow
            </button>
            <button
              onClick={() => decision(action, 'deny')}
              disabled={busy === action.id}
              className="px-2 py-1 rounded-md border border-[#E5E7EB] text-[10px] flex items-center gap-1"
            >
              <X size={11} />
              Deny
            </button>
          </>
        )}
        {action.status === 'running' && (
          <LoaderCircle size={13} className="animate-spin" />
        )}
        {(action.status === 'done' || action.status === 'allowed') && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => copyPrompt(prompt, action.id)}
              className="px-2 py-1 rounded-md border border-[#E5E7EB] text-[10px] flex items-center gap-1"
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
            {action.kind === 'master_image' && run.characters.find(c => c.id === action.target_id)?.image_path && (() => {
              const char = run.characters.find(c => c.id === action.target_id)!;
              const imgUrl = imageUrl(char.image_path!);
              const defaultName = `CHAR_${char.name.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_01.png`;
              return (
                <button
                  onClick={() => handleDownloadImage(imgUrl, 'VidooMasterKarakter', defaultName)}
                  className="px-2 py-1 rounded-md bg-[#171717] text-white text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  <Download size={11} />
                  Unduh Gambar
                </button>
              );
            })()}
            {action.kind === 'storyboard_image' && (() => {
              const shotObj = run.episodes.flatMap(e => e.shots).find(s => s.id === action.target_id);
              if (!shotObj || !shotObj.image_path) return null;
              return null; // Download button moved below image in left column
            })()}
          </div>
        )}
        {action.status === 'failed' && (
          <div className="flex items-center gap-1.5 flex-wrap w-full mt-1">
            <span className="text-[10px] text-red-600 block w-full">
              {action.error_message || 'Gagal generate.'}
            </span>
            <button
              onClick={() => copyPrompt(prompt, action.id)}
              className="px-2 py-1 rounded-md border border-[#E5E7EB] text-[10px] flex items-center gap-1 bg-white"
            >
              <Copy size={11} />
              {copied === action.id ? 'Copied' : 'Copy prompt manual'}
            </button>
            <button
              onClick={() => setModalPrompt({ title: `${label} (Manual Prompt)`, text: prompt })}
              className="px-2 py-1 rounded-md border border-[#E5E7EB] text-[10px] flex items-center gap-1 bg-white"
            >
              <Eye size={11} />
              Lihat prompt
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="w-full space-y-7 text-xs">
      <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#F3F4F6] px-4 py-3 text-sm text-[#171717] whitespace-pre-wrap">
        {run.brief}
      </div>
      <div className="space-y-5 text-[#171717]">
        <div className="flex items-center gap-2.5 text-base font-medium">
          <span className="w-7 h-7 rounded-lg bg-[#171717] text-white flex items-center justify-center font-bold text-sm">
            V
          </span>
          <span>Vidoo</span>
        </div>
        <p className="text-base md:text-lg leading-relaxed">
          {run.status === 'planning'
            ? 'Sedang menyusun master karakter, storyboard, dan prompt OmniFlash per detik.'
            : `Berikut storyboard ${run.episode_count} episode dengan master karakter dan prompt OmniFlash yang siap ditinjau.`}
        </p>
        <h2 className="text-xl md:text-2xl font-bold tracking-tight">
          🎬 STORYBOARD VIDEO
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
            Struktur Episode (60 detik per episode):
          </h3>
        )}
      </div>
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 space-y-3">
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
        {run.status === 'planning' && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#6B7280]">
              <LoaderCircle size={14} className="animate-spin" />
              Membuat master karakter dan 7 shot per episode.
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
        <div className="rounded-2xl border border-[#E5E7EB] overflow-hidden">
          <h3 className="font-semibold px-4 py-3 bg-[#F9F9F8]">
            Master Karakter
          </h3>
          <div className="divide-y divide-[#E5E7EB]">
            {run.characters.map((character) => (
              <div key={character.id} className="p-3 flex gap-3">
                {character.image_path && (
                  <img
                    src={imageUrl(character.image_path)}
                    alt={character.name}
                    className="w-16 h-20 object-cover rounded-lg"
                  />
                )}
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
      {run.episodes.map((episode) => (
        <div
          key={episode.id}
          className="rounded-2xl border border-[#E5E7EB] overflow-hidden"
        >
          <div className="px-4 py-3 bg-[#F9F9F8]">
            <h3 className="font-semibold">
              Episode {episode.number} · {episode.title} · 60 detik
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
                          <img
                            src={imageUrl(shot.image_path)}
                            alt={`Storyboard shot ${shot.number}`}
                            className="w-28 h-40 object-cover rounded-lg"
                          />
                          <div>
                            {(() => {
                              const sbAction = findAction(shot.id, 'storyboard_image');
                              if (!sbAction || sbAction.status !== 'done') return null;
                              return (
                                <button
                                  onClick={() => {
                                    const epNum = String(episode.number).padStart(2, '0');
                                    const shotNum = String(shot.number).padStart(2, '0');
                                    const defaultName = `STORYBOARD_EP${epNum}_C${shotNum}_01.png`;
                                    handleDownloadImage(imageUrl(shot.image_path!), `VidooStoryboard_Ep${episode.number}`, defaultName);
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
