import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FRAME } from '../src/core/identify/screen';

test('o módulo nativo e a Share Extension têm nomes diferentes no Xcode', () => {
  const folder = 'modules/cineshelf-share/ios';
  const file = readdirSync(folder).find((name) => name.endsWith('.podspec'))!;
  const pod = /s\.name\s*=\s*'(\w+)'/.exec(readFileSync(`${folder}/${file}`, 'utf8'))?.[1];
  const extension = /\bname: '(\w+)'/.exec(readFileSync('targets/share/expo-target.config.js', 'utf8'))?.[1];
  assert.ok(pod && extension);
  assert.equal(file, `${pod}.podspec`);
  assert.notEqual(pod, extension);
});

test('a leitura de imagem é a mesma na extensão e no app', () => {
  const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(read('targets/share/MediaText.swift'), read('modules/cineshelf-share/ios/MediaText.swift'));
});

test('iPhone e Android separam os quadros com o mesmo sinal que o app espera', () => {
  const read = (path: string) => readFileSync(path, 'utf8');
  assert.equal(FRAME, '\u000C');
  assert.match(read('modules/cineshelf-share/ios/MediaText.swift'), /frameBreak = "\\u\{000C\}"/);
  assert.match(read('modules/cineshelf-share/android/src/main/java/com/cineshelf/share/MediaText.kt'), /FRAME_BREAK = "\\u000C"/);
});
