# JoB.BoT

[🇬🇧 English](README.md) · 🇩🇪 Deutsch

Eine lokale Pipeline, die Stellenanzeigen scrapt, mit einem lokalen LLM filtert, Anschreiben entwirft und die Bewerbungsmail in Gmail vorbereitet. Sie läuft auf dem eigenen Rechner mit llama.cpp, ohne Cloud-LLM, und abgeschickt wird von dir.

<!-- SCREENSHOT: Job-Browser-UI mit Demo-Daten (Ordnerliste, Fit-Urteile, Review eines Anschreibens). Keine echten Firmen oder Mailadressen. -->
<!-- SCREENSHOT/GIF: Pipeline-Lauf Scrape -> Filter -> Anschreiben -> Gmail-Entwurf, nur Demo-Daten. -->

<img src="docs/images/tschobbo.jpeg" alt="TschoBBo, das JoBBoT-Maskottchen" width="320">

<sub>TschoBBo, das Maskottchen. Maskottchen mit KI generiert.</sub>

## Die vier Zeilen

- **Warum:** Bewerben ist jeden Tag dieselbe Schleife: Portale öffnen, Anzeigen lesen, Unpassendes aussortieren, Brief schreiben, Adresse suchen, senden. Ich wollte diese Schleife automatisieren, ohne Lebenslauf, Mails und Bewerbungen an einen Cloud-Dienst zu geben.
- **Was ich gebaut habe:** Eine TypeScript-Pipeline mit einem Adapter pro Jobportal, Regex- und LLM-Filter, einem Anschreiben-Generator auf llama.cpp, einer React-Review-UI auf einem schlichten `node:http`-Server, Gmail-Entwurf und -Sync über IMAP/SMTP, Nachfassen, Kalender und einem Bewerbungsnachweis fürs AMS.
- **Der schwierige Teil:** Ein LLM lokal auf meinem eigenen Laptop zum Laufen bringen und so lange abstimmen, bis die Ergebnisse gut genug waren. Ich habe mehrere Modelle mit denselben Testjobs verglichen (eines erfand Fähigkeiten, eines lief in Timeouts, eines wuchs im RAM ohne Ende), die gesamte LLM-Schicht von Ollama auf llama.cpp hinter eine Provider-Schnittstelle umgebaut und einen Wächter geschrieben (`lib/llm/exklusiv.ts`), der höchstens N Modelle geladen lässt und vorher fragt, wie viel RAM das nächste braucht. Für die Qualität geht ein abgelehnter Brief samt Ablehnungsgrund zurück ans Modell.
- **Als Nächstes:** Ein Demo-Modus mit Beispieldaten, damit man die UI ohne Lebenslauf, Gmail-Konto und laufendes Modell ausprobieren kann.

Gebaut mit Claude Code als Helfer. Ich entscheide, prüfe und teste.

## Funktionen

- Scraper für karriere.at, devjobs.at, LinkedIn (standardmäßig aus), AMS, jobs.at und sieben Remote-Quellen, alle hinter einer `ScraperAdapter`-Schnittstelle mit eigenem Such-Schema pro Portal.
- Zwei Filter: Regex (offline, ohne LLM) und "JEV", ein lokales Klassifizierer-Modell; Urteile `matched`, `offstack`, `brutal`, von Hand überschreibbar. Ein Reiter "Streitfälle" vergleicht beide Filter.
- Anschreiben mit lokalem Modell, inklusive Neuversuch, der dem Modell den Ablehnungsgrund der letzten Antwort mitgibt.
- Sechs feste Lebenslauf-Fassungen, pro Job gewählt, deutsch und englisch.
- Gmail per App-Passwort: legt echte Entwürfe an und liest das Postfach nur lesend, um Antworten und Absagen zuzuordnen.
- Job-Lebenszyklus `new -> triaged -> generated -> freigegeben -> postausgang -> gesendet`, eine JSON-Datei pro Job.
- Duplikaterkennung, Offline-Archiv für abgelaufene Anzeigen, Nachfass-Entwürfe, Kalender, druckbarer Bewerbungsnachweis.
- Chat-Maskottchen TschoBBo, das Läufe starten und Einstellungen ändern kann, aber nur über eine Bestätigungs-Karte; Anzeigen und Mails gelten als Daten, nicht als Anweisungen.
- Persönliche Daten bleiben aus git heraus (Lebenslauf, Briefe, Logs, Mail-Events und Chat-Protokolle sind gitignored; nur `*.example.*`-Vorlagen sind eingecheckt).

## Tech-Stack

TypeScript (Node >= 22, gestartet mit `tsx`), React 19, esbuild, `node:http`, Playwright (browserbasierte Scraper), imapflow, nodemailer, llama.cpp (`llama-server` im Router-Modus), `node:test`. 101 Testdateien.

## Schnellstart

```bash
npm install
npx playwright install chromium        # nur für die browserbasierten Scraper
cp config/profile.example.json config/profile.json   # eigene Daten eintragen
cp .env.example .env                   # Gmail-Adresse + App-Passwort (optional, nötig für Entwürfe)
npm run check                          # llama-server erreichbar, Presets da?
npm run scrape                         # alle in config/sources.json aktiven Quellen scrapen
npm run filter                         # neue Jobs filtern
npm run anschreiben                    # Anschreiben erzeugen
npm run build:ui && npm run ui         # Review-UI auf http://localhost:3000
npm test
```

llama.cpp und die Modelle (Gemma für Briefe, Bespoke Nimble 9B für den "JEV"-Filter) werden wie in [`howToUse.md`](howToUse.md) beschrieben eingerichtet. Das ausführliche Handbuch liegt in [`docs/handbook.md`](docs/handbook.md) (englisch: [`docs/handbook.en.md`](docs/handbook.en.md)).

## Projektstruktur

```
scrapers/   ein Adapter pro Jobportal
lib/        Filter, Anschreiben, Mail, LLM-Provider, Lebenszyklus-Logik
mail/       Gmail-Transport (IMAP/SMTP)
scripts/    CLI-Einstiege und UI-Server mit Routen
ui/         React-Frontend
storage/    JSON-Store (eine Datei pro Job)
config/     Quellen, Standort, Filterregeln, llama.cpp-Presets, *.example.json-Vorlagen
test/       node:test-Suiten und kleine, selbst gebaute Fixtures
docs/       Handbuch, Architektur, ADR, Build-Log, CLI-Referenz
```

## Verantwortungsvolle Nutzung

JoBBoT liest öffentliche Stellenanzeigen und einige Firmenverzeichnisse nach Kontaktadressen. Es gibt sich mit einem eigenen User-Agent (`JoBBoT/0.1`) zu erkennen, LinkedIn ist standardmäßig ausgeschaltet. Nutze es nur dort, wo Bedingungen und robots-Regeln des Portals es erlauben, halte die Anfragerate niedrig (die Scraper pausieren zwischen Seiten und weichen bei HTTP 429 zurück) und prüfe die Bedingungen jedes Portals, das du aktivierst. Gesendet wird nie automatisch: der Bot bereitet einen Gmail-Entwurf vor, abschicken tust du. Alles läuft lokal, nichts geht an einen LLM-Dienst.

## Lizenz

Alle Rechte vorbehalten. Der Code ist nur zum Lesen und Begutachten öffentlich; es wird keine Erlaubnis erteilt, ihn zu nutzen, zu kopieren, zu ändern oder weiterzugeben. Siehe [LICENSE](LICENSE). Die Test-Fixtures unter `test/fixtures/` sind erfundene Beispiele, keine echten Stellenanzeigen.
