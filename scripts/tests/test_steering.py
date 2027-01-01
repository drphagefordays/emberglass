from __future__ import annotations

from perihelion.enrich import steering


def test_apply_steering_in_memory_does_not_mutate_originals():
    base_authors = [
        {"id": "naomi-novik", "name": "Naomi Novik", "tier": "watchlist", "tags": ["dragons-mythic-beasts"]},
        {"id": "muted-author", "name": "Muted Author", "tier": "muted", "tags": ["arcane-mystery"]},
    ]
    base_taste = {
        "tag_weights": {"arcane-mystery": {"label": "Arcane Mystery", "weight": 1.0}},
        "discovery_focus": ["arcane-mystery"],
    }
    payload = {
        "active_vaults": 2,
        "discovery_focus": ["dark-romantasy", "arcane-mystery"],
        "tag_weights": {"arcane-mystery": 1.5, "dark-romantasy": 1.4},
        "authors": [
            {"id": "naomi-novik", "name": "Naomi Novik", "tier": "core", "tags": ["dragons-mythic-beasts"]},
            {"id": "muted-author", "name": "Muted Author", "tier": "core", "tags": ["arcane-mystery"]},
            {"id": "rebecca-ross", "name": "Rebecca Ross", "tier": "core", "tags": ["dark-romantasy"]},
        ],
    }

    eff_authors, eff_taste, stats = steering.apply_steering_in_memory(base_authors, base_taste, payload)
    assert stats["applied"] is True
    assert stats["authors_added"] == 1
    assert len(base_authors) == 2
    assert base_authors[0]["tier"] == "watchlist"
    by_id = {a["id"]: a for a in eff_authors}
    assert by_id["naomi-novik"]["tier"] == "core"
    assert by_id["muted-author"]["tier"] == "muted"
    assert "rebecca-ross" in by_id
    assert eff_taste["discovery_focus"] == ["dark-romantasy", "arcane-mystery"]
