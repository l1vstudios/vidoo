import { expect, test } from 'bun:test';
import { imageFilename, masterAssetName, storyboardAssetName, taskFolder } from './imageNaming';

test('asset mapping uses the ID of the requested master, not another reference', () => {
  expect(masterAssetName('CHAR', 'Kevin', 'refs @LOC_RUMAH_01 then @CHAR_KEVIN_01')).toBe('CHAR_KEVIN_01');
  expect(masterAssetName('CHAR', 'Kevin', 'refs @CHAR_RATNA_01 then @CHAR_KEVIN_01')).toBe('CHAR_KEVIN_01');
  expect(masterAssetName('PROP', 'Surat', 'refs @CHAR_KEVIN_01 then @PROP_SURAT_01')).toBe('PROP_SURAT_01');
});

test('storyboard mapping ignores character references and uses episode and shot numbers', () => {
  expect(storyboardAssetName(1, 2, '@CHAR_KEVIN_01 @STORYBOARD_EP01_C02_01')).toBe('STORYBOARD_EP01_C02_01');
  expect(storyboardAssetName(1, 2, '@STORYBOARD_EP01_C01_01 @STORYBOARD_EP01_C02_01')).toBe('STORYBOARD_EP01_C02_01');
  expect(storyboardAssetName(1, 2, '@CHAR_KEVIN_01')).toBe('STORYBOARD_EP01_C02_01');
});

test('task folder is safe and each generated file retains mapping plus unique job ID', () => {
  expect(taskFolder('../Test/Film')).toBe('_Test_Film');
  expect(imageFilename('CHAR_KEVIN_01', '9a3b')).toBe('CHAR_KEVIN_01_9a3b.png');
});
