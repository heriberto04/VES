import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { VoiceStudioAdapter } from '../../integrations/voicestudio/adapter/voicestudio.mjs';

test('VoiceStudio adapter rejects remote endpoints and voice substitution', async () => {
  assert.throws(() => new VoiceStudioAdapter({baseUrl: 'https://example.com'}), /loopback/);
  assert.throws(() => new VoiceStudioAdapter({voiceName: 'Other'}), /cannot be changed/);
  assert.throws(() => new VoiceStudioAdapter({language: 'Spanish'}), /cannot be changed/);
  const adapter = new VoiceStudioAdapter();
  await assert.rejects(adapter.setLanguage('Spanish'), /English/);
  await assert.rejects(adapter.selectVoice('Other'), /cannot be changed/);
  adapter.cfg.baseUrl = 'https://example.com';
  await assert.rejects(adapter.checkHealth(), /loopback/);
});

test('narration splitting preserves punctuation and refuses oversized words', () => {
  const adapter = new VoiceStudioAdapter();
  const text = 'Hello!World remains intact. Dr. Who is here.\n\nAnother complete sentence follows.';
  const chunks = adapter.splitScript(text, 24);
  assert.deepEqual(chunks.join(' ').split(/\s+/), text.split(/\s+/));
  assert.ok(chunks.every(chunk => chunk.length <= 24));
  assert.throws(() => adapter.splitScript('x'.repeat(25), 24), /exceeds/);
});

test('existing narration is never overwritten', async () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ves-voice-'));
  const file=path.join(dir,'existing.wav');
  try {
    fs.writeFileSync(file,'keep');
    await assert.rejects(new VoiceStudioAdapter().generate({text:'Hello',outPath:file}),/Refusing to overwrite/);
    assert.equal(fs.readFileSync(file,'utf8'),'keep');
  } finally {
    fs.unlinkSync(file);
    fs.rmdirSync(dir);
  }
});
