"""Gera public/downloads/moura-conector.zip a partir de wordpress/moura-conector.

Rodar sempre que o plugin mudar: python scripts/empacotar-conector.py
"""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "wordpress" / "moura-conector"
TARGET = ROOT / "public" / "downloads" / "moura-conector.zip"

TARGET.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(TARGET, "w") as z:
    for file in sorted(SOURCE.glob("*.php")):
        # Data fixa: sem mudança no código, o .zip sai idêntico. Barra normal: o Linux exige.
        info = ZipInfo(f"moura-conector/{file.name}", (2026, 1, 1, 0, 0, 0))
        info.compress_type = ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        z.writestr(info, file.read_bytes().replace(b"\r\n", b"\n"))
print(f"{TARGET.relative_to(ROOT)}: {TARGET.stat().st_size} bytes")
