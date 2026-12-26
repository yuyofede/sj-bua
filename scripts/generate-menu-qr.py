#!/usr/bin/env python3
"""Lager QR-koden til den digitale menyen (meny.html).

Krever: python3 -m pip install "qrcode[pil]"

Kjør fra sjobua-lillesand/:
  python3 scripts/generate-menu-qr.py
  python3 scripts/generate-menu-qr.py https://sjobualillesand.no/meny.html

Standard-URL er Vercel-adressen som er live i dag. Bytt når domenet
sjobualillesand.no peker på nettstedet, og generer filene på nytt.
"""

import sys
from pathlib import Path

import qrcode
from qrcode.constants import ERROR_CORRECT_Q

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "qr"
URL = sys.argv[1] if len(sys.argv) > 1 else "https://sj-bua.vercel.app/meny.html"
DARK = (11, 30, 31)
LIGHT = (251, 247, 239)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    qr = qrcode.QRCode(version=None, error_correction=ERROR_CORRECT_Q, border=4)
    qr.add_data(URL)
    qr.make(fit=True)

    modules = qr.modules
    size = qr.modules_count
    total = size + 8
    path = []
    for y in range(size):
        x = 0
        while x < size:
            if modules[y][x]:
                start = x
                while x < size and modules[y][x]:
                    x += 1
                path.append(f"M{start + 4},{y + 4}h{x - start}v1h-{x - start}z")
            else:
                x += 1

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total} {total}" '
        f'width="1200" height="1200" role="img" aria-label="QR-kode til Sjøbua-menyen">\n'
        f'  <rect width="{total}" height="{total}" fill="#fbf7ef"/>\n'
        f'  <path d="{" ".join(path)}" fill="#0b1e1f"/>\n'
        f"</svg>\n"
    )
    (OUT / "meny-qr.svg").write_text(svg, encoding="utf-8")

    qr_png = qrcode.QRCode(version=None, error_correction=ERROR_CORRECT_Q, box_size=24, border=4)
    qr_png.add_data(URL)
    qr_png.make(fit=True)
    png = qr_png.make_image(fill_color=DARK, back_color=LIGHT)
    png.save(OUT / "meny-qr.png")

    print(f"Skrev {OUT / 'meny-qr.svg'} og {OUT / 'meny-qr.png'} for {URL}")


if __name__ == "__main__":
    main()
