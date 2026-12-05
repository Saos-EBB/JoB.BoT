import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waehlePostfach, websiteAusText, findViaImpressum, hauptDomain } from '../lib/impressum.ts';
import type { PageResult } from '../lib/offline-check.ts';

// Fälle aus dem Test 2026-11-14 (111 Standort-, 133 Remote-Firmen).
test('waehlePostfach: nie Datenschutz/Sponsoring/Support/Presse, Bewerbung vor allgemein', () => {
  assert.equal(waehlePostfach(['privacy@robox.example', 'office@robox.example'], 'robox.example'), 'office@robox.example');
  assert.equal(waehlePostfach(['sportsponsoring@bwx.com'], 'bwx.com'), null);
  assert.equal(waehlePostfach(['press@karit.com', 'partner@karit.com', 'support@karit.com'], 'karit.com'), null);
  assert.equal(waehlePostfach(['info@eventplaner.com', 'u003ejobs@eventplaner.com'], 'eventplaner.com'), 'jobs@eventplaner.com');
});

test('waehlePostfach: nur eigene Domain (Subdomain zählt), keine Personen, keine Bilder', () => {
  assert.equal(waehlePostfach(['recruiting@stahlalpine.com'], 'jobs.stahlalpine.com'), 'recruiting@stahlalpine.com');
  assert.equal(waehlePostfach(['office@fremd.at'], 'firma.at'), null);
  assert.equal(waehlePostfach(['max.mustermann@firma.at'], 'firma.at'), null);
  assert.equal(waehlePostfach(['logo@2x.png'], 'firma.at'), null);
});

test('hauptDomain: Subdomain weg, .co.at bleibt dreiteilig', () => {
  assert.equal(hauptDomain('www.jobs.stahlalpine.com'), 'stahlalpine.com');
  assert.equal(hauptDomain('digicom.co.at'), 'digicom.co.at');
});

test('websiteAusText: Plattformen und Mail-Domains zählen nicht, Domain muss zur Firma passen', () => {
  const passt = (d: string) => d.includes('spule');
  assert.equal(websiteAusText('Bewerben über greenhouse.io oder auf www.spule-group.com', passt), 'spule-group.com');
  assert.equal(websiteAusText('Mail an jobs@spule-group.com', passt), null);
  assert.equal(websiteAusText('Mehr auf linkedin.com und microsoft.net', passt), null);
});

test('findViaImpressum: probiert Pfade nacheinander, erste brauchbare Seite gewinnt', async () => {
  const gefragt: string[] = [];
  const seiten: Record<string, string> = {
    'https://firma.at/impressum': 'Datenschutz: privacy@firma.at',
    'https://firma.at/kontakt': 'Schreib uns: office@firma.at',
  };
  const fetcher = async (url: string): Promise<PageResult> => {
    gefragt.push(url);
    return seiten[url] ? { ok: true, status: 200, html: seiten[url], finalUrl: url } : { ok: false, status: 404, html: '', finalUrl: url };
  };
  assert.equal(await findViaImpressum('firma.at', fetcher), 'office@firma.at');
  assert.deepEqual(gefragt, ['https://firma.at/impressum', 'https://firma.at/imprint', 'https://firma.at/kontakt']);
});

test('findViaImpressum: gescheiterter Abruf ohne Treffer wirft, nur 404 heißt nichts gefunden', async () => {
  const status = (s: Record<string, number>) => async (url: string): Promise<PageResult> =>
    ({ ok: false, status: s[new URL(url).pathname] ?? 404, html: '', finalUrl: url });
  assert.equal(await findViaImpressum('firma.at', status({})), null);
  await assert.rejects(findViaImpressum('firma.at', status({ '/imprint': 0 })), /Abruf gescheitert/);
  await assert.rejects(findViaImpressum('firma.at', status({ '/': 503 })), /Status 503/);
  // Treffer zählt trotz vorher gescheiterter Seite.
  const gemischt = async (url: string): Promise<PageResult> => url.endsWith('/impressum')
    ? { ok: false, status: 0, html: '', finalUrl: url }
    : { ok: true, status: 200, html: 'office@firma.at', finalUrl: url };
  assert.equal(await findViaImpressum('firma.at', gemischt), 'office@firma.at');
});
