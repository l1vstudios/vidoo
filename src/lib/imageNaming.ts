export function taskFolder(title: string | null | undefined): string {
  return (title || 'Vidoo_Task').replace(/[^\p{L}\p{N} _-]+/gu, '_').trim().slice(0, 80) || 'Vidoo_Task';
}

export function masterAssetName(kind: 'CHAR' | 'PROP' | 'LOC', name: string, prompt: string): string {
  const token = name.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const mapped = token && prompt.match(new RegExp(`@(${kind}_${token}_[A-Z0-9_]+)`))?.[1];
  return mapped || `${kind}_${token || 'ASSET'}_01`;
}

export function storyboardAssetName(episode: number, shot: number, prompt: string): string {
  const prefix = `STORYBOARD_EP${String(episode).padStart(2, '0')}_C${String(shot).padStart(2, '0')}_`;
  return prompt.match(new RegExp(`@(${prefix}[A-Z0-9_]+)`))?.[1] || `${prefix}01`;
}

export function imageFilename(assetName: string, jobId: string): string {
  return `${assetName}_${jobId}.png`;
}
