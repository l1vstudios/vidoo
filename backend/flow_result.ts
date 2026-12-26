export function parseFlowResult(stdout: string, stderr: string, exitCode: number, jobId: string): string {
  const lines = stdout.trim().split(/\r?\n/).reverse();
  let result: { ok?: boolean; job_id?: string; output_path?: string; error?: string } | undefined;
  for (const line of lines) {
    try {
      const parsed = JSON.parse(line);
      if (parsed && typeof parsed === 'object' && 'ok' in parsed) {
        result = parsed;
        break;
      }
    } catch {
      // The official Flow downloader also writes progress lines to stdout.
    }
  }
  if (!result || result.job_id !== jobId) {
    throw new Error(`FLOW_RESULT_INVALID: respons job ${jobId} tidak cocok. ${stderr.trim().slice(0, 500)}`);
  }
  if (exitCode !== 0 || !result.ok) {
    throw new Error(`FLOW_JOB_FAILED: ${result.error || stderr.trim() || 'Flow Agent gagal.'}`);
  }
  if (typeof result.output_path !== 'string' || !result.output_path) {
    throw new Error('FLOW_RESULT_INVALID: path gambar tidak ada dalam respons Flow Agent.');
  }
  return result.output_path;
}
export async function readFlowOutput(
  stream: ReadableStream<Uint8Array>,
  jobId: string,
  onProgress: (progress: number) => void,
): Promise<string> {
  let output = '';
  let pending = '';
  const decoder = new TextDecoder();
  const readLine = (line: string) => {
    if (!line.startsWith('{')) return;
    try {
      const event = JSON.parse(line);
      if (event?.event === 'progress' && event.job_id === jobId
          && Number.isInteger(event.progress) && event.progress >= 0 && event.progress <= 100) {
        onProgress(event.progress);
      }
    } catch {
      // The adapter can also print ordinary log lines.
    }
  };
  for await (const bytes of stream) {
    const chunk = decoder.decode(bytes, { stream: true });
    output += chunk;
    const lines = (pending + chunk).split('\n');
    pending = lines.pop() ?? '';
    for (const line of lines) readLine(line);
  }
  const tail = decoder.decode();
  output += tail;
  pending += tail;
  readLine(pending);
  return output;
}

