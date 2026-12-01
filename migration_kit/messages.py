"""User-facing copy for the free scan and the free fix/swap preview, in ONE place.

Edit the wording here; the code that prints it only fills in the {placeholders}. Product names and
URLs come from brand.py. Last Orders is a free scan: passive output must not sell a paid patch,
point at /#pricing, or send people to /buy.
"""
from . import brand

SITE_SHORT = brand.SITE_URL.removeprefix("https://")          # lastorders.burntandtoast.com
SITE_LINK = brand.SITE_URL
REMIND_URL = f"{brand.SITE_URL}/#remind"
REMIND_SHORT = f"{SITE_SHORT}/#remind"
CONTACT_EMAIL = "hello@burntandtoast.com"
CLI = brand.CLI_NAME

# Kept as empty/deprecated aliases so older tests that imported them can be updated in this branch.
# Do not use these in new copy.
PRICE = ""
PRICING_URL = f"{brand.SITE_URL}/#scan"
PRICING_SHORT = f"{SITE_SHORT}/#scan"
DONE_FOR_YOU = ""

# ---------------------------------------------------------------- terminal: `scan`
# Rows shown in the terminal before "and N more in scan.md".
SCAN_MAX_ROWS = 5

SCAN_FOUND = "Found {n} retiring model {ids} in {files} {file_word} ({risks}). Fine-tunes: {fine_tunes}."
SCAN_SOONEST = "Soonest shutdown: {model} on {date}, in {days} {day_word}. Calls to it fail after that."
SCAN_ALREADY = "Already shut down: {model} on {date}. Calls to it fail now."
SCAN_ROW = "  {where:<{w1}}  {change:<{w2}}  {date}"
SCAN_MORE = "  and {n} more in {md}"
SCAN_REPORT = "Full report: {md} (and {json_name})"
SCAN_NEXT_STEPS = (
    "Next steps\n"
    "  See what would change (free):  " + CLI + " fix {repo}\n"
    "  More about the scan:  " + SITE_SHORT)

SCAN_CLEAN_IDS = "Scanned {files} {file_word}: no retiring model IDs found. Nothing to do today."
SCAN_CLEAN_UNLISTED = "{n} model {ids} {is_are} not on any retirement list yet ({models}). Details: {md}"
SCAN_CLEAN_NONE = "Scanned {files} {file_word}: no AI model IDs found, so nothing here is retiring."
SCAN_CLEAN_BLIND_SPOT = ("The scan can't see model names built at runtime or stored in a database. "
                         "If you set the model that way, check its live value.")
SCAN_REMIND = "Want an email before the next shutdown date? " + REMIND_SHORT
# Soft line after a successful scan. Brief only: the CLI has no profession branch, so it never pitches Listing Writer.
BRIEF_CLI_URL = ("https://burntandtoast.com/brief/lo?utm_source=lastorders&utm_medium=cli"
                 "&utm_campaign=lo-scan-brief-2026-11&utm_content=post-scan-cli")
SCAN_BRIEF = "The Burnt Brief is the studio's free Monday note on AI that actually ships. " + BRIEF_CLI_URL
MD_BRIEF = "The Burnt Brief is the studio's free Monday note on AI that actually ships. <" + BRIEF_CLI_URL + ">"
SCAN_PARAM_ONLY = "{n} API parameter {item_word} to check (not a retiring model ID). Details: {md}"
SCAN_PACKS = "  packs: {packs}"      # printed with --verbose (always in scan.md)

# ---------------------------------------------------------------- scan.md and the Action job summary
MD_NEXT_STEPS = [
    "## Next steps",
    "",
    "- **See what would change, free:** `" + CLI + " fix .` shows the real per-file count. It skips docs "
    "unless you pass `--include-docs`, and it leaves alone any ID it can't rename safely (for example where renaming "
    "would create a duplicate entry), so it can be smaller than the table above.",
    "- **The scan is free:** " + SITE_LINK,
]
# {next} is filled from the packs' headline migrations, e.g. "Anthropic retires Claude Sonnet 4.5 on the
# Claude API, 30 November 2026".
MD_CLEAN = ("**No retiring model IDs found.** Nothing to do today. Next announced shutdown: {next}. "
            "Get an email before the next one: <" + REMIND_URL + ">")
MD_CLEAN_NO_NEXT = ("**No retiring model IDs found.** Nothing to do today. "
                    "Get an email before the next shutdown date: <" + REMIND_URL + ">")
SUMMARY_FOOTER = ("<sub>" + brand.PRODUCT_NAME + " free scan, scanned {scanned_on}, "
                  + SITE_SHORT + ", packs: {packs}</sub>")

# ---------------------------------------------------------------- `fix` / `swap` preview without a licence
PREVIEW_COUNT = "{n} {change_word} in {files} {file_word}. Anything the fix can't change safely goes on a must-review list instead of being guessed."
PREVIEW_PITCH = (
    "This is a free preview. It does not write a patch.\n"
    "  " + CLI + " scan {repo}          or  " + SITE_SHORT)

# ---------------------------------------------------------------- paid command without a key
NEEDS_LICENCE_TAIL = ("The scan is free and needs no licence. Last Orders is a free scan only. "
                      "See " + SITE_LINK)

# ---------------------------------------------------------------- `--help`
HELP_SCAN = "free: find retiring model IDs in a repo"
HELP_FIX = "free preview of what would change; does not write a patch"
HELP_SWAP = "free preview of model ID changes; does not write a patch"
HELP_VERBOSE = "also print the migration packs used"


def plural(n: int, one: str, many: str | None = None) -> str:
    return one if n == 1 else (many or one + "s")
