// One place for the model string. Confirm against current Anthropic docs before launch.
export const MODEL = 'claude-sonnet-5-5';

export const LIMITS = {
  maxMessages: 30,
  maxUserChars: 4000,
  maxContentChars: 8000,
  maxSummaryChars: 1500,
  maxBodyBytes: 300_000,
  chatMaxTokens: 900,
  summaryMaxTokens: 300,
} as const;
