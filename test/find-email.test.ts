import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mitFehlerBremse, mitWiederholung, waehleHerold, extractFromDescription, isMatch, normalize } from '../lib/find-email.ts';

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

test('mitFehlerBremse: nach 3 Fehlern in Folge keine Suche mehr, ein Erfolg setzt zurück', async () => {
  let aufrufe = 0;
  let klappt = false;
  const find = mitFehlerBremse(async () => { aufrufe++; if (!klappt) throw new Error('weg'); return 'ok'; });
  await assert.rejects(find(1));
  await assert.rejects(find(1));
  klappt = true;
  assert.equal(await find(1), 'ok');
  klappt = false;
  for (let i = 0; i < 3; i++) await assert.rejects(find(1), /weg/);
  const vorher = aufrufe;
  await assert.rejects(find(1), /ausgesetzt/);
  assert.equal(aufrufe, vorher);
});

test('mitWiederholung: bis zu 3 Versuche mit wachsender Pause, dann wirft es', async () => {
  const pausen: number[] = [];
  let versuche = 0;
  const find = mitWiederholung(async () => { versuche++; throw new Error('Timeout'); }, [2000, 6000], async ms => { pausen.push(ms); });
  await assert.rejects(find('x'), /Timeout/);
  assert.equal(versuche, 3);
  assert.deepEqual(pausen, [2000, 6000]);
});

test('mitWiederholung: Erfolg im 2. Versuch zählt; null (nichts gefunden) wird nicht wiederholt', async () => {
  let n = 0;
  const wackelt = mitWiederholung(async () => { if (++n === 1) throw new Error('Timeout'); return 'a@b.at'; }, [1, 1], async () => {});
  assert.equal(await wackelt('x'), 'a@b.at');
  assert.equal(n, 2);
  let m = 0;
  const leer = mitWiederholung(async () => { m++; return null; }, [1, 1], async () => {});
  assert.equal(await leer('x'), null);
  assert.equal(m, 1);
});

// Nachgemessen 2026-11-14: diese Paare matchten mit "einer steckt im anderen".
test('isMatch: Teilstück reicht nicht mehr (Nacht, QRS-Händler, K&L → Agentur)', () => {
  assert.equal(isMatch('Nacht', 'Nacht Bar Linz e.U.'), false);
  assert.equal(isMatch('QRS Group', 'QRS Vertragshändler Linz GmbH'), false);
  assert.equal(isMatch('K&L AG', 'Agentur "Erika Muster" Steuerberatung'), false);
});
test('isMatch: gleicher Kern trotz Rechtsform, Zusatz, Umlaut und Schreibweise', () => {
  assert.equal(isMatch('K&L AG', 'K&L Austria GmbH'), true);
  assert.equal(isMatch('Solarius Österreich', 'SOLARIUS INTERNATIONAL GmbH'), true);
  assert.equal(isMatch('Weber Neubau', 'Weber Neubau Beteiligungs GmbH'), true);
  assert.equal(isMatch('Huberinger Gesellschaft m.b.H', 'Huberinger GmbH'), true);
});

test('isMatch: Firmenname mit HTML-Entity aus jobs.at passt nach dem Dekodieren', async () => {
  const { decodeEntitiesOnce } = await import('../lib/normalize-description.ts');
  assert.equal(isMatch(decodeEntitiesOnce('Atekom EDV &amp; Marketing GmbH'), 'Atekom EDV & Marketing GmbH'), true);
});

// Aus der Nachprüfung 2026-11-14: echte Treffer, die der strenge Abgleich zuerst verpasste.
test('isMatch: Aktiengesellschaft und Kürzel in Klammern', () => {
  assert.equal(isMatch('Raiffeisenlandesbank Oberösterreich', 'Raiffeisenlandesbank Oberösterreich Aktiengesellschaft'), true);
  assert.equal(isMatch('Alpen Blech Center GmbH', 'Alpen Blech Center GmbH (ABC)'), true);
  assert.equal(isMatch('Muster Gesundheitskasse', 'Muster Gesundheitskasse (MGK)'), true);
});

test('waehleHerold: Werbung vorne zählt nicht, nur gleicher Kernname; Website auch ohne Mail', () => {
  const treffer = [
    { name: 'Sonne Photovoltaik GmbH', mail: 'office@sonne-pv.example', web: 'https://sonne-pv.example/' },
    { name: 'LGX Logistics Group GmbH', mail: 'lgx@lgx-group.example', web: 'https://www.lgx-group.example/' },
  ];
  assert.equal(waehleHerold('LGX Logistics Group', treffer)?.mail, 'lgx@lgx-group.example');
  assert.equal(waehleHerold('Solarius', treffer), null);
  assert.equal(waehleHerold('novario IT & Engineering', [{ name: 'novario IT & ENGINEERING', mail: null, web: 'https://novario.example' }])?.web, 'https://novario.example');
});
