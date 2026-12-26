---
number: 1
title: 예시 도구 A
intro: 코드를 쓰기 전에 계획부터 세우게 하는 도구
question: 이 도구를 켜면 다시 부탁하는 횟수가 줄까?
category: 플러그인
status: done
verdict: keep
summary: 시간은 비슷했지만 다시 부탁한 횟수가 줄었다
date: 2026-01-10
model: 예시 모델
runs: 3
sample: true
source: https://example.com/tool-a
usage_unit: "%"
before: { usage: [12, 11, 14], lines: [240, 210, 265], minutes: [18, 16, 25], retries: [4, 3, 4] }
after: { usage: [9, 8, 12], lines: [180, 175, 190], minutes: [17, 15, 24], retries: [1, 0, 2] }
---

## 좋았던 점

- 시작하기 전에 무엇을 만들지 먼저 물어봤다.
- 바뀐 코드가 적어서 읽기 쉬웠다.

## 불편했던 점

- 작은 일에도 질문이 많았다.

## 설치와 사용법

**설치:** 클로드 코드 입력창에 넣는다.

```
/plugin install sample-tool-a@example
```

**켜고 끄기:** `/plugin`에서 켜고 끈다.

**처음 해 볼 부탁:** "버튼 하나를 추가하고 싶어. 먼저 계획을 보여 줘."

**막혔던 점:** 설치한 뒤 클로드 코드를 새로 열어야 보였다.

## 메모

화면을 확인하려고 만든 가짜 기록이다. 숫자도 실제로 잰 값이 아니다.
