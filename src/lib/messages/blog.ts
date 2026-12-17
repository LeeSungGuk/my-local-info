// 블로그 목록(/blog/, /blog/page/{n}/)과 글(/blog/{slug}/)의 화면 글자. 한국어판은 지금 화면 글자와 같다.
// 목록의 쪽 번호 글자는 혜택 목록과 같은 list.* 글자를 쓴다(messages/benefits.ts).
export const BLOG_MESSAGES = {
  "blog.metaTitle": "서울 생활 정보 블로그",
  "blog.metaDescription": "서울에서 가볼만한 곳, 동네별 추천 코스, 취향별 서울 정보를 정리한 서울 전용 정보글을 확인하세요.",
  "blog.heading": "서울을 읽는 시간",
  "blog.intro": "서울에서 가볼만한 곳과 취향별 추천 코스를 정보글로 정리합니다.",
  "blog.countLine": "서울 생활 정보 블로그 · {count}개의 이야기",
  "blog.pageOf": "{page}/{pageCount}페이지",
  "blog.emptyTitle": "아직 공개된 서울 전용 정보글이 없습니다.",
  "blog.emptyBody": "서울 장소 추천과 동네별 코스를 기준으로 순차적으로 채워집니다.",
  "blog.readMore": "자세히 읽기",
  "blog.paginationLabel": "블로그 목록 페이지",

  "blog.backToList": "목록으로 돌아가기",
  "blog.updatedAt": "최종 업데이트: {date}",
  "blog.noticeTitle": "콘텐츠 안내",
  // {link}는 data.go.kr 링크다.
  "blog.noticeWithSource":
    "이 글은 공공데이터포털({link}) 또는 공공기관 공개 정보를 바탕으로 AI가 작성하였습니다. 정확한 내용은 원문 링크를 통해 확인해주세요.",
  "blog.noticeWithoutSource":
    "이 글은 서울 생활형 공개 정보와 일반 안내 목적의 자료를 바탕으로 AI가 작성한 정보글입니다. 실제 방문이나 이용 전에는 관련 기관의 최신 안내를 다시 확인해주세요.",
  "blog.officialCheck": "공식 확인",
  // {site}는 원문 사이트 주소(예: seoul.go.kr)다.
  "blog.sourceLink": "{site} 바로가기",
  "blog.sourceLinkFallback": "원문 링크",
  "blog.noSourceLink": "현재 이 글에는 연결된 원문 링크가 없습니다. 방문 전 관련 기관의 공식 안내를 다시 확인해주세요.",
  "blog.relatedHeading": "관련 글",
  "blog.morePosts": "다른 글 더보기",
} as const;
