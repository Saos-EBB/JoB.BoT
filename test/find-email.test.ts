import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractFromDescription, isMatch, normalize } from '../lib/find-email.ts';

test('extractFromDescription: plain email', () =>
  assert.equal(extractFromDescription('Bewerbung an office@firma.at senden'), 'office@firma.at'));
test('extractFromDescription: (at)/(dot) obfuscation', () =>
  assert.equal(extractFromDescription('Kontakt: office (at) firma (dot) at'), 'office@firma.at'));
test('extractFromDescription: [at] obfuscation', () =>
  assert.equal(extractFromDescription('office[at]firma.at'), 'office@firma.at'));
test('extractFromDescription: no email present', () =>
  assert.equal(extractFromDescription('Bewerben Sie sich über unser Formular.'), null));

test('normalize: strips legal form suffixes', () => assert.equal(normalize('KORAX GmbH'), 'korax'));
test('normalize: Ges.m.b.H. variants', () => assert.equal(normalize('A+B Elektronik Ges.m.b.H.'), 'abelektronik'));
test('normalize: lowercases and strips punctuation', () => assert.equal(normalize('NovaCore Engineering GmbH'), 'novacore'));

// Regressionstest für den real beobachteten Fehlversand-Fall: "A + B Elektronik" durfte
// NICHT auf "Handschlag Handels GesmbH" matchen (siehe findings/HANDOFF-gmail-versand.md)
test('isMatch: rejects unrelated company (A+B / Handschlag false-positive case)', () =>
  assert.equal(isMatch('A + B Elektronik Ges.m.b.H.', 'Handschlag Handels GesmbH'), false));

test('isMatch: exact name match', () =>
  assert.equal(isMatch('Tracewerk Austria GmbH', 'Tracewerk Austria GmbH'), true));
test('isMatch: candidate has fuller legal name', () =>
  assert.equal(isMatch('NovaCore', 'NovaCore Engineering GmbH'), true));
test('isMatch: candidate has holding-company suffix', () =>
  assert.equal(isMatch('Weber Neubau', 'Weber Neubau Beteiligungs GmbH'), true));
test('isMatch: completely different companies', () =>
  assert.equal(isMatch('QRS Group', 'KORAX GmbH'), false));
