# AdoptProof AI

GitHub 공개 Repository의 일반 건강도와 사용자의 프로젝트 조건을 함께 분석해, **PoC 진행 여부와 도입 전 확인사항을 근거 중심으로 정리하는 기술 의사결정 도구**입니다.

> 초기 아이디어명은 `StackProof AI`였지만 유사 분야에서 이미 사용되는 명칭이 확인되어, 이 프로젝트에서는 Working Name인 `AdoptProof AI`를 사용합니다.

## 제품이 답하는 질문

AdoptProof AI는 Repository의 인기도를 다시 보여주는 서비스가 아닙니다.

다음 질문에 답하는 것을 목표로 합니다.

- 이 Repository는 최근에도 유지되고 있는가?
- 내 Runtime과 Framework에서 사용할 수 있는가?
- 우리 프로젝트의 License 정책과 충돌하지 않는가?
- 작은 팀이나 솔로 개발자가 운영 부담을 감당할 수 있는가?
- 문제가 생겼을 때 다른 Library로 교체할 수 있는가?
- 바로 도입할 것인가, PoC를 먼저 할 것인가, 보류할 것인가?

## P0 핵심 흐름

```text
GitHub Repository URL 입력
        ↓
프로젝트 조건 입력
        ↓
GitHub 공개 Evidence 수집
        ↓
Health / Fit / Confidence 계산
        ↓
Hard Gate 적용
        ↓
LLM 또는 Rule-based Narrative 생성
        ↓
Adoption Review 출력
```

## Red Team v1.0 핵심 변경

기존 단일 100점 구조를 다음 세 값으로 분리합니다.

| 지표 | 의미 |
|---|---|
| **Health Score** | Repository 자체의 유지 가능성과 운영 성숙도 |
| **Fit Score** | 사용자의 Runtime, Framework, License 정책, 운영 조건과의 적합도 |
| **Evidence Confidence** | 분석에 사용된 근거의 양과 신뢰도 |

최종 판정은 단순 평균이 아니라 Hard Gate를 먼저 적용합니다.

### P0 Hard Gate

- Archived Repository
- 상용 프로젝트인데 License가 확인되지 않음
- 명시적인 Runtime Version 충돌
- Repository 접근 불가
- Evidence가 지나치게 부족함

최고 판정도 `안전 인증`이나 `상용 도입 승인`이 아니라 **`PoC 진행 추천`**으로 표현합니다.

## 제품 원칙

### Evidence First

모든 판정은 가능한 범위에서 다음 순서로 표시합니다.

```text
점수
→ 관찰된 근거
→ 해석
→ 한계
→ 다음 확인 행동
```

### AI Is Narrator, Not Judge

- 점수와 Hard Gate는 TypeScript Rule Engine이 계산합니다.
- LLM은 설명, 확인 질문, PoC 계획만 생성합니다.
- LLM은 점수와 최종 판정을 바꿀 수 없습니다.
- OpenAI 호출이 실패해도 규칙 기반 Report를 반환합니다.

### Unknown Is Not Zero

데이터가 확인되지 않았다는 이유만으로 자동 0점을 부여하지 않습니다.

```ts
type EvidenceStatus =
  | 'confirmed'
  | 'not_found'
  | 'not_applicable'
  | 'insufficient'
  | 'unavailable';
```

### No Certification Language

다음 표현은 사용하지 않습니다.

- 안전 인증
- 보안 검증 완료
- 취약점 없음
- 법적 사용 가능
- 완전 호환
- 기업용 인증

## P0 포함 기능

- Public GitHub Repository URL 분석
- 구조화된 프로젝트 조건 입력
- GitHub Metadata, Language, Recursive Tree 수집
- README 및 Community File 확인
- 최근 90일·180일 Commit 분석
- 최근 Release 분석
- 최근 Issue 표본과 처리기간 분석
- Contributor 표본 분석
- Manifest 기반 Runtime·Framework Signal 추출
- Health Score 계산
- Fit Score 계산
- Evidence Confidence 계산
- Hard Gate 판정
- OpenAI Structured Outputs 기반 Narrative
- OpenAI 실패 시 Rule-based Fallback
- Evidence Source와 분석 한계 표시
- Markdown·JSON Copy
- Responsive Report UI

## P0 제외 기능

- Private Repository
- GitHub 로그인
- 결제
- 결과 영구 저장
- Repository A/B 비교
- 재분석 Diff
- 전체 Source Code 감사
- Dependency CVE Scan
- SBOM 자동 분석
- Package 설치 및 Sandbox 실행
- 법률적 License 판정
- 자체 보안 인증
- 자동 Dependency Upgrade PR

## 기술 스택

### Frontend

- React 19
- Vite 7
- TypeScript
- Tailwind CSS 4
- Zod
- Lucide React

Red Team 기준 리팩토링 시 다음 도입을 권장합니다.

- React Hook Form
- TanStack Query

### Backend

- Vercel Serverless Functions
- GitHub REST API `2026-03-10`
- OpenAI Responses API
- Structured Outputs
- Production Cache: Upstash Redis 또는 Vercel KV
- 자체 IP·Session Rate Limit

### 배포

- 로컬 검증
- GitHub Push
- 선택적으로 Vercel 배포
- Build Command: `npm run build`
- Output Directory: `dist`

## 로컬 실행

### 요구 환경

```text
Node.js 20.19 이상
npm
```

### 설치

```bash
npm install
```

### 환경변수 생성

macOS 또는 Git Bash:

```bash
cp .env.example .env.local
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

### 실행

```bash
npm run dev
```

브라우저에서 다음 주소를 엽니다.

```text
http://localhost:5173
```

## 환경변수

```env
GITHUB_TOKEN=github_pat_xxx
OPENAI_API_KEY=sk-xxx
OPENAI_MODEL=gpt-5.6-luna

UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

ANALYSIS_RATE_LIMIT_PER_10_MIN=5
ANALYSIS_DAILY_LIMIT=20
ANALYSIS_CACHE_TTL_SECONDS=1800

API_PORT=8787
```

### 환경변수 원칙

- Server Key에 `VITE_` 접두사를 사용하지 않습니다.
- `.env.local`은 Git에 포함하지 않습니다.
- GitHub Token은 최소 권한으로 생성합니다.
- OpenAI Key가 없으면 규칙 기반 Narrative로 대체합니다.
- Production에서는 OpenAI 사용 한도와 알림을 설정합니다.

## Build

```bash
npm run build
```

출력 디렉터리:

```text
dist
```

## Vercel 배포

1. 로컬에서 `npm run build`를 통과시킵니다.
2. GitHub Repository에 Push합니다.
3. Vercel에서 Repository를 Import합니다.
4. Environment Variables를 등록합니다.
5. Build Command를 `npm run build`로 설정합니다.
6. Output Directory를 `dist`로 설정합니다.
7. Production 배포 전 Cache와 자체 Rate Limit을 활성화합니다.
8. 배포 후 404, 429, OpenAI Fallback, Archived Repository를 각각 검증합니다.

## Report 구조

1. Repository와 최종 판정
2. Health Score
3. Fit Score
4. Evidence Confidence
5. Hard Gate
6. 핵심 강점
7. 핵심 위험
8. Runtime·Framework·License Compatibility
9. Evidence 상세
10. Evidence Gap
11. PoC Checklist
12. Markdown·JSON Export

## 판정 기준

```ts
type AdoptionVerdict =
  | 'recommended_for_poc'
  | 'conditional_poc'
  | 'manual_review'
  | 'hold'
  | 'unable_to_assess';
```

| 조건 | 판정 |
|---|---|
| Health ≥ 75, Fit ≥ 80, Confidence ≥ 70 | PoC 진행 추천 |
| Health ≥ 60, Fit ≥ 65, Confidence ≥ 60 | 조건부 PoC |
| Health 또는 Fit ≥ 45 | 수동 검토 |
| Health 또는 Fit < 45 | 도입 보류 |
| Confidence < 40 | 판정 유보 |

Hard Gate가 있으면 점수보다 우선합니다.

## 현재 코드 상태

이 README와 `TECHNICAL_SPEC.md`는 **Red Team v1.0 리팩토링 목표**를 기준으로 합니다.

현재 기존 코드에는 다음 Legacy 항목이 남아 있을 수 있습니다.

- 단일 Overall Score
- Root Contents 중심 Signal 탐색
- 최근 30개 Commit 표본
- 10분 In-memory Cache
- 자유서술 중심 프로젝트 목적 입력
- 제한적인 API 오류 분리
- Production Rate Limit 미적용

따라서 현재 코드를 그대로 Production에 배포하지 않고, `TECHNICAL_SPEC.md`의 **P0 Blocker** 순서에 따라 리팩토링합니다.

## P0 완료 기준

- Public Repository를 정상 분석합니다.
- Root 외 하위 경로의 Test와 Manifest를 감지합니다.
- 최근 기간 Commit만 유지보수 Metric에 반영합니다.
- Health, Fit, Confidence를 분리합니다.
- Archived Repository를 점수와 무관하게 Hold 처리합니다.
- 상용 프로젝트의 미확인 License를 Manual Review로 처리합니다.
- LLM이 Score와 Verdict를 변경하지 못합니다.
- OpenAI Key 없이 분석을 완료합니다.
- Rate Limit 오류를 HTTP 429로 반환합니다.
- Source URL 없는 핵심 판정을 표시하지 않습니다.
- `npm run build`를 통과합니다.
- 최소 30개의 Unit Test를 통과합니다.

## 개발 우선순위

### Sprint 1. Methodology Core

- Type 재설계
- Recursive Tree Collector
- Manifest Parser
- Health Score
- Fit Score
- Evidence Confidence
- Hard Gate
- Unit Test

### Sprint 2. Report UX

- Structured Project Context Form
- 분석 단계 UI
- Evidence 기반 Report
- Evidence Gap
- PoC Checklist
- Markdown Export

### Sprint 3. Production Guard

- Redis/KV Cache
- 자체 Rate Limit
- ETag
- Timeout과 Retry
- OpenAI Fallback
- Observability
- Vercel 배포

## 다음 제품 확장

P1에서 가장 먼저 검토할 기능은 **Repository A/B Compare**입니다.

```text
Repository A
vs
Repository B
        ↓
Health
Fit
License Policy
Runtime
Maintenance
Reversibility
Confidence
        ↓
선택 근거와 PoC 계획
```

이후 재분석 Diff, ADR Export, Private Repository, Security Advisory, Team Policy로 확장합니다.

## 기준 문서

전체 분석 Methodology, API 명세, TypeScript 모델, 보안, 테스트, 배포 기준은 `TECHNICAL_SPEC.md`를 따릅니다.
