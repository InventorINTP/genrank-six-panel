#!/usr/bin/env python3
"""페이지별 Open Graph 이미지(1200×630) 생성 스크립트 — 개발용 도구.

필요: Python 3 + Pillow + fonttools (런타임 의존성 아님)
  node scripts/build-og-data.mjs   # scripts/og-data.json 생성 (스냅샷 기준)
  python3 scripts/og-pages.py      # public/og/*.png 19장 생성

스무고개 카드 느낌: 납작한 종이색 · 잉크색 실선 · 체크칸 · 도장 하나. 그라데이션·이모지 없음.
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

DESK = (231, 227, 216)
PAPER = (251, 250, 244)
PAPER2 = (243, 241, 231)
INK = (27, 31, 36)
INK2 = (74, 80, 88)
MUTED = (108, 111, 106)
RULE = (200, 195, 178)
GREEN = (14, 79, 58)
GREEN_SOFT = (220, 235, 226)
MARK = (255, 224, 102)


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


def text_w(draw, text, font) -> int:
    box = draw.textbbox((0, 0), text, font=font)
    return box[2] - box[0]


def wrap(draw, text, font, max_w):
    words = str(text).split()
    lines, cur = [], ""
    for w in words:
        test = f"{cur} {w}" if cur else w
        if text_w(draw, test, font) > max_w and cur:
            lines.append(cur)
            cur = w
        else:
            cur = test
    if cur:
        lines.append(cur)
    return lines or [""]


def fit_lines(draw, text, weight, size, max_w, max_lines, min_size=24):
    while size > min_size:
        font = load_font(size, weight)
        lines = wrap(draw, text, font, max_w)
        if len(lines) <= max_lines and all(text_w(draw, ln, font) <= max_w for ln in lines):
            return font, lines
        size -= 4
    font = load_font(min_size, weight)
    return font, wrap(draw, text, font, max_w)[:max_lines]


def dashed(d, x0, x1, y, color=RULE, seg=8, gap=7, h=2):
    x = x0
    while x < x1:
        d.rectangle([x, y, min(x + seg, x1), y + h], fill=color)
        x += seg + gap


def draw_page(page: dict) -> None:
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), DESK)
    d = ImageDraw.Draw(img)

    # 종이(스무고개 카드) 판
    d.rectangle([36, 30, W - 36, H - 34], fill=PAPER, outline=INK, width=3)

    # 위 머리띠
    d.rectangle([36, 30, W - 36, 92], fill=PAPER2, outline=INK, width=3)
    d.rectangle([64, 46, 90, 72], fill=INK)
    d.text((77, 59), "?", font=load_font(22, "Black"), fill=MARK, anchor="mm")
    d.text((102, 58), "AI 스무고개", font=load_font(24, "ExtraBold"), fill=INK, anchor="lm")
    d.text((W - 64, 58), page.get("kicker", "GenRank.com 실측"), font=load_font(17, "SemiBold"), fill=INK2, anchor="rm")

    # 왼쪽 본문
    lx = 66
    maxw = 690
    ty = 118
    tf, tlines = fit_lines(d, page["title"], "Black", 56, maxw, 2, min_size=32)
    for ln in tlines:
        d.text((lx, ty), ln, font=tf, fill=INK)
        ty += int(tf.size * 1.16) + 4
    ty += 12
    dashed(d, lx, lx + maxw, ty, color=RULE)
    ty += 18

    if page.get("sub1"):
        s1f, s1 = fit_lines(d, page["sub1"], "Bold", 27, maxw, 2, min_size=20)
        for ln in s1:
            d.text((lx, ty), ln, font=s1f, fill=GREEN)
            ty += int(s1f.size * 1.34)
    ty += 8
    if page.get("sub2"):
        s2f, s2 = fit_lines(d, page["sub2"], "Medium", 21, maxw, 2, min_size=16)
        for ln in s2:
            d.text((lx, ty), ln, font=s2f, fill=INK2)
            ty += int(s2f.size * 1.42)

    # 오른쪽: 작은 스무고개 카드 모형 (번호 칸 + 체크칸)
    px0, py0, px1, py1 = 800, 120, W - 66, 528
    d.rectangle([px0, py0, px1, py1], fill=PAPER, outline=INK, width=2)
    d.text((px0 + 20, py0 + 22), "스무고개 6칸", font=load_font(20, "ExtraBold"), fill=INK)
    rows = ["어떤 질문을 하나요?", "피부 타입", "피부 고민", "예산", "품목·제형", "용도·상황"]
    ry = py0 + 66
    for i, label in enumerate(rows):
        d.text((px0 + 20, ry), f"{i + 1:02d}", font=load_font(15, "Bold"), fill=GREEN)
        d.text((px0 + 52, ry - 2), label, font=load_font(18, "SemiBold"), fill=INK)
        bx = px1 - 46
        if i <= 2:
            d.rectangle([bx, ry, bx + 24, ry + 24], fill=GREEN, outline=GREEN, width=2)
            d.line([bx + 5, ry + 12, bx + 10, ry + 18, bx + 20, ry + 6], fill=PAPER, width=3)
        else:
            d.rectangle([bx, ry, bx + 24, ry + 24], outline=INK, width=2)
        ry += 46
        if i < len(rows) - 1:
            dashed(d, px0 + 20, px1 - 20, ry - 12, color=RULE, seg=5, gap=6, h=1)

    # 도장 (초록)
    stamp = page.get("stamp", "스무고개")
    st_font = load_font(24, "ExtraBold")
    tw = text_w(d, stamp, st_font) + 26
    sx1 = px1 - 18
    sx0 = sx1 - tw
    sy0 = py1 - 54
    d.rectangle([sx0, sy0, sx1, sy0 + 40], outline=GREEN, width=3)
    d.text(((sx0 + sx1) / 2, sy0 + 20), stamp, font=st_font, fill=GREEN, anchor="mm")

    # 바닥
    d.rectangle([36, H - 74, W - 36, H - 70], fill=INK)
    d.text((66, H - 50), "출처: GenRank.com", font=load_font(19, "Bold"), fill=INK, anchor="lm")
    d.text((W - 66, H - 50), f"genrank-six-panel.pages.dev{page.get('url', '/')}", font=load_font(17, "Medium"), fill=MUTED, anchor="rm")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out = OUT_DIR / f"{page['out']}.png"
    img.save(out, format="PNG", optimize=True)
    print(f"saved {out.relative_to(ROOT)} ({out.stat().st_size:,} bytes)")


def main() -> None:
    data = json.loads(DATA.read_text(encoding="utf-8"))
    if OUT_DIR.exists():
        for old in OUT_DIR.glob("*.png"):
            old.unlink()
    for _, page in data.items():
        draw_page(page)
    print(f"done: {len(data)} pages")


if __name__ == "__main__":
    main()
