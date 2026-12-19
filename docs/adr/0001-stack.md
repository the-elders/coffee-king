# 0001. Next.js + Supabase + Vercel

## 상태

승인 — 2026-12-19

## 배경

3명이 3일 동안 AI로 코드를 작성합니다. 손님 화면, 관리자 화면, API, DB, 로그인, 배포가 모두 필요합니다.

## 결정

Next.js(App Router, TypeScript) 하나에 화면과 API를 두고, DB·인증은 Supabase, 배포는 Vercel을 씁니다.

## 결과와 감수할 점

- 언어와 저장소가 하나라 형식이 어긋날 일이 적습니다.
- 서버 관리가 없습니다.
- 로컬 DB에 Docker가 필요합니다.
- Vercel·Supabase 무료 등급의 제한과 장애에 의존합니다.

## 검토한 대안

- FastAPI + 별도 프론트엔드: 언어 두 개와 배포 두 곳이 필요합니다.
- Spring Boot + 별도 프론트엔드: 초기 설정과 배포 부담이 3일에는 큽니다.
