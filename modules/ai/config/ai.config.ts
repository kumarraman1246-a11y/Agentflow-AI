export interface AIModelPreset {
  id: string;
  label: string;
  provider: "gemini" | "groq";
  supportsAgentTools: boolean;
}

export const groqConfig = {
  baseUrl: "https://api.groq.com/openai/v1",
  defaultModel: "llama-3.3-70b-versatile",
  supportedModels: [
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant",
  ] as const,
};

export const aiModelCatalog: AIModelPreset[] = [
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash Lite (Agents + Tools)",
    provider: "gemini",
    supportsAgentTools: true,
  },
  {
    id: "llama-3.3-70b-versatile",
    label: "Groq Llama 3.3 70B (Fast Free Tier)",
    provider: "groq",
    supportsAgentTools: false,
  },
  {
    id: "llama-3.1-8b-instant",
    label: "Groq Llama 3.1 8B Instant",
    provider: "groq",
    supportsAgentTools: false,
  },
];

export const aiConfig = {
  provider: "gemini" as const,

  // Default Gemini model used when no environment override is provided.
  defaultModel: "gemini-3.5-flash-lite",

  // Only models explicitly listed here are accepted.
  supportedModels: ["gemini-3.5-flash-lite"] as const,

  defaultTemperature: 0.7,
  defaultMaxOutputTokens: 2048,
};