# Model Tiers

## Routing split (draft — research notes, rewrite in your own words)

Share of requests per task type assumed easy enough for a small model. Shown to users as an assumption, adjustable with a slider.

| Task type | Share to small model | Reasoning | Source |
|---|---|---|---|
| Classification / extraction | 70% | Short, structured output; small models are competitive | [Small LM review (Wiley, 2026)](https://onlinelibrary.wiley.com/doi/full/10.1111/exsy.70331), [Small LLM sizing guide](https://data-dynamics.io/en/blog/small-llm-sizing-guide) |
| Summarisation | 50% | Results mixed: short summaries easy, long/nuanced ones need bigger models | [Small LM review (Wiley, 2026)](https://onlinelibrary.wiley.com/doi/full/10.1111/exsy.70331) |
| Chat | 60% | RouteLLM's best router kept ~95% of GPT-4 quality on MT-Bench (open-ended chat) while sending only ~13% of requests to GPT-4. 60% is deliberately more conservative than that result. | [RouteLLM, ICLR 2025](https://arxiv.org/pdf/2406.18665) |
| RAG / Q&A | 30% | Needs reasoning over retrieved text; wrong answers hurt trust | Judgment — no direct benchmark found yet |
| Code generation | 20% | Larger models solve more tasks; small errors break code | [BigCodeBench](https://arxiv.org/pdf/2406.15877) |
| Agentic / multi-step | 10% | Largest small-vs-large gap; one weak step ruins the task | [Small LLM sizing guide](https://data-dynamics.io/en/blog/small-llm-sizing-guide) (7B ≈23% vs 32B ≈37% on SWE-Dev) |

### To verify before submitting
- RouteLLM figures (~13% to strong model, 95% quality) came via secondary summaries; confirm in the paper's results table.
- SWE-Dev numbers come from a blog guide, not the original benchmark paper.
- Practitioner blogs claim 60–85% of production traffic is "easy" ([ByteByteGo](https://blog.bytebytego.com/p/how-smart-model-routing-can-cut-llm)) — not rigorous, use only as context.
