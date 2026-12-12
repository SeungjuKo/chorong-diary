# 초롱이의 핑크 다이어리

그린칙 코뉴어 **초롱이**의 사진과 일상을 기록하는 다꾸 감성 모바일 웹앱입니다.
자세한 기획·스키마·기능 명세는 [prd.md](prd.md)를 보세요.

## 실행 방법
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # 타입 검사 + 운영 빌드(dist/)
```

- 로컬 개발 서버는 `/api` 요청을 운영 배포본(`https://chorong-diary.vercel.app`)으로 넘깁니다.
- **데모 모드**: 개발 서버에서 `http://localhost:5173/?demo`로 열면 가짜 데이터로 화면을 확인할 수 있습니다
  (키패드에 아무 숫자 4자리 + `확인`). 운영 빌드에는 포함되지 않습니다.
- `api/` 함수까지 로컬에서 돌리려면 `vercel dev`를 사용하세요(Vercel Blob 토큰 필요).

## 배포
- `main` 브랜치에 머지하면 Vercel이 자동으로 빌드·배포합니다(`vercel.json` 참고).
- Vercel 프로젝트에 `BLOB_READ_WRITE_TOKEN` 환경변수(Vercel Blob 연결)가 있어야 케어·일기·메모가 저장됩니다.
- 사진과 비밀번호는 기존 Supabase 함수 `chorong-api`를 그대로 사용합니다.

## 3D 초롱이와 놀기

초롱이는 지우 엄마와 함께 사는 수컷 그린칙 코뉴어예요. 초롱이나 분홍 소매의 손을 끌어 옮겨 보세요. 오목하게 편 손바닥을 볼 가까이에 두면 초롱이가 다가와 눈을 감고 볼을 비벼요. 볼 위에서 짧게 왕복하면 직접 쓰다듬을 수 있어요. 설정에 들어가면 손은 잠시 사라져요.

## 초롱이 이미지 바꾸기
1. **파일로 교체(모든 기기)**: 배경을 지운 투명 PNG를 `public/` 폴더에 넣습니다.
   - `public/chorong-idle.png` — 앉아 있는 모습 (현재 실제 초롱이 컷아웃이 들어 있어요)
   - `public/chorong-fly.png` — 날개를 편 모습 (없으면 앉은 모습을 기울여서 날아요)
   - 권장: 세로 300~400px, 왼쪽을 바라보는 사진
2. **앱에서 교체(이 기기만)**: `잠금·백업` 탭 → `초롱이 마스코트 바꾸기`에서 PNG를 고릅니다.
3. 두 파일이 모두 없으면 그린칙 코뉴어 SVG 캐릭터가 자동으로 나옵니다.

## 앱 아이콘 · 시작 화면
- 아이콘(`public/icons/`, `apple-touch-icon.png`, `favicon.ico`)과 아이폰 시작 이미지(`public/splash/`)는
  `python3 scripts/make_assets.py`로 다시 만들 수 있어요(Pillow 필요, 원본 `assets-src/chorong-cutout.png`).
- 앱을 열면 `index.html`의 CSS 스플래시가 재생돼요: 하트가 두근 → 초롱이가 포물선으로 날아와 착지 → 하트·깃털 팡 → 제목 톡톡.
- 아이콘을 바꾼 뒤에는 폰 홈 화면의 아이콘을 지우고 다시 추가해야 새 아이콘이 보여요.

## 폴더 구조
```
api/diary.js            Vercel 함수(케어·일기·메모·설정)
public/                 아이콘, manifest.json, 초롱이 PNG
src/lib/                api·이미지 압축·Dexie·날짜·케어 계산·백업
src/state/              전역 상태(DiaryProvider), 마스코트 이벤트·횃대 레지스트리
src/components/         아이콘, 마스코트(2D·3D), 잠금 화면, 뷰어, 공통 UI
src/three/              3D 초롱이 상태 머신·모델 제어·GLB 디버깅 도구
scripts/make_parrot.mjs 3D 모델(public/parrot.glb) 생성
src/tabs/               달력·데일리 노트·사진첩·잠금백업
```
