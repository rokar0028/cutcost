export type TaskType = 'chat' | 'classification' | 'summarisation' | 'code' | 'rag' | 'agentic';
export type Quality = 'frontier' | 'good_enough' | 'cheapest';

export type WorkloadLine = {
  id: string;
  /** `${provider}/${id}` key into MODELS */
  model: string;
  requestsPerMonth: number;
  /** average per request */
  inputTokens: number;
  outputTokens: number;
  taskType: TaskType;
  quality: Quality;
  /** 0..1 share of input that is a repeated prefix */
  prefixShare: number;
  /** 0..1 share of requests that can wait 24h */
  deferrableShare: number;
  /** 0..1 override of the task's default routing share */
  routingShare?: number;
};

export type ModelChange =
  | { kind: 'none' }
  | { kind: 'downgrade'; to: string }
  | { kind: 'routing'; small: string; share: number };

export type LeverSavings = { downgrade: number; routing: number; batch: number; caching: number; committed: number };

export type ModelOption = {
  model: string;
  tier: Quality | null;
  /** $/month after batch and caching, before the committed discount */
  monthlyCost: number;
  tradeOff: string;
};

export type LineResult = {
  lineId: string;
  currentModel: string;
  change: ModelChange;
  /** $/month after each step, in lever order */
  cost: { current: number; afterModel: number; afterBatch: number; afterCaching: number; final: number };
  savings: LeverSavings;
  reason: string;
  options: ModelOption[];
  /** Keep the current model and send the easy share to its small sibling; only set when the report picked something else. Absent on reports saved before this existed. */
  routingAlternative?: { small: string; share: number; monthlyCost: number };
};

export type Report = {
  lines: LineResult[];
  currentMonthly: number;
  optimisedMonthly: number;
  annualSavings: number;
  byLever: LeverSavings;
};
