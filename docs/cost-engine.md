# Cost engine

The calculator uses a 30-day month and the selected catalog rates. For each
workload:

1. Monthly requests are `requestsPerDay * 30`.
2. Input and output tokens are multiplied by monthly requests.
3. Standard input, cached reads, cache writes, and output are priced independently.
4. The current estimate uses the entered cache-hit rate and workload model.
5. Candidate models are ranked by estimated monthly cost under the optimized
   scenario; the first three are displayed.

The optimized model selection excludes legacy catalog entries. For a
“Good enough is fine” requirement, classification/extraction and summarization may
use Economy models; chat, code generation, RAG/Q&A, and agentic/multi-step use at
least Balanced models. “Must stay frontier” permits only Frontier models.
“Cheapest that works” permits all current models. These are selection heuristics,
not quality guarantees. Validate recommendations on representative examples and
task-specific acceptance metrics before switching.

Calculations retain floating-point values internally. UI and public report amounts
are rounded only for display. Annual savings are derived from displayed monthly
savings so the displayed metrics reconcile.

## Assumptions

- Batch processing applies an assumed 50% discount to the workload's declared
  batchable share.
- Routing assumes 20% of optimized traffic can be routed to a 50%-cheaper fit.
- Meterline committed capacity applies a separate assumed 20% discount to the
  post-routing amount. This is an assignment assumption, not an actual published
  Meterline offer.
- Recommendations do not guarantee equivalent quality, latency, throughput,
  availability, or provider terms.
