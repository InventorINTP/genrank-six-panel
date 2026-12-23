#!/usr/bin/env python3
"""페이지별 Open Graph 이미지(1200×630) 생성 스크립트 — 개발용 도구.

필요: Python 3 + Pillow + fonttools (런타임 의존성 아님)
  python3 scripts/og-pages.py

scripts/og-data.json(대표 페이지 14개의 제목·수치 — 2026-12-23 라이브 API 응답 기준)을 읽어
public/og/*.png 를 만듭니다. 고정색 면과 규칙선만 쓰고 그라데이션·이모지는 쓰지 않습니다.
기본 이미지 public/og.png 는 scripts/og-image.py 가 만듭니다.
"""

import json
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT_WOFF2 = ROOT / "public" / "fonts" / "PretendardVariable.woff2"
DATA = Path(__file__).resolve().parent / "og-data.json"
OUT_DIR = ROOT / "public" / "og"
TMP_TTF = Path("/tmp/pretendard-for-og-pages.ttf")

PAPER = (244, 241, 232)
INK = (20, 21, 15)
INK_2 = (59, 60, 51)
MUTED = (102, 100, 90)
LINE = (201, 195, 177)
ACCENT = (176, 65, 28)
ACCENT_SOFT = (246, 226, 216)
GREEN = (27, 91, 68)
GREEN_SOFT = (225, 237, 228)
HI = (242, 204, 75)

SLUGS = {
    "home": "home",
    "vs/aestura-2-vs-토리든": "vs-aestura-2-vs-toriden",
    "vs/토리든-vs-라운드랩": "vs-toriden-vs-roundlab",
    "vs/설화수-vs-iope": "vs-seolhwasu-vs-iope",
    "vs/dr-g-vs-이니스프리": "vs-drg-vs-innisfree",
    "b/aestura-2": "b-aestura-2",
    "b/토리든": "b-toriden",
    "b/라운드랩": "b-roundlab",
    "b/설화수": "b-seolhwasu",
    "b/iope": "b-iope",
    "b/dr-g": "b-dr-g",
    "b/이니스프리": "b-innisfree",
    "c/products-beauty-skincare": "c-products-beauty-skincare",
    "c/products-beauty-cleansing": "c-products-beauty-cleansing",
}

SHORT = {
    "GPT-6 Luna": "GPT-6",
    "Naver AI Briefing": "네이버 브리핑",
    "Claude Haiku 5.5": "Claude",
    "Gemini 3.5 Flash-Lite": "Gemini",
    "Google AI Overviews": "Google AI 개요",
    "Naver AI Tab": "네이버 AI탭",
}


def load_font(size: int, weight: str) -> ImageFont.FreeTypeFont:
    if not TMP_TTF.exists():
        f = TTFont(str(FONT_WOFF2))
        f.flavor = None
        f.save(str(TMP_TTF))
    font = ImageFont.truetype(str(TMP_TTF), size)
    try:
        font.set_variation_by_name(weight)
    except Exception:
        pass
    return font


def text_w(draw: ImageDraw.ImageDraw, text: str, font) -> int:
    box = draw.textbbox((0, 0), text, font=font)
    return box[2] - box[0]


def fit_font(draw, text, weight, size, max_width, min_size=26):
    while size > min_size:
        f = load_font(size, weight)
        if text_w(draw, text, f) <= max_width:
            return f
        size -= 4
    return load_font(min_size, weight)


def draw_page(key: str, page: dict) -> None:
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    # 위쪽 규칙선 + 브랜드
    d.rectangle([0, 0, W, 10], fill=INK)
    d.rectangle([64, 44, 100, 80], fill=INK)
    d.text((82, 62), "G", font=load_font(26, "Black"), fill=HI, anchor="mm")
    d.text((116, 62), "AI 진열장 플레이북", font=load_font(24, "ExtraBold"), fill=INK, anchor="lm")
    d.text((W - 64, 62), "genrank-six-panel.pages.dev" + page.get("path", "/"), font=load_font(17, "Medium"), fill=MUTED, anchor="rm")

    # 종류 표시
    kind = "비교 플레이북" if key.startswith("vs/") else "브랜드 사각지대" if key.startswith("b/") else "카테고리 순위" if key.startswith("c/") else "이번 주 비교"
    kicker = page.get("kicker") or f"GenRank.com 데이터 · {kind}"
    d.text((64, 104), kicker, font=load_font(20, "Bold"), fill=ACCENT)

    # 제목
    title = page["title"]
    tf = fit_font(d, title, "Black", 62, W - 128)
    d.text((64, 134), title, font=tf, fill=INK)

    # 부제 2줄
    d.text((64, 224), page["sub"], font=load_font(24, "SemiBold"), fill=INK_2)
    sub2 = page.get("sub2", "")
    d.text((64, 260), sub2[:70], font=load_font(22, "SemiBold"), fill=INK)

    # 6칸 진열대 — AI 서비스별 언급 수 (비교: A/B 두 막대, 브랜드: 한 막대)
    shelves = page.get("shelves")
    y0 = 322
    if shelves:
        cw, gap = 160, 18
        x0 = 64
        label = load_font(17, "Bold")
        num = load_font(19, "ExtraBold")
        flip = page.get("flip")
        for i, (name, a, b) in enumerate(shelves[:6]):
            x = x0 + i * (cw + gap)
            hot = flip and (name == flip or SHORT.get(name) == SHORT.get(flip)) and key in ("home",) or (flip and name == flip)
            d.text((x, y0), SHORT.get(name, name), font=label, fill=ACCENT if hot else INK_2)
            top = y0 + 30
            if b is None:
                val = a or 0
                d.rectangle([x, top, x + cw, top + 128], fill=ACCENT_SOFT if val == 0 else PAPER, outline=ACCENT if hot else LINE, width=4 if hot else 2)
                d.text((x + 12, top + 12), f"{val}" if val else "0", font=num, fill=ACCENT if val == 0 else INK)
                d.rectangle([x + 12, top + 96, x + 12 + int(max(0, min(1, val / 20)) * (cw - 24)), top + 114], fill=GREEN if val else ACCENT)
            else:
                d.rectangle([x, top, x + cw, top + 128], fill=PAPER, outline=ACCENT if hot else LINE, width=4 if hot else 2)
                d.text((x + 10, top + 10), f"A {a}", font=num, fill=GREEN)
                d.text((x + 10, top + 40), f"B {b}", font=num, fill=ACCENT)
                d.rectangle([x + 10, top + 82, x + 10 + int(max(0, min(1, a / 20)) * (cw - 20)), top + 96], fill=GREEN)
                d.rectangle([x + 10, top + 100, x + 10 + int(max(0, min(1, b / 20)) * (cw - 20)), top + 114], fill=ACCENT)
    else:
        d.rectangle([64, y0, W - 64, y0 + 90], fill=PAPER, outline=LINE)
        d.text((84, y0 + 28), "표면별 포화도 · 브랜드별 완전 사각지대 표면", font=load_font(24, "SemiBold"), fill=INK_2)

    # 아래 규칙선 + 출처·측정 주
    d.rectangle([64, 556, W - 64, 557], fill=LINE)
    foot = load_font(19, "Bold")
    small = load_font(18, "Medium")
    d.text((64, 578), "출처: GenRank.com", font=foot, fill=INK)
    d.text((240, 578), f"측정 주 {page.get('week', '')} · 방법론 v{page.get('method', '')}", font=small, fill=MUTED)
    d.text((W - 64, 578), "AI 서비스 6곳 진열장의 사각지대와 역전 액션", font=small, fill=MUTED, anchor="ra")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out = OUT_DIR / f"{SLUGS[key]}.png"
    img.save(out, format="PNG", optimize=True)
    print(f"saved {out.relative_to(ROOT)} ({out.stat().st_size:,} bytes)")


def main() -> None:
    data = json.loads(DATA.read_text(encoding="utf-8"))
    for key, page in data.items():
        if key not in SLUGS:
            raise SystemExit(f"SLUGS에 없는 페이지: {key}")
        draw_page(key, page)
    print(f"done: {len(data)} pages")


if __name__ == "__main__":
    main()
