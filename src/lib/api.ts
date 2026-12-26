export const API_BASE = 'http://127.0.0.1:4187';

export interface ActionRow {
  id: string;
  target_id: string;
  kind: string;
  status: string;
  generation_progress?: number;
  error_message: string | null;
}
export interface CharacterRow {
  id: string;
  name: string;
  description: string;
  image_prompt: string;
  image_path: string | null;
}
export interface PropertyRow {
  id: string;
  name: string;
  description: string;
  image_prompt: string;
  image_path: string | null;
}
export interface LocationRow {
  id: string;
  name: string;
  description: string;
  image_prompt: string;
  image_path: string | null;
}
export interface ShotRow {
  id: string;
  number: number;
  start_second: number;
  end_second: number;
  duration_seconds: number;
  story_change: string;
  storyboard: string;
  action_text: string;
  dialogue_text: string;
  camera_text: string;
  beats: {
    second: number;
    action: string;
    speaker: string;
    dialogue: string;
  }[];
  image_prompt: string;
  video_prompt: string;
  image_path: string | null;
}
export interface EpisodeRow {
  id: string;
  number: number;
  title: string;
  summary: string;
  duration_seconds: number;
  shots: ShotRow[];
}
export interface RunRow {
  id: string;
  brief: string;
  style: string;
  episode_count: number;
  status: string;
  error_message: string | null;
  visual_bible: string | null;
  characters: CharacterRow[];
  properties?: PropertyRow[];
  locations?: LocationRow[];
  episodes: EpisodeRow[];
  actions: ActionRow[];
  resumeAvailable?: boolean;
  imageEngine?: string;
  autoImages?: boolean;
  imageJobCount?: number;
  taskTitle?: string;
  recovery?: {
    episode_number:number; shot_number:number; stage:string; attempt:number; provider_retries:number;
    root_cause:string|null; strategy:string|null;
    history:{code:string;stage:string;strategy:string;detail:string}[];
    resolvedErrors:string[]; remainingErrors:string[]; checkpointCount:number;
  } | null;
}
export interface ConfigRow {
  baseUrl: string;
  hasKey: boolean;
  scriptingModel: string;
  imageEngine: string;
  videoEngine: string;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
    });
  } catch (error) {
    throw new Error(
      `Backend Vidoo belum aktif (${error instanceof Error ? error.message : 'koneksi ditolak'}). Jalankan 'npm run backend' dan pastikan MySQL berjalan.`,
    );
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.error || `Request gagal (HTTP ${response.status}).`);
  return data as T;
}

export function imageUrl(path: string | null) {
  return path ? `${API_BASE}/assets/${path}` : '';
}
