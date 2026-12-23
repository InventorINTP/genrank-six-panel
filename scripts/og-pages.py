#!/usr/bin/env python3
"""페이지별 Open Graph 이미지(1200×630) 생성 스크립트 — 개발용 도구.

필요: Python 3 + Pillow + fonttools (런타임 의존성 아님)
  node scripts/build-og-data.mjs   # scripts/og-data.json 생성 (스냅샷 기준)
  python3 scripts/og-pages.py      # public/og/*.png 20장 생성

고정색 면 · 점선 규칙선 · 감열지 톱니 · 도장 스탬프만 씁니다(그라데이션·이모지 없음).
"""

import json
import math
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT_WOFF2 = ROOT / "public" / "fonts" / "PretendardVariable.woff2"
DATA = Path(__file__).resolve().parent / "og-data.json"
OUT_DIR = ROOT / "public" / "og"
TMP_TTF = Path("/tmp/pretendard-for-og-pages.ttf")

DESK = (15, 21, 18)
DESK_LINE = (45, 58, 50)
PAPER = (251, 249, 241)
PAPER2 = (240, 236, 220)
INK = (20, 21, 15)
INK2 = (61, 62, 52)
MUTED = (111, 109, 96)
SOFT = (185, 180, 159)
RED = (191, 59, 43)
GOLD = (200, 180, 94)
WHITE = (246, 243, 232)
GRAY = (198, 206, 195)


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
    """(max_w, max_lines)에 맞는 글꼴 크기를 찾아 (font, lines) 반환."""
    while size > min_size:
        font = load_font(size, weight)
        lines = wrap(draw, text, font, max_w)
        if len(lines) <= max_lines and all(text_w(draw, ln, font) <= max_w for ln in lines):
            return font, lines
        size -= 4
    font = load_font(min_size, weight)
    return font, wrap(draw, text, font, max_w)[:max_lines]


def zigzag_polygon(x0, y0, x1, y1, step=14, tooth=9):
    """위·아래가 톱니인 영수증 종이 다각형."""
    pts = []
    x = x0
    up = True
    while x <= x1:
        pts.append((x, y0 - (tooth if up else 0)))
        up = not up
        x += step
    pts.append((x1, y0))
    x = x1
    up = True
    while x >= x0:
        pts.append((x, y1 + (tooth if up else 0)))
        up = not up
        x -= step
    pts.append((x0, y1))
    return pts


def draw_stamp(img, text, cx, cy, angle=-8):
    """빨간 도장 스탬프 (회전)."""
    font = load_font(20, "Bold")
    tw = int(text_w(ImageDraw.Draw(img), text, font)) + 22
    th = 36
    stamp = Image.new("RGBA", (tw + 8, th + 8), (0, 0, 0, 0))
    sd = ImageDraw.Draw(stamp)
    sd.rectangle([4, 4, tw + 3, th + 3], outline=RED + (235,), width=3)
    sd.text((tw / 2 + 4, th / 2 + 4), text, font=font, fill=RED + (235,), anchor="mm")
    rot = stamp.rotate(angle, expand=True, resample=Image.BICUBIC)
    img.paste(rot, (int(cx - rot.width / 2), int(cy - rot.height / 2)), rot)


def draw_receipt(img, d, page):
    """오른쪽 감열지 영수증 카드."""
    x0, y0, x1, y1 = 752, 30, 1142, 600
    poly = zigzag_polygon(x0, y0, x1, y1)
    d.polygon(poly, fill=PAPER)

    px = x0 + 22
    pw = (x1 - x0) - 44
    y = y0 + 30

    d.text((px, y), "AI 편향 영수증", font=load_font(19, "ExtraBold"), fill=INK)
    y += 40
    d.text((px, y), f"영수증 번호  {page.get('no', '')}", font=load_font(15, "SemiBold"), fill=INK2)
    y += 20
    d.text((px, y), f"측정 주  {page.get('week', '')}(일)", font=load_font(15, "SemiBold"), fill=INK2)
    y += 28

    # 점선
    def dashed(yy):
        x = px
        while x < px + pw:
            d.rectangle([x, yy, min(x + 8, px + pw), yy + 2], fill=SOFT)
            x += 15

    dashed(y)
    y += 18

    head = "AI 6곳이 1등으로 꼽은 곳" if page.get("kind") in ("home", "question") else "이번 주 가장 많이 불린 곳" if page.get("kind") == "category" else "AI 서비스별 등장 횟수"
    d.text((px, y), head, font=load_font(17, "ExtraBold"), fill=INK)
    y += 28

    for name, value in page.get("lines", [])[:4]:
        lf = load_font(17, "Bold")
        vf = load_font(15, "SemiBold")
        d.text((px, y), name[:16], font=lf, fill=INK)
        lw = text_w(d, name[:16], lf)
        vw = text_w(d, value, vf)
        # 점선 리더
        sx = px + lw + 8
        ex = x1 - 22 - vw - 8
        xx = sx
        while xx < ex:
            d.rectangle([xx, y + 15, min(xx + 3, ex), y + 17], fill=SOFT)
            xx += 8
        d.text((x1 - 22, y), value, font=vf, fill=INK, anchor="ra")
        y += 28

    y += 4
    dashed(y)
    y += 18

    # 아래쪽 한 줄 요약
    sub = page.get("sub2") or ""
    if sub:
        sf = load_font(14, "SemiBold")
        for ln in wrap(d, sub, sf, pw)[:3]:
            d.text((px, y), ln, font=sf, fill=INK2)
            y += 21
        y += 8

    # 바코드
    by = max(y + 6, y1 - 86)
    bx = px
    widths = [4, 2, 6, 2, 3, 5, 2, 4, 7, 2, 3, 2, 5, 4, 2, 6, 2, 3, 7, 2, 4, 2, 3, 6, 2, 4]
    i = 0
    while bx < px + pw and by < y1 - 30:
        w = widths[i % len(widths)]
        if i % 2 == 0:
            d.rectangle([bx, by, bx + w, by + 34], fill=INK)
        bx += w + 2
        i += 1

    draw_stamp(img, page.get("stamp", "검증"), x1 - 62, y0 + 46, angle=-7)


def draw_page(key: str, page: dict) -> None:
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), DESK)
    d = ImageDraw.Draw(img)

    # 왼쪽 위 브랜드
    d.rectangle([64, 44, 84, 68], fill=PAPER)
    d.text((96, 56), "AI 편향 영수증", font=load_font(22, "ExtraBold"), fill=WHITE, anchor="lm")

    # 키커
    d.text((64, 104), page.get("kicker", "GenRank.com 데이터"), font=load_font(18, "Bold"), fill=GOLD)

    # 제목 (최대 3줄)
    tf, tlines = fit_lines(d, page["title"], "Black", 58, 620, 3, min_size=34)
    ty = 138
    for ln in tlines:
        d.text((64, ty), ln, font=tf, fill=WHITE)
        ty += int(tf.size * 1.18) + 2

    # 부제 2줄
    if page.get("sub1"):
        sf, slines = fit_lines(d, page["sub1"], "Bold", 24, 620, 2, min_size=18)
        ty += 10
        for ln in slines:
            d.text((64, ty), ln, font=sf, fill=GRAY)
            ty += int(sf.size * 1.36)
    if page.get("sub2"):
        s2f, s2lines = fit_lines(d, page["sub2"], "Medium", 20, 620, 2, min_size=16)
        ty += 8
        for ln in s2lines:
            d.text((64, ty), ln, font=s2f, fill=(150, 164, 152))
            ty += int(s2f.size * 1.4)

    # 바닥: 출처 + 주소
    d.rectangle([64, 566, 680, 567], fill=DESK_LINE)
    d.text((64, 582), "출처: GenRank.com", font=load_font(18, "Bold"), fill=WHITE)
    d.text((252, 582), f"genrank-six-panel.pages.dev{page.get('url', '/')}", font=load_font(17, "Medium"), fill=(141, 154, 144))

    draw_receipt(img, d, page)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out = OUT_DIR / f"{page['out']}.png"
    img.save(out, format="PNG", optimize=True)
    print(f"saved {out.relative_to(ROOT)} ({out.stat().st_size:,} bytes)")


def main() -> None:
    data = json.loads(DATA.read_text(encoding="utf-8"))
    # 지난 버전에서 만든 og 이미지는 지웁니다(목록 기준으로 다시 그림).
    if OUT_DIR.exists():
        for old in OUT_DIR.glob("*.png"):
            old.unlink()
    for key, page in data.items():
        draw_page(key, page)
    print(f"done: {len(data)} pages")


if __name__ == "__main__":
    main()
