import { google } from "@ai-sdk/google";
import { openai } from "@ai-sdk/openai";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
} from "ai";
import { buildPlanningSystemPrompt } from "@builder/ai-core";

export async function POST(req: Request) {
  const { messages } = await req.json();

  const hasGoogle = Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY);

  if (!hasGoogle && !hasOpenAI) {
    return new Response(
      JSON.stringify({
        error:
          "Missing AI API key. Please set GOOGLE_GENERATIVE_AI_API_KEY or OPENAI_API_KEY in .env",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const model = hasGoogle
    ? google(process.env.AI_CHAT_MODEL ?? "gemini-2.5-flash")
    : openai(process.env.AI_CHAT_MODEL ?? "gpt-4o-mini");

  const result = streamText({
    model,
    system: buildPlanningSystemPrompt(),
    messages: await convertToModelMessages(messages),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
