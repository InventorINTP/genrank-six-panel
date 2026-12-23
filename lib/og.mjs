/**
 * 페이지별 Open Graph 이미지 선택.
 *
 * 대표 페이지(홈 · 예시 비교 4개 · 예시 브랜드 7개 · 대표 카테고리 2개)는
 * 각 페이지의 제목·수치를 담아 따로 그린 1200×630 PNG(`/og/*.png`)를 가리킵니다.
 * 그 밖의 페이지는 기본 이미지 `/og.png`를 씁니다.
 *
 * 이미지 파일은 scripts/og-pages.py 가 만들고, public/og/ 아래에 들어 있습니다.
 */

export const OG_DEFAULT = '/og.png';

export const OG_PAGES = {
  home: '/og/home.png',
  'vs/aestura-2-vs-토리든': '/og/vs-aestura-2-vs-toriden.png',
  'vs/토리든-vs-라운드랩': '/og/vs-toriden-vs-roundlab.png',
  'vs/설화수-vs-iope': '/og/vs-seolhwasu-vs-iope.png',
  'vs/dr-g-vs-이니스프리': '/og/vs-drg-vs-innisfree.png',
  'b/aestura-2': '/og/b-aestura-2.png',
  'b/토리든': '/og/b-toriden.png',
  'b/라운드랩': '/og/b-roundlab.png',
  'b/설화수': '/og/b-seolhwasu.png',
  'b/iope': '/og/b-iope.png',
  'b/dr-g': '/og/b-dr-g.png',
  'b/이니스프리': '/og/b-innisfree.png',
  'c/products-beauty-skincare': '/og/c-products-beauty-skincare.png',
  'c/products-beauty-cleansing': '/og/c-products-beauty-cleansing.png',
};

export function ogImageFor(kind, id) {
  if (kind === 'home') return OG_PAGES.home;
  const key = `${kind}/${id}`;
  return OG_PAGES[key] || OG_DEFAULT;
}
