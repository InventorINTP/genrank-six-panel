#!/usr/bin/env python3
"""public/og.png (1200x630) 생성 스크립트 — 개발용 도구.

필요: Python 3 + Pillow + fonttools (런타임 의존성 아님)
  python3 scripts/og-image.py

저장소에 번들된 public/fonts/PretendardVariable.woff2 를 TTF로 풀어
Pillow로 편집 스타일 Open Graph 이미지를 그립니다. 그라데이션·이모지 없이
고정색 면과 규칙선만 사용합니다.
"""

from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT_WOFF2 = ROOT / "public" / "fonts" / "PretendardVariable.woff2"
OUT = ROOT / "public" / "og.png"
TMP_TTF = Path("/tmp/pretendard-for-og.ttf")

PAPER = (244, 241, 232)
INK = (20, 21, 15)
INK_2 = (59, 60, 51)
MUTED = (102, 100, 90)
LINE = (201, 195, 177)
ACCENT = (176, 65, 28)
ACCENT_SOFT = (246, 226, 216)
HI = (242, 204, 75)
WHITE = (255, 253, 248)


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


def main() -> None:
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    # 위쪽 규칙선 + 브랜드
    d.rectangle([0, 0, W, 10], fill=INK)
    d.rectangle([64, 48, 104, 88], fill=INK)
    gfont = load_font(30, "Black")
    d.text((84, 68), "G", font=gfont, fill=HI, anchor="mm")
    brand = load_font(26, "ExtraBold")
    d.text((120, 67), "AI 진열장 플레이북", font=brand, fill=INK, anchor="lm")
    small = load_font(19, "Medium")
    d.text((W - 64, 67), "genrank-six-panel.pages.dev", font=small, fill=MUTED, anchor="rm")

    # 헤드라인
    h1 = load_font(84, "Black")
    line1 = "AI 진열장,"
    line2a = "우리가 빠진 자리는?"
    d.text((64, 128), line1, font=h1, fill=INK)
    # '빠진 자리' 뒤에 고정색 형광펜 밑줄
    prefix = "우리가 "
    hl_font = load_font(84, "Black")
    x_hl = 64 + text_w(d, prefix, hl_font)
    w_hl = text_w(d, "빠진 자리", hl_font)
    d.rectangle([x_hl, 300, x_hl + w_hl, 336], fill=HI)
    d.text((64, 222), line2a, font=h1, fill=INK)

    # 서브 문장
    sub = load_font(28, "SemiBold")
    d.text((64, 338), "AI 서비스 6곳의 진열장 사각지대와 역전 순서 — GenRank.com API 데이터", font=sub, fill=INK_2)

    # 6칸 진열대 그림 (고정색 면과 테두리만)
    cols = ["ChatGPT", "네이버 AI", "Claude", "Gemini", "Google", "네이버 AI탭"]
    states = [True, False, True, False, True, False]
    x0, y0 = 64, 392
    cw, gap, ch = 156, 20, 118
    label_font = load_font(18, "Bold")
    for i, (name, filled) in enumerate(zip(cols, states)):
        x = x0 + i * (cw + gap)
        d.text((x, y0), name, font=label_font, fill=INK_2)
        top = y0 + 30
        if filled:
            d.rectangle([x, top, x + cw, top + ch], fill=INK)
            # 규칙선 세 줄로 '진열된 칸' 느낌 (그라데이션 없음)
            for k in range(3):
                yy = top + 26 + k * 24
                d.rectangle([x + 18, yy, x + cw - 18, yy + 5], fill=PAPER)
        else:
            d.rectangle([x, top, x + cw, top + ch], fill=ACCENT_SOFT, outline=ACCENT, width=4)
            d.line([x + 24, top + ch - 24, x + cw - 24, top + 24], fill=ACCENT, width=5)

    # 범례
    legend = load_font(20, "SemiBold")
    ly = 556
    d.rectangle([64, ly - 9, 84, ly + 11], fill=INK)
    d.text((94, ly + 1), "언급된 진열대", font=legend, fill=INK_2, anchor="lm")
    d.rectangle([272, ly - 9, 292, ly + 11], fill=ACCENT_SOFT, outline=ACCENT, width=3)
    d.text((302, ly + 1), "사각지대 (우리는 0개 답변)", font=legend, fill=INK_2, anchor="lm")

    # 아래 규칙선 + 출처
    d.rectangle([64, 588, W - 64, 589], fill=LINE)
    foot = load_font(19, "SemiBold")
    d.text((64, 606), "출처: GenRank.com", font=foot, fill=INK)
    d.text((W - 64, 606), "AI 서비스 6곳 진열장의 사각지대와 역전 액션", font=foot, fill=MUTED, anchor="ra")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, format="PNG", optimize=True)
    print(f"saved {OUT} ({OUT.stat().st_size:,} bytes, {W}x{H})")


if __name__ == "__main__":
    main()
