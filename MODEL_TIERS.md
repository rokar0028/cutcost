# Model Tiers

How CutCost decides which models are good enough for a workload line, and how much traffic it assumes a small model can take. Prices are in PRICING_SOURCES.md; this file is only about quality.

## 1. Quality tiers

The three tiers match the quality requirement the visitor picks for each line:

- **Frontier**: the best each top lab sells. Used when the line is "must stay frontier".
- **Good enough**: strong general models a step below frontier. Allowed when the line is "good enough is fine".
- **Cheapest that works**: small, cheap models. Allowed only when the line is "cheapest that works".

A model may serve a requirement if its tier for that task type is at or above the requirement. The downgrade lever picks the cheapest such model.

### Where each model starts (provider positioning)

| Model | Provider tier | What the provider says | Source |
|---|---|---|---|
| GPT-6.3 Astra | Flagship | Listed under "Flagship models", highest price in that table | [OpenAI pricing](https://developers.openai.com/api/docs/pricing) |
| GPT-6.2 Sol | Mid | Same table, a quarter of Astra's price | [OpenAI pricing](https://developers.openai.com/api/docs/pricing) · judgment on "mid" |
| GPT-6 Luna | Small | Cheapest current text model in the table | [OpenAI pricing](https://developers.openai.com/api/docs/pricing) · judgment on "small" |
| Claude Opus 5.5 | Flagship | "Start with Claude Opus 5.5 for most workloads" | [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) |
| Claude Sonnet 5.5 | Mid | Named as the next step down after Opus 5.5 in the same advice | [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) |
| Claude Haiku 5.5 | Small | Named as the cheapest option in the same advice | [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) |
| Gemini 4 Carbon | Flagship | "Our most capable reasoning model" | [Gemini pricing](https://aistudio.google.com/docs/pricing) |
| Gemini 3.8 Flash | Mid | "Our most intelligent Flash model" | [Gemini pricing](https://aistudio.google.com/docs/pricing) |
| Gemini 2.5 Flash-Lite | Small | "A small and cost effective model" | [Gemini pricing](https://aistudio.google.com/docs/pricing) |
| Mistral Large 4 | Flagship | FAQ: "For most tasks and coding" | [Mistral pricing](https://docs.mistral.ai/inference/pricing) |
| Mistral Small 4 | Mid | FAQ: "For cost-sensitive projects" | [Mistral pricing](https://docs.mistral.ai/inference/pricing) |
| Ministral 3 (3B) | Small | Smallest parameter count in the table | [Mistral pricing](https://docs.mistral.ai/inference/pricing) · judgment |
| DeepSeek V4 Pro | Flagship | Higher-priced of DeepSeek's two models; no tier label on the page | [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing) · judgment |
| DeepSeek Flash | Small | Lower-priced of the two | [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing) · judgment |
| GPT-OSS 120B (Groq) | Flagship | Larger of the two priced open-weight models | [Groq models](https://console.groq.com/docs/models) · judgment |
| GPT-OSS 20B (Groq) | Small | Smaller of the two | [Groq models](https://console.groq.com/docs/models) · judgment |

### Quality tier per task type

| Task type | Frontier | Good enough | Cheapest that works | Why |
|---|---|---|---|---|
| Chat | Astra, Opus 5.5, Carbon | Sol, Sonnet 5.5, 3.8 Flash, Large 4, V4 Pro, GPT-OSS 120B | All small models, plus Mistral Small 4 (judgment) | Routing research shows a large share of chat is handled well by weaker models ([RouteLLM](https://arxiv.org/abs/2406.18665)) |
| Classification / extraction | Astra, Opus 5.5, Carbon | All mid and flagship models, plus Haiku 5.5, Luna, 2.5 Flash-Lite | Everything else | Short, structured output; small models are competitive ([Small LM review, Wiley 2026](https://onlinelibrary.wiley.com/doi/full/10.1111/exsy.70331)) |
| Summarisation | Astra, Opus 5.5, Carbon | All mid and flagship models | All small models | Mixed results: short summaries are easy, long ones need bigger models ([Small LM review](https://onlinelibrary.wiley.com/doi/full/10.1111/exsy.70331)) |
| RAG / Q&A | Astra, Opus 5.5, Carbon | All mid and flagship models | All small models | **Judgment**: no direct benchmark found; wrong answers hurt trust |
| Code generation | Astra, Opus 5.5, Carbon | Sol, Sonnet 5.5, 3.8 Flash, Large 4, V4 Pro, GPT-OSS 120B | All small models, plus Mistral Small 4 (judgment) | Larger models solve more tasks ([BigCodeBench](https://arxiv.org/abs/2406.15877)); SWE-Dev scores rise with model size (see section 2) |
| Agentic / multi-step | Astra, Opus 5.5, Carbon | Sol, Sonnet 5.5, Large 4, V4 Pro | Remaining mid and flagship models only; no small models | **Judgment**: one weak step ruins the task; SWE-Dev's hard split stays low even for larger models (section 2) |

**Where judgment was used:** cross-provider equivalence (for example, treating Mistral Large 4, DeepSeek V4 Pro and GPT-OSS 120B as "good enough" rather than frontier) rests on provider positioning and price, not on a shared benchmark. No public leaderboard covering all 16 of these exact model versions was checked. These placements should be re-checked against a public leaderboard before submission.

## 2. Routing split (share of requests sent to a small model)

Shown to visitors as an assumption, adjustable with a slider.

| Task type | Share to small model | Reasoning | Source |
|---|---|---|---|
| Classification / extraction | 70% | Short, structured output; small models are competitive | [Small LM review (Wiley, 2026)](https://onlinelibrary.wiley.com/doi/full/10.1111/exsy.70331), [Small LLM sizing guide](https://data-dynamics.io/en/blog/small-llm-sizing-guide) |
| Summarisation | 50% | Mixed: short summaries are easy, long or nuanced ones need bigger models | [Small LM review (Wiley, 2026)](https://onlinelibrary.wiley.com/doi/full/10.1111/exsy.70331) |
| Chat | 60% | On MT-Bench, RouteLLM's best router (matrix factorisation trained on Arena data plus GPT-4-judge data) reached the halfway quality point while sending only 13.40% of requests to GPT-4 (Table 1, CPT(50%)). The paper notes that point scores 8.8 on MT-Bench, 95% of GPT-4's 9.3. 60% to the small model is deliberately more conservative than 86.6%. | [RouteLLM, Table 1](https://arxiv.org/abs/2406.18665) |
| RAG / Q&A | 30% | Needs reasoning over retrieved text; wrong answers hurt trust | **Judgment**: no direct benchmark found |
| Code generation | 20% | Larger models solve more tasks; small errors break code | [BigCodeBench](https://arxiv.org/abs/2406.15877) |
| Agentic / multi-step | 10% | Largest small-vs-large gap; one weak step ruins the task. On SWE-Dev (Pass@1, easy split), Qwen2.5-7B-Instruct scores 25.74% and Qwen2.5-32B-Instruct 43.64%; on the hard split, 6.68% and 10.15% | [SWE-Dev paper, Tables 2 and 7](https://arxiv.org/abs/2505.16975) |

### Checks done (17 Dec 2026)

- **RouteLLM**: the paper does not state "95% quality at 13% GPT-4 calls" as one sentence. The 13.40% is the best router's CPT(50%) in Table 1; the 95% is the caption's note on the MT-Bench score at that point. The chat row above now quotes both separately. Setup: GPT-4 vs Mixtral 8x7B only.
- **SWE-Dev**: the blog's "7B ≈23% vs 32B ≈37%" does **not** match the paper. Replaced with the paper's own numbers. Table 2's 7B row was read word for word; the 32B row (Table 7) came from a summarised part of the page and should be confirmed in the PDF.
- **ByteByteGo's "60–85% of traffic is easy"**: a practitioner blog, not rigorous. Removed as a source.
- The Small LLM sizing guide is a blog and is used for classification as supporting context only.
