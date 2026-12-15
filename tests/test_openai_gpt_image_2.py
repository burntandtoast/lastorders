"""OpenAI pack 2026.12.15.1: flag-only retirement for gpt-image-2.

Exact ids only. gpt-image-2 must not retire gpt-image-2.5-* or gpt-image-2.6-* replacements.
"""
import datetime as dt
import hashlib
import json

from conftest import ROOT
from migration_kit.fixer import plan_fixes
from migration_kit.packs import load_packs
from migration_kit.scanner import scan
from migration_kit.swapper import format_preview, mapping_from_packs
from migration_kit.swapper import plan as swap_plan

TODAY = dt.date(2026, 12, 15)
SHUTDOWN = "2027-02-10"
REPLACEMENT = "gpt-image-2.6-sunburst or gpt-image-2.6-flare"
RETIRING = ("gpt-image-2", "gpt-image-2-2026-04-21")
KEPT = ("gpt-image-2.5-sunburst", "gpt-image-2.6-flare")
OLD_IMAGE = ("gpt-image-1", "gpt-image-1-mini", "gpt-image-1.5", "chatgpt-image-latest")
OLD_REPLACEMENT = "gpt-image-2.5-sunburst or gpt-image-2.5-flare"


def _pack():
    return json.loads((ROOT / "migration_kit" / "pack_data" / "openai.json").read_text())


def _row(mid):
    return next(m for m in _pack()["models"] if m["id"] == mid)


def test_rows_are_exact_flag_only_and_old_replacements_stay():
    data = _pack()
    assert data["version"] == "2026.12.15.1"
    assert data["updated"] == "2026-12-15"
    assert data["pack_format"] == 1
    for mid in RETIRING:
        row = _row(mid)
        assert row["shutdown"] == SHUTDOWN
        assert row["replacement"] == REPLACEMENT
        assert row["map_automatically"] is False
        assert row["confidence"] == "confirmed"
        assert row["source"] == "deprecations"
        assert row["section"] == "Upcoming deprecations"
        assert row["note"] == "Image model. Do not map to a text model."
        assert row.get("match", "exact") == "exact"
        assert "migration" not in row
    for mid in OLD_IMAGE:
        assert _row(mid)["replacement"] == OLD_REPLACEMENT
    packs = load_packs(offline=True)
    pack = packs.get("openai")
    assert "gpt-image-2" not in {p.id for p in pack.prefixes}
    exact = pack.lookup("gpt-image-2")
    dated = pack.lookup("gpt-image-2-2026-04-21")
    assert exact.id == "gpt-image-2" and exact.shutdown == SHUTDOWN and exact.kind != "family"
    assert dated.id == "gpt-image-2-2026-04-21" and dated.kind != "family"
    assert "prefix" not in (exact.note + dated.note).lower()
    assert pack.lookup("gpt-image-2.5-sunburst") is None
    assert pack.lookup("gpt-image-2.6-flare") is None
    assert pack.lookup("gpt-image-2.5-flare") is None
    assert pack.lookup("gpt-image-2.6-sunburst") is None
    mapping = mapping_from_packs(packs)
    assert not set(RETIRING) & set(mapping.replacements)
    assert "gpt-image-2.6-sunburst" not in mapping.replacements
    assert "gpt-image-2.6-flare" not in mapping.replacements
    for mid in RETIRING:
        assert mid not in mapping.replacements.values()


def test_scan_flags_both_ids_and_swap_fix_preview_leaves_them(tmp_path):
    (tmp_path / "app.py").write_text(
        "from openai import OpenAI\n"
        "c = OpenAI()\n"
        'c.images.generate(model="gpt-image-2")\n'
        'c.images.generate(model="gpt-image-2-2026-04-21")\n'
        'keep = "gpt-image-2.5-sunburst"\n'
        'keep2 = "gpt-image-2.6-flare"\n'
    )
    original = (tmp_path / "app.py").read_text()
    packs = load_packs(offline=True)
    findings = scan(tmp_path, packs=packs, today=TODAY).findings
    retiring = [f for f in findings if f.shutdown]
    assert {f.model for f in retiring} == set(RETIRING)
    for f in retiring:
        assert f.provider == "openai"
        assert f.shutdown == SHUTDOWN
        assert f.suggested == REPLACEMENT
        assert f.auto_swap is False and f.no_swap_reason == "flag_only"
        assert "Image model. Do not map to a text model." in f.notes
        assert any("Flag-only" in n for n in f.notes)
    kept = [f for f in findings if f.model in KEPT]
    assert {f.model for f in kept} == set(KEPT)
    for f in kept:
        assert f.shutdown is None and f.category == "not_listed"
        assert any("Not listed as retiring" in n for n in f.notes)
    assert not any(f.model.startswith("gpt-image-2.") and f.shutdown for f in findings)
    mapping = mapping_from_packs(packs)
    swapped = swap_plan(tmp_path, mapping, packs)
    preview = format_preview([(c.file, c.old, c.new) for c in swapped.changes])
    assert preview == "No model IDs would change."
    assert "app.py" not in swapped.new_contents
    fixed = plan_fixes(tmp_path, packs)
    assert fixed.new_contents.get("app.py", original) == original
    flags = [i for i in fixed.items if i.rule == "flag-only"]
    assert {i.model for i in flags} == set(RETIRING)
    assert all(i.status == "manual" and i.target == REPLACEMENT for i in flags)


def test_hosted_openai_pack_matches_bundled_copy():
    raw = (ROOT / "migration_kit" / "pack_data" / "openai.json").read_bytes()
    assert (ROOT / "site" / "v1" / "packs" / "openai.json").read_bytes() == raw
    index = json.loads((ROOT / "site" / "v1" / "index.json").read_text())
    entry = next(e for e in index["packs"] if e["provider"] == "openai")
    assert entry["version"] == "2026.12.15.1"
    assert entry["pack_format"] == 1
    assert entry["sha256"] == hashlib.sha256(raw).hexdigest()
