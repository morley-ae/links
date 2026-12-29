#!/usr/bin/env python3
"""Generate clean-URL static pages (scenepacks/<slug>/index.html) with custom
Open Graph / Discord / WhatsApp preview metadata for every pack.

Run after updating packs.json or featured.json:
    python3 scenepacks/build-pages.py
"""

from __future__ import annotations

import html
import json
import re
from pathlib import Path

SITE_ORIGIN = "https://morleyae.com"
SCENEPACKS_DIR = Path(__file__).resolve().parent
TEMPLATE_PATH = SCENEPACKS_DIR / "index.html"
PACKS_PATH = SCENEPACKS_DIR / "data" / "packs.json"
FEATURED_PATH = SCENEPACKS_DIR / "data" / "featured.json"


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "pack"


def default_slug(pack: dict) -> str:
    if pack.get("slug"):
        return pack["slug"]
    pack_id = pack.get("id", "")
    # Clean common prefixes/suffixes for short readable URLs
    cleaned = re.sub(r"^(sotr-|the100-|the-rookie-)", "", pack_id)
    cleaned = re.sub(r"-4k$", "", cleaned)
    return slugify(cleaned or pack.get("character", pack_id))


def build_pack_html(
    template: str,
    *,
    slug: str,
    title: str,
    description: str,
    cover_rel: str,
) -> str:
    canonical = f"{SITE_ORIGIN}/scenepacks/{slug}/"
    cover_url = f"{SITE_ORIGIN}/scenepacks/{cover_rel.lstrip('/')}"

    page = template

    # Replace title & description
    page = re.sub(
        r"<title>.*?</title>",
        f"<title>{html.escape(title)} — morley.ae</title>",
        page,
        count=1,
        flags=re.S,
    )
    page = re.sub(
        r'<meta name="description" content="[^"]*">',
        f'<meta name="description" content="{html.escape(description, quote=True)}">',
        page,
        count=1,
    )

    # Replace OG tags and inject Twitter card tags
    og_block = "\n".join(
        [
            f'  <meta property="og:type" content="website">',
            f'  <meta property="og:url" content="{html.escape(canonical, quote=True)}">',
            f'  <meta property="og:title" content="{html.escape(title, quote=True)} — morley.ae">',
            f'  <meta property="og:description" content="{html.escape(description, quote=True)}">',
            f'  <meta property="og:image" content="{html.escape(cover_url, quote=True)}">',
            f'  <meta name="twitter:card" content="summary">',
            f'  <meta name="twitter:title" content="{html.escape(title, quote=True)} — morley.ae">',
            f'  <meta name="twitter:description" content="{html.escape(description, quote=True)}">',
            f'  <meta name="twitter:image" content="{html.escape(cover_url, quote=True)}">',
            f'  <link rel="canonical" href="{html.escape(canonical, quote=True)}">',
        ]
    )
    page = re.sub(
        r'  <meta property="og:type".*?<meta property="og:image"[^>]*>',
        og_block,
        page,
        count=1,
        flags=re.S,
    )

    # Adjust relative asset paths for 1-level deeper directory (scenepacks/<slug>/)
    page = page.replace('href="../assets/', 'href="../../assets/')
    page = page.replace('src="../assets/', 'src="../../assets/')
    page = page.replace('href="../"', 'href="../../"')
    page = page.replace('href="style.css"', 'href="../style.css"')
    page = page.replace('src="app.js"', 'src="../app.js"')

    # Tag <body> with base path and target pack slug
    page = page.replace(
        "<body>",
        f'<body data-base="../" data-pack="{html.escape(slug, quote=True)}">',
        1,
    )

    return page


def main() -> None:
    template = TEMPLATE_PATH.read_text(encoding="utf-8")
    packs = json.loads(PACKS_PATH.read_text(encoding="utf-8"))
    featured = json.loads(FEATURED_PATH.read_text(encoding="utf-8")) if FEATURED_PATH.exists() else None

    generated: list[str] = []

    if featured and featured.get("enabled"):
        slug = featured.get("slug") or slugify(featured.get("id", "featured"))
        title = featured["title"]
        parts = [
            featured.get("subtitle", ""),
            featured.get("duration", ""),
            featured.get("size", ""),
            featured.get("price", ""),
        ]
        desc = " · ".join(p for p in parts if p)
        out_dir = SCENEPACKS_DIR / slug
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "index.html").write_text(
            build_pack_html(
                template,
                slug=slug,
                title=title,
                description=desc,
                cover_rel=featured["cover"],
            ),
            encoding="utf-8",
        )
        generated.append(slug)

    for pack in packs:
        slug = default_slug(pack)
        title = f"{pack['character']} ({pack.get('resolution', 'HD')})"
        parts = [
            pack.get("fandom", ""),
            pack.get("duration", ""),
            pack.get("size", ""),
            "Free Scenepack",
        ]
        desc = " · ".join(p for p in parts if p)
        out_dir = SCENEPACKS_DIR / slug
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "index.html").write_text(
            build_pack_html(
                template,
                slug=slug,
                title=title,
                description=desc,
                cover_rel=pack["cover"],
            ),
            encoding="utf-8",
        )
        generated.append(slug)

    print(f"Generated {len(generated)} clean-URL pack pages:")
    for s in generated:
        print(f"  /scenepacks/{s}/")


if __name__ == "__main__":
    main()
