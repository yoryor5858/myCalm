# Inner Atlas — Scenes

MASTER_PROMPT 홈 무드 6개와 1:1로 맞춘 장면 정의이다.

| id | mood (홈) | 장소 | 한 줄 | atmosphere |
|----|-----------|------|-------|------------|
| rain-eaves | Rain | 비 오는 처마 | 빗줄기가 처마 끝에서 멀어집니다. | rain |
| misty-forest | Forest | 안개 숲 | 잎 사이로 빛이 천천히 내려앉습니다. | forest |
| open-ocean | Ocean | 먼 바다 | 물결 위에 하늘이 고요히 머뭅니다. | ocean |
| cabin-fire | Fireplace | 오두막 난로 | 불꽃이 숨을 고르듯 흔들립니다. | fireplace |
| night-sky | Night | 별이 있는 밤 | 어두운 하늘이 천천히 깜빡입니다. | night |
| train-window | Journey | 기차 창가 | 창밖의 풍경이 천천히 흘러갑니다. | journey |

## 분위기 연출 메모

### rain
- 여러 깊이의 빗줄기
- 안개, 따뜻한 처마 빛
- 사운드: 고역 빗소리 + 물방울

### forest
- 나뭇잎 사이 빛줄기
- 떨어지는 잎 / 부유 입자
- 느린 카메라 호흡
- 사운드: 바람 + 낮은 드론

### ocean
- 천천히 움직이는 물결
- 구름 드리프트
- 반사와 수평선
- 사운드: 출렁이는 파도 노이즈

### fireplace
- 불꽃 깜빡임
- 위로 뜨는 불티
- 따뜻한 주황 빛
- 사운드: 타닥거리는 불꽃

### night
- 별 깜빡임
- 가끔 유성
- 깊은 남색 공간
- 사운드: 낮은 밤 드론 + 별 반짝임(가까운 별/먼 별)

### journey
- 창밖 풍경이 천천히 이동
- 희미한 반사
- 객실 빛의 미세한 흔들림
- 사운드: `assets/journey-train.mp3` 앞부분 약 18초 루프

## 사운드 규칙

- 기본은 `ambient.js` Web Audio 합성을 사용한다.
- Journey만 `assets/journey-train.mp3` 실음원을 짧게 루프한다.
- 추천 화면에서는 아주 작게, 장면에서는 더 또렷하게 재생한다.
- 장면 HUD의 “소리 끄기/켜기”로 음소거할 수 있다.
- 이미지는 저작권이 명확할 때만 사용한다. 없으면 CSS 레이어로 표현한다.

## 니즈 칩 → 장면 (홈)

| 문장 | 연결 id |
|------|---------|
| 조용한 곳이 필요해요 | misty-forest |
| 잠이 안 와요 | rain-eaves |
| 숨이 막혀요 | open-ocean |

## MVP 화면과 장면의 관계

1. Splash — 문턱
2. Home — 위 6 mood + 검색/니즈
3. Recommendation — 선택 mood의 장소 1곳
4. Scene — atmosphere 연출의 중심
5. World Map — 방문 장소 해금 (Fog of War)
6. Profile — 기억 요약 (Phase C)

## 규칙

- `app.js`의 `places` 배열은 이 표와 항상 동일해야 한다.
- 새 장면은 이 문서에 먼저 적은 뒤 코드를 수정한다.
- 이미지는 저작권이 명확할 때만 사용한다. 없으면 CSS 레이어로 표현한다.
- Journey 실음원은 `assets/journey-train.mp3`를 사용한다.
