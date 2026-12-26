import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, Camera, Clapperboard, Film, Funnel, GripVertical, Hash, Kanban, LayoutTemplate, Music2, Play, Plus, Search, SquarePlay, Trash2, X } from 'lucide-react';
import { deleteSchedulerVideo, loadSchedulerVideo, saveSchedulerVideo } from '../lib/schedulerVideoStorage';

const platforms = {
  youtube: { label: 'YouTube', icon: SquarePlay, color: 'text-red-700 bg-red-50' },
  instagram: { label: 'Instagram', icon: Camera, color: 'text-fuchsia-700 bg-fuchsia-50' },
  tiktok: { label: 'TikTok', icon: Music2, color: 'text-[#25252A] bg-[#F0F0F2]' },
  facebook: { label: 'Facebook', icon: Film, color: 'text-blue-700 bg-blue-50' },
};
type Platform = keyof typeof platforms;

const platformTags: Record<Platform, string> = {
  youtube: '#YouTubeShorts',
  instagram: '#InstagramReels',
  tiktok: '#TikTokIndonesia',
  facebook: '#FacebookReels',
};

function suggestedTags(title: string, selectedPlatforms: Platform[]) {
  const stopWords = new Set(['yang', 'dan', 'dari', 'untuk', 'dengan', 'tentang', 'pada', 'dalam', 'buat']);
  const words = (title.toLowerCase().match(/\p{L}[\p{L}\p{N}]*/gu) ?? [])
    .filter(word => word.length > 2 && !stopWords.has(word))
    .slice(0, 3)
    .map(word => word[0].toUpperCase() + word.slice(1));
  return [...new Set([
    ...(words.length ? [`#${words.join('')}`, ...words.slice(0, 2).map(word => `#${word}`)] : []),
    ...selectedPlatforms.map(platform => platformTags[platform]),
  ])];
}

const frames = [
  { id: 'cinema', name: 'Cinema Vertikal', ratio: '9:16', shape: 'w-11 aspect-[9/16]', preview: 'bg-gradient-to-br from-[#3E3024] via-[#645038] to-[#1A1613]', detail: 'Judul dan subtitle di bawah' },
  { id: 'reels', name: 'Reels dengan Hook', ratio: '9:16', shape: 'w-11 aspect-[9/16]', preview: 'bg-gradient-to-br from-[#372E55] via-[#685C99] to-[#211D30]', detail: 'Hook di atas dan subtitle di tengah' },
  { id: 'square', name: 'Square Feed', ratio: '1:1', shape: 'w-16 aspect-square', preview: 'bg-gradient-to-br from-[#234842] via-[#47716A] to-[#16312D]', detail: 'Judul di tengah' },
  { id: 'wide', name: 'YouTube Widescreen', ratio: '16:9', shape: 'w-24 aspect-video', preview: 'bg-gradient-to-br from-[#303A4D] via-[#566F9B] to-[#232B3A]', detail: 'Judul di sudut kiri bawah' },
] as const;
type Frame = (typeof frames)[number]['id'];

const lanes = [
  { id: 'draft', label: 'Draf', surface: 'border-[#E9DECA] bg-[#F8F3E9]', header: 'bg-[#8B632D] text-white', action: 'text-[#785427] hover:bg-[#EEE2CD]' },
  { id: 'ready', label: 'Siap Dijadwalkan', surface: 'border-[#D9DAF3] bg-[#F0F0FB]', header: 'bg-[#5152A6] text-white', action: 'text-[#424585] hover:bg-[#E3E3F8]' },
  { id: 'scheduled', label: 'Terjadwal', surface: 'border-[#E9D9E9] bg-[#F8EFF7]', header: 'bg-[#864977] text-white', action: 'text-[#753C68] hover:bg-[#F1E0EF]' },
  { id: 'published', label: 'Terbit', surface: 'border-[#D1E5DE] bg-[#EAF4F0]', header: 'bg-[#2D7564] text-white', action: 'text-[#246352] hover:bg-[#DDECE6]' },
] as const;
type Status = (typeof lanes)[number]['id'];

interface Post {
  id: string;
  title: string;
  caption: string;
  platforms: Platform[];
  frame: Frame;
  status: Status;
  schedule: string;
  videoName: string;
  thumbnail?: { name: string; src: string };
  autoPost?: boolean;
}

const storageKey = 'vidoo.scheduler.preview';
const emptyPost = { title: '', caption: '', platforms: [] as Platform[], frame: 'cinema', status: 'draft', schedule: '', videoName: '', autoPost: true } satisfies Omit<Post, 'id'>;
const fieldClass = 'mt-1.5 w-full rounded-[5px] border border-[#DFE0E5] bg-white px-3 py-2 text-sm text-[#171717] focus-visible:outline-2 focus-visible:outline-[#8D7249]';
const secondaryButton = 'inline-flex items-center justify-center gap-2 rounded-[5px] border border-[#DFE0E5] bg-white px-3 py-2 text-xs font-semibold text-[#3D4149] hover:bg-[#F5F5F6]';
const primaryButton = 'inline-flex items-center justify-center gap-2 rounded-[5px] bg-[#171717] px-3 py-2 text-xs font-semibold text-white hover:bg-[#363636] disabled:opacity-50';

async function prepareThumbnail(file: File): Promise<NonNullable<Post['thumbnail']>> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Pilih gambar JPG, PNG, atau WebP.');
  }
  if (file.size > 10 * 1024 * 1024) throw new Error('Ukuran thumbnail maksimal 10 MB.');

  const image = await createImageBitmap(file).catch(() => {
    throw new Error('Gambar thumbnail tidak bisa dibaca.');
  });
  try {
    const scale = Math.min(1, 640 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Thumbnail tidak bisa diproses.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { name: file.name, src: canvas.toDataURL('image/jpeg', 0.78) };
  } finally {
    image.close();
  }
}

function initialPosts(): Post[] {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed as Post[];
    }
  } catch {
    // The board remains usable if browser storage is unavailable.
  }
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(19, 30, 0, 0);
  const demoSchedule = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return [
    { ...emptyPost, id: 'demo-1', title: 'Rahasia di Balik Pintu', platforms: ['instagram', 'tiktok'] },
    { ...emptyPost, id: 'demo-2', title: 'Cuplikan Episode 01', frame: 'reels', status: 'ready', platforms: ['youtube', 'tiktok'] },
    { ...emptyPost, id: 'demo-3', title: 'Kenalan dengan Para Karakter', frame: 'square', status: 'ready', platforms: ['facebook', 'instagram'] },
    { ...emptyPost, id: 'demo-4', title: 'Trailer Microdrama', frame: 'wide', status: 'published', platforms: ['youtube', 'facebook'] },
    { ...emptyPost, id: 'demo-5', title: 'Episode 01 · Bagian 1', status: 'scheduled', schedule: demoSchedule, platforms: ['youtube', 'instagram', 'tiktok'] },
  ];
}

function FramePreview({ frame }: { frame: (typeof frames)[number] }) {
  return (
    <div aria-hidden="true" className="flex h-28 items-center justify-center overflow-hidden bg-[#EEECE8]">
      <div className={`relative flex items-center justify-center overflow-hidden rounded-[3px] border border-white/50 text-white/60 shadow-md ${frame.shape} ${frame.preview}`}>
        <Clapperboard size={15} strokeWidth={1.4} />
        <span className={`absolute h-1 w-1/2 rounded-full bg-white/80 ${frame.id === 'reels' ? 'top-2' : frame.id === 'square' ? 'bottom-4' : 'bottom-2 left-1.5'}`} />
        {frame.id === 'cinema' && <span className="absolute right-2 bottom-1 left-2 h-px bg-white/70" />}
      </div>
    </div>
  );
}

function VideoPreview({ post, onClose, onReplace }: { post: Post; onClose: () => void; onReplace: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [videoUrl, setVideoUrl] = useState<string>();
  const [error, setError] = useState('');

  useEffect(() => {
    dialog.current?.showModal();
    let active = true;
    let url: string | undefined;
    void loadSchedulerVideo(post.id).then(file => {
      if (!active) return;
      if (!file) {
        setError('File video belum tersimpan. Pilih ulang video di form edit.');
        return;
      }
      url = URL.createObjectURL(file);
      setVideoUrl(url);
    }).catch(() => {
      if (active) setError('File video tidak bisa dibuka dari penyimpanan lokal.');
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [post.id]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="scheduler-video-title"
      className="m-auto max-h-[92vh] w-[min(48rem,calc(100%-2rem))] overflow-y-auto rounded-[5px] bg-[#171717] p-0 text-white shadow-xl backdrop:bg-black/65"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <h2 id="scheduler-video-title" className="truncate text-sm font-semibold">{post.title}</h2>
        <button type="button" autoFocus aria-label="Tutup pemutar video" onClick={() => dialog.current?.close()} className="rounded-[5px] p-1 hover:bg-white/15">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {error ? (
        <div className="space-y-3 p-4 pt-1">
          <p role="status" className="text-sm">{error}</p>
          <button type="button" onClick={onReplace} className={secondaryButton}>Pilih ulang video</button>
        </div>
      ) : videoUrl ? (
        <video src={videoUrl} poster={post.thumbnail?.src} controls autoPlay playsInline
          aria-label={`Video ${post.title}`}
          onError={() => setError('Video tidak bisa diputar. Coba pilih file MP4 atau WebM yang kompatibel.')}
          className="block max-h-[78vh] min-h-28 w-full bg-black object-contain"
        />
      ) : (
        <p role="status" className="p-4 text-sm">Memuat video…</p>
      )}
    </dialog>
  );
}

function PostForm({ initial, onSave, onClose, onDelete }: {
  initial: Post;
  onSave: (post: Post) => void;
  onClose: () => void;
  onDelete?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [post, setPost] = useState(initial);
  const [videoFile, setVideoFile] = useState<File>();
  const [savingVideo, setSavingVideo] = useState(false);
  const [videoError, setVideoError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [thumbnailLoading, setThumbnailLoading] = useState(false);
  const [thumbnailError, setThumbnailError] = useState('');
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);
  const tags = showTagSuggestions ? suggestedTags(post.title, post.platforms) : [];
  const captionTags = new Set(post.caption.toLowerCase().match(/#[\p{L}\p{N}_]+/gu) ?? []);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmDelete || thumbnailLoading || savingVideo || !post.title.trim() || !post.platforms.length) return;
    if (videoFile) {
      setSavingVideo(true);
      setVideoError('');
      try {
        await saveSchedulerVideo(post.id, videoFile);
      } catch {
        setVideoError('Video gagal disimpan. Periksa ruang penyimpanan lalu coba lagi.');
        setSavingVideo(false);
        return;
      }
    }
    onSave({ ...post, title: post.title.trim(), caption: post.caption.trim() });
  }

  async function selectThumbnail(file: File) {
    setThumbnailLoading(true);
    setThumbnailError('');
    try {
      const thumbnail = await prepareThumbnail(file);
      setPost(previous => ({ ...previous, thumbnail }));
    } catch (error) {
      setThumbnailError(error instanceof Error ? error.message : 'Thumbnail gagal dibaca.');
    } finally {
      setThumbnailLoading(false);
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose} onCancel={event => { if (savingVideo) event.preventDefault(); }} aria-labelledby="scheduler-form-title" className="m-auto max-h-[90vh] w-[min(34rem,calc(100%-2rem))] overflow-y-auto rounded-[5px] border border-[#DFE0E5] bg-white p-0 text-[#171717] shadow-xl backdrop:bg-black/40">
      <form onSubmit={submit} className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="scheduler-form-title" className="text-base font-semibold">{initial.title ? 'Edit postingan' : 'Buat postingan'}</h2>
          <button type="button" disabled={savingVideo} aria-label="Tutup" onClick={() => dialog.current?.close()} className="rounded-[5px] p-1 text-[#60646E] hover:bg-[#F1F1F3]"><X size={18} /></button>
        </div>
        <label className="block text-xs font-semibold">Judul
          <input required autoFocus maxLength={120} value={post.title} onChange={event => setPost({ ...post, title: event.target.value })} className={fieldClass} />
        </label>
        <fieldset>
          <legend className="text-xs font-semibold">Platform</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {(Object.keys(platforms) as Platform[]).map(platform => {
              const { label, icon: Icon, color } = platforms[platform];
              const selected = post.platforms.includes(platform);
              return (
                <button key={platform} type="button" aria-pressed={selected}
                  onClick={() => setPost(previous => ({ ...previous, platforms: selected ? previous.platforms.filter(value => value !== platform) : [...previous.platforms, platform] }))}
                  className={`flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 text-xs font-medium ${selected ? `border-current ${color}` : 'border-[#DFE0E5] text-[#555B65] hover:bg-[#F6F6F7]'}`}>
                  <Icon size={14} aria-hidden="true" /> {label}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="scheduler-caption" className="text-xs font-semibold">Caption</label>
            <button
              type="button"
              aria-expanded={showTagSuggestions}
              aria-controls={showTagSuggestions ? 'scheduler-tag-suggestions' : undefined}
              onClick={() => setShowTagSuggestions(open => !open)}
              className={secondaryButton}
            >
              <Hash size={14} aria-hidden="true" /> Cari Tagar Viral
            </button>
          </div>
          <textarea id="scheduler-caption" rows={2} value={post.caption} onChange={event => setPost({ ...post, caption: event.target.value })} className={fieldClass} />
          {showTagSuggestions && (
            <div id="scheduler-tag-suggestions" className="mt-2 space-y-2 rounded-[5px] border border-[#DFE0E5] bg-[#F8F8F9] p-3">
              <p className="text-xs text-[#60646E]">
                {tags.length ? 'Saran berdasarkan judul dan platform. Data tren langsung belum tersedia.' : 'Isi judul atau pilih platform untuk melihat saran.'}
              </p>
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map(tag => (
                    <button
                      key={tag}
                      type="button"
                      disabled={captionTags.has(tag.toLowerCase())}
                      onClick={() => setPost(previous => ({ ...previous, caption: [previous.caption.trimEnd(), tag].filter(Boolean).join(' ') }))}
                      className={`${secondaryButton} disabled:opacity-50`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <label className="block text-xs font-semibold">Video
          <input type="file" accept="video/*" disabled={savingVideo} onChange={event => {
            const file = event.currentTarget.files?.[0];
            if (!file) return;
            setVideoFile(file);
            setVideoError('');
            setPost(previous => ({ ...previous, videoName: file.name }));
          }} className={fieldClass} />
          {post.videoName && <span className="mt-1 block truncate font-normal text-[#60646E]">{post.videoName}</span>}
        </label>
        {videoError && <p role="alert" className="text-xs text-red-700">{videoError}</p>}
        <div>
          <label htmlFor="scheduler-thumbnail" className="block text-xs font-semibold">Upload Thumbnail</label>
          <input
            id="scheduler-thumbnail"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={thumbnailLoading}
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void selectThumbnail(file);
            }}
            className={fieldClass}
          />
          {thumbnailLoading && <p role="status" className="mt-1 text-xs text-[#60646E]">Menyiapkan thumbnail…</p>}
          {thumbnailError && <p role="alert" className="mt-1 text-xs text-red-700">{thumbnailError}</p>}
          {post.thumbnail && (
            <div className="mt-2 flex items-center gap-3 rounded-[5px] border border-[#DFE0E5] p-2">
              <img src={post.thumbnail.src} alt="Pratinjau thumbnail" className="h-14 w-24 shrink-0 rounded-[5px] bg-[#F0F0F2] object-contain" />
              <span className="min-w-0 flex-1 truncate text-xs text-[#60646E]">{post.thumbnail.name}</span>
              <button
                type="button"
                disabled={thumbnailLoading}
                onClick={() => {
                  setThumbnailError('');
                  setPost(previous => ({ ...previous, thumbnail: undefined }));
                }}
                className={`${secondaryButton} shrink-0 disabled:opacity-50`}
              >
                Hapus thumbnail
              </button>
            </div>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold">Frame video
            <select value={post.frame} onChange={event => setPost({ ...post, frame: event.target.value as Frame })} className={fieldClass}>
              {frames.map(frame => <option key={frame.id} value={frame.id}>{frame.name} · {frame.ratio}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold">Status
            <select value={post.status} onChange={event => setPost({ ...post, status: event.target.value as Status })} className={fieldClass}>
              {lanes.map(lane => <option key={lane.id} value={lane.id}>{lane.label}</option>)}
            </select>
          </label>
        </div>
        <label className="block text-xs font-semibold">Jadwal lokal
          <input type="datetime-local" required={post.status === 'scheduled'} value={post.schedule} onChange={event => setPost({ ...post, schedule: event.target.value })} className={fieldClass} />
        </label>
        <label className="flex items-center gap-2 text-xs font-semibold">
          <input type="checkbox" checked={post.autoPost ?? true} onChange={event => setPost({ ...post, autoPost: event.target.checked })} className="accent-[#171717]" />
          Publikasikan otomatis sesuai jadwal
        </label>
        {confirmDelete ? (
          <div className="space-y-3 border-t border-[#ECECEE] pt-4">
            <p role="status" className="text-sm">Hapus postingan <strong>{initial.title}</strong> dari papan?</p>
            <div className="flex justify-end gap-2">
              <button type="button" autoFocus onClick={() => setConfirmDelete(false)} className={secondaryButton}>Batal hapus</button>
              <button type="button" onClick={onDelete} className="rounded-[5px] bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:bg-red-800">Ya, hapus</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#ECECEE] pt-4">
            {onDelete && (
              <button type="button" disabled={savingVideo} onClick={() => setConfirmDelete(true)} className="mr-auto inline-flex items-center gap-1.5 rounded-[5px] px-2 py-2 text-xs font-semibold text-red-700 hover:bg-red-50">
                <Trash2 size={14} aria-hidden="true" /> Hapus postingan
              </button>
            )}
            <button type="button" disabled={savingVideo} onClick={() => dialog.current?.close()} className={secondaryButton}>Batal</button>
            <button type="submit" disabled={savingVideo || thumbnailLoading || !post.title.trim() || !post.platforms.length} className={primaryButton}>
              {savingVideo ? 'Menyimpan video…' : 'Simpan postingan'}
            </button>
          </div>
        )}
      </form>
    </dialog>
  );
}

export function VidooScheduler() {
  const [posts, setPosts] = useState(initialPosts);
  const [storageError, setStorageError] = useState(false);
  const [editing, setEditing] = useState<Post | null>(null);
  const [playing, setPlaying] = useState<Post | null>(null);
  const [filter, setFilter] = useState<Platform | 'all'>('all');
  const [view, setView] = useState<'board' | 'frames'>('board');
  const [search, setSearch] = useState('');
  const [dropLane, setDropLane] = useState<Status | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(posts));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [posts]);

  const newPost = (frame: Frame = 'cinema', status: Status = 'draft') =>
    setEditing({ ...emptyPost, id: crypto.randomUUID(), frame, status, platforms: filter === 'all' ? [] : [filter] });
  const query = search.trim().toLowerCase();
  const visiblePosts = posts.filter(post =>
    (filter === 'all' || post.platforms.includes(filter)) &&
    (!query || `${post.title} ${post.caption}`.toLowerCase().includes(query)),
  );

  function movePost(id: string, status: Status) {
    const post = posts.find(item => item.id === id);
    if (!post || post.status === status) return;
    if (status === 'scheduled' && !post.schedule) {
      setEditing({ ...post, status });
    } else {
      setPosts(previous => previous.map(item => item.id === id ? { ...item, status } : item));
    }
  }

  return (
    <main className="flex h-screen min-w-0 flex-1 flex-col bg-[#F8F8F9] text-[#171717]">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-[#ECECEE] bg-white px-4 text-sm font-semibold sm:px-6">
        <CalendarDays size={16} aria-hidden="true" /> Vidoo Scheduler
      </header>
      <div className="shrink-0 border-b border-[#ECECEE] bg-white px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-2">
          <div className="flex items-center gap-1" aria-label="Tampilan scheduler">
            <button type="button" aria-pressed={view === 'board'} onClick={() => setView('board')}
              className={`inline-flex items-center gap-2 border-b-2 px-2.5 py-3 text-xs font-semibold ${view === 'board' ? 'border-[#5152A6] text-[#424585]' : 'border-transparent text-[#555B65] hover:text-[#171717]'}`}>
              <Kanban size={16} aria-hidden="true" /> Kanban
            </button>
            <button type="button" aria-pressed={view === 'frames'} onClick={() => setView('frames')}
              className={`inline-flex items-center gap-2 border-b-2 px-2.5 py-3 text-xs font-semibold ${view === 'frames' ? 'border-[#5152A6] text-[#424585]' : 'border-transparent text-[#555B65] hover:text-[#171717]'}`}>
              <LayoutTemplate size={16} aria-hidden="true" /> Template Frame
            </button>
          </div>
          <button type="button" onClick={() => newPost()} className={`${primaryButton} mb-2`}><Plus size={15} aria-hidden="true" /> Buat Postingan</button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6">
        {storageError && <p role="alert" className="mb-4 rounded-[5px] border border-red-200 bg-red-50 p-3 text-xs text-red-800">Perubahan terbaru gagal disimpan ke penyimpanan lokal.</p>}
        {view === 'board' ? (
          <section aria-label="Papan Publikasi">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <label className={secondaryButton}>
                <Funnel size={14} aria-hidden="true" />
                <select aria-label="Filter platform" value={filter} onChange={event => setFilter(event.target.value as Platform | 'all')} className="bg-transparent">
                  <option value="all">Semua platform</option>
                  {(Object.keys(platforms) as Platform[]).map(platform => <option key={platform} value={platform}>{platforms[platform].label}</option>)}
                </select>
              </label>
              <label className="flex w-full items-center gap-2 rounded-[5px] border border-[#DFE0E5] bg-white px-3 py-2 text-xs text-[#60646E] focus-within:border-[#5152A6] sm:w-64">
                <Search size={15} aria-hidden="true" />
                <input type="search" aria-label="Cari postingan" placeholder="Cari postingan…" value={search} onChange={event => setSearch(event.target.value)} className="min-w-0 flex-1 text-[#171717] outline-none" />
              </label>
            </div>
            <div className="overflow-x-auto rounded-[5px] border border-[#E6E6E9] bg-white p-3">
            <div className="grid min-w-[900px] grid-cols-4 items-start gap-3">
              {lanes.map(lane => {
                const items = visiblePosts.filter(post => post.status === lane.id);
                return (
                  <section key={lane.id}
                    onDragOver={event => { event.preventDefault(); setDropLane(lane.id); }}
                    onDragLeave={event => {
                      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDropLane(null);
                    }}
                    onDrop={event => { event.preventDefault(); setDropLane(null); movePost(event.dataTransfer.getData('text/plain'), lane.id); }}
                    className={`min-h-56 rounded-[5px] border p-2.5 ${lane.surface} ${dropLane === lane.id ? 'ring-2 ring-inset ring-[#5152A6]/50' : ''}`}>
                    <div className="mb-3 flex items-center gap-2">
                      <h2 className={`flex min-w-0 flex-1 items-center gap-2 rounded-[5px] px-2.5 py-2 text-xs font-semibold ${lane.header}`}>
                        <span aria-hidden="true" className="size-2 shrink-0 rounded-full border border-current" />
                        {lane.label}
                        <span className="ml-auto rounded-[4px] bg-black/20 px-1.5 py-0.5 text-[10px] tabular-nums">{items.length}</span>
                      </h2>
                      <button type="button" aria-label={`Buat postingan di ${lane.label}`} onClick={() => newPost('cinema', lane.id)}
                        className={`inline-flex size-8 shrink-0 items-center justify-center rounded-[5px] ${lane.action}`}>
                        <Plus size={16} aria-hidden="true" />
                      </button>
                    </div>
                    <ul className="space-y-2">
                      {items.map(post => (
                        <li key={post.id} draggable onDragStart={event => event.dataTransfer.setData('text/plain', post.id)} onDragEnd={() => setDropLane(null)}
                          className="space-y-2 rounded-[5px] border border-[#E1E1E5] bg-white p-3 shadow-xs hover:border-[#A9A6A0]">
                          {(post.thumbnail || post.videoName) && (
                            <button
                              type="button"
                              onClick={() => post.videoName ? setPlaying(post) : setEditing(post)}
                              aria-label={post.videoName ? `Putar video ${post.title}` : `Edit thumbnail ${post.title}`}
                              className="group/media relative block aspect-video w-full overflow-hidden rounded-[5px] bg-[#F0F0F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5152A6]"
                            >
                              {post.thumbnail && <img src={post.thumbnail.src} alt="" draggable={false} className="size-full object-contain" />}
                              {post.videoName && (
                                <span className="absolute inset-0 flex items-center justify-center bg-black/10 group-hover/media:bg-black/25">
                                  <span className="flex size-10 items-center justify-center rounded-full bg-black/75 text-white">
                                    <Play size={17} fill="currentColor" aria-hidden="true" />
                                  </span>
                                </span>
                              )}
                            </button>
                          )}
                          <button type="button" onClick={() => setEditing(post)} className="block w-full cursor-grab space-y-2 text-left active:cursor-grabbing">
                            <span className="flex items-start justify-between gap-2 text-sm font-semibold">
                              <span className="min-w-0 break-words">{post.title}</span>
                              <GripVertical size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-[#777B84]" />
                            </span>
                            {post.caption && <span className="line-clamp-2 break-words text-xs leading-relaxed text-[#60646E]">{post.caption}</span>}
                            <span className="flex flex-wrap gap-1">
                              {post.platforms.map(platform => {
                                const { label, icon: Icon, color } = platforms[platform];
                                return <span key={platform} className={`inline-flex items-center gap-1 rounded-[4px] px-1.5 py-1 text-[10px] font-medium ${color}`}><Icon size={12} aria-hidden="true" />{label}</span>;
                              })}
                            </span>
                            <span className="flex flex-wrap gap-x-2 gap-y-1 border-t border-[#F0F0F2] pt-2 text-[11px] text-[#60646E]">
                              <span className="inline-flex items-center gap-1"><LayoutTemplate size={12} aria-hidden="true" />{frames.find(frame => frame.id === post.frame)?.name}</span>
                              {post.schedule && <time dateTime={post.schedule} className="inline-flex items-center gap-1"><CalendarDays size={12} aria-hidden="true" />{new Date(post.schedule).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</time>}
                              {post.status === 'scheduled' && <span>{post.autoPost === false ? 'Manual' : 'Auto post'}</span>}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {!items.length && <p className="rounded-[5px] border border-dashed border-[#CECFD5] py-7 text-center text-xs text-[#60646E]">Belum ada postingan</p>}
                  </section>
                );
              })}
            </div>
            </div>
          </section>
        ) : (
          <section aria-labelledby="scheduler-frames-title">
            <h2 id="scheduler-frames-title" className="mb-3 flex items-center gap-2 text-lg font-semibold"><LayoutTemplate size={17} aria-hidden="true" /> Template Frame Video</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {frames.map(frame => (
                <article key={frame.id} className="overflow-hidden rounded-[5px] border border-[#DFE0E5] bg-white">
                  <FramePreview frame={frame} />
                  <div className="space-y-2 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">{frame.name}</h3>
                      <span className="shrink-0 rounded-[4px] bg-[#F0F0F2] px-1.5 py-0.5 text-[10px] font-medium text-[#4C5059]">{frame.ratio}</span>
                    </div>
                    <p className="text-xs text-[#60646E]">{frame.detail}</p>
                    <button type="button" onClick={() => newPost(frame.id)} className={secondaryButton}>Pakai Template</button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
      {playing && <VideoPreview key={playing.id} post={playing} onClose={() => setPlaying(null)} onReplace={() => {
        setEditing(playing);
        setPlaying(null);
      }} />}
      {editing && <PostForm key={editing.id} initial={editing} onClose={() => setEditing(null)} onDelete={posts.some(post => post.id === editing.id) ? () => {
        if (editing.videoName) void deleteSchedulerVideo(editing.id).catch(() => {});
        setPosts(previous => previous.filter(post => post.id !== editing.id));
        setEditing(null);
      } : undefined} onSave={post => {
        setPosts(previous => previous.some(item => item.id === post.id)
          ? previous.map(item => item.id === post.id ? post : item)
          : [...previous, post]);
        setView('board');
        setEditing(null);
      }} />}
    </main>
  );
}
