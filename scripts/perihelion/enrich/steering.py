"""
In-memory anonymized steering consumer for weekly enrichment (`scripts/enrich.py`).

Fetches the aggregate, vault-stripped steering signal from the private
`reading-sync` Cloudflare Worker (`GET /v1/steering-aggregate/<app>`) using
`SCAN_STEERING_SECRET`.

Privacy invariant:
- Steering weights and authors are merged ONLY into in-memory copies used to
  guide backlist/forthcoming sweeps, embeddings, PageRank candidates, and HyDE
  queries.
- This module NEVER writes personal data, steering weights, or private authors
  back into `data/taste.json` or `data/authors.json`.
"""

from __future__ import annotations

import copy
import json
import os
import re
import urllib.error
import urllib.request
from typing import Any

USER_AGENT = "emberglass-enrich-steering/1 (privacy-preserving catalogue enrichment)"
TIMEOUT_SECONDS = 15.0
MAX_TOTAL_AUTHORS = 80
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,47}$")


def _norm_name(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", (name or "").lower())


def fetch_aggregate_steering(
    *,
    url: str | None = None,
    secret: str | None = None,
    log=print,
) -> dict[str, Any] | None:
    """Fetch anonymized aggregate steering JSON if URL + secret are configured."""
    target_url = (url if url is not None else os.environ.get("SCAN_STEERING_URL", "")).strip()
    token = (secret if secret is not None else os.environ.get("SCAN_STEERING_SECRET", "")).strip()
    if not target_url or not token:
        return None
    if not target_url.startswith("https://"):
        log("Steering: skipped (SCAN_STEERING_URL must use https://)")
        return None

    req = urllib.request.Request(
        target_url,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
            "User-Agent": USER_AGENT,
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT_SECONDS) as resp:
            if getattr(resp, "status", 200) != 200:
                log(f"Steering: HTTP {getattr(resp, 'status', '?')}, falling back to repo baseline")
                return None
            raw = resp.read(262_144).decode("utf-8", errors="replace")
            data = json.loads(raw)
            if not isinstance(data, dict):
                return None
            return data
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as exc:
        log(f"Steering: unavailable ({exc}), falling back to repo baseline")
        return None


def apply_steering_in_memory(
    authors: list[dict[str, Any]],
    taste: dict[str, Any],
    payload: dict[str, Any] | None,
) -> tuple[list[dict[str, Any]], dict[str, Any], dict[str, Any]]:
    """Return in-memory steered copies of `(authors, taste)` plus summary stats.

    Original inputs are never mutated and nothing is ever persisted to disk.
    """
    eff_authors = copy.deepcopy(authors)
    eff_taste = copy.deepcopy(taste)
    if not payload or not isinstance(payload, dict):
        return eff_authors, eff_taste, {"applied": False}

    active_vaults = int(payload.get("active_vaults") or 0)
    if active_vaults <= 0:
        return eff_authors, eff_taste, {"applied": False, "active_vaults": 0}

    weights_updated = 0
    tag_weights = eff_taste.setdefault("tag_weights", {})
    raw_weights = payload.get("tag_weights")
    if isinstance(raw_weights, dict):
        for raw_key, raw_val in raw_weights.items():
            if not isinstance(raw_key, str) or not SLUG_RE.match(raw_key):
                continue
            try:
                val = float(raw_val)
            except (TypeError, ValueError):
                continue
            if not (0.0 < val < 10.0):
                continue
            clamped = round(max(0.2, min(3.0, val)), 3)
            if raw_key in tag_weights and isinstance(tag_weights[raw_key], dict):
                tag_weights[raw_key]["weight"] = clamped
            else:
                label = " ".join(part.capitalize() for part in raw_key.split("-"))
                tag_weights[raw_key] = {"label": label, "weight": clamped}
            weights_updated += 1

    raw_focus = payload.get("discovery_focus")
    if isinstance(raw_focus, list):
        clean_focus = [
            k for k in raw_focus if isinstance(k, str) and SLUG_RE.match(k) and k in tag_weights
        ][:6]
        if clean_focus:
            eff_taste["discovery_focus"] = clean_focus

    by_id = {str(a.get("id", "")).lower(): a for a in eff_authors}
    by_norm = {_norm_name(str(a.get("name", ""))): a for a in eff_authors}
    authors_added = 0
    raw_authors = payload.get("authors")
    if isinstance(raw_authors, list):
        for entry in raw_authors:
            if len(eff_authors) >= MAX_TOTAL_AUTHORS:
                break
            if not isinstance(entry, dict):
                continue
            name = str(entry.get("name") or "").strip()
            aid = str(entry.get("id") or "").strip().lower()
            if len(name) < 2 or not aid:
                continue
            norm = _norm_name(name)
            existing = by_id.get(aid) or by_norm.get(norm)
            tier = "core" if entry.get("tier") == "core" else "watchlist"
            tags = [
                t
                for t in (entry.get("tags") if isinstance(entry.get("tags"), list) else [])
                if isinstance(t, str) and SLUG_RE.match(t)
            ][:4]
            if existing:
                if existing.get("tier") == "watchlist" and tier == "core":
                    existing["tier"] = "core"
                continue
            new_author = {
                "id": aid,
                "name": name,
                "tier": tier,
                "tags": tags,
                "similar_to": [],
            }
            eff_authors.append(new_author)
            by_id[aid] = new_author
            by_norm[norm] = new_author
            authors_added += 1

    return eff_authors, eff_taste, {
        "applied": True,
        "active_vaults": active_vaults,
        "weights_updated": weights_updated,
        "authors_added": authors_added,
        "focus": eff_taste.get("discovery_focus", []),
    }
