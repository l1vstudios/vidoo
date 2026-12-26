import { expect, test } from 'bun:test';
import { parseFlowResult, readFlowOutput } from './flow_result';

test('publishes split progress events before the adapter finishes', async () => {
  const { readable, writable } = new TransformStream<Uint8Array>();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  const observed = Promise.withResolvers<number>();
  const output = readFlowOutput(readable, 'job-1', observed.resolve);

  await writer.write(encoder.encode('{"event":"progress","job_id":"other","progress":90}\n'));
  await writer.write(encoder.encode('{"event":"progress","job_id":"job-1",'));
  await writer.write(encoder.encode('"progress":43}\n'));
  expect(await observed.promise).toBe(43);

  await writer.write(encoder.encode('{"ok":true,"job_id":"job-1","output_path":"/kevin.png"}\n'));
  await writer.close();
  expect(parseFlowResult(await output, '', 0, 'job-1')).toBe('/kevin.png');
});

test('reads the structured result after downloader progress logs', () => {
  const stdout = '[DOWNLOAD] saved\n' + JSON.stringify({ ok: true, job_id: 'job-1', output_path: '/Downloads/Test/CHAR_KEVIN_01.png' });
  expect(parseFlowResult(stdout, '', 0, 'job-1')).toBe('/Downloads/Test/CHAR_KEVIN_01.png');
});

test('rejects another job result and surfaces adapter failures', () => {
  expect(() => parseFlowResult('{"ok":true,"job_id":"job-2","output_path":"/wrong.png"}', '', 0, 'job-1')).toThrow('FLOW_RESULT_INVALID');
  expect(() => parseFlowResult('{"ok":false,"job_id":"job-1","error":"stale image"}', '', 1, 'job-1')).toThrow('stale image');
});
