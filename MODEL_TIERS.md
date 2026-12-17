# Model Tiers

## Quality tiers

- **Frontier:** suitable for highest-quality constraints and tasks requiring strong
  cross-domain reasoning.
- **Balanced:** moderate cost and capability; used as the floor for chat, code,
  RAG, and agentic tasks with “Good enough is fine.”
- **Economy:** lowest-cost candidates; used for classification and summarization
  when “Good enough is fine,” subject to benchmark evidence.

## Task-specific floors

| Task | Good enough floor | Validation evidence |
| --- | --- | --- |
| Chat | Balanced | Helpfulness and latency benchmark |
| Classification/extraction | Economy | Precision, recall, schema validity |
| Summarization | Economy | Factuality and rubric score |
| Code generation | Balanced | Tests passed and review findings |
| RAG/Q&A | Balanced | Grounded answer and citation recall |
| Agentic/multi-step | Balanced | Completion rate and tool-correctness |

## Recommendation logic

“Cheapest that works” permits any active model. “Good enough is fine” enforces the
task floor. “Must stay frontier” selects only Frontier models. Recommendations are
ranked by estimated monthly cost after caching and batch assumptions. Quality labels
are heuristics, not provider guarantees; run representative evaluations before any
production switch.
