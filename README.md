# AdoptProof AI

GitHub 공개 Repository의 일반 건강도와 프로젝트 조건을 함께 분석해, **PoC 진행 여부와 도입 전 확인사항을 근거 중심으로 정리**하는 기술 의사결정 도구입니다.

> 보안 감사·License 법률 판단·상용 도입 승인을 대신하지 않습니다. 최고 판정은 **PoC 진행 추천**입니다.

## Quick Start

```bash
npm install
cp .env.example .env.local   # PowerShell: Copy-Item .env.example .env.local
npm run dev
```

브라우저: http://localhost:5173

## Environment

| Variable | Required | Description |
|---|---|---|
| `GITHUB_TOKEN` | Recommended | GitHub PAT (public repo read). Without it, unauthenticated rate limits apply. |
| `OPENAI_API_KEY` | Optional | Enables LLM narrative. Missing → rule-based fallback. |
| `OPENAI_MODEL` | Optional | Default `gpt-4.1-mini` |
| `API_PORT` | Optional | Backend port, default `8787` |

Server keys must **not** use a `VITE_` prefix.

## Scores

| Metric | Meaning |
|---|---|
| **Health** | Repository maintenance & engineering maturity |
| **Fit** | Match to your runtime / framework / license / ops context |
| **Confidence** | Strength of collected evidence |

Hard Gates (archived, license unknown for commercial use, runtime conflict, insufficient evidence) override score averages.

## Stack

- React 19 + Vite 7 + TypeScript + Tailwind CSS 4
- Express API (`server/`) + `/api/analyze`
- GitHub REST API `2026-03-10`
- OpenAI Responses API (optional) with rule-based fallback

## Scripts

```bash
npm run dev      # Vite :5173 + API :8787
npm run build    # production build
npm run preview  # preview dist
```

## Docs

- `doc/TECHNICAL_SPEC_AdoptProof_RedTeam_v1.0.md`
- `doc/README_AdoptProof_RedTeam_v1.0.md`
- `doc/AdoptProof_AI_Technical_Spec_RedTeam_v1.0.md`

## License

MIT
