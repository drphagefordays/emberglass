#!/usr/bin/env python3
"""
EMBERGLASS Sprite & Reliquary Packer (Pure-Black Chiaroscuro Normalized).
Slices 4x2 animated sprite sheets and circular bronze reliquary atlases from
assets/sprites-raw/emberglass/, normalizes faint JPG dark-floor compression to
pure #000000 so chiaroscuro metalwork blends cleanly inside recessed iron sockets,
auto-registers animation frames to a shared bounding box, derives cohesive
companion medallions & Ex Libris crests using the same riveted bronze & wax
photography, and writes WebP assets to web/public/sprites/ and sprites/.
"""

from __future__ import annotations

import shutil
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "sprites-raw" / "emberglass"
OUT_DIR = ROOT / "web" / "public" / "sprites"
ROOT_SPRITES_DIR = ROOT / "sprites"


def normalize_black_floor(img: Image.Image, floor: int = 14) -> Image.Image:
    """Crush faint near-black JPG compression seams cleanly to pure (0,0,0)."""
    rgb = img.convert("RGB")
    lut = [0 if i <= floor else int(((i - floor) / (255 - floor)) * 255) for i in range(256)]
    return rgb.point(lut * 3)


def content_bbox(img: Image.Image, thresh: int = 16) -> tuple[int, int, int, int] | None:
    gray = img.convert("L")
    mask = gray.point(lambda p: 255 if p > thresh else 0)
    return mask.getbbox()


def slice_grid(src_path: Path, cols: int, rows: int, floor: int = 14) -> list[Image.Image]:
    img = Image.open(src_path).convert("RGB")
    w, h = img.size
    cw = w / cols
    ch = h / rows
    cells: list[Image.Image] = []
    for r in range(rows):
        for c in range(cols):
            box = (
                round(c * cw) + 2,
                round(r * ch) + 2,
                round((c + 1) * cw) - 2,
                round((r + 1) * ch) - 2,
            )
            cells.append(normalize_black_floor(img.crop(box), floor=floor))
    return cells


def fit_square(img: Image.Image, size: int = 192, pad_ratio: float = 0.92) -> Image.Image:
    bbox = content_bbox(img)
    cropped = img.crop(bbox) if bbox else img
    pad = int(size * pad_ratio)
    scale = min(pad / max(1, cropped.width), pad / max(1, cropped.height))
    nw = max(1, round(cropped.width * scale))
    nh = max(1, round(cropped.height * scale))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", (size, size), (0, 0, 0))
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2))
    return canvas


def pack_animated_strip(
    src_path: Path,
    out_path: Path,
    cols: int = 4,
    rows: int = 2,
    frame_w: int = 192,
    frame_h: int = 192,
    floor: int = 14,
) -> list[Image.Image]:
    cells = slice_grid(src_path, cols, rows, floor=floor)

    union_box: tuple[int, int, int, int] | None = None
    for cell in cells:
        bbox = content_bbox(cell)
        if not bbox:
            continue
        if union_box is None:
            union_box = bbox
        else:
            union_box = (
                min(union_box[0], bbox[0]),
                min(union_box[1], bbox[1]),
                max(union_box[2], bbox[2]),
                max(union_box[3], bbox[3]),
            )

    strip = Image.new("RGB", (frame_w * len(cells), frame_h), (0, 0, 0))
    for i, cell in enumerate(cells):
        cropped = cell.crop(union_box) if union_box else cell
        pad_w = int(frame_w * 0.94)
        pad_h = int(frame_h * 0.94)
        scale = min(pad_w / max(1, cropped.width), pad_h / max(1, cropped.height))
        nw = max(1, round(cropped.width * scale))
        nh = max(1, round(cropped.height * scale))
        resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
        ox = i * frame_w + (frame_w - nw) // 2
        oy = (frame_h - nh) // 2
        strip.paste(resized, (ox, oy))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    strip.save(out_path, "WEBP", quality=92, method=6)
    print(f"[strip] {src_path.name} -> {out_path.relative_to(ROOT)} ({strip.width}x{strip.height})")
    return cells


def frame_in_bronze_ring(ring_donor: Image.Image, center_img: Image.Image, size: int = 192, tint: tuple[float, float, float] = (1.0, 1.0, 1.0)) -> Image.Image:
    """Place a photographic reliquary subject inside the exact riveted bronze ring from our atlas."""
    ring = fit_square(ring_donor, size=size, pad_ratio=0.92)
    inner = fit_square(center_img, size=int(size * 0.72), pad_ratio=0.94)
    if tint != (1.0, 1.0, 1.0):
        r, g, b = inner.split()
        r = r.point(lambda p: min(255, int(p * tint[0])))
        g = g.point(lambda p: min(255, int(p * tint[1])))
        b = b.point(lambda p: min(255, int(p * tint[2])))
        inner = Image.merge("RGB", (r, g, b))

    # Build circular mask for the interior cavity of the riveted bronze ring
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    inset = int(size * 0.165)
    draw.ellipse((inset, inset, size - inset, size - inset), fill=255)

    # Dark slate backing inside cavity + centered photographic subject
    cavity = Image.new("RGB", (size, size), (12, 13, 13))
    ox = (size - inner.width) // 2
    oy = (size - inner.height) // 2
    cavity.paste(inner, (ox, oy))
    return Image.composite(cavity, ring, mask)


def tint_rgb(img: Image.Image, mult: tuple[float, float, float], contrast: float = 1.05) -> Image.Image:
    r, g, b = img.convert("RGB").split()
    r = r.point(lambda p: min(255, int(p * mult[0])))
    g = g.point(lambda p: min(255, int(p * mult[1])))
    b = b.point(lambda p: min(255, int(p * mult[2])))
    out = Image.merge("RGB", (r, g, b))
    return ImageEnhance.Contrast(out).enhance(contrast)


def pack_surfaces() -> None:
    surf_dir = OUT_DIR / "surfaces"
    surf_dir.mkdir(parents=True, exist_ok=True)

    table = RAW_DIR / "evidence-table-plate.jpg"
    if table.exists():
        img = Image.open(table).convert("RGB")
        img.thumbnail((1600, 900), Image.Resampling.LANCZOS)
        dest = surf_dir / "evidence-table-plate.webp"
        img.save(dest, "WEBP", quality=84, method=6)
        print(f"[surface] {table.name} -> {dest.relative_to(ROOT)} ({img.width}x{img.height})")

    oak = RAW_DIR / "archive-oak-grain.jpg"
    if oak.exists():
        img = Image.open(oak).convert("RGB")
        img.thumbnail((1200, 675), Image.Resampling.LANCZOS)
        dest = surf_dir / "archive-oak-grain.webp"
        img.save(dest, "WEBP", quality=82, method=6)
        print(f"[surface] {oak.name} -> {dest.relative_to(ROOT)} ({img.width}x{img.height})")

    corner = RAW_DIR / "iron-filigree-corner.jpg"
    if corner.exists():
        img = normalize_black_floor(Image.open(corner), floor=18)
        bbox = content_bbox(img, thresh=18)
        if bbox:
            # Keep anchored to top-left while trimming empty right/bottom slack
            side = max(bbox[2], bbox[3]) + 8
            side = min(side, img.width, img.height)
            img = img.crop((0, 0, side, side))
        img.thumbnail((256, 256), Image.Resampling.LANCZOS)
        dest = surf_dir / "iron-filigree-corner.webp"
        img.save(dest, "WEBP", quality=90, method=6)
        print(f"[surface] {corner.name} -> {dest.relative_to(ROOT)} ({img.width}x{img.height})")


def main() -> None:
    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Animated 8-frame WebP strips
    crest_cells = pack_animated_strip(
        RAW_DIR / "emberglass-crest-sheet.jpg",
        OUT_DIR / "emberglass-crest.webp",
        4, 2, frame_w=160, frame_h=160,
    )
    folio_cells = pack_animated_strip(
        RAW_DIR / "tba-chained-folio-sheet.jpg",
        OUT_DIR / "tba-chained-folio.webp",
        4, 2, frame_w=192, frame_h=272,
    )
    wax_cells = pack_animated_strip(
        RAW_DIR / "wax-seal-stamp-sheet.jpg",
        OUT_DIR / "wax-seal-stamp.webp",
        4, 2, frame_w=160, frame_h=160,
    )
    compass_cells = pack_animated_strip(
        RAW_DIR / "scrying-compass-sheet.jpg",
        OUT_DIR / "scrying-compass.webp",
        4, 2, frame_w=128, frame_h=128,
    )
    pack_animated_strip(
        RAW_DIR / "hearth-wyrm-sheet.jpg",
        OUT_DIR / "hearth-wyrm.webp",
        4, 2, frame_w=224, frame_h=168,
        floor=12,
    )
    parcel_cells = pack_animated_strip(
        RAW_DIR / "sealed-parcel-sheet.jpg",
        OUT_DIR / "sealed-parcel.webp",
        4, 2, frame_w=224, frame_h=168,
    )

    # 2. All 11 Dark-Reliquary Subgenre Medallions + 1 Weekly Curio Medallion
    sub_dir = OUT_DIR / "subgenres"
    sub_dir.mkdir(parents=True, exist_ok=True)
    primary_names = [
        "dragons-mythic-beasts",
        "elemental-spellcraft",
        "cozy-tavern-hearth",
        "whimsical-folklore",
        "gaslamp-manners",
        "arcane-mystery",
        "cozy-whodunit",
        "locked-room-puzzle",
    ]
    relic_cells = slice_grid(RAW_DIR / "subgenre-relics-dark-1.jpg", 4, 2)
    for cell, name in zip(relic_cells, primary_names):
        emblem = fit_square(cell, size=192, pad_ratio=0.92)
        emblem.save(sub_dir / f"{name}.webp", "WEBP", quality=92, method=6)

    # Cohesive companion medallions using the exact riveted bronze ring + real Nano Banana subjects
    ring_donor = relic_cells[5]  # clean symmetrical riveted bronze ring
    # historical-mystery: tarnished silver-tinted antique pocket compass inside riveted bronze ring
    hist_med = frame_in_bronze_ring(ring_donor, compass_cells[1], size=192, tint=(0.95, 0.96, 1.04))
    hist_med.save(sub_dir / "historical-mystery.webp", "WEBP", quality=92, method=6)

    # bibliomystery: illuminated chained leather folio inside riveted bronze ring
    biblio_med = frame_in_bronze_ring(ring_donor, folio_cells[3], size=192, tint=(1.05, 1.0, 0.94))
    biblio_med.save(sub_dir / "bibliomystery.webp", "WEBP", quality=92, method=6)

    # atmospheric-noir: rain-slate verdigris-patina streetlamp medallion
    noir_med = tint_rgb(fit_square(relic_cells[4], size=192, pad_ratio=0.92), (0.76, 0.94, 1.08), contrast=1.12)
    noir_med.save(sub_dir / "atmospheric-noir.webp", "WEBP", quality=92, method=6)

    # dark-romantasy: blood-rose crimson dragon-key wax signet framed inside riveted bronze ring
    romantasy_med = frame_in_bronze_ring(ring_donor, wax_cells[7], size=192, tint=(1.12, 0.86, 0.98))
    romantasy_med.save(sub_dir / "dark-romantasy.webp", "WEBP", quality=92, method=6)

    # wildcard-curiosity: ember-cracked sealed parcel framed inside riveted bronze ring
    curio_med = frame_in_bronze_ring(ring_donor, parcel_cells[3], size=192, tint=(1.06, 0.98, 0.94))
    curio_med.save(sub_dir / "wildcard-curiosity.webp", "WEBP", quality=92, method=6)
    print(f"[atlas] Packed 13 dark-reliquary medallions in {sub_dir.relative_to(ROOT)}")

    # 3. 6 Ex Libris Profile Crests (drawn directly from our real wax-seal & cast-bronze photography)
    patch_dir = OUT_DIR / "patches"
    patch_dir.mkdir(parents=True, exist_ok=True)
    crest_sources = [
        ("patch-1", wax_cells[7], (1.05, 0.96, 0.96)),     # The Blood Wyrm Seal (dried crimson wax)
        ("patch-2", relic_cells[0], (1.08, 0.98, 0.88)),   # The Cinder Drake (blackened dragon skull)
        ("patch-3", relic_cells[7], (0.94, 0.98, 1.04)),   # The Iron Key (skeleton key & mortise)
        ("patch-4", relic_cells[3], (0.92, 1.04, 1.02)),   # The Bone Moth (crescent & death's-head moth)
        ("patch-5", relic_cells[5], (1.04, 1.0, 0.92)),    # The Arcane Loupe (brass magnifier & rune key)
        ("patch-6", crest_cells[3], (1.05, 0.98, 0.92)),   # The Ember Astrolabe (coiled brass dragon prism)
    ]
    for pid, src_img, tint in crest_sources:
        crest = tint_rgb(fit_square(src_img, size=160, pad_ratio=0.92), tint, contrast=1.04)
        crest.save(patch_dir / f"{pid}.webp", "WEBP", quality=92, method=6)
    print(f"[atlas] Packed 6 Ex Libris crests in {patch_dir.relative_to(ROOT)}")

    # 4. Diegetic surface plates
    pack_surfaces()

    # Mirror web/public/sprites -> root sprites/ for static GitHub Pages parity
    if ROOT_SPRITES_DIR.exists():
        shutil.rmtree(ROOT_SPRITES_DIR)
    shutil.copytree(OUT_DIR, ROOT_SPRITES_DIR)
    print(f"[sync] Mirrored {OUT_DIR.relative_to(ROOT)} -> {ROOT_SPRITES_DIR.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
