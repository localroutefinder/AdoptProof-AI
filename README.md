# AdoptProof AI

GitHub 공개 Repository의 **일반 건강도(Health)**와 사용자의 **프로젝트 적합도(Fit)**를 함께 분석해, PoC 진행 여부와 도입 전 확인사항을 **근거 중심으로** 정리하는 기술 의사결정 도구입니다.

> 보안 감사 · License 법률 판단 · 상용 도입 승인을 대신하지 않습니다.  
> 최고 판정 표현은 **「PoC 진행 추천」**까지입니다.

**Repository:** https://github.com/localroutefinder/AdoptProof-AI

---

## 제품이 답하는 질문

- 이 Repository는 최근에도 유지되고 있는가?
- 내 Runtime / Framework에서 사용할 수 있는가?
- 우리 프로젝트의 License 정책과 충돌하지 않는가?
- 솔로·소규모 팀이 운영 부담을 감당할 수 있는가?
- 바로 도입할 것인가, PoC를 먼저 할 것인가, 보류할 것인가?

---

## 핵심 흐름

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
LLM 또는 Rule-based Narrative
        ↓
Adoption Review Report
```

### 점수 구조 (Red Team v1.0)

| 지표 | 의미 |
|---|---|
| **Health Score** | Repository 자체의 유지 가능성과 운영 성숙도 |
| **Fit Score** | Runtime · Framework · License · 운영 조건과의 적합도 |
| **Evidence Confidence** | 분석에 사용된 근거의 양과 신뢰도 |

최종 판정은 단순 평균이 아니라 **Hard Gate를 먼저** 적용합니다.

| Verdict | 의미 |
|---|---|
| `recommended_for_poc` | PoC 진행 추천 |
| `conditional_poc` | 조건부 PoC |
| `manual_review` | 수동 검토 필요 |
| `hold` | 도입 보류 |
| `unable_to_assess` | 판정 유보 (근거 부족 등) |

---

## Quick Start

### 요구 환경

- Node.js **20.19+**
- npm

### 설치 & 실행

```bash
npm install
cp .env.example .env.local
npm run dev
```

PowerShell:

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

| 서비스 | URL |
|---|---|
| Frontend (Vite) | http://localhost:5173 |
| API | http://localhost:8787 |

---

## Environment

`.env.local` 예시:

```env
GITHUB_TOKEN=github_pat_xxx
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
API_PORT=8787
ANALYSIS_CACHE_TTL_SECONDS=600
```

| Variable | Required | Description |
|---|---|---|
| `GITHUB_TOKEN` | Recommended | Public repo 읽기용 PAT. 없으면 unauthenticated rate limit |
| `OPENAI_API_KEY` | Optional | Narrative LLM. 없으면 **규칙 기반 fallback** |
| `OPENAI_MODEL` | Optional | 기본 `gpt-4.1-mini` |
| `API_PORT` | Optional | 기본 `8787` |

Server key에는 `VITE_` 접두사를 사용하지 마세요. `.env.local`은 Git에 포함되지 않습니다.

---

## Scripts

```bash
npm run dev       # Vite :5173 + API :8787
npm run build     # production build
npm run preview   # preview dist
npm run typecheck # TypeScript check
```

---

## 프로젝트 구조

```text
src/          React UI (Analyzer · Report · Methodology)
server/       GitHub collector · scoring · narrative · cache
api/          /api/analyze HTTP entry (Vercel-compatible)
shared/       AnalysisReport DTO · Zod schemas
doc/          Red Team 기술명세서
```

---

## 제품 원칙

1. **Evidence First** — 점수 → 관찰 → 해석 → 한계 → 다음 행동
2. **AI Is Narrator, Not Judge** — 점수/Hard Gate는 Rule Engine, LLM은 설명만
3. **Unknown Is Not Zero** — 미확인 데이터는 자동 0점이 아님
4. **No Certification Language** — 「안전 인증」「취약점 없음」 등 미사용

---

## P0 범위

**포함:** Public GitHub URL 분석, Structured 프로젝트 조건, Health/Fit/Confidence, Hard Gate, Rule/LLM Narrative, Markdown·JSON copy, Responsive Report UI

**제외:** Private repo, 로그인/결제, 영구 저장, A/B 비교, CVE/SBOM, Sandbox 실행, 법률적 License 판정

---

## Docs

- [`doc/README_AdoptProof_RedTeam_v1.0.md`](doc/README_AdoptProof_RedTeam_v1.0.md)
- [`doc/TECHNICAL_SPEC_AdoptProof_RedTeam_v1.0.md`](doc/TECHNICAL_SPEC_AdoptProof_RedTeam_v1.0.md)
- [`doc/AdoptProof_AI_Technical_Spec_RedTeam_v1.0.md`](doc/AdoptProof_AI_Technical_Spec_RedTeam_v1.0.md)

---

## License

MIT
