# JoB.BoT

🇬🇧 English · [🇩🇪 Deutsch](README.de.md)

A local-first pipeline that scrapes job listings, filters them with a local LLM, drafts cover letters and prepares the application email in Gmail. It runs on your own machine with llama.cpp, no cloud LLM, and you press send yourself.

<!-- SCREENSHOT: job browser UI with demo data (folder list, fit verdicts, a cover-letter review). No real companies or mail addresses. -->
<!-- SCREENSHOT/GIF: pipeline run Scrape -> Filter -> Cover letter -> Gmail draft, demo data only. -->

<img src="docs/images/tschobbo.jpeg" alt="TschoBBo, the JoBBoT mascot" width="320">

<sub>TschoBBo, the mascot. Mascot generated with AI.</sub>

## The four lines

- **Why:** Applying for jobs is the same loop every day: open portals, read listings, discard what does not fit, write a letter, find an address, send. I wanted that loop automated without handing my CV, my mails and my applications to a cloud service.
- **What I built:** A TypeScript pipeline with one adapter per job portal, a regex and an LLM filter, a cover-letter generator on llama.cpp, a React review UI on a plain `node:http` server, Gmail draft/sync over IMAP/SMTP, follow-ups, a calendar and an application record for the Austrian AMS.
- **The hard part:** Getting a local LLM to run on my own laptop and tuning it until the results were good enough. I compared several models on the same test jobs (one invented skills, one timed out, one kept growing in RAM), moved the whole LLM layer from Ollama to llama.cpp behind a provider interface, and wrote a guard (`lib/llm/exklusiv.ts`) that keeps at most N models loaded and asks first how much RAM the next one needs. For quality, a rejected letter goes back to the model together with the reason it was rejected.
- **Next:** A demo mode with sample data, so the UI can be tried without a CV, a Gmail account or a running model.

Built with Claude Code as a helper. I decide, review and test.

## Features

- Scrapers for karriere.at, devjobs.at, LinkedIn (off by default), AMS, jobs.at and seven remote-job sources, all behind one `ScraperAdapter` interface with a per-portal query schema.
- Two filters: a regex strategy (offline, no LLM) and "JEV", a local classifier model; verdicts `matched`, `offstack`, `brutal`, overridable by hand. A "disputed cases" tab compares both filters.
- Cover letters with a local model, with a retry that tells the model why its last answer was rejected.
- Six fixed CV variants chosen per job, German and English.
- Gmail via app password: creates real drafts, reads the inbox read-only to match replies and rejections.
- Job lifecycle `new -> triaged -> generated -> freigegeben -> postausgang -> gesendet`, one JSON file per job.
- Duplicate detection, offline archive for dead listings, follow-up drafts, calendar, printable application record.
- Chat mascot TschoBBo that can start runs and change settings, but only through a confirmation card; listings and mails are treated as data, not instructions.
- Personal data stays out of git (CV, letters, logs, mail events and chat logs are gitignored; only `*.example.*` templates are committed).

## Tech stack

TypeScript (Node >= 22, run with `tsx`), React 19, esbuild, `node:http`, Playwright (browser-based scrapers), imapflow, nodemailer, llama.cpp (`llama-server` in router mode), `node:test`. 101 test files.

## Quick start

```bash
npm install
npx playwright install chromium        # only for the browser-based scrapers
cp config/profile.example.json config/profile.json   # fill in your own data
cp .env.example .env                   # Gmail address + app password (optional, needed for drafts)
npm run check                          # llama-server reachable, presets present?
npm run scrape                         # scrape all sources enabled in config/sources.json
npm run filter                         # filter new jobs
npm run anschreiben                    # generate cover letters
npm run build:ui && npm run ui         # review UI at http://localhost:3000
npm test
```

llama.cpp and the models (Gemma for letters, Bespoke Nimble 9B for the "JEV" filter) are set up as described in [`howToUse.md`](howToUse.md). The long reference manual is in [`docs/handbook.en.md`](docs/handbook.en.md) (German: [`docs/handbook.md`](docs/handbook.md)). The other files in `docs/` are in German.

## Project structure

```
scrapers/   one adapter per job portal
lib/        filter, cover letters, mail, LLM providers, lifecycle logic
mail/       Gmail transport (IMAP/SMTP)
scripts/    CLI entry points and the UI server with its routes
ui/         React frontend
storage/    JSON store (one file per job)
config/     sources, location, filter rules, llama.cpp presets, *.example.json templates
test/       node:test suites and small hand-made fixtures
docs/       handbook, architecture, ADR, build log, CLI reference
```

## Responsible use

JoBBoT reads public job listings and a few company directories for contact addresses. It identifies itself with its own User-Agent (`JoBBoT/0.1`) and LinkedIn is switched off by default. Use it only where the portal's terms and robots rules allow it, keep the request rate low (the scrapers pause between pages and back off on HTTP 429) and check the terms of every portal you enable. Sending is never automatic: the bot prepares a Gmail draft and you send it. Everything runs locally; nothing is uploaded to an LLM service.

## License

All rights reserved. The code is public for reading and review only; no permission is granted to use, copy, modify or distribute it. See [LICENSE](LICENSE). The test fixtures under `test/fixtures/` are invented examples, not real job ads.
