/**
 * 페이지별 Open Graph 이미지 선택.
 *
 * 홈 · 카테고리 3개 · 질문 8개 · 브랜드 8개는 각 페이지의 제목·수치를 담아 따로 그린
 * 1200×630 PNG(`/og/*.png`)를 가리킵니다. 그 밖의 페이지는 기본 이미지 `/og.png`를 씁니다.
 * 이미지 파일은 scripts/og-pages.py 가 만들고, public/og/ 아래에 들어 있습니다.
 */

export const OG_DEFAULT = '/og.png';

export const OG_PAGES = {
  home: '/og/home.png',

  'c/products-beauty-skincare': '/og/c-products-beauty-skincare.png',
  'c/products-beauty-cleansing': '/og/c-products-beauty-cleansing.png',
  'c/products-beauty-mens': '/og/c-products-beauty-mens.png',

  'q/beauty-skincare-best-general-4': '/og/q-beauty-skincare-best-general-4.png',
  'q/skincare-products-sensitive-skin-ko': '/og/q-skincare-products-sensitive-skin-ko.png',
  'q/skincare-products-deliver-results-budget-ko': '/og/q-skincare-products-deliver-results-budget-ko.png',
  'q/beauty-skincare-best-general-5': '/og/q-beauty-skincare-best-general-5.png',
  'q/beauty-skincare-best-general-6': '/og/q-beauty-skincare-best-general-6.png',
  'q/beauty-cleansing-best-general-5': '/og/q-beauty-cleansing-best-general-5.png',
  'q/beauty-mens-best-general': '/og/q-beauty-mens-best-general.png',
  'q/beauty-derma-best-general': '/og/q-beauty-derma-best-general.png',

  'b/aestura-2': '/og/b-aestura-2.png',
  'b/토리든': '/og/b-toriden.png',
  'b/라운드랩': '/og/b-roundlab.png',
  'b/dr-g': '/og/b-dr-g.png',
  'b/설화수': '/og/b-seolhwasu.png',
  'b/iope': '/og/b-iope.png',
  'b/아누아': '/og/b-anua.png',
  'b/la-roche-posay-2': '/og/b-laroche-posay.png',
};

export function ogImageFor(kind, id) {
  if (kind === 'home') return OG_PAGES.home;
  const key = `${kind}/${id}`;
  return OG_PAGES[key] || OG_DEFAULT;
}
