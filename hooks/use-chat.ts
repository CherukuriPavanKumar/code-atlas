"use client";

import { useState, useCallback, useRef } from "react";
import { AnalysisResult } from "@/lib/types";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
}

function buildRepoContext(result: Partial<AnalysisResult> | null) {
  if (!result) return {};

  const architectureText = result.architecture
    ?.map((a) => `${a.name} (${a.type}): ${a.description}`)
    .join("\n");

  const onboardingText = result.onboarding
    ? [
        result.onboarding.architectureOverview,
        "Where to start: " +
          result.onboarding.whereToStart
            ?.map((w) => `${w.file} — ${w.reason}`)
            .join("; "),
        "High risk: " +
          result.onboarding.highRiskAreas
            ?.map((r) => `${r.area}: ${r.reason}`)
            .join("; "),
      ].join("\n")
    : undefined;

  const insightsText = result.insights
    ?.slice(0, 8)
    .map((i) => `[${i.type.toUpperCase()}] ${i.title}: ${i.description}`)
    .join("\n");

  const depsText = result.dependencyGraph?.nodes
    ?.slice(0, 20)
    .map((n) => `${n.label} (${n.group}): ${n.description || ""}`)
    .join("\n");

  return {
    repoName: result.metadata?.fullName,
    summary: result.summary,
    architecture: architectureText,
    onboarding: onboardingText,
    insights: insightsText,
    dependencies: depsText,
    techStack: result.techStack,
  };
}

export function useChat(result: Partial<AnalysisResult> | null) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim() || isLoading) return;

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: content.trim(),
      };

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "",
        isStreaming: true,
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setIsLoading(true);

      abortRef.current?.abort();
      abortRef.current = new AbortController();

      try {
        const historyForAPI = [...messages, userMsg].map((m) => ({
          role: m.role,
          content: m.content,
        }));

        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: historyForAPI,
            repoContext: buildRepoContext(result),
          }),
          signal: abortRef.current.signal,
        });

        if (!response.ok) throw new Error("Chat request failed");

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No response body");

        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6);
            if (data === "[DONE]") break;
            try {
              const parsed = JSON.parse(data);
              if (parsed.text) {
                accumulated += parsed.text;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsg.id
                      ? { ...m, content: accumulated, isStreaming: true }
                      : m
                  )
                );
              }
            } catch {
              // ignore parse errors
            }
          }
        }

        // Mark streaming done
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsg.id ? { ...m, isStreaming: false } : m
          )
        );
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsg.id
              ? {
                  ...m,
                  content: "Sorry, something went wrong. Please try again.",
                  isStreaming: false,
                }
              : m
          )
        );
      } finally {
        setIsLoading(false);
        abortRef.current = null;
      }
    },
    [messages, result, isLoading]
  );

  const clearMessages = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setIsLoading(false);
  }, []);

  return { messages, isLoading, sendMessage, clearMessages };
}
