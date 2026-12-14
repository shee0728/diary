# 일기장

Express + MongoDB로 만든 일기장입니다. (목록 / 쓰기 / 수정 / 삭제)

## 로컬 실행
1. `npm install`
2. `.env.example`을 복사해 `.env`를 만들고 `MONGODB_URI` 값 입력
3. `npm run dev` 후 http://localhost:3000 접속

## 배포
Vercel에서 이 저장소를 Import하고 환경변수 `MONGODB_URI`를 등록합니다.

## 보안
DB 접속주소는 소스코드에 포함하지 않으며 `.env`는 `.gitignore`로 제외합니다.
