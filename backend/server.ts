import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { db, migrate } from './db';
import { loadSuperDirectorSource } from './superdirector_source';
import {
  styles,
  durations,
  resolveStyles,
  parseJson,
  validateBible,
  validateEpisode,
  masterPrompt,
  storyboardPrompt,
  omniPrompt,
  bibleInstruction,
  episodeInstruction,
} from './director';

const dataDir = process.env.VIDOO_DATA_DIR || join(homedir(), '.vidoo');
const assetDir = join(dataDir, 'generated');
const secretPath = join(dataDir, 'secret');
const port = 4187;

async function secret() {
  const file = Bun.file(secretPath);
  if (await file.exists()) {
    const existing = Buffer.from((await file.text()).trim(), 'hex');
    if (existing.length !== 32)
      throw new Error('Kunci lokal Vidoo tidak valid.');
    return existing;
  }
  const value = randomBytes(32);
  await mkdir(join(secretPath, '..'), { recursive: true });
  try {
    await writeFile(secretPath, value.toString('hex'), {
      mode: 0o600,
      flag: 'wx',
    });
    return value;
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !('code' in error) ||
      error.code !== 'EEXIST'
    )
      throw error;
    const existing = Buffer.from((await file.text()).trim(), 'hex');
    if (existing.length !== 32)
      throw new Error('Kunci lokal Vidoo tidak valid.');
    return existing;
  }
}

async function encrypt(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', await secret(), iv);
  const payload = Buffer.concat([cipher.update(value), cipher.final()]);
  return `${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${payload.toString('hex')}`;
}

async function decrypt(value: string | null) {
  if (!value) return process.env.VIDOO_OMNIROUTE_API_KEY || '';
  const [iv, tag, payload] = value.split(':');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    await secret(),
    Buffer.from(iv, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(tag, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(payload, 'hex')),
    decipher.final(),
  ]).toString();
}

async function config() {
  const [row] = await db`SELECT * FROM settings WHERE id = 1`;
  return row;
}

function omniUrl(base: string, path: string) {
  const url = new URL(base);
  if (!['http:', 'https:'].includes(url.protocol))
    throw new Error('URL OmniRoute harus HTTP atau HTTPS.');
  const root = url
    .toString()
    .replace(/\/$/, '')
    .replace(/\/v1(?:\/chat\/completions)?$/, '');
  return `${root}/v1/${path}`;
}

async function callOmni(prompt: string, row: any): Promise<any> {
  const key = await decrypt(row.omniroute_key_ciphertext);
  if (!row.omniroute_base_url || !key)
    throw new Error('Isi URL dan API key OmniRoute di menu Api Key.');
  const payload = {
    model: row.scripting_model,
    temperature: 0.6,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'Return valid JSON only. Follow the exact schema, shot count, and second count. Never include Markdown.',
      },
      { role: 'user', content: prompt },
    ],
  };
  const endpoint = omniUrl(row.omniroute_base_url, 'chat/completions');
  const send = (data: object) =>
    fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(180000),
    });
  let response = await send(payload);
  if ([400, 422].includes(response.status)) {
    const errorText = await response.text();
    if (/response_format|json_object|json mode/i.test(errorText)) {
      const { response_format: _unsupported, ...plain } = payload;
      response = await send(plain);
    } else
      throw new Error(`OmniRoute menolak request (HTTP ${response.status}).`);
  }
  if (!response.ok)
    throw new Error(
      `OmniRoute menolak request (HTTP ${response.status}). Periksa key, model, dan URL.`,
    );
  const body: any = await response.json();
  const content = body?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim())
    throw new Error('OmniRoute tidak mengembalikan JSON.');
  return parseJson(content);
}

async function generateValidated<T>(
  prompt: string,
  row: any,
  validate: (value: any) => T,
): Promise<T> {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const correction =
        attempt && last instanceof Error
          ? `\nPrevious output failed validation: ${last.message}. Return corrected JSON with every required field and second.`
          : '';
      return validate(await callOmni(prompt + correction, row));
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.startsWith('OmniRoute menolak request') ||
          error.message.startsWith('Isi URL'))
      )
        throw error;
      last = error;
    }
  }
  throw last;
}

async function planRun(
  id: string,
  brief: string,
  selectedStyles: string[],
  count: number,
) {
  try {
    const row = await config();
    const source = await loadSuperDirectorSource(selectedStyles);
    const bible = await generateValidated(
      `${source.text}\n\nVIDOO OUTPUT CONTRACT (takes priority over source format):\n${bibleInstruction(brief, selectedStyles)}`,
      row,
      validateBible,
    );
    await db`UPDATE runs SET visual_bible = ${bible.visualBible} WHERE id = ${id}`;
    for (const character of bible.characters) {
      const characterId = crypto.randomUUID();
      const imagePrompt = masterPrompt(character, bible.visualBible);
      await db`INSERT INTO characters (id, run_id, name, description, image_prompt) VALUES (${characterId}, ${id}, ${character.name}, ${character.description}, ${imagePrompt})`;
      await db`INSERT INTO actions (id, run_id, target_type, target_id, kind) VALUES (${crypto.randomUUID()}, ${id}, 'character', ${characterId}, 'master_image')`;
    }
    let previous = '';
    for (let episodeNumber = 1; episodeNumber <= count; episodeNumber++) {
      const episode = await generateValidated(
        `${source.text}\n\nVIDOO OUTPUT CONTRACT (takes priority over source format):\n${episodeInstruction(
          brief,
          selectedStyles,
          bible,
          episodeNumber,
          count,
          previous,
        )}`,
        row,
        (value) =>
          validateEpisode(
            value,
            bible.characters.map((character) => character.name),
          ),
      );
      previous = episode.summary;
      const episodeId = crypto.randomUUID();
      await db`INSERT INTO episodes (id, run_id, number, title, summary) VALUES (${episodeId}, ${id}, ${episodeNumber}, ${episode.title}, ${episode.summary})`;
      let start = 0;
      for (const [index, shot] of episode.shots.entries()) {
        const shotId = crypto.randomUUID();
        const duration = durations[index];
        const imagePrompt = storyboardPrompt(
          shot,
          episodeNumber,
          index + 1,
          bible.characters,
          bible.visualBible,
        );
        const videoPrompt = omniPrompt(
          shot,
          episodeNumber,
          index + 1,
          start,
          duration,
          bible.characters,
          bible.visualBible,
        );
        await db`INSERT INTO shots (id, episode_id, number, start_second, end_second, duration_seconds, story_change, storyboard, action_text, dialogue_text, camera_text, beats_json, image_prompt, video_prompt)
          VALUES (${shotId}, ${episodeId}, ${index + 1}, ${start}, ${start + duration}, ${duration}, ${shot.storyChange}, ${shot.storyboard}, ${shot.action}, ${shot.dialogue}, ${shot.camera}, ${JSON.stringify(shot.beats)}, ${imagePrompt}, ${videoPrompt})`;
        for (const kind of ['storyboard_image', 'video_manual']) {
          await db`INSERT INTO actions (id, run_id, target_type, target_id, kind) VALUES (${crypto.randomUUID()}, ${id}, 'shot', ${shotId}, ${kind})`;
        }
        start += duration;
      }
    }
    await db`UPDATE runs SET status = 'ready' WHERE id = ${id}`;
  } catch (error) {
    await db`UPDATE runs SET status = 'failed', error_message = ${error instanceof Error ? error.message : 'Gagal menyusun storyboard.'} WHERE id = ${id}`;
  }
}

async function snapshot(id: string) {
  const [run] = await db`SELECT * FROM runs WHERE id = ${id}`;
  if (!run) return null;
  const characters =
    await db`SELECT * FROM characters WHERE run_id = ${id} ORDER BY name`;
  const episodes =
    await db`SELECT * FROM episodes WHERE run_id = ${id} ORDER BY number`;
  const shots =
    await db`SELECT s.* FROM shots s JOIN episodes e ON e.id = s.episode_id WHERE e.run_id = ${id} ORDER BY e.number, s.number`;
  const actions =
    await db`SELECT * FROM actions WHERE run_id = ${id} ORDER BY created_at, kind`;
  return {
    ...run,
    characters,
    episodes: episodes.map((episode: any) => ({
      ...episode,
      shots: shots
        .filter((shot: any) => shot.episode_id === episode.id)
        .map((shot: any) => ({ ...shot, beats: JSON.parse(shot.beats_json) })),
    })),
    actions,
  };
}

async function hermesPython() {
  if (process.env.VIDOO_HERMES_PYTHON) return process.env.VIDOO_HERMES_PYTHON;
  const tools = join(homedir(), '.hermes', 'tools');
  const entries = await readdir(tools).catch(() => []);
  const version = entries.find((entry) => entry.startsWith('python-'));
  return version ? join(tools, version, 'bin', 'python3') : 'python3';
}

async function generateImage(prompt: string, references: string[]) {
  const root =
    process.env.VIDOO_HERMES_AGENT_ROOT ||
    join(homedir(), '.hermes', 'hermes-agent');
  const proc = Bun.spawn(
    [await hermesPython(), join(import.meta.dir, 'hermes_image.py')],
    {
      cwd: root,
      env: {
        ...process.env,
        HERMES_AGENT_ROOT: root,
        OPENAI_IMAGE_MODEL: 'gpt-image-2-medium',
      },
      stdin: 'pipe',
      stdout: 'pipe',
      stderr: 'pipe',
    },
  );
  proc.stdin.write(JSON.stringify({ prompt, aspectRatio: '9:16', references }));
  proc.stdin.end();
  const [output, status] = await Promise.all([
    new Response(proc.stdout).text(),
    proc.exited,
  ]);
  const result = JSON.parse(output);
  if (status !== 0 || !result.ok || typeof result.data !== 'string')
    throw new Error(
      `Hermes image gagal: ${result.error || 'periksa login ChatGPT dan plugin image Hermes'}`,
    );
  const filename = `${crypto.randomUUID()}.png`;
  await mkdir(assetDir, { recursive: true });
  await writeFile(join(assetDir, filename), Buffer.from(result.data, 'base64'));
  return filename;
}

async function executeAction(id: string) {
  const [action] = await db`SELECT * FROM actions WHERE id = ${id}`;
  if (!action || action.status !== 'running') return;
  try {
    if (action.kind === 'video_manual') {
      await db`UPDATE actions SET status = 'allowed' WHERE id = ${id}`;
      return;
    }
    let prompt = '';
    const references: string[] = [];
    if (action.kind === 'master_image') {
      const [character] =
        await db`SELECT * FROM characters WHERE id = ${action.target_id}`;
      prompt = character.image_prompt;
    } else {
      const [shot] =
        await db`SELECT * FROM shots WHERE id = ${action.target_id}`;
      prompt = shot.image_prompt;
      const characters =
        await db`SELECT image_path FROM characters WHERE run_id = ${action.run_id} AND image_path IS NOT NULL`;
      for (const character of characters) {
        const data = await Bun.file(
          join(assetDir, character.image_path),
        ).arrayBuffer();
        references.push(
          `data:image/png;base64,${Buffer.from(data).toString('base64')}`,
        );
      }
    }
    const filename = await generateImage(prompt, references);
    if (action.kind === 'master_image')
      await db`UPDATE characters SET image_path = ${filename} WHERE id = ${action.target_id}`;
    else
      await db`UPDATE shots SET image_path = ${filename} WHERE id = ${action.target_id}`;
    await db`UPDATE actions SET status = 'done' WHERE id = ${id}`;
  } catch (error) {
    await db`UPDATE actions SET status = 'failed', error_message = ${error instanceof Error ? error.message : 'Gagal menghasilkan gambar.'} WHERE id = ${id}`;
  }
}

function json(value: unknown, status = 200) {
  return Response.json(value, { status });
}
async function body(request: Request) {
  return request.json().catch(() => null);
}

await migrate();
await mkdir(assetDir, { recursive: true });
await db`UPDATE runs SET status = 'failed', error_message = 'Backend dimulai ulang sebelum proses selesai. Kirim ulang brief untuk melanjutkan.' WHERE status = 'planning'`;

Bun.serve({
  hostname: '127.0.0.1',
  port,
  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin') || '';
    const local =
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
      origin === 'null' ||
      !origin;
    if (!local) return json({ error: 'Origin tidak diizinkan.' }, 403);
    const headers = {
      'access-control-allow-origin': origin || '*',
      'access-control-allow-methods': 'GET,POST,PUT,PATCH,OPTIONS',
      'access-control-allow-headers': 'content-type',
    };
    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers });
    try {
      let response: Response;
      if (url.pathname === '/health' && request.method === 'GET') {
        await db`SELECT 1`;
        response = json({ ok: true, database: 'vidoo' });
      } else if (url.pathname === '/styles' && request.method === 'GET') {
        response = json(styles);
      } else if (url.pathname === '/config' && request.method === 'GET') {
        const row = await config();
        response = json({
          baseUrl: row.omniroute_base_url,
          hasKey: Boolean(
            row.omniroute_key_ciphertext || process.env.VIDOO_OMNIROUTE_API_KEY,
          ),
          scriptingModel: row.scripting_model,
          imageEngine: row.image_engine,
          videoEngine: row.video_engine,
        });
      } else if (url.pathname === '/config/key' && request.method === 'GET') {
        const row = await config();
        response = json({
          apiKey: await decrypt(row.omniroute_key_ciphertext),
        });
        response.headers.set('cache-control', 'no-store');
      } else if (url.pathname === '/config' && request.method === 'PUT') {
        const input = await body(request);
        if (
          !input ||
          typeof input.baseUrl !== 'string' ||
          typeof input.scriptingModel !== 'string'
        )
          return json({ error: 'Konfigurasi tidak lengkap.' }, 400);
        if (input.baseUrl) omniUrl(input.baseUrl, 'models');
        if (input.apiKey && typeof input.apiKey !== 'string')
          return json({ error: 'API key tidak valid.' }, 400);
        const cipher = input.apiKey
          ? await encrypt(input.apiKey.trim())
          : (await config()).omniroute_key_ciphertext;
        await db`UPDATE settings SET omniroute_base_url = ${input.baseUrl.trim()}, omniroute_key_ciphertext = ${cipher}, scripting_model = ${input.scriptingModel.trim()}, image_engine = 'hermes', video_engine = 'omni_manual' WHERE id = 1`;
        response = json({ ok: true });
      } else if (url.pathname === '/config/test' && request.method === 'POST') {
        const row = await config();
        const input = await body(request);
        const baseUrl =
          typeof input?.baseUrl === 'string' && input.baseUrl.trim()
            ? input.baseUrl.trim()
            : row.omniroute_base_url;
        const key =
          typeof input?.apiKey === 'string' && input.apiKey.trim()
            ? input.apiKey.trim()
            : await decrypt(row.omniroute_key_ciphertext);
        if (!baseUrl || !key)
          return json({ error: 'Isi URL dan key OmniRoute dahulu.' }, 400);
        const check = await fetch(omniUrl(baseUrl, 'models'), {
          headers: { authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(12000),
        });
        response = json(
          { ok: check.ok, status: check.status },
          check.ok ? 200 : 502,
        );
      } else if (
        url.pathname === '/config/models' &&
        request.method === 'GET'
      ) {
        const row = await config();
        const key = await decrypt(row.omniroute_key_ciphertext);
        if (!row.omniroute_base_url || !key)
          return json({ error: 'Simpan URL dan key OmniRoute dahulu.' }, 400);
        const upstream = await fetch(
          omniUrl(row.omniroute_base_url, 'models'),
          {
            headers: { authorization: `Bearer ${key}` },
            signal: AbortSignal.timeout(12000),
          },
        );
        if (!upstream.ok)
          return json(
            {
              error: `Gagal mengambil model OmniRoute (HTTP ${upstream.status}).`,
            },
            502,
          );
        const payload: any = await upstream.json();
        response = json({
          models: (Array.isArray(payload.data) ? payload.data : [])
            .map((item: any) => item?.id)
            .filter((id: unknown) => typeof id === 'string')
            .slice(0, 200),
        });
      } else if (url.pathname === '/workspaces' && request.method === 'GET') {
        response = json(
          await db`SELECT id, name FROM workspaces ORDER BY created_at DESC`,
        );
      } else if (url.pathname === '/workspaces' && request.method === 'POST') {
        const input = await body(request);
        const name = typeof input?.name === 'string' ? input.name.trim() : '';
        if (!name || name.length > 160)
          return json({ error: 'Nama workspace harus 1–160 karakter.' }, 400);
        const id = crypto.randomUUID();
        await db`INSERT INTO workspaces (id, name) VALUES (${id}, ${name})`;
        response = json({ id, name }, 201);
      } else if (
        /^\/workspaces\/[a-f0-9-]{36}$/.test(url.pathname) &&
        request.method === 'PATCH'
      ) {
        const id = url.pathname.split('/')[2];
        const input = await body(request);
        const name = typeof input?.name === 'string' ? input.name.trim() : '';
        if (!name || name.length > 160)
          return json({ error: 'Nama workspace harus 1–160 karakter.' }, 400);
        await db`UPDATE workspaces SET name = ${name} WHERE id = ${id}`;
        response = json({ ok: true });
      } else if (
        /^\/workspaces\/[a-f0-9-]{36}$/.test(url.pathname) &&
        request.method === 'DELETE'
      ) {
        const id = url.pathname.split('/')[2];
        await db`DELETE FROM workspaces WHERE id = ${id}`;
        response = json({ ok: true });
      } else if (url.pathname === '/tasks' && request.method === 'GET') {
        response = json(
          await db`SELECT t.id, t.title, t.run_id AS runId, t.workspace_id AS workspaceId, w.name AS workspaceName FROM tasks t LEFT JOIN workspaces w ON w.id = t.workspace_id ORDER BY t.updated_at DESC, t.created_at DESC LIMIT 100`,
        );
      } else if (url.pathname === '/tasks' && request.method === 'POST') {
        const input = await body(request);
        const title =
          typeof input?.title === 'string' ? input.title.trim() : '';
        const workspaceId =
          typeof input?.workspaceId === 'string' && input.workspaceId
            ? input.workspaceId
            : null;
        if (
          !title ||
          title.length > 200 ||
          (workspaceId && !/^[a-f0-9-]{36}$/.test(workspaceId))
        )
          return json({ error: 'Judul task atau workspace tidak valid.' }, 400);
        const id = crypto.randomUUID();
        await db`INSERT INTO tasks (id, title, workspace_id) VALUES (${id}, ${title}, ${workspaceId})`;
        response = json({ id, title, runId: null, workspaceId }, 201);
      } else if (
        /^\/tasks\/[a-f0-9-]{36}$/.test(url.pathname) &&
        request.method === 'PATCH'
      ) {
        const id = url.pathname.split('/')[2];
        const input = await body(request);
        const title =
          typeof input?.title === 'string' ? input.title.trim() : '';
        if (!title || title.length > 200)
          return json({ error: 'Judul task harus 1–200 karakter.' }, 400);
        await db`UPDATE tasks SET title = ${title} WHERE id = ${id}`;
        response = json({ ok: true });
      } else if (
        /^\/tasks\/[a-f0-9-]{36}$/.test(url.pathname) &&
        request.method === 'DELETE'
      ) {
        const id = url.pathname.split('/')[2];
        const [task] = await db`SELECT run_id FROM tasks WHERE id = ${id}`;
        await db`DELETE FROM tasks WHERE id = ${id}`;
        if (task?.run_id) await db`DELETE FROM runs WHERE id = ${task.run_id}`;
        response = json({ ok: true });
      } else if (url.pathname === '/runs' && request.method === 'GET') {
        response = json(
          await db`SELECT id, brief, style, episode_count, status, created_at FROM runs ORDER BY created_at DESC LIMIT 50`,
        );
      } else if (url.pathname === '/runs' && request.method === 'POST') {
        const input = await body(request);
        const brief =
          typeof input?.brief === 'string' ? input.brief.trim() : '';
        const count = Number(input?.episodeCount);
        if (
          !brief ||
          brief.length > 10000 ||
          !Number.isInteger(count) ||
          count < 1 ||
          count > 100
        )
          return json({ error: 'Isi brief dan 1–100 episode.' }, 400);
        let selectedStyles: string[];
        try {
          selectedStyles = resolveStyles(brief, input?.styles);
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error ? error.message : 'Gaya tidak valid.',
            },
            400,
          );
        }
        const settings = await config();
        if (
          !settings.omniroute_base_url ||
          !(
            settings.omniroute_key_ciphertext ||
            process.env.VIDOO_OMNIROUTE_API_KEY
          )
        )
          return json(
            {
              error:
                'Isi URL dan API key OmniRoute di menu Api Key sebelum mengirim brief.',
            },
            400,
          );
        const requestedTaskId =
          typeof input?.taskId === 'string' ? input.taskId : '';
        const workspaceId =
          typeof input?.workspaceId === 'string' && input.workspaceId
            ? input.workspaceId
            : null;
        if (requestedTaskId && !/^[a-f0-9-]{36}$/.test(requestedTaskId))
          return json({ error: 'Task tidak valid.' }, 400);
        if (workspaceId && !/^[a-f0-9-]{36}$/.test(workspaceId))
          return json({ error: 'Workspace tidak valid.' }, 400);
        if (requestedTaskId) {
          const [task] =
            await db`SELECT id FROM tasks WHERE id = ${requestedTaskId} AND run_id IS NULL`;
          if (!task)
            return json(
              { error: 'Task ini sudah mempunyai run atau tidak ditemukan.' },
              400,
            );
        }
        const id = crypto.randomUUID();
        await db`INSERT INTO runs (id, brief, style, episode_count) VALUES (${id}, ${brief}, ${selectedStyles.join(',')}, ${count})`;
        const taskId = requestedTaskId || crypto.randomUUID();
        const title = brief.slice(0, 160);
        if (requestedTaskId)
          await db`UPDATE tasks SET run_id = ${id}, title = ${title} WHERE id = ${taskId}`;
        else
          await db`INSERT INTO tasks (id, run_id, workspace_id, title) VALUES (${taskId}, ${id}, ${workspaceId}, ${title})`;
        void planRun(id, brief, selectedStyles, count);
        response = json({ id, taskId, status: 'planning' }, 202);
      } else if (
        /^\/runs\/[a-f0-9-]+$/.test(url.pathname) &&
        request.method === 'GET'
      ) {
        const run = await snapshot(url.pathname.split('/')[2]);
        response = run
          ? json(run)
          : json({ error: 'Run tidak ditemukan.' }, 404);
      } else if (
        /^\/actions\/[a-f0-9-]+$/.test(url.pathname) &&
        request.method === 'PATCH'
      ) {
        const id = url.pathname.split('/')[2];
        const input = await body(request);
        if (!['allow', 'deny'].includes(input?.decision))
          return json({ error: 'Pilih allow atau deny.' }, 400);
        const next = input.decision === 'allow' ? 'running' : 'denied';
        await db`UPDATE actions SET status = ${next}, error_message = NULL WHERE id = ${id} AND status IN ('pending', 'failed')`;
        const [action] = await db`SELECT * FROM actions WHERE id = ${id}`;
        if (!action) return json({ error: 'Aksi tidak ditemukan.' }, 404);
        if (action.status === 'running') void executeAction(id);
        response = json({ ok: true, status: action.status });
      } else if (
        /^\/assets\/[a-f0-9-]+\.png$/.test(url.pathname) &&
        request.method === 'GET'
      ) {
        const file = Bun.file(join(assetDir, url.pathname.split('/')[2]));
        response = (await file.exists())
          ? new Response(file, { headers: { 'content-type': 'image/png' } })
          : json({ error: 'Gambar tidak ditemukan.' }, 404);
      } else response = json({ error: 'Endpoint tidak ditemukan.' }, 404);
      for (const [key, value] of Object.entries(headers))
        response.headers.set(key, value);
      return response;
    } catch (error) {
      const response = json(
        { error: error instanceof Error ? error.message : 'Server error.' },
        500,
      );
      for (const [key, value] of Object.entries(headers))
        response.headers.set(key, value);
      return response;
    }
  },
});
console.log(`Vidoo Bun backend listening on http://127.0.0.1:${port}`);
