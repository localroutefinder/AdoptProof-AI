# AdoptProof AI 기술명세서
## Red Team 3단 검증 반영본

- 문서 버전: v1.0
- 작성일: 2026-07-23
- 제품 상태: P0 MVP 설계
- 작업명: AdoptProof AI
- 기존 아이디어명: StackProof AI
- 기본 배포 대상: Vercel
- 기본 기술 스택: React + Vite + TypeScript + Tailwind CSS + Vercel Serverless Functions

---

# 0. 문서 목적

이 문서는 GitHub 공개 Repository의 도입 가능성을 분석하는 웹앱 **AdoptProof AI**의 P0 MVP 개발 기준을 정의한다.

기존 초안은 GitHub의 공개 신호를 수집해 100점 점수와 LLM 설명을 제공하는 구조였다. Red Team 3단 검증 결과, 해당 구조는 Repository의 일반적인 상태를 보여주는 데에는 유효하지만 다음 한계가 확인되었다.

1. Repository의 일반 건강도와 특정 프로젝트에 대한 도입 적합도가 혼합되어 있었다.
2. Root 파일 존재 여부와 최근 30개 Commit 수만으로 엔지니어링 품질과 유지보수를 과대평가할 수 있었다.
3. Issue 종료율, Contributor 집중도, Star 수가 표본 편향을 만들 수 있었다.
4. LLM에 README 원문을 전달하면 Prompt Injection과 비근거 설명 위험이 남는다.
5. In-memory Cache와 무인증 공개 API는 실제 배포 시 비용·Rate Limit·남용 방어가 약하다.
6. 단일 100점 점수는 데이터 부족과 실제 위험을 감춘다.
7. 기존 `StackProof` 명칭은 유사 영역에서 사용 중이므로 제품명 충돌 위험이 있다.

따라서 본 명세는 다음 세 값을 분리한다.

- **Health Score**: Repository 자체의 유지 가능성과 운영 성숙도
- **Fit Score**: 사용자의 프로젝트 조건에 대한 기술·운영 적합도
- **Evidence Confidence**: 분석에 사용된 근거의 양과 신뢰도

최종 판정은 단순 합산 점수가 아니라 Hard Gate와 세 점수의 조합으로 결정한다.

---

# 1. Red Team 3단 검증 결과

## 1.1 1단 검증: 기술 실현성

### 판정

**구현 가능. 단, 기존 구조를 그대로 운영 환경에 배포하는 것은 보류한다.**

GitHub REST API와 OpenAI Responses API를 사용하면 Public Repository의 메타데이터, 파일 구조, Release, Commit, Issue, Contributor, License 신호를 수집하고 구조화된 설명을 생성할 수 있다.

GitHub REST API 최신 버전은 `2026-03-10`이며 요청 Header에 다음 값을 명시한다.

```http
Accept: application/vnd.github+json
X-GitHub-Api-Version: 2026-03-10
Authorization: Bearer ${GITHUB_TOKEN}
```

OpenAI 설명 생성은 Responses API와 Structured Outputs를 사용한다.

### 기술적으로 유효한 부분

- GitHub Repository URL 파싱
- 공개 Repository 메타데이터 수집
- 규칙 기반 점수 계산
- LLM과 정량 점수 분리
- Serverless Function을 통한 API Key 보호
- OpenAI Key 부재 시 규칙 기반 Fallback
- Archived Repository Hard Gate
- GitHub API Rate Limit Header 노출
- React 기반 Report UI

### 기존 구현에서 수정이 필요한 부분

| 항목 | 기존 방식 | 문제 | 수정 방식 |
|---|---|---|---|
| Commit 활동 | 최근 30개 Commit 개수 | 오래된 Repository도 30개가 있으면 만점 가능 | `since` 기간을 적용한 최근 90·180일 Commit 계산 |
| 파일 탐색 | Root Contents만 확인 | Monorepo와 하위 디렉터리의 Test·CI·Manifest 누락 | Git Trees API의 Recursive Tree 사용 |
| Test 감지 | 파일명 부분 문자열 | `contest`, `history` 등 오탐 가능 | 경로·확장자·정규식 기반 Signal Detector |
| Issue 종료율 | 최근 업데이트 100개 | 닫힌 Issue가 과대표집될 수 있음 | 기간·표본 크기·Open Age를 분리하고 Confidence 표시 |
| Contributor 집중도 | 전체 Contributor 상위 100명 | 전체 기간·Bot·표본 절단으로 왜곡 | 최근 활동 기간, Bot 제외, 표본 한계 표시 |
| License | SPDX 존재 시 안전 점수 | 프로젝트 정책과의 호환성을 판단하지 못함 | License 식별과 License Policy Fit을 분리 |
| LLM 입력 | README 원문 포함 | Prompt Injection 및 비근거 서술 가능 | 검증된 Structured Evidence만 Narrative Agent에 전달 |
| Cache | Process Memory | Serverless Instance 간 공유되지 않음 | Production에서는 Redis/KV Cache 사용 |
| 오류 응답 | 대부분 HTTP 400 | Rate Limit·Upstream 오류 구분 불가 | 400/403/404/429/502/500으로 분리 |
| API 보호 | 공개 POST Endpoint | Token과 LLM 비용 소진 공격 가능 | IP·Session Rate Limit, CAPTCHA 또는 로그인 추가 |
| 종합점수 | 단일 100점 | 데이터 부족과 적합도 부족을 숨김 | Health, Fit, Confidence 분리 |

### 1단 결론

P0에서 가장 먼저 수정해야 할 것은 UI가 아니라 **분석 Methodology**다. 잘못된 점수는 예쁜 Dashboard보다 더 빠르게 신뢰를 무너뜨린다.

---

## 1.2 2단 검증: 데이터와 판정의 신뢰성

### 판정

**현재 수집 데이터는 “도입 판단 보조”에는 사용할 수 있으나 “안전성 인증”으로 표현하면 안 된다.**

GitHub API에서 관찰되는 신호는 다음을 보장하지 않는다.

```text
Star가 많다 ≠ 품질이 높다
Fork가 많다 ≠ 유지보수가 안정적이다
최근 Push가 있다 ≠ Release가 안정적이다
Test 파일이 있다 ≠ Test Coverage가 충분하다
CI 파일이 있다 ≠ Workflow가 성공한다
License가 있다 ≠ 사용자의 상용 배포 정책과 호환된다
Issue가 닫혔다 ≠ 문제가 해결됐다
Contributor가 많다 ≠ 핵심 Maintainer 의존도가 낮다
```

### 핵심 수정 원칙

#### 원칙 A. 관찰, 해석, 권고를 분리한다

```text
Observed Evidence
→ Deterministic Interpretation
→ Adoption Recommendation
```

예시:

```text
관찰:
최근 180일간 42개의 Commit과 3개의 Release가 확인됨

해석:
최근 유지보수 활동이 지속되고 있음

권고:
현재 프로젝트 Runtime과 최신 Release의 지원 범위를 PoC에서 확인
```

#### 원칙 B. 데이터가 없으면 0점이 아니라 미확인으로 처리한다

예를 들어 Release가 없는 Repository가 반드시 낮은 품질인 것은 아니다. Library가 아니라 Template, Specification, Dataset, CLI Script일 수 있다.

따라서 각 Metric은 다음 상태를 가진다.

```ts
type EvidenceStatus =
  | 'confirmed'
  | 'not_found'
  | 'not_applicable'
  | 'insufficient'
  | 'unavailable';
```

#### 원칙 C. Confidence를 별도 출력한다

Score가 82점이라도 분석 근거가 Root 파일 몇 개뿐이라면 강한 판정을 내려서는 안 된다.

```text
Health Score: 82
Fit Score: 77
Evidence Confidence: 43

최종 판정:
근거 부족으로 추가 확인 필요
```

#### 원칙 D. LLM은 점수와 사실을 만들지 않는다

LLM은 다음을 할 수 있다.

- 검증된 Evidence를 사람이 읽기 쉬운 문장으로 정리
- 프로젝트 맥락에 따른 확인 질문 생성
- PoC 계획 생성
- 대체 전략과 Rollback 질문 생성

LLM은 다음을 할 수 없다.

- 점수 변경
- 확인되지 않은 취약점 선언
- License 법률 해석
- Runtime 호환성 단정
- Maintainer 의도 추측
- Repository에 없는 사실 생성

### 2단 결론

AdoptProof AI의 Report는 **판결문이 아니라 기술 검토 체크포인트**다. 제품 문구도 `안전 인증`, `보안 검증 완료`, `상용 사용 가능`을 사용하지 않는다.

---

## 1.3 3단 검증: 사업성과 운영 지속성

### 판정

**일반 GitHub 분석기는 복제 가능성이 높다. 차별화는 Repository 설명이 아니라 의사결정 Workflow에 있어야 한다.**

### 경쟁 위험

시장에는 다음 유형의 서비스가 이미 존재한다.

- Repository 코드 이해 및 Wiki 생성
- AI Code Review
- Security Scan
- Portfolio·Career Report
- Dependency·License Scan
- GitHub Copilot 기반 코드 분석

또한 `StackProof`라는 명칭을 사용하는 서비스가 Repository와 Commit을 분석해 Career Report를 제공하고 있다. 따라서 본 프로젝트는 `StackProof AI`를 제품명으로 사용하지 않고 `AdoptProof AI`를 Working Name으로 사용한다.

### 유료 가치가 생기는 지점

사용자는 Repository 설명 자체보다 다음 결정에 비용을 지불할 가능성이 높다.

- 두 Library 중 무엇을 선택해야 하는가
- 상용 서비스에 도입해도 되는가
- 유지보수 중단 시 빠져나올 수 있는가
- 현재 Runtime과 호환되는가
- 팀이 감당할 운영 부담은 어느 정도인가
- 최근 Release로 Upgrade할 때 어떤 변화가 필요한가

### 사업 차별화 우선순위

1. **Evidence Traceability**
   - 모든 판정에 GitHub Evidence와 Source URL 표시

2. **Project Fit**
   - 사용자의 Runtime, Framework, License Policy, Criticality와 비교

3. **Compare**
   - Repository A/B 비교와 선택 이유 제공

4. **Diff**
   - 재분석 시 Score와 Evidence 변화 표시

5. **Decision Record**
   - 기술 선택 근거를 ADR 형태로 Export

### P0에서 제외할 사업 기능

- Newsletter
- GitHub Trend
- Portfolio
- Career Score
- Repository Ranking
- Community Feed
- 자체 Security Certification
- 자동 Dependency Upgrade PR

### 3단 결론

P0의 한 방은 다음 문장으로 고정한다.

> GitHub Repository의 인기도를 보여주는 것이 아니라, 내 프로젝트에 도입하기 전에 무엇을 확인해야 하는지 근거와 함께 알려준다.

---

# 2. 제품 정의

## 2.1 제품명

### Working Name

**AdoptProof AI**

### Naming Rule

- UI에서는 `AdoptProof AI`
- Report에서는 `Adoption Review`
- 내부 분석 객체에서는 `Repository Adoption Assessment`
- `StackProof` 명칭은 사용하지 않는다.

상표·도메인 검토 전까지 Working Name으로 취급한다.

---

## 2.2 한 줄 소개

> GitHub Repository의 유지 상태와 내 프로젝트의 조건을 비교해, 도입 위험과 확인할 일을 근거 중심으로 정리하는 AI 기술 검토 도구.

---

## 2.3 핵심 사용자

### Primary Persona

#### 솔로프리너·바이브코딩 개발자

- 새로운 Library를 자주 선택한다.
- 코드와 문서를 모두 깊게 검토할 시간이 부족하다.
- 유지보수·License·Runtime 위험을 놓치기 쉽다.
- 빠르게 PoC를 만들되 기술 부채는 줄이고 싶다.

### Secondary Persona

- 소규모 개발 에이전시
- Startup Tech Lead
- 교육기관 강사
- 비개발 창업자와 협업하는 Technical Consultant

### P0 비대상

- 대규모 Enterprise 보안팀
- 법무팀의 License Compliance 업무
- 규제 산업의 공식 보안 인증
- Source Code 전체 감사
- 취약점 진단 전문 서비스

---

## 2.4 사용자 Job To Be Done

```text
새로운 오픈소스 Repository를 프로젝트에 넣으려 할 때,
GitHub 수치와 README만 믿지 않고
유지보수·License·Runtime·운영 위험을 빠르게 확인해
PoC 진행, 조건부 도입, 보류 중 하나를 결정하고 싶다.
```

---

# 3. 제품 원칙

## 3.1 Evidence First

모든 판정은 근거를 표시한다.

```text
점수
→ 근거
→ 한계
→ 확인 행동
```

## 3.2 AI Is Narrator, Not Judge

- Rule Engine이 Score와 Gate를 계산한다.
- LLM은 설명과 다음 행동만 생성한다.
- LLM 실패 시 Report의 핵심 기능은 유지된다.

## 3.3 Unknown Is Not Zero

미확인 데이터를 자동으로 감점하지 않는다. Confidence를 낮춘다.

## 3.4 Context Before Recommendation

사용자 프로젝트 조건 없이 `도입 추천`을 사용하지 않는다. 조건이 없으면 `Repository Health Review`만 제공한다.

## 3.5 Reversible Adoption

추천에는 항상 PoC, Rollback, 대체재, Lock-in 질문이 포함된다.

## 3.6 No Certification Language

다음 표현을 사용하지 않는다.

- 안전 인증
- 보안 검증 완료
- 취약점 없음
- 법적 사용 가능
- 완전 호환
- 기업용 인증

---

# 4. P0 MVP 범위

## 4.1 포함 기능

1. Public GitHub Repository URL 입력
2. 프로젝트 도입 조건 입력
3. GitHub Evidence 수집
4. Health Score 계산
5. Fit Score 계산
6. Evidence Confidence 계산
7. Hard Gate 판정
8. AI 또는 Rule-based Narrative 생성
9. Evidence Source 표시
10. 결과 Copy 및 Markdown Export
11. API Rate Limit과 분석 Methodology Version 표시
12. Mobile·Desktop Responsive UI

## 4.2 제외 기능

- GitHub 로그인
- Private Repository
- 결제
- 결과 영구 저장
- Repository 재분석 알림
- A/B Repository 비교
- GitHub App
- Security Advisory 전체 분석
- Dependency CVE Scan
- SBOM 자동 분석
- Source Code 전체 Clone
- Package 설치 및 Sandbox 실행
- License 법률 판단
- 팀 Collaboration
- PDF Export

## 4.3 P0 성공 조건

사용자가 3분 이내에 다음을 얻을 수 있어야 한다.

- Repository의 유지 상태
- 내 프로젝트와의 명시적 충돌
- 확인이 필요한 불확실성
- PoC를 진행할지 보류할지에 대한 다음 행동
- 판정에 사용된 근거

---

# 5. 사용자 입력 명세

## 5.1 필수 입력

### Repository URL

```text
https://github.com/owner/repository
```

허용 형식:

```text
owner/repository
github.com/owner/repository
https://github.com/owner/repository
https://www.github.com/owner/repository
```

거부 형식:

- GitHub 외 Domain
- Gist URL
- Issue URL
- Pull Request URL
- Branch 이하 URL
- 빈 문자열
- 300자를 초과하는 문자열

## 5.2 프로젝트 조건

P0에서는 자유서술만 받지 않고 Structured Input을 우선한다.

```ts
interface ProjectContextInput {
  runtime: string | null;
  runtimeVersion: string | null;
  framework: string | null;
  packageManager: string | null;
  deploymentTarget: 'vercel' | 'netlify' | 'aws' | 'docker' | 'local' | 'other' | null;
  commercialUse: boolean;
  allowedLicensePolicy: 'permissive_only' | 'copyleft_allowed' | 'manual_review';
  projectCriticality: 'prototype' | 'internal' | 'commercial' | 'mission_critical';
  teamSize: 'solo' | 'small' | 'medium_plus';
  adoptionGoal: string;
}
```

### 입력 예시

```json
{
  "runtime": "Node.js",
  "runtimeVersion": "22",
  "framework": "React 19 + Vite 7",
  "packageManager": "npm",
  "deploymentTarget": "vercel",
  "commercialUse": true,
  "allowedLicensePolicy": "permissive_only",
  "projectCriticality": "commercial",
  "teamSize": "solo",
  "adoptionGoal": "React 웹앱에서 서버 상태와 Cache를 관리할 Library를 찾고 있다."
}
```

## 5.3 선택 입력

- 추가 제약조건: 최대 700자
- 대체 Library 보유 여부
- 예상 도입 기간
- 팀의 주요 언어

---

# 6. 사용자 흐름

```text
Landing
  ↓
Repository URL 입력
  ↓
프로젝트 조건 입력
  ↓
입력 검증
  ↓
GitHub Evidence 수집
  ↓
Health / Fit / Confidence 계산
  ↓
Hard Gate 적용
  ↓
AI Narrative 생성
  ↓
Adoption Review 표시
  ↓
Markdown Copy 또는 새 분석
```

## 6.1 주요 상태

```ts
type AnalysisStatus =
  | 'idle'
  | 'validating'
  | 'collecting'
  | 'scoring'
  | 'narrating'
  | 'completed'
  | 'degraded'
  | 'failed';
```

### Degraded 조건

다음 경우 Report는 실패시키지 않고 `degraded`로 반환한다.

- OpenAI API 실패
- README 조회 실패
- Release가 없음
- Contributor 데이터 부족
- Issue 표본 부족
- GitHub 일부 Optional Endpoint가 404 또는 409 반환

---

# 7. 화면 명세

## 7.1 Landing / Analyzer 화면

### 필수 요소

- 제품명
- 한 줄 가치 제안
- Repository URL Input
- 프로젝트 조건 Form
- 분석 버튼
- 예시 Repository
- 분석 한계 안내

### CTA

```text
도입 검토 시작
```

### 안내 문구

```text
공개 GitHub 정보와 입력한 프로젝트 조건을 기반으로 검토합니다.
보안 감사나 License 법률 판단을 대신하지 않습니다.
```

---

## 7.2 분석 진행 화면

### 단계 표시

1. Repository 확인
2. 유지보수 Evidence 수집
3. 기술 조건 비교
4. 판정 생성

실제 Backend 단계와 동기화하며 가짜 Progress Percentage를 사용하지 않는다.

---

## 7.3 Report 화면

### Section A. Verdict Header

- Repository Full Name
- 최종 판정
- 분석 시각
- Methodology Version
- Degraded Warning

### Section B. Score Summary

- Health Score
- Fit Score
- Evidence Confidence
- Hard Gate 결과

### Section C. Decision Summary

- 한 문장 판정
- 현재 결정
- 가장 큰 장점
- 가장 큰 위험
- 다음 행동

### Section D. Metric Details

각 Metric은 다음 구조로 표시한다.

```text
Metric Name
Score
Status
Observed Evidence
Interpretation
Limitations
Source Link
```

### Section E. Compatibility

- Runtime
- Framework
- Package Manager
- Deployment
- License Policy
- Criticality

### Section F. Evidence Gaps

- 확인하지 못한 데이터
- 점수에 반영하지 않은 데이터
- 추가로 직접 검토할 문서

### Section G. PoC Checklist

- 설치
- 최소 기능
- Error Handling
- Bundle·Runtime
- Rollback
- License
- Maintenance Plan

### Section H. Export

- Markdown Copy
- JSON Copy
- Repository 새 창 열기

---

# 8. 분석 Methodology

## 8.1 점수 구조

단일 Overall Score를 핵심 UI로 사용하지 않는다.

```ts
interface AssessmentScores {
  healthScore: number;
  fitScore: number | null;
  confidenceScore: number;
}
```

- `healthScore`: 0~100
- `fitScore`: 0~100 또는 프로젝트 조건이 없으면 `null`
- `confidenceScore`: 0~100

---

## 8.2 Health Score

### 배점

| 영역 | 배점 |
|---|---:|
| Maintenance Activity | 25 |
| Governance & Documentation | 20 |
| Engineering Signals | 25 |
| Community Operations | 15 |
| Supply-chain Visibility | 15 |
| 합계 | 100 |

### A. Maintenance Activity, 25점

#### Evidence

- 최근 Push
- 최근 90일 Commit 수
- 최근 180일 Commit 수
- 최근 12개월 Release 수
- 최신 Release 경과일
- Repository Archived 여부

#### 규칙

```text
Archived:
Hard Gate = HOLD

최근 Push
0~30일      8
31~90일     6
91~180일    4
181~365일   2
365일 초과  0

최근 180일 Commit
20개 이상   6
8~19개      4
1~7개       2
0개         0

최근 12개월 Release
4개 이상    6
2~3개       4
1개         2
0개         Not Applicable 또는 0

Release 최신성
90일 이내   5
180일 이내  3
365일 이내  1
그 외       0
```

Release가 없는 Repository는 유형에 따라 `not_applicable`로 처리할 수 있다.

### B. Governance & Documentation, 20점

| Signal | 점수 |
|---|---:|
| README | 4 |
| SPDX License | 5 |
| CONTRIBUTING | 3 |
| SECURITY Policy | 3 |
| Code of Conduct | 2 |
| Changelog 또는 Release Notes | 2 |
| Support·Maintenance Policy | 1 |

License 점수는 **식별 가능성**만 평가한다. 사용자의 정책과의 호환성은 Fit Score에서 계산한다.

### C. Engineering Signals, 25점

| Signal | 점수 |
|---|---:|
| Test 구조 | 6 |
| CI Workflow | 5 |
| 최근 Workflow 성공 신호 | P1 |
| Lockfile | 3 |
| Type 설정 | 3 |
| Lint·Format 설정 | 2 |
| Package Manifest | 3 |
| Build·Release Automation | 3 |

P0에서는 파일 존재만으로 품질을 보장하지 않는다. UI에 `구성 감지`로 표현한다.

### D. Community Operations, 15점

- 최근 활동 Contributor 표본
- 오래 열린 Issue 비율
- 최근 Issue 종료 기간 중앙값
- 최근 Issue 표본 수
- Discussion 또는 Support 채널
- Star와 Fork는 최대 2점의 보조 신호만 사용

Issue 종료율은 다른 Metric에 중복 반영하지 않는다.

### E. Supply-chain Visibility, 15점

- Package Manifest 식별
- Lockfile
- Dependency Graph 또는 SBOM 가용성
- Dependency Update 설정
- Signed Release 또는 Provenance는 P1
- Security Advisory 가용성은 P1

P0에서는 취약점이 없다고 판정하지 않는다.

---

## 8.3 Fit Score

### 배점

| 영역 | 배점 |
|---|---:|
| Runtime Compatibility | 30 |
| Framework & Ecosystem Fit | 20 |
| License Policy Fit | 20 |
| Operational Fit | 15 |
| Reversibility | 15 |
| 합계 | 100 |

### A. Runtime Compatibility, 30점

Manifest와 공식 문서에서 다음을 추출한다.

- `engines`
- Runtime 최소 버전
- Peer Dependencies
- Browser·Node·Edge 지원
- ESM·CJS 지원
- Native Binary 필요 여부

확인되지 않으면 감점보다 Confidence를 낮춘다.

### B. Framework & Ecosystem Fit, 20점

- Framework 지원
- Package Manager 호환성
- TypeScript Type 제공
- 사용자의 Build Tool과 호환
- 공식 Adapter 존재

### C. License Policy Fit, 20점

Rule-based License Policy Matrix를 사용한다.

```ts
type LicensePolicyResult =
  | 'allowed'
  | 'conditional'
  | 'manual_review'
  | 'unknown';
```

P0 정책 예시:

- MIT, Apache-2.0, BSD 계열: permissive policy에서 `allowed`
- MPL-2.0: `conditional`
- GPL·AGPL 계열: commercial + permissive_only에서 `manual_review`
- NOASSERTION·OTHER·없음: `unknown`

이 결과는 법률 판단이 아니라 내부 Policy Filter다.

### D. Operational Fit, 15점

- 팀 규모
- Criticality
- Maintainer 집중도
- 문서 품질
- Release 안정성
- Issue 대응
- 설정 복잡도

### E. Reversibility, 15점

P0에서는 정량 정확도가 제한되므로 다음 Evidence로 계산한다.

- 표준 API 사용
- Framework Lock-in
- Adapter Pattern 가능성
- Data Migration 필요 여부
- 대체 Library 존재 여부
- Wrapper 적용 가능성

LLM이 추측하지 않고 사용자 입력과 Manifest·README의 검증된 Feature만 사용한다.

---

## 8.4 Evidence Confidence

### 배점 기준

| Evidence | 가중치 |
|---|---:|
| Metadata | 10 |
| Recursive Tree | 15 |
| README·Community Files | 10 |
| Manifest | 15 |
| Commit 기간 데이터 | 15 |
| Release 기간 데이터 | 10 |
| Issue 표본 | 10 |
| Contributor 표본 | 5 |
| License 식별 | 5 |
| Project Context 완성도 | 5 |

### Confidence 등급

```text
80~100  High
60~79   Medium
40~59   Low
0~39    Insufficient
```

Confidence가 60 미만이면 `도입 추천` 판정을 사용하지 않는다.

---

## 8.5 Hard Gates

Hard Gate는 점수보다 우선한다.

```ts
type HardGateCode =
  | 'ARCHIVED'
  | 'LICENSE_UNKNOWN_FOR_COMMERCIAL'
  | 'RUNTIME_INCOMPATIBLE'
  | 'REPOSITORY_UNAVAILABLE'
  | 'INSUFFICIENT_EVIDENCE'
  | 'SECURITY_BLOCKER';
```

### P0 Hard Gate

| Gate | 조건 | 결과 |
|---|---|---|
| ARCHIVED | archived = true | 도입 보류 |
| LICENSE_UNKNOWN_FOR_COMMERCIAL | 상용 + License 미확인 | 수동 검토 필요 |
| RUNTIME_INCOMPATIBLE | 명시적 Version 충돌 | 도입 보류 |
| REPOSITORY_UNAVAILABLE | 삭제·접근 불가 | 분석 실패 |
| INSUFFICIENT_EVIDENCE | Confidence < 40 | 판정 유보 |

`SECURITY_BLOCKER`는 P1에서 Security Advisory 데이터가 확보된 경우 적용한다.

---

## 8.6 최종 판정 Matrix

```ts
type AdoptionVerdict =
  | 'recommended_for_poc'
  | 'conditional_poc'
  | 'manual_review'
  | 'hold'
  | 'unable_to_assess';
```

### 판정 규칙

```text
Hard Gate가 있으면 Gate 결과 우선

Health >= 75
Fit >= 80
Confidence >= 70
→ recommended_for_poc

Health >= 60
Fit >= 65
Confidence >= 60
→ conditional_poc

Health >= 45 또는 Fit >= 45
→ manual_review

Health < 45 또는 Fit < 45
→ hold

Confidence < 40
→ unable_to_assess
```

UI에서는 `도입 추천`이 아니라 `PoC 진행 추천`을 사용한다.

---

# 9. GitHub 데이터 수집 명세

## 9.1 API Version

```ts
const GITHUB_API_VERSION = '2026-03-10';
```

## 9.2 기본 Endpoint

```text
GET /repos/{owner}/{repo}
GET /repos/{owner}/{repo}/languages
GET /repos/{owner}/{repo}/git/trees/{default_branch}?recursive=1
GET /repos/{owner}/{repo}/readme
GET /repos/{owner}/{repo}/releases?per_page=10
GET /repos/{owner}/{repo}/commits?since={date}&per_page=100
GET /repos/{owner}/{repo}/contributors?per_page=100&anon=true
GET /repos/{owner}/{repo}/issues?state=all&since={date}&per_page=100
GET /repos/{owner}/{repo}/community/profile
```

### 주의

GitHub Issues Endpoint는 Pull Request를 함께 반환할 수 있으므로 `pull_request` 속성이 있는 항목은 Issue Metric에서 제외한다.

Contents API는 디렉터리당 1,000개 제한이 있으므로 전체 구조 탐색에 사용하지 않는다. P0에서는 Git Trees API로 경로를 얻고, 필요한 소수 파일만 Contents API로 조회한다.

## 9.3 선택 파일

다음 파일을 우선 조회한다.

### JavaScript·TypeScript

```text
package.json
package-lock.json
pnpm-lock.yaml
yarn.lock
bun.lock
tsconfig.json
vite.config.*
next.config.*
eslint.config.*
.github/workflows/*
SECURITY.md
CONTRIBUTING.md
CHANGELOG.md
```

### Python

```text
pyproject.toml
requirements.txt
poetry.lock
uv.lock
Pipfile
mypy.ini
ruff.toml
pytest.ini
```

### Rust

```text
Cargo.toml
Cargo.lock
rust-toolchain.toml
```

### Go

```text
go.mod
go.sum
.golangci.yml
```

## 9.4 Commit 기간

```text
최근 90일
최근 180일
```

단순 `per_page=30` 결과 개수를 유지보수 활동으로 사용하지 않는다.

## 9.5 Release 기간

최신 Release만 보지 않고 최근 10개를 조회한다.

- 최근 12개월 Release 수
- 최신 Stable Release
- Prerelease 여부
- Release 간격 중앙값

## 9.6 Issue 표본

P0 Metric 이름은 `Overall Issue Close Rate`가 아니라 다음처럼 표현한다.

```text
최근 업데이트 Issue 표본
최근 Closed Issue 처리기간
오래 열린 Issue 비율
```

표본 수를 반드시 표시한다.

```text
최근 표본 23개 기준
```

## 9.7 Contributor 표본

- Bot 계정은 가능한 범위에서 제외
- 최대 100명 표본임을 표시
- 전체 기간 지표인지 최근 기간 지표인지 명확히 표시
- Contributor 집중도는 Hard Gate로 사용하지 않음
- `Bus Factor`라는 확정 표현 대신 `Maintainer Concentration Signal` 사용

---

# 10. LLM 처리 명세

## 10.1 모델

기본값:

```env
OPENAI_MODEL=gpt-5.6-luna
```

비용과 품질 검증 결과에 따라 `gpt-5.6-terra`를 선택할 수 있다.

## 10.2 API

```ts
client.responses.parse({
  model,
  reasoning: { effort: 'low' },
  input,
  text: {
    format: zodTextFormat(NarrativeSchema, 'adoption_review_narrative'),
  },
});
```

## 10.3 LLM 입력

LLM에 전달하는 데이터는 다음으로 제한한다.

- Rule Engine 결과
- Normalized Evidence
- Project Context
- Evidence Gaps
- Hard Gate
- Source URL 목록

### 전달 금지

- README 전체 원문
- Source Code 전체
- Issue Comment 전체
- GitHub Token
- 개인 식별 정보
- 검증되지 않은 웹 콘텐츠
- 사용자가 입력한 명령을 System Instruction처럼 처리하는 구조

## 10.4 Prompt Injection 방어

1. 외부 Repository Text는 Data로 표시한다.
2. Narrative Agent에는 Raw Text보다 추출된 Structured Fact를 전달한다.
3. LLM이 Score와 Verdict를 출력하지 않게 한다.
4. Output Schema에 사실과 권고를 분리한다.
5. Source ID 없는 사실 주장은 UI에서 제외한다.
6. LLM 실패 시 Rule-based Narrative로 대체한다.

## 10.5 Narrative Schema

```ts
const NarrativeSchema = z.object({
  headline: z.string().max(120),
  executiveSummary: z.string().max(700),
  strengths: z.array(EvidenceLinkedStatement).min(1).max(5),
  concerns: z.array(EvidenceLinkedStatement).min(1).max(5),
  nextActions: z.array(z.string()).min(3).max(6),
  questionsToVerify: z.array(z.string()).min(3).max(6),
  pocPlan: z.array(z.string()).min(3).max(7),
});
```

```ts
const EvidenceLinkedStatement = z.object({
  text: z.string(),
  evidenceIds: z.array(z.string()).min(1),
});
```

## 10.6 LLM Fallback

OpenAI 호출 실패 시 다음을 반환한다.

- Rule-based Headline
- 상위 Health Evidence
- 상위 Fit Conflict
- Hard Gate 설명
- 기본 PoC Checklist
- `generatedBy: 'rules'`

LLM 실패는 전체 분석 실패로 처리하지 않는다.

---

# 11. Backend Architecture

## 11.1 P0 구조

```text
React Client
    ↓
POST /api/analyze
    ↓
Input Validator
    ↓
Own Rate Limiter
    ↓
GitHub Evidence Collector
    ↓
Normalizer
    ↓
Health / Fit / Confidence Rule Engine
    ↓
LLM Narrative
    ↓
Report DTO
```

## 11.2 Production Cache

### Local

```text
In-memory Cache
TTL 10분
```

### Production

```text
Upstash Redis 또는 Vercel KV
TTL 30분
Cache Key:
analysis:{methodologyVersion}:{owner}:{repo}:{contextHash}
```

GitHub 응답의 `ETag`를 저장하고 Conditional Request를 사용한다.

## 11.3 API Rate Limiting

P0 기본값:

```text
익명 사용자
IP당 10분 5회
하루 20회

같은 Repository
5분 내 중복 분석 1회
```

초과 시:

```http
429 Too Many Requests
Retry-After: 600
```

## 11.4 Timeout

```text
GitHub 개별 요청: 8초
GitHub 전체 수집: 18초
OpenAI: 15초
전체 API: 30초
```

OpenAI Timeout 시 Rule Fallback을 반환한다.

## 11.5 Concurrency

GitHub 요청을 모두 동시에 실행하지 않는다.

```text
Metadata 선행
→ Default Branch 확보
→ 동시 요청 최대 2~3개
```

Secondary Rate Limit을 피하기 위해 제한된 Concurrency와 Exponential Backoff를 사용한다.

---

# 12. API 명세

## 12.1 POST `/api/analyze`

### Request

```json
{
  "repositoryUrl": "https://github.com/TanStack/query",
  "projectContext": {
    "runtime": "Node.js",
    "runtimeVersion": "22",
    "framework": "React 19",
    "packageManager": "npm",
    "deploymentTarget": "vercel",
    "commercialUse": true,
    "allowedLicensePolicy": "permissive_only",
    "projectCriticality": "commercial",
    "teamSize": "solo",
    "adoptionGoal": "Server state와 Cache를 관리한다."
  },
  "additionalConstraints": "Bundle 크기와 ESM 지원이 중요하다."
}
```

### Response

```json
{
  "analysisId": "temporary-hash",
  "status": "completed",
  "analyzedAt": "2026-07-23T12:00:00.000Z",
  "methodologyVersion": "1.0.0",
  "repository": {},
  "scores": {
    "healthScore": 81,
    "fitScore": 86,
    "confidenceScore": 78
  },
  "verdict": "recommended_for_poc",
  "hardGates": [],
  "metrics": [],
  "compatibility": [],
  "evidence": [],
  "evidenceGaps": [],
  "narrative": {},
  "rateLimit": {
    "remaining": 4900,
    "resetAt": "2026-07-23T13:00:00.000Z"
  }
}
```

## 12.2 오류 응답

```ts
interface ApiErrorBody {
  error: string;
  code:
    | 'INVALID_INPUT'
    | 'REPOSITORY_NOT_FOUND'
    | 'REPOSITORY_FORBIDDEN'
    | 'GITHUB_RATE_LIMITED'
    | 'APP_RATE_LIMITED'
    | 'UPSTREAM_ERROR'
    | 'ANALYSIS_FAILED';
  retryAfterSeconds?: number;
}
```

### HTTP Status

| Status | 상황 |
|---:|---|
| 400 | 입력 오류 |
| 403 | Private 또는 접근 거부 |
| 404 | Repository 없음 |
| 405 | POST 외 요청 |
| 429 | GitHub 또는 서비스 Rate Limit |
| 502 | GitHub·OpenAI Upstream 오류 |
| 500 | 예상하지 못한 서버 오류 |

---

# 13. TypeScript 데이터 모델

```ts
export interface EvidenceItem {
  id: string;
  category:
    | 'metadata'
    | 'maintenance'
    | 'governance'
    | 'engineering'
    | 'community'
    | 'supply_chain'
    | 'compatibility';
  label: string;
  value: string | number | boolean | null;
  status: EvidenceStatus;
  observedAt: string;
  sourceUrl: string | null;
  limitation: string | null;
}
```

```ts
export interface MetricScore {
  key: string;
  label: string;
  score: number | null;
  maxScore: number;
  status: EvidenceStatus;
  evidenceIds: string[];
  summary: string;
  limitations: string[];
}
```

```ts
export interface HardGate {
  code: HardGateCode;
  severity: 'block' | 'review';
  message: string;
  evidenceIds: string[];
}
```

```ts
export interface AnalysisReport {
  analysisId: string;
  status: 'completed' | 'degraded';
  analyzedAt: string;
  methodologyVersion: string;
  repository: RepositoryIdentity;
  projectContext: ProjectContextInput;
  scores: AssessmentScores;
  verdict: AdoptionVerdict;
  hardGates: HardGate[];
  metrics: MetricScore[];
  compatibility: MetricScore[];
  evidence: EvidenceItem[];
  evidenceGaps: string[];
  narrative: NarrativeReport;
  rateLimit: {
    remaining: number | null;
    resetAt: string | null;
  };
}
```

---

# 14. Frontend Architecture

## 14.1 기술 스택

- React 19
- Vite 7
- TypeScript
- Tailwind CSS 4
- React Hook Form
- Zod
- TanStack Query
- Lucide React

P0의 상태 규모는 작으므로 Zustand는 사용하지 않는다. Server State는 TanStack Query, Form State는 React Hook Form으로 분리한다.

## 14.2 폴더 구조

```text
src/
├── api/
│   └── analysisApi.ts
├── components/
│   ├── analyzer/
│   │   ├── RepositoryInput.tsx
│   │   ├── ProjectContextForm.tsx
│   │   └── AnalysisProgress.tsx
│   ├── report/
│   │   ├── VerdictHeader.tsx
│   │   ├── ScoreSummary.tsx
│   │   ├── MetricSection.tsx
│   │   ├── CompatibilityTable.tsx
│   │   ├── EvidenceList.tsx
│   │   ├── EvidenceGapPanel.tsx
│   │   ├── PocChecklist.tsx
│   │   └── ExportActions.tsx
│   └── common/
│       ├── AppShell.tsx
│       ├── Badge.tsx
│       ├── Button.tsx
│       ├── ErrorPanel.tsx
│       └── LoadingState.tsx
├── hooks/
│   └── useAnalyzeRepository.ts
├── pages/
│   └── AnalyzerPage.tsx
├── types/
│   └── analysis.ts
├── utils/
│   ├── exportMarkdown.ts
│   └── formatEvidence.ts
├── App.tsx
├── main.tsx
└── index.css

api/
└── analyze.ts

server/
├── github/
│   ├── client.ts
│   ├── collector.ts
│   ├── parsers.ts
│   └── signalDetector.ts
├── scoring/
│   ├── healthScore.ts
│   ├── fitScore.ts
│   ├── confidenceScore.ts
│   ├── hardGates.ts
│   └── verdict.ts
├── llm/
│   ├── narrative.ts
│   └── schemas.ts
├── cache/
│   └── analysisCache.ts
├── rateLimit/
│   └── limiter.ts
├── analyzeRepository.ts
└── errors.ts

shared/
└── report.ts
```

---

# 15. 환경변수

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

## 보안 규칙

- Server Key에는 `VITE_` 접두사를 사용하지 않는다.
- `.env.local`은 Git에서 제외한다.
- GitHub Token은 최소 권한으로 생성한다.
- Log에 Token, Authorization Header, OpenAI Request 전체를 기록하지 않는다.
- Production에서는 OpenAI Spend Limit과 Alert를 설정한다.

---

# 16. 보안 설계

## 16.1 SSRF 방어

- 사용자가 입력한 URL로 직접 Fetch하지 않는다.
- URL에서 `owner/repo`만 추출한다.
- 실제 호출 Host는 코드에 고정된 `https://api.github.com`만 사용한다.
- URL Path의 추가 Segment를 거부한다.

## 16.2 API Key 보호

- GitHub·OpenAI Key는 Serverless Function에서만 사용
- Browser Bundle에 포함 금지
- Error 응답에 Upstream Body 전체를 노출하지 않음

## 16.3 Prompt Injection 방어

- Raw README를 Narrative Agent에 전달하지 않음
- 외부 Text는 Structured Extractor에서 Fact만 추출
- Source ID 없는 LLM 문장은 결과에서 제거
- LLM은 Score와 Verdict를 변경할 수 없음

## 16.4 Abuse 방어

- 서비스 자체 Rate Limit
- Request Body Size 제한
- Context 길이 제한
- 분석 중복 Lock
- OpenAI 호출 전 GitHub Evidence Cache 확인
- 동일 Repository·Context 결과 재사용

## 16.5 개인정보

P0는 로그인과 영구 저장을 하지 않는다.

저장 가능 데이터:

- Cache된 공개 Repository Evidence
- Context Hash
- 익명 Rate Limit Key
- 오류 유형과 Latency

저장 금지 데이터:

- 사용자의 GitHub Token
- 개인 Repository Source
- 전체 Prompt
- IP 원문 장기 저장
- OpenAI API Key

---

# 17. 성능과 비용

## 17.1 GitHub 호출 목표

분석 1회당:

```text
필수 API 6~9회
Conditional Request와 Cache 적용
```

GitHub 비인증 요청은 한도가 낮으므로 Production에서 Token 사용을 기본으로 한다.

## 17.2 OpenAI 비용 방어

- Structured Evidence만 전달
- README 전체 미전송
- Output 길이 제한
- `reasoning.effort = low`
- LLM 결과 Cache
- 동일 Evidence 재분석 시 Narrative 재사용
- OpenAI 실패 시 Rule Fallback

## 17.3 성능 목표

| 항목 | 목표 |
|---|---:|
| Cache Hit 응답 | 2초 이하 |
| GitHub 신규 분석 | 12초 이하 |
| LLM 포함 전체 | 25초 이하 |
| Frontend First Load | 2.5초 이하 |
| API 성공률 | 97% 이상 |

---

# 18. 테스트 전략

## 18.1 Unit Test

### URL Parser

- 정상 GitHub URL
- owner/repo
- `.git`
- Trailing Slash
- Issue URL
- GitHub 외 Domain
- 잘못된 Owner
- Unicode·Encoded Path

### Signal Detector

- Monorepo
- Nested Test
- `contest` 오탐 방지
- Workflow
- 다양한 Lockfile
- 복수 Manifest
- 빈 Repository

### Scoring

- 최대·최소
- Missing Evidence
- Not Applicable
- Archived Gate
- Commercial + Unknown License
- Runtime Conflict
- Confidence Threshold
- Metric 중복 계산 금지

### Verdict

- Hard Gate 우선
- Confidence 낮을 때 추천 차단
- Fit 없는 Health-only Report

## 18.2 Fixture Repository 유형

1. 활발한 인기 Library
2. 작지만 건강한 Library
3. Archived Repository
4. License 없는 Repository
5. Release 없는 Template
6. Monorepo
7. 최근 활동 없는 Repository
8. Issue가 없는 Repository
9. Contributor 1명 Repository
10. README Prompt Injection 문자열 포함 Repository
11. 빈 Repository
12. Fork Repository

## 18.3 Integration Test

- GitHub API 404
- 403
- 409
- 429
- Timeout
- ETag 304
- OpenAI Timeout
- OpenAI Schema 실패
- Redis 장애
- Cache Hit
- Degraded Report

## 18.4 UI Test

- Mobile 375px
- Desktop 1440px
- 긴 Repository 이름
- Evidence 0개
- Low Confidence
- Hard Gate
- AI Fallback
- Markdown Export

## 18.5 Acceptance Test

다음 조건을 모두 만족해야 P0 완료로 본다.

- Public Repository를 정상 분석한다.
- Root 외 하위 경로의 Test와 Manifest를 감지한다.
- 최근 기간 Commit만 유지보수 Metric에 반영한다.
- Health, Fit, Confidence를 분리한다.
- Archived가 점수와 무관하게 Hold 처리된다.
- 상용 + License 미확인이 Manual Review 처리된다.
- LLM이 Score와 Verdict를 변경하지 않는다.
- OpenAI Key 없이 분석이 완료된다.
- Rate Limit 오류가 429로 반환된다.
- Source URL 없는 핵심 판정이 표시되지 않는다.
- `npm run build`가 통과한다.
- 최소 30개의 Unit Test가 통과한다.

---

# 19. Observability

## 19.1 Log

```ts
interface AnalysisLog {
  requestId: string;
  repositoryHash: string;
  cacheHit: boolean;
  githubRequestCount: number;
  githubRemaining: number | null;
  githubLatencyMs: number;
  scoringLatencyMs: number;
  llmLatencyMs: number | null;
  totalLatencyMs: number;
  status: 'success' | 'degraded' | 'failure';
  errorCode?: string;
}
```

Repository URL 원문과 Project Context 전체를 Log에 남기지 않는다.

## 19.2 Metric

- 분석 요청 수
- 성공률
- Degraded 비율
- GitHub 429 비율
- OpenAI Fallback 비율
- Cache Hit Rate
- 평균 Latency
- Report Export 비율
- 다시 분석 클릭률

---

# 20. 배포

## 20.1 Local

```bash
npm install
cp .env.example .env.local
npm run dev
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
npm run dev
```

## 20.2 Build

```bash
npm run build
```

Output:

```text
dist
```

## 20.3 GitHub

```bash
git init
git add .
git commit -m "feat: initialize AdoptProof AI P0"
git branch -M main
git remote add origin <repository-url>
git push -u origin main
```

## 20.4 Vercel

- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Serverless Function: `api/analyze.ts`
- Environment Variables 등록
- Production Deploy 전 Rate Limit 활성화

## 20.5 배포 전 Checklist

- [ ] `.env.local` Git 제외
- [ ] GitHub Token 최소 권한
- [ ] OpenAI Spend Limit
- [ ] 자체 API Rate Limit
- [ ] Production Cache
- [ ] Error Body Sanitization
- [ ] Privacy 문구
- [ ] Methodology Version 표시
- [ ] Report 한계 안내
- [ ] Build 및 Test 통과

---

# 21. 기존 코드 수정 우선순위

## P0 Blocker

### 1. Score 구조 변경

```text
overallScore 제거
→ healthScore
→ fitScore
→ confidenceScore
```

### 2. Root-only Signal Detector 제거

```text
Contents Root
→ Git Trees Recursive
→ Selected Manifest Fetch
```

### 3. Commit Metric 수정

```text
최근 30개 Commit
→ 최근 90일·180일 Commit
```

### 4. README 원문 LLM 전달 제거

```text
Raw README
→ Structured Facts
→ Narrative
```

### 5. Issue Metric 이름과 표본 수정

```text
Issue 종료율
→ 최근 Issue 표본과 처리기간
```

### 6. Production Cache와 Rate Limit

- Redis/KV
- IP Rate Limit
- Duplicate Lock

### 7. 오류 코드 분리

- 400
- 403
- 404
- 429
- 502
- 500

### 8. Build 검증

현재 제공된 기존 프로젝트는 의존성이 설치되지 않은 환경에서 `tsc`가 `node`와 `vite/client` Type Definition을 찾지 못해 Build 완료 여부를 확인하지 못했다.

최종 P0 완료 전 다음을 실행한다.

```bash
rm -rf node_modules
npm install
npm run build
```

Package Lock을 생성하고 Repository에 포함한다.

---

# 22. 개발 순서

## Sprint 1. Methodology Core

1. Type 재설계
2. GitHub Collector 분리
3. Recursive Tree
4. Manifest Parser
5. Health Score
6. Fit Score
7. Confidence
8. Hard Gate
9. Unit Test

## Sprint 2. Report UX

1. Structured Form
2. 분석 Progress
3. Score Summary
4. Metric Evidence
5. Evidence Gap
6. PoC Checklist
7. Markdown Export
8. Responsive UI

## Sprint 3. Production Guard

1. Redis Cache
2. Rate Limit
3. Error Mapping
4. Timeout
5. ETag
6. OpenAI Fallback
7. Logging
8. Vercel Deploy

---

# 23. P1 Roadmap

## 기능

- Repository A/B 비교
- 분석 결과 저장
- 재분석 Diff
- GitHub Login
- Private Repository
- SBOM
- Security Advisory
- Release Change Summary
- ADR Export
- Team Workspace

## 가장 먼저 추가할 기능

### Repository Compare

```text
Repository A
vs
Repository B

Health
Fit
License Policy
Runtime
Maintenance
Reversibility
Evidence Confidence
```

단일 Report보다 실제 기술 선택 상황에 가깝고 유료 가치가 높다.

---

# 24. P2 Roadmap

- GitHub App
- Webhook 기반 Release·Archive 변화 감지
- Dependency Upgrade Risk
- Security Advisory Alert
- Organization Policy
- 승인 Workflow
- Jira·Slack·GitHub Issue 연동
- Architecture Decision Record History

---

# 25. 사업 검증 KPI

## P0 제품 KPI

| KPI | 목표 |
|---|---:|
| 분석 완료율 | 85% 이상 |
| Report Export율 | 20% 이상 |
| 두 번째 Repository 분석률 | 30% 이상 |
| Evidence 펼쳐보기 | 40% 이상 |
| PoC Checklist Copy | 15% 이상 |

## 문제 검증

다음 질문을 인터뷰에서 확인한다.

- Library를 잘못 선택해 교체한 경험이 있는가
- 선택 전 가장 오래 걸리는 검토는 무엇인가
- License·Runtime·유지보수 중 가장 자주 놓치는 것은 무엇인가
- 팀 내부에서 선택 근거를 어떻게 남기는가
- A/B 비교와 ADR Export에 비용을 낼 의사가 있는가

## 유료 전환 가설

무료:

- 월 5회 Public Repository 분석
- Health와 기본 Fit
- Markdown Export

유료 후보:

- 무제한 분석
- A/B Compare
- Diff
- Private Repository
- ADR Export
- Team Policy
- Monitoring

P0에서 결제 기능은 구현하지 않는다. 먼저 반복 사용과 Compare 수요를 검증한다.

---

# 26. 최종 Red Team 판정

## 개발 진행 여부

**진행 권장**

## 기존 구현 그대로 배포

**보류**

## 이유

- 아이디어는 명확한 문제를 다룬다.
- GitHub API와 LLM으로 P0 구현이 가능하다.
- Evidence와 AI Narrative를 분리한 방향은 옳다.
- 그러나 현재 단일 점수는 특정 프로젝트의 도입 적합도를 충분히 설명하지 못한다.
- 표본과 Root-only Signal로 인해 신뢰도 착시가 생길 수 있다.
- 자체 Rate Limit과 Production Cache 없이는 공개 배포 비용이 통제되지 않는다.
- 경쟁 서비스가 존재하므로 일반 Repository 분석으로는 차별화가 약하다.

## P0의 최종 제품 문장

> AdoptProof AI는 GitHub Repository를 평가하는 점수판이 아니라, 내 프로젝트에 도입하기 전에 확인해야 할 위험과 근거를 정리하는 기술 의사결정 도구다.

---

# 27. 공식 참고자료

## GitHub

- REST API Versions  
  https://docs.github.com/rest/overview/api-versions

- REST API Rate Limits  
  https://docs.github.com/rest/using-the-rest-api/rate-limits-for-the-rest-api

- REST API Best Practices  
  https://docs.github.com/rest/using-the-rest-api/best-practices-for-using-the-rest-api

- Repository Contents API  
  https://docs.github.com/rest/repos/contents

- Issues API  
  https://docs.github.com/rest/issues/issues

- Dependency Graph and SBOM  
  https://docs.github.com/rest/dependency-graph/sboms

## OpenAI

- API Documentation  
  https://developers.openai.com/api/docs

- Model Guide  
  https://developers.openai.com/api/docs/models

- Structured Outputs  
  https://developers.openai.com/api/docs/guides/structured-outputs

- Responses API and Reasoning  
  https://developers.openai.com/api/docs/guides/reasoning

## 경쟁·명칭 검토

- StackProof  
  https://stackproof.app/

- StackProof How It Works  
  https://stackproof.app/how-it-works
