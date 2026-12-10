#!/usr/bin/env python3
"""Série Google Play / Apple : UI réelle + bénéfice, mock-up frontal."""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "outputs" / "store-play-product-v1"
SRC = OUT / "source-ui"
APPLE = (1320, 2868)
GOOGLE = (1080, 1920)
FEATURE = (1024, 500)
ORANGE = (255, 107, 53)
AMBER = (247, 147, 30)


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    path = Path("/System/Library/Fonts/Avenir Next.ttc")
    return ImageFont.truetype(str(path), size, index=0 if bold else 7)


def gradient(size, top, bottom):
    canvas = Image.new("RGB", size, top)
    draw = ImageDraw.Draw(canvas)
    for y in range(size[1]):
        t = y / max(1, size[1] - 1)
        color = tuple(int(top[i] * (1 - t) + bottom[i] * t) for i in range(3))
        draw.line((0, y, size[0], y), fill=color)
    return canvas


def hex_rgb(value: str) -> tuple[int, int, int]:
    value = value.lstrip("#")
    return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))


def add_orbs(canvas, accent):
    base = canvas.convert("RGBA")
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    w, h = canvas.size
    draw.ellipse((-w * 0.4, h * 0.35, w * 0.7, h * 1.05), fill=(*accent, 70))
    draw.ellipse((w * 0.35, -h * 0.1, w * 1.25, h * 0.45), fill=(*ORANGE, 38))
    return Image.alpha_composite(base, layer.filter(ImageFilter.GaussianBlur(max(24, w // 18))))


def wrap(draw, text, face, max_width):
    lines, current = [], ""
    for word in text.split():
        candidate = word if not current else f"{current} {word}"
        if draw.textbbox((0, 0), candidate, font=face)[2] <= max_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return "\n".join(lines)


def phone_mockup(screen: Image.Image, target_h: int) -> Image.Image:
    screen = screen.convert("RGB")
    ratio = screen.width / screen.height
    inner_h = target_h - 56
    inner_w = round(inner_h * ratio)
    bezel = 14
    island_h = 22
    width = inner_w + bezel * 2
    height = inner_h + bezel * 2 + 8
    phone = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(phone)
    draw.rounded_rectangle((0, 0, width - 1, height - 1), radius=42, fill=(28, 30, 32, 255))
    draw.rounded_rectangle((2, 2, width - 3, height - 3), radius=40, fill=(18, 19, 21, 255))
    inner = screen.resize((inner_w, inner_h), Image.Resampling.LANCZOS)
    mask = Image.new("L", inner.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, inner_w - 1, inner_h - 1), radius=28, fill=255)
    phone.paste(inner, (bezel, bezel + 4), mask)
    ix0, iy0 = width // 2 - 42, 12
    draw.rounded_rectangle((ix0, iy0, ix0 + 84, iy0 + island_h), radius=12, fill=(8, 8, 10, 255))
    return phone


def compose(size, slide, source: Path) -> Image.Image:
    top = hex_rgb(slide["colors"][0])
    accent = hex_rgb(slide["colors"][1])
    canvas = add_orbs(
        gradient(size, top, tuple(max(0, c - 18) for c in accent)),
        accent,
    )
    draw = ImageDraw.Draw(canvas)
    w, h = size
    compact = h < 2200
    pad = round(w * 0.07)
    brand_face = font(round(w * 0.028), True)
    draw.text(((w - draw.textbbox((0, 0), "WINELIO", font=brand_face)[2]) / 2, round(h * 0.035)), "WINELIO", font=brand_face, fill=(255, 228, 214, 255))
    y = round(h * 0.07)
    title_face = font(round(w * (0.072 if compact else 0.078)), True)
    title = wrap(draw, slide["title"], title_face, w - pad * 2)
    tb = draw.multiline_textbbox((0, 0), title, font=title_face, spacing=round(w * 0.008), align="center")
    draw.multiline_text(((w - (tb[2] - tb[0])) / 2, y), title, font=title_face, fill="white", spacing=round(w * 0.008), align="center")
    y = y + (tb[3] - tb[1]) + round(w * 0.03)
    sub_face = font(round(w * 0.034))
    subtitle = wrap(draw, slide["subtitle"], sub_face, w - pad * 2)
    sb = draw.multiline_textbbox((0, 0), subtitle, font=sub_face, spacing=round(w * 0.01), align="center")
    draw.multiline_text(((w - (sb[2] - sb[0])) / 2, y), subtitle, font=sub_face, fill=(255, 244, 238, 230), spacing=round(w * 0.01), align="center")
    y = y + (sb[3] - sb[1]) + round(h * 0.025)
    bottom_margin = round(h * 0.08)
    phone = phone_mockup(Image.open(source), target_h=h - y - bottom_margin)
    x = (w - phone.width) // 2
    shadow = Image.new("RGBA", phone.size, (0, 0, 0, 0))
    shadow.putalpha(phone.getchannel("A").filter(ImageFilter.GaussianBlur(22)).point(lambda a: int(a * 0.45)))
    canvas.alpha_composite(shadow, (x + 10, y + 18))
    canvas.alpha_composite(phone, (x, y))
    footer = font(round(w * 0.026), True)
    tag = "Recommandez. Connectez. Gagnez."
    fb = draw.textbbox((0, 0), tag, font=footer)
    draw.text(((w - (fb[2] - fb[0])) / 2, h - round(h * 0.038)), tag, font=footer, fill=(*AMBER, 255))
    return canvas.convert("RGB")


def feature_graphic(slide, source: Path) -> Image.Image:
    canvas = add_orbs(
        gradient(FEATURE, hex_rgb(slide["colors"][0]), hex_rgb(slide["colors"][1])),
        hex_rgb(slide["colors"][1]),
    )
    draw = ImageDraw.Draw(canvas)
    draw.text((48, 48), "WINELIO", font=font(22, True), fill=(255, 228, 214, 255))
    draw.multiline_text((48, 92), "Vos recommandations\nont de la valeur.", font=font(42, True), fill="white", spacing=4)
    draw.text((48, 210), "Recommandez. Connectez. Gagnez.", font=font(22, True), fill=(*AMBER, 255))
    draw.text((48, 430), "Suivez chaque affaire jusqu’au paiement.", font=font(20), fill=(255, 244, 238, 230))
    phone = phone_mockup(Image.open(source), target_h=460)
    canvas.alpha_composite(phone, (FEATURE[0] - phone.width - 36, 20))
    return canvas.convert("RGB")


def contact_sheet(paths: list[Path], dest: Path):
    sheet = Image.new("RGB", (1680, 780), (22, 16, 18))
    draw = ImageDraw.Draw(sheet)
    draw.text((48, 28), "Winelio — série Google Play", font=font(42, True), fill="white")
    draw.text((50, 84), "UI réelle · bénéfice en une phrase · mock-up frontal", font=font(24), fill="#D9C8C0")
    x = 48
    for path in paths:
        im = Image.open(path).convert("RGB")
        im.thumbnail((280, 500), Image.Resampling.LANCZOS)
        sheet.paste(im, (x, 140))
        x += 310
    dest.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(dest, "PNG", optimize=True)


def main():
    config = json.loads((OUT / "config.json").read_text(encoding="utf-8"))
    google_dir = OUT / "google-play-1080x1920"
    apple_dir = OUT / "apple-iphone-6.9-1320x2868"
    google_dir.mkdir(parents=True, exist_ok=True)
    apple_dir.mkdir(parents=True, exist_ok=True)
    google_paths = []
    for slide in config["slides"]:
        source = SRC / slide["source"]
        google = compose(GOOGLE, slide, source)
        apple = compose(APPLE, slide, source)
        google.save(google_dir / slide["name"], "PNG", optimize=True)
        apple.save(apple_dir / slide["name"], "PNG", optimize=True)
        google_paths.append(google_dir / slide["name"])
    feature_graphic(config["slides"][0], SRC / config["slides"][0]["source"]).save(
        google_dir / "feature-graphic-1024x500.png", "PNG", optimize=True
    )
    contact_sheet(google_paths, OUT / "preview-contact-sheet.png")
    print(f"OK {len(google_paths)} Google + {len(google_paths)} Apple + feature graphic")


if __name__ == "__main__":
    main()
