# Last Orders (working name)

**Find retiring AI model IDs in your code before they break.** One command scans your repo for OpenAI
(and, as a preview, Anthropic) model IDs that are being shut down. For each one it tells you the
shutdown date, the replacement the provider recommends, and the code changes the new model needs.

> **Heads-up:** OpenAI removes **GPT-4o, GPT-4o mini, GPT-4.1 and GPT-4.1 mini** from the API on
> **14 January 2027** and recommends `gpt-6-luna`. In our tests, `gpt-6-luna` rejects `max_tokens`, and it
> rejects tool calls on Chat Completions unless `reasoning_effort` is `"none"`. So changing the model name
> isn't enough. The scan flags both.

The scan is free. You don't need an account or an API key, and your code never leaves your machine.

## Install

```bash
pipx install lastorders        # or: pip install lastorders
```

You need Python 3.10 or later.

## Scan

```bash
lastorders scan .              # scan the current repo
lastorders scan path/to/repo --out scan-results
lastorders scan . --offline    # no network at all (uses the bundled migration pack)
```

You get `scan.md`, a readable report, and `scan.json`, the same data for tools. They go in `lastorders-out/`, or wherever `--out` points. Each finding includes:

- **File, line and model ID**, from code (Python, R, R Markdown, Quarto, JS, TS, PHP, Rust, C#, Go, EJS, shell, Makefiles, Jupyter notebooks, `.http` request files, `<script>` blocks and quoted values such as `<option value>` in HTML and Django templates, and extensionless scripts with a shebang), `.env` files, YAML, JSON, TOML, `*.example` config templates and docs (including MDX and Cursor `.mdc` rules)
- **Shutdown date and recommended replacement**, from the provider's published deprecations
- **Risk level**. High means the date is close or has passed, or the new model needs a code change your
  code doesn't have yet, such as `max_tokens` becoming `max_completion_tokens`, `reasoning_effort` for tools
  and `temperature`, or an unsupported endpoint
- **Fine-tuned models** (`ft:...`), listed separately. They shut down with their base model and can't be
  swapped automatically.
- **Models chosen by environment variable** (`os.getenv("OPENAI_MODEL")`), so you can check the
  values you have deployed
- **SDKs detected**: the official `openai` and `anthropic` clients, LangChain and plain HTTP

Useful flags:

| Flag | What it does |
|---|---|
| `--fail-on-high` | exit code 2 if anything is high risk (for CI) |
| `--include-generated` | also scan generated, minified and vendored files (one summary line each by default; they do not fail CI) |
| `--no-docs` | skip `.md` / `.txt` files |
| `--pack openai` | only use some providers' packs (default: all) |
| `--offline` | use the bundled pack only; makes no network calls |
| `--format json` | print the summary as JSON |
| `--summary-file F` / `--annotations` | CI outputs (used by the GitHub Action) |

## Fix preview

`swap` and `fix` print a per-file summary of model IDs that would change. They do not print a diff, and they do not write one.

```bash
lastorders fix .
# app/summarise.py: 1 change (gpt-4o-2024-08-06 -> gpt-6-luna)
```

The preview can be smaller than the scan table. It skips docs unless you pass `--include-docs`, and it leaves alone any ID it can't rename safely (for example where renaming would create a duplicate key or list entry).

## GitHub Action

Add `.github/workflows/model-scan.yml`:

```yaml
name: Model retirement scan
on:
  pull_request:
  schedule: [{ cron: "0 7 * * 1" }]   # weekly, so new deprecations show up without code changes
permissions:
  contents: read
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: burntandtoast/lastorders@v0.4.14
        with:
          fail-on-high: "true"
```

The Action posts a summary table to the job page, marks findings inline on the PR and uploads `scan.json`
as an artifact. Inputs:

| Input | Default | |
|---|---|---|
| `path` | `.` | folder to scan |
| `fail-on-high` | `false` | fail the job on high-risk findings |
| `include-docs` | `true` | scan `.md`/`.txt` |
| `annotations` | `true` | inline PR annotations |
| `packs` | all | e.g. `openai,anthropic` |
| `offline` | `false` | bundled pack only, no network |
| `packs-url` | built-in | override the pack URL |
| `version` | action source | install this version from PyPI instead |
| `python-version` | `3.12` | |
| `fix-preview` | `false` | also print the per-file model summary (does not write a patch) |
| `artifact-name` | `lastorders-scan` | |

Outputs: `total`, `high` and `report-dir`.

## Migration packs: where the data comes from

What the scanner knows lives in **migration packs**, versioned JSON files with one pack per provider. Each pack
holds the model IDs and aliases, shutdown dates, replacements, call-site patterns, and parameter and endpoint
rules. Every fact links to the provider's documentation and the date we checked it. Rules we confirmed
against the live API are marked `live-tested`, and anything we assumed is marked `inferred`.

- **OpenAI**: full pack. The default mapping lists the 14 Jan 2027 GPT-4o / GPT-4.1 batch with replacement `gpt-6-luna`, and the 23 Oct 2026 chat and reasoning models with `gpt-5.6-luna`, `gpt-5.6-sol` or `gpt-5.6-terra`. For those three replacements, live-tested on 16 Oct 2026 (`probes/probe_56-result.json`), `gpt-6-luna` and the 5.6 models need Chat Completions `max_tokens` renamed to `max_completion_tokens`, and `reasoning_effort` set to `none` where the call uses temperature (other than 1), `top_p`, `logprobs` or tools. Responses calls with those parameters are flagged. `reasoning_effort` `max` is flagged. `o1-pro` (the documented substitute is `gpt-5.6-sol` with `reasoning.mode: pro`), `gpt-image-1` and fine-tunes are flagged, not rewritten. Models that have already shut down, including the 28 Sep 2026 batch and the 23 Jul 2026 batch, are reported as already retired.
- **Anthropic**: Claude API retirement dates from Anthropic's model deprecations page, plus the undated
  `claude-sonnet-4-5` alias (from the Sonnet 4.5 model page), which retires with `claude-sonnet-4-5-20250929` on
  30 Nov 2026. In a file that also names another provider's model, sampling-parameter rules are checked on the
  call that holds the model id, so a `temperature` on an OpenAI call in the same file doesn't flag a Claude call.
  Amazon Bedrock and Google Cloud dates for Claude are not covered.
- **Google**: Vertex AI and the Gemini API, flag-only. On Vertex, `gemini-2.5-pro`, `gemini-2.5-flash` and `gemini-2.5-flash-lite` retired on 20 Oct 2026. On the Gemini API, `gemini-2.5-pro` auto-routes to `gemini-3.8-flash` and `gemini-2.5-flash` auto-routes to `gemini-3.5-flash-lite` on 1 Dec 2026; `gemini-2.5-flash-lite` is not deprecated there. `gemini-live-2.5-flash-native-audio` retires on Vertex on 13 Dec 2026; the model versions table lists no replacement ID. `gemini-2.5-flash-image` shuts down on 15 Mar 2027 on both, replacement `gemini-3.1-flash-lite-image`. A file that uses Vertex is high risk when that schedule's shutdown is within 30 days or already past. A file with no Vertex signal uses the Gemini API schedule for Pro and Flash (same 30-day rule) and stays informational for Flash-Lite and the live model. Nothing is rewritten automatically.
- Azure OpenAI and Bedrock: planned

The tool checks for a newer pack once a day and falls back to the copy bundled with the package.
`lastorders packs list` shows which version and source you're using. The format is documented in
[docs/PACKS.md](docs/PACKS.md), with a JSON Schema in `migration_kit/pack_data/pack.schema.json`.

## Privacy and network use

- The scan runs **entirely on your machine**. Your code and prompts are never uploaded.
- **The tool has no telemetry, analytics or tracking.** (Our website counts visits anonymously with Cloudflare Web Analytics: no cookies, no ads, no tracking across sites.)
- The tool only ever contacts us to **download the latest migration pack** (a plain GET of a static JSON file,
  with no identifiers).
- `--offline` (or `LASTORDERS_OFFLINE=1`) turns off all network access and uses the bundled pack.

## Licence

The free scan is [MIT](LICENSE): the scanner, migration packs and CLI.

## Limitations

- Detection uses pattern matching. Model names built at runtime or stored in a database won't be found;
  env-var lookups are listed so you can check them.
- A pack is only as current as its `updated` date. Always check the provider's documentation before acting.
- The scan names retiring model IDs. Review every change before you apply it.
- The free scan can show a finding as a plain replacement that the free `fix` / `swap` preview will not count, so the scan report
  can overstate the size of the change. The scan doesn't run swap's duplicate-key and duplicate-id checks, and the preview
  skips docs unless you pass `--include-docs`. In our test on 38 public repos, 274 rows showed as plain replacements
  but were kept by swap (119 in one repo, 35 and 18 in two others). The free `lastorders fix .` (or `swap .`) preview uses the
  real plan and shows the actual per-file count.
- Generated, minified and vendored files are skipped by both scan and the preview. Check generated registries by hand.

---

Made by [Burnt & Toast Studios](https://burntandtoast.com). Not affiliated with OpenAI or Anthropic.
