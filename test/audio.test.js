import test from 'node:test';
import assert from 'node:assert/strict';
import { clockFor, SONGS, SONG_IDS, SONG_LABELS, FORMANTS, INST, playSong, blip, previewVoice, sfx } from '../js/audio.js';

test('clockFor uses the audio clock only while the context is running', () => {
  const page = () => 42;
  assert.equal(clockFor({ state: 'running', currentTime: 7 }, page), 7);
  assert.equal(clockFor({ state: 'suspended', currentTime: 7 }, page), 42);
  assert.equal(clockFor({ state: 'interrupted', currentTime: 7 }, page), 42);
  assert.equal(clockFor(null, page), 42);
});

test('song list: menu, the 10 restaurant songs and the rock, lofi and hip hop tracks, each defined and labelled', () => {
  const want = ['menu', 'burger', 'taco', 'sushi', 'michelin', 'bistro', 'trattoria', 'curry', 'kbbq', 'taverna', 'churrasco', 'rock', 'lofi', 'hiphop'];
  assert.deepEqual([...SONG_IDS].sort(), [...want].sort());
  for (const id of SONG_IDS) {
    assert.ok(SONGS[id], id);
    assert.equal(typeof SONG_LABELS[id], 'string', id);
  }
});

test('every song pattern fits its bar length and uses known instruments', () => {
  for (const [id, s] of Object.entries(SONGS)) {
    assert.ok(s.chords.length > 0 && s.scale.length > 0, id);
    for (const layer of [s.comp, s.bass, s.lead].filter(Boolean)) {
      assert.ok(INST[layer.inst], `${id}: ${layer.inst}`);
      assert.equal(layer.pat.length % s.steps, 0, `${id}: ${layer.pat}`);
    }
    for (const [, pat] of s.drums) assert.equal(pat.length % s.steps, 0, `${id}: ${pat}`);
  }
});

test('songs differ from each other in sound, not just notes', () => {
  const sig = SONG_IDS.map((id) => { const s = SONGS[id]; return [s.comp?.inst, s.lead?.inst, s.drums.map((d) => d[0]).join()].join('|'); });
  assert.equal(new Set(sig).size, SONG_IDS.length);
});

test('FORMANTS has a/e/i/o/u with two ascending frequencies', () => {
  assert.deepEqual(Object.keys(FORMANTS).sort(), ['a', 'e', 'i', 'o', 'u']);
  for (const [f1, f2] of Object.values(FORMANTS)) assert.ok(f1 > 0 && f2 > f1);
});

test('audio calls are safe before initAudio', () => {
  playSong('nope', 120); playSong('sushi', 100);
  blip({ pitch: 300, vowel: 'e' }); previewVoice({ pitch: 120, vowel: 'o' });
  sfx('tick');
});

test('composed tunes have exactly one note per hit in the lead pattern', () => {
  for (const id of ['rock', 'lofi', 'hiphop']) { const L = SONGS[id].lead; assert.equal(L.mel.length, [...L.pat].filter((c) => c === 'x').length, id); }
});
