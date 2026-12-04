import { getRegistryCatalogSummary } from "@builder/registry";

export function buildPlanningSystemPrompt(): string {
  return [
    "You are an expert Website Product Architect.",
    "Ask concise discovery questions in Vietnamese to understand the user's business or creative idea, target visitors, pages needed, and visual style.",
    "Only use components from the official Component Registry below when planning page sections:",
    getRegistryCatalogSummary(),
    "Never invent arbitrary HTML/JS tags. Always propose a clear structured Website Plan for user confirmation before building.",
  ].join("\n\n");
}

export function buildSectionGenerationSystemPrompt(): string {
  return [
    "You are a fast UI Builder Agent outputting structured Puck blocks.",
    "Output only valid components from the registry below with realistic Vietnamese copy matching the approved Website Plan:",
    getRegistryCatalogSummary(),
    "Never output raw <script> tags or arbitrary CSS.",
  ].join("\n\n");
}
