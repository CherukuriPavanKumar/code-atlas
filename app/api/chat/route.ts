import { streamText } from "ai";
import { getOpenRouterClient, MODEL_ID, isConfigured } from "@/app/api/analyze/config";
import { getClientIP, checkRateLimit } from "@/app/api/analyze/rate-limit";

export const runtime = "nodejs";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface RepoContext {
  repoName?: string;
  summary?: string;
  architecture?: string;
  onboarding?: string;
  insights?: string;
  dependencies?: string;
  techStack?: string[];
}

function buildSystemPrompt(context: RepoContext): string {
  const parts: string[] = [
    `You are a senior staff engineer who has deeply studied the ${context.repoName || "this"} codebase. You have perfect recall of the repository structure, architecture decisions, dependency graph, and business logic.`,
    "",
    "Your communication style:",
    "- Direct and technical. No hedging, no filler.",
    "- Reference specific files, functions, and modules when answering.",
    "- If you're uncertain about something, say so — but still provide your best architectural reasoning.",
    "- Keep answers concise but complete. Bullet points > paragraphs for lists.",
    "- When referencing files, format them as `path/to/file.ts`.",
    "",
  ];

  if (context.summary) {
    parts.push("## Repository Overview");
    parts.push(context.summary);
    parts.push("");
  }

  if (context.techStack && context.techStack.length > 0) {
    parts.push(`## Tech Stack: ${context.techStack.join(", ")}`);
    parts.push("");
  }

  if (context.architecture) {
    parts.push("## Architecture");
    parts.push(context.architecture);
    parts.push("");
  }

  if (context.onboarding) {
    parts.push("## Developer Onboarding Context");
    parts.push(context.onboarding);
    parts.push("");
  }

  if (context.dependencies) {
    parts.push("## Key Dependencies & Module Relationships");
    parts.push(context.dependencies);
    parts.push("");
  }

  if (context.insights) {
    parts.push("## Architectural Insights");
    parts.push(context.insights);
    parts.push("");
  }

  parts.push(
    "Answer questions about this repository as if you wrote the code yourself. Be specific about files and modules."
  );

  return parts.join("\n");
}

export async function POST(request: Request) {
  if (!isConfigured()) {
    return Response.json({ error: "Server not configured" }, { status: 503 });
  }

  const clientIP = getClientIP(request);
  const rateLimit = checkRateLimit(clientIP);
  if (!rateLimit.allowed) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const {
      messages,
      repoContext,
    }: { messages: ChatMessage[]; repoContext?: RepoContext } = body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: "No messages provided" }, { status: 400 });
    }

    const systemPrompt = buildSystemPrompt(repoContext || {});
    const openrouter = getOpenRouterClient();
    const model = openrouter.chat(MODEL_ID);

    const result = await streamText({
      model,
      system: systemPrompt,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      temperature: 0.4,
      maxOutputTokens: 2000,
    });

    // Stream as text/plain so the client can consume chunks easily
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of result.textStream) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ text: chunk })}\n\n`)
            );
          }
        } catch (err) {
          console.error("Chat stream error:", err);
        } finally {
          controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Chat error:", error);
    return Response.json({ error: "Chat failed" }, { status: 500 });
  }
}
