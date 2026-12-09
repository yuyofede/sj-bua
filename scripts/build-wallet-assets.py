#!/usr/bin/env python3
"""Lager Apple Wallet-bildene fra nettstedets egne logo- og fotofiler.

Kjør fra sjobua-lillesand/:  python3 scripts/build-wallet-assets.py

Bildene som lages er:
  wallet/apple/model/icon.png / @2x / @3x     (29, 58, 87 px)
  wallet/apple/model/logo.png / @2x           (160x50, 320x100)
  wallet/apple/model/strip.png / @2x / @3x    (375x123, 750x246, 1125x369)
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
MODEL = ROOT / "wallet" / "apple" / "model"
NIGHT = (11, 30, 31, 255)


def emblem() -> Image.Image:
    """Henter ut merket (utan ordmerket) fra den hvite logoen."""
    logo = Image.open(ROOT / "assets" / "images" / "logo-blanco.png").convert("RGBA")
    # Alpha-boksen til merket slutter rundt y=598; ordmerket begynner rundt y=605.
    return logo.crop((96, 56, 776, 606))


def fit(image: Image.Image, box_w: int, box_h: int) -> Image.Image:
    ratio = min(box_w / image.width, box_h / image.height)
    size = (max(1, round(image.width * ratio)), max(1, round(image.height * ratio)))
    return image.resize(size, Image.LANCZOS)


def make_icon(mark: Image.Image, size: int) -> Image.Image:
    scale = 8  # tegn stort og skaler ned for rene kanter
    canvas = Image.new("RGBA", (size * scale, size * scale), NIGHT)
    inner = fit(mark, int(size * scale * 0.78), int(size * scale * 0.78))
    canvas.alpha_composite(
        inner,
        ((canvas.width - inner.width) // 2, (canvas.height - inner.height) // 2),
    )
    return canvas.resize((size, size), Image.LANCZOS)


def make_logo(mark: Image.Image, width: int, height: int) -> Image.Image:
    scale = 4
    canvas = Image.new("RGBA", (width * scale, height * scale), (0, 0, 0, 0))
    inner = fit(mark, canvas.width, int(canvas.height * 0.94))
    canvas.alpha_composite(
        inner,
        ((canvas.width - inner.width) // 2, (canvas.height - inner.height) // 2),
    )
    return canvas.resize((width, height), Image.LANCZOS)


def make_strip(width: int, height: int) -> Image.Image:
    photo = Image.open(ROOT / "assets" / "img" / "hero-1400.webp").convert("RGBA")
    target_ratio = width / height
    crop_h = round(photo.width / target_ratio)
    top = max(0, round((photo.height - crop_h) * 0.45))
    photo = photo.crop((0, top, photo.width, min(photo.height, top + crop_h)))
    photo = fit(photo, width, height)

    # Mørk tone og en myk overgang fra venstre, slik at logoteksten får ro.
    shade = Image.new("RGBA", photo.size, (9, 24, 25, 108))
    photo.alpha_composite(shade)
    gradient = Image.new("L", photo.size, 0)
    draw = ImageDraw.Draw(gradient)
    for x in range(photo.width):
        alpha = int(150 * max(0.0, 1 - x / (photo.width * 0.82)))
        draw.line([(x, 0), (x, photo.height)], fill=alpha)
    dark = Image.new("RGBA", photo.size, (7, 20, 21, 255))
    photo = Image.composite(dark, photo, gradient.filter(ImageFilter.GaussianBlur(18)))
    return photo


def main() -> None:
    MODEL.mkdir(parents=True, exist_ok=True)
    mark = emblem()

    for size in (29, 58, 87):
        name = "icon.png" if size == 29 else f"icon@{size // 29}x.png"
        make_icon(mark, size).save(MODEL / name)

    make_logo(mark, 160, 50).save(MODEL / "logo.png")
    make_logo(mark, 320, 100).save(MODEL / "logo@2x.png")

    make_strip(375, 123).save(MODEL / "strip.png")
    make_strip(750, 246).save(MODEL / "strip@2x.png")
    make_strip(1125, 369).save(MODEL / "strip@3x.png")

    print(f"Skrev Apple Wallet-bilder til {MODEL}")


if __name__ == "__main__":
    main()
