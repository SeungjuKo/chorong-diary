# 초롱이의 핑크 다이어리 — PRD

## 1. 기획 의도
고등학교 2학년 보호자가 반려 앵무새(그린칙 코뉴어 **초롱이**)의 사진과 일상을 다꾸(다이어리 꾸미기) 감성으로 기록하는 모바일 중심 웹앱.

- 흔한 AI 템플릿 느낌을 지우고 "딸기우유 다꾸 & 폴라로이드" 감성으로 구성
- 아이폰 홈 화면에 추가해 앱처럼 사용(PWA)
- 폰을 바꿔도 기록이 남도록 **클라우드(Supabase + Vercel Blob)** 에 저장하고, 기기 안 IndexedDB(Dexie)는 빠른 표시용 캐시로 사용

## 2. 기술 스택 · 구조
| 영역 | 사용 기술 |
|---|---|
| 프론트엔드 | Vite + React 19 + TypeScript + Tailwind CSS v4 + Framer Motion |
| 사진 원본·비밀번호 인증 | 기존 Supabase Edge Function `chorong-api` (서명 URL 업로드/목록/삭제, 비밀번호 → 세션 토큰) |
| 케어·일기·사진 메모·설정 | Vercel 함수 `api/diary.js` + Vercel Blob(private) |
| 기기 안 저장 | Dexie(IndexedDB): 기록 캐시, 설정 캐시, 마스코트 PNG, 비밀번호 자릿수 |
| 배포 | GitHub `main` → Vercel 자동 배포 (`vercel.json`: framework vite, output `dist`) |

```
브라우저 ──(비밀번호·사진)──▶ Supabase chorong-api ──▶ Supabase Storage
   │
   └──(x-chorong-token)──▶ Vercel /api/diary ──(토큰 검증: chorong-api status)──▶ Vercel Blob
```

### 사진 업로드 파이프라인
1. `<input type=file multiple>`으로 최대 20장 선택
2. Canvas로 긴 변 최대 **1280px**, **WebP(품질 0.82)** 압축 (EXIF 회전 반영, WebP 미지원 시 JPEG)
3. `prepare-upload` → 서명 URL에 PUT → `confirm-upload` (서버가 WebP를 거절하면 JPEG로 자동 재시도)

## 3. 데이터 스키마

### 3-1. 클라우드 (Vercel Blob, private)
| 경로 | 내용 |
|---|---|
| `chorong/v2/days/YYYY-MM.json` | `{ [date]: DayRecord }` 월 단위 묶음. ETag(`ifMatch`)로 동시 저장 충돌 시 최대 4회 재시도 |
| `chorong/v2/settings.json` | `Settings` |
| `chorong/v1/memo/{date}/{photoId}` | 사진 한 줄 캡션(최대 200자) — 예전 앱과 호환 |
| `chorong/v1/favorite/{date}/{photoId}` | 즐겨찾기 표시(파일 존재 = 즐겨찾기) — 예전 앱과 호환 |

```ts
type CareKey = 'wing' | 'vet' | 'weight' | 'trim' | 'molt' | 'bath' | 'poop' | 'treat';

interface CareItem {
  note: string;              // 공통 메모 (≤300자)
  grams?: number;            // weight: 0.1g 단위
  cost?: number;             // vet: 진료비(원)
  hospital?: string;         // vet: 병원 이름
  nextVisit?: string;        // vet: 다음 예약일 YYYY-MM-DD
  level?: 1 | 2 | 3;         // molt: 깃털 빠짐 정도
  status?: 'ok' | 'warn';    // poop: 응가·컨디션
  items?: string[];          // treat: 특식 목록
}

interface DayRecord {
  date: string;                                   // YYYY-MM-DD
  care: Partial<Record<CareKey, CareItem>>;
  mood: '' | 'excited' | 'sweet' | 'sleepy' | 'grumpy' | 'fluffy';
  diary: string;                                  // ≤3000자
  updatedAt?: string;
  version?: string;
}

interface Settings { wingCycleDays: number; weighCycleDays: number } // 기본 45일 / 7일
```

### 3-2. 기기 안 IndexedDB (Dexie DB 이름 `chorong-pink-diary`, version 1)
| 테이블 | 키 | 내용 |
|---|---|---|
| `days` | `date` | 클라우드 `DayRecord` 캐시(오프라인·첫 화면 즉시 표시) |
| `kv` | `key` | `settings`, `pin-length`(키패드 자동 확인 자릿수), `lock-on-open`, `diary-draft:{date}`(저장 전 일기 임시본) |
| `assets` | `key` | `mascot-idle`, `mascot-fly` — 사용자가 올린 초롱이 PNG Blob |

### 3-3. API (`POST /api/diary`, 헤더 `x-chorong-token`)
| action | 요청 | 응답 |
|---|---|---|
| `bootstrap` | – | `{ days, settings }` |
| `day-save` | `{ day }` (모든 항목이 비면 삭제) | `{ day \| null }` |
| `settings-save` | `{ settings }` | `{ settings }` |
| `photos` | `{ from, to }` (최대 45일) | `{ photos }` (메모·즐겨찾기 포함) |
| `favorites` | – | `{ photos }` |
| `photo-update` | `{ date, id, field: 'memo'\|'favorite', value }` | `{ ok }` |
| `photo-cleared` | `{ date, id }` (사진 삭제 후 메타 정리) | `{ ok }` |

## 4. 디자인 시스템
- **컬러**: 배경 `#FFF6F9`(도트+모눈 노트 패턴) · 카드 `#FFFFFF` + `1.5px #FFD9E6` + `0 8px 24px rgba(255,125,168,.12)` ·
  포인트 `#FF6B9E`(젤리 버튼 `border-bottom 3px #E34B81`, 누르면 `translateY(2px)`) · 블러시 `#FFEBF2` ·
  건강/병원 전용 민트 `#E4F7ED / #469D6E` · 본문 `#432C35` · 보조 `#9E7B88`
- **금지**: 순수 검정, 검은 직선 구분선(점선 `dash-divider`로 대체), slate/gray, 형광 그라데이션, 과한 유리 효과, 텍스트 이모지
- **폰트**: 제목·달력 숫자·버튼 `Cafe24Ssurround` / 본문 `Pretendard` / 손글씨 `Gamja Flower`(대체 `Gowun Dodum`) — 둘 다 한글 11,172자 전체 지원. 2,350자만 있는 폰트(예: Gaegu)는 오타 글자(됬·닼 등)가 다른 폰트로 보여 쓰지 않는다
- **아이콘**: `src/components/icons.tsx` — 둥글고 도톰한 선(2px, round cap)의 파스텔 SVG 스티커, 기분 스탬프 5종
- **모바일**: `max-w-[430px]` 프레임, Safe Area 패딩, 모든 입력창 16px(아이폰 확대 방지), 데스크톱은 핑크 배경 위 폰 프레임

## 5. 기능 명세
### 공통
- 상단 헤더: `초롱이의 다이어리` + 핑크 하트 자물쇠(누르면 즉시 잠금)
- 하단 플로팅 탭 바 3개: 달력 / 사진첩 / 설정 (탭 전환 시 부드러운 전환)

기존 케어 기록은 화면에서 숨기고 백업과 복원에 포함한다.

### ① 달력 다이어리
- `< 2026년 12월 >`, `오늘` 복귀, 좌우 스와이프로 월 이동
- 날짜 셀: `rounded-2xl` 미니 카드(gap 1.5). 사진 있으면 미니 프레임(`object-cover object-top`), 2장 이상이면 핑크 리본 `+N`
- 오늘·선택 날짜는 하트 레이스(점선) 테두리 + 블러시 배경
- 날짜 선택 시 사진과 관찰 일기:
  - 폴라로이드 슬라이더(마스킹 테이프, 한 줄 캡션, 스와이프, 탭하면 전체화면 뷰어). 사진 없으면 점선 `+ 초롱이 사진 붙이기`
  - 사진을 붙이면 원본의 EXIF 촬영일을 읽어 **찍은 날짜별로 자동 분류**(촬영일이 없거나 미래면 고른 날짜). 고른 날짜에 한 장도 안 붙으면 그 날짜로 이동
  - `1년 전 오늘의 초롱이` 카드: 작년 같은 날 사진이 있으면 노출, 누르면 뷰어
  - 관찰 일기장: 줄노트 + 손글씨 폰트, 기분 스탬프 5종(신남·애교쟁이·졸림·까칠함·털뿜뿜)
  - **자동 저장**: 입력이 멈추고 1.2초 뒤, 입력창을 벗어날 때, 다른 날짜·탭으로 갈 때, 앱을 내릴 때 저장.
    저장 전 글은 IndexedDB `kv`의 `diary-draft:{date}`에 임시 보관했다가 다음에 열면 되살림
  - 같은 날짜의 저장(일기)은 한 줄로 순서대로 처리하고, 실행 시점의 최신 기록에 변경을 적용해 서로 덮어쓰지 않음

### ② 사진첩
- 전체 사진을 2열 메이슨리 폴라로이드 북으로 모아보기(최근 달부터 3개월씩 더 불러오기, 12개월 연속 비면 끝)
- 필터: 전체 / 즐겨찾기 하트
- 전체화면 뷰어: 좌우 스와이프, 캡션 수정, 즐겨찾기, 삭제

### ③ 설정
- 후추랑 놀기에서 강아지 두 마리와 간식을 각각 표시하거나 숨길 수 있다.
- 하트 키패드 잠금: 클라우드 비밀번호로 해제. 4자리면 자동 확인, 더 긴 기존 비밀번호는 `확인` 키
  (처음 쓰는 기기에서는 `확인`으로 한 번 열면 이후 자릿수를 기억해 자동 확인)
- `앱을 열 때마다 잠그기`(기본 켜짐), `지금 바로 잠그기`
- 백업 내보내기: 모든 기록 + 사진(데이터 URL)을 JSON 파일 하나로 다운로드
- 백업 불러오기: 비어 있는 항목만 합치기, 사진은 확인 후 다시 업로드(메모·즐겨찾기 복원)
- 초롱이 마스코트 PNG 교체(앉은 모습/나는 모습, 기기별 저장)

### 사진 주소 만료 대응
- 사진은 만료 시간이 있는 서명 URL로 받는다. 앱으로 돌아왔을 때 20분 넘게 지난 달은 새로 받고,
  사진이 안 열리면(`onError`) 그 달을 새로 받는다(같은 달은 1분에 한 번).

## 6. 초롱이 비행 & 횃대 애니메이션
- 스프라이트 우선순위: 사용자 업로드 PNG → `/public/chorong-idle.png`·`/public/chorong-fly.png` → 그린칙 코뉴어 SVG 폴백
  (`fly`가 없으면 `idle` 이미지를 기울여 사용. 사진 컷아웃은 왼쪽을 바라본다고 가정해 방향 반전)
- 횃대: 달력 카드 오른쪽 위(`calendar`) / 데일리 노트 오른쪽 위(`daily`) / 각 탭 메인 카드 오른쪽 위(`gallery`·`settings`)
- Idle: 2.5초 숨쉬기(`scaleY 1→1.03→1`), 3.5~7.5초마다 갸우뚱(`-4°→6°→0°`)
- Flying: 횃대 변경·월 이동·기록 저장·사진 업로드·더블탭 시 이차 베지어 포물선 비행, 진행 방향 12~15° 기울기, 상하 바운스,
  연두 깃털·핑크 하트 파티클 트레일, 착지 시 스쿼시&스트레치
- Tap: 폴짝 + 하트 퐁퐁 + 2.5초 말풍선(일상 대사 무작위 선택)
- 파티클·비행 중 본체는 `pointer-events: none`, 레이어 전체도 `pointer-events: none`(앉아 있을 때 본체만 터치 가능)

## 7. 3D 초롱이 (기본값, 설정에서 끄면 6번의 그림 초롱이)
- 모델: `public/parrot.glb` — `node scripts/make_parrot.mjs`로 코드 생성(사진 기준 그린칙 코뉴어).
  부위 분리 메쉬, 뼈 19개, 블렌드셰이프 `fluff`·`crestUp`·`beakOpen`·`eyeClose_L/R`, 클립 `Idle`·`Flap`·`HeadBob`·`BeakOpen`·`Blink`
- 렌더링: three.js 투명 오버레이 캔버스(앱 프레임 위, z-30). 환경광(RoomEnvironment) + 키 라이트 + 림 라이트.
  three.js는 3D를 켤 때만 따로 불러온다(별도 청크). WebGL·모델 로드 실패 시 그림 초롱이로 자동 전환
- 포인터: 캔버스는 터치를 받지 않고, 창 캡처 단계에서 레이캐스트로 초롱이나 손을 맞혔을 때만 이벤트를 가로챈다(아래 UI는 그대로 동작)
- 초롱이는 수컷이며 보호자를 지우 엄마라고 부른다. 머리의 정수리를 낮추고 눈테와 이마, 갈고리 부리를 그린칙 코뉴어의 옆선에 맞춘다.
- 3D 모델은 1단위당 120px로 표시하고 정수리 잔깃과 가슴의 반달 무늬, 날개 깃결을 메시와 텍스처에 반영한다.
- 손과 초롱이를 각각 드래그할 수 있다. 초롱이를 향해 오목하게 편 손바닥을 볼 가까이에 놓으면 초롱이가 3초간 눈을 감고 볼을 비빈다. 설정에서는 손을 숨기고 초롱이가 설정 카드와 함께 스크롤된다.
- 상태 머신 `IDLE`·`FLYING`·`PERCHED`·`HAPPY_PETTING`·`ANGRY_BITING`·`HEAD_BOBBING`
  - 쓰다듬기: 머리·등·날개·꼬리를 살살 문지르기 → 눈 스르르 감기, 손길 쪽으로 고개 기울이기, 몸 부풀리기, 하트
  - 화내기: 배·발·부리 건드리기, 1.6초 안에 4번 이상 탭, 너무 거칠게 문지르기 → 카메라 쪽으로 몸 돌려 부리 벌리고 두 번 쪼는 시늉, 머리깃 바르르, 1.35초 뒤 `IDLE`
  - 고개 까딱: 3~5회. 대기 중 무작위, 쓰다듬기 후, 저장 완료(`mascotBus` fly) 후
  - 비행: 빈 곳 더블 탭(그 지점 경유), 대기 40~80초마다(동작 줄이기 설정 시 안 함), 탭 이동 시 새 횃대로.
    3D 캐트멀-롬 곡선, 진행 방향으로 몸 회전·곡률에 따른 뱅킹, 오를 땐 빠른 날갯짓·내려갈 땐 활공, 착지 시 몸 세우고 스쿼시 → `PERCHED`(깃털 털기)
  - 횃대: 탭별 카드 오른쪽 위. 카드가 스크롤로 화면 밖에 나가면 화면 아래(탭바 위)로 옮겨 앉고, 다시 보이면 돌아간다
- 폴백: 뼈는 별칭으로 찾고, 클립이 없으면 뼈 회전으로, 블렌드셰이프가 없으면 아래턱 뼈·크기 변화로 대신한다(`src/three/parrotRig.ts`)
- 디버깅: 개발 모드나 `?debug3d`에서 뼈·클립·블렌드셰이프 목록을 콘솔에 출력(`src/three/inspectGlb.ts`), `window.__parrot3d`로 상태 전환 시험.
  모델만 보려면 개발 서버에서 `/tools/parrot-viewer.html`



## 후추랑 놀기

- 앱을 열거나 잠금을 해제하면 초롱이만 나온다. 후추와 간식의 표시 상태는 잠금 전까지 메모리에서만 유지한다. 일기 데이터와 백업에는 저장하지 않는다.
- 설정에서 큰 후추와 작은 후추를 독립적으로 소환하거나 돌려보낸다. 사진을 참고해 긴 귀털과 회갈색 털을 가진 큰 후추는 약 139px, 둥근 크림색 얼굴의 작은 후추는 약 103px로 표현한다.
- 설정 안에서는 놀이 영역을 사용하고 달력과 사진첩에서는 화면 위에 표시한다. 두 강아지는 개별 드래그로 이동한다. 화면을 전환해 놀이 영역이 달라지면 위치를 다시 배치한다.
- 간식 꺼내기로 세 종류를 표시한다. 간식을 누르면 엄지와 검지로 집으며 다시 누르면 내려놓는다. 가까운 강아지는 손에 든 간식을 따라 걸으며 꼬리를 흔든다. 두 마리가 함께 오면 양쪽에 자리를 잡는다.
- 간식 정리로 손과 간식을 숨긴다. 3D 모듈은 처음 놀이를 시작할 때 불러온다.
