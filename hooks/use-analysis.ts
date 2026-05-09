"use client";

import { useCallback, useState, useRef } from "react";
import { useAnalysisContext } from "@/context/analysis-context";
import {
  RepoMetadata,
  FileNode,
  AnalysisResult,
  BranchInfo,
} from "@/lib/types";
import { analysisStorage } from "@/lib/storage";
import { UserTier, canAccessFeature } from "@/lib/tiers";

const GITHUB_URL_REGEX =
  /(?:https?:\/\/)?(?:www\.)?github\.com\/([^\/]+\/[^\/\s?#]+)/;
const SIMPLE_REPO_REGEX = /^([^\/\s]+\/[^\/\s]+)$/;

function extractRepoFullName(url: string): string | null {
  const match = url.match(GITHUB_URL_REGEX);
  if (match) return match[1].replace(/\.git$/, "");
  const simple = url.trim().match(SIMPLE_REPO_REGEX);
  return simple ? simple[1] : null;
}

const LOADING_MESSAGES = [
  "Scanning repository...",
  "Analyzing patterns...",
  "Checking architecture...",
  "Generating insights...",
  "Evaluating code quality...",
  "Building recommendations...",
  "Preparing results...",
  "Finalizing analysis...",
];

/**
 * Strip gated data from the result based on user tier.
 * This ensures gated content is never stored in React state or localStorage.
 */
function stripGatedData(
  data: Partial<AnalysisResult>,
  tier: UserTier,
): Partial<AnalysisResult> {
  const stripped = { ...data };

  // AI Insights: pro only
  if (!canAccessFeature(tier, "aiInsights")) {
    stripped.insights = undefined;
  }

  // Data Flow: pro only
  if (!canAccessFeature(tier, "dataFlow")) {
    stripped.dataFlow = undefined;
  }

  return stripped;
}

export function useAnalysis() {
  const {
    status,
    result,
    tier,
    setStatus,
    setResult,
    updateResult,
    setTier,
    reset: contextReset,
    isLoading,
    isComplete,
    hasError,
    isIdle,
  } = useAnalysisContext();

  const [isCached, setIsCached] = useState(false);
  const [currentRepoUrl, setCurrentRepoUrl] = useState<string | null>(null);
  const [currentBranch, setCurrentBranch] = useState<string | undefined>();
  const abortRef = useRef<AbortController | null>(null);
  const tierRef = useRef<UserTier>("anonymous");

  const analyze = useCallback(
    async (url: string, branch?: string, skipCache = false) => {
      const repoFullName = extractRepoFullName(url);
      if (!repoFullName) {
        setStatus({
          stage: "error",
          progress: 0,
          currentStep: "",
          error: "Invalid GitHub URL",
        });
        return;
      }

      abortRef.current?.abort();
      setCurrentRepoUrl(url);
      setCurrentBranch(branch);

      if (!skipCache) {
        const cached = analysisStorage.get(repoFullName, branch);
        if (cached) {
          setResult(cached);
          setIsCached(true);
          setStatus({
            stage: "complete",
            progress: 100,
            currentStep: "Loaded from cache",
          });
          return;
        }
      }

      setIsCached(false);
      setStatus({
        stage: "fetching",
        progress: 5,
        currentStep: "Connecting...",
      });
      setResult(null);
      abortRef.current = new AbortController();

      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url, branch }),
          signal: abortRef.current.signal,
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || "Analysis failed");
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No response body");

        const decoder = new TextDecoder();
        let buffer = "";
        let aiContent = "";
        let currentResult: Partial<AnalysisResult> = {};
        let streamTier: UserTier = "anonymous";

        setStatus({
          stage: "fetching",
          progress: 15,
          currentStep: "Fetching data...",
        });

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            try {
              const data = JSON.parse(line.slice(6));

              switch (data.type) {
                case "tier":
                  streamTier = data.data as UserTier;
                  tierRef.current = streamTier;
                  setTier(streamTier);
                  break;
                case "metadata": {
                  const {
                    metadata,
                    fileTree,
                    fileStats,
                    branch: b,
                    availableBranches,
                  } = data.data;
                  currentResult = {
                    metadata,
                    fileTree,
                    fileStats,
                    branch: b,
                    availableBranches,
                  };
                  setCurrentBranch(b);
                  updateResult(currentResult);
                  setStatus({
                    stage: "analyzing",
                    progress: 20,
                    currentStep: `Analyzing ${b}...`,
                  });
                  break;
                }
                case "scores":
                  currentResult = { ...currentResult, scores: data.data };
                  updateResult(currentResult);
                  setStatus({
                    stage: "analyzing",
                    progress: 30,
                    currentStep: "Scores ready...",
                  });
                  break;
                case "automations":
                  currentResult = { ...currentResult, automations: data.data };
                  updateResult(currentResult);
                  setStatus({
                    stage: "analyzing",
                    progress: 40,
                    currentStep: "Automations ready...",
                  });
                  break;
                case "refactors":
                  currentResult = { ...currentResult, refactors: data.data };
                  updateResult(currentResult);
                  setStatus({
                    stage: "analyzing",
                    progress: 50,
                    currentStep: "Refactors ready...",
                  });
                  break;
                case "content":
                  aiContent += data.data;
                  // Asymptotic progress: starts fast, slows near 98%.
                  // Never hard-caps, so the bar always keeps moving.
                  const len = aiContent.length;
                  const contentProgress = 50 + 48 * (1 - Math.exp(-len / 4000));
                  const msgIdx = Math.min(
                    Math.floor(len / 600),
                    LOADING_MESSAGES.length - 1,
                  );
                  setStatus({
                    stage: "analyzing",
                    progress: Math.min(contentProgress, 98),
                    currentStep: LOADING_MESSAGES[msgIdx],
                  });
                  break;
                case "error":
                  throw new Error(data.data);
                case "done": {
                  const final = processFinalResult(aiContent, currentResult);
                  // Strip gated data based on tier BEFORE storing
                  const gated = stripGatedData(final, streamTier);
                  updateResult(gated);
                  if (currentResult.metadata?.fullName) {
                    analysisStorage.set(
                      currentResult.metadata.fullName,
                      gated as AnalysisResult,
                      currentResult.branch,
                    );
                  }
                  setStatus({
                    stage: "complete",
                    progress: 100,
                    currentStep: "Complete!",
                  });
                  break;
                }
              }
            } catch (e) {
              if (e instanceof Error && e.message !== "done")
                console.error("Parse error:", e);
            }
          }
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        setStatus({
          stage: "error",
          progress: 0,
          currentStep: "",
          error: error instanceof Error ? error.message : "Analysis failed",
        });
      } finally {
        abortRef.current = null;
      }
    },
    [setStatus, setResult, updateResult, setTier],
  );

  const analyzeBranch = useCallback(
    async (branch: string) => {
      if (currentRepoUrl) await analyze(currentRepoUrl, branch, true);
    },
    [currentRepoUrl, analyze],
  );

  const refresh = useCallback(async () => {
    if (!currentRepoUrl) return;
    const name = extractRepoFullName(currentRepoUrl);
    if (name) analysisStorage.remove(name, currentBranch);
    setIsCached(false);
    await analyze(currentRepoUrl, currentBranch, true);
  }, [currentRepoUrl, currentBranch, analyze]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    contextReset();
    setIsCached(false);
    setCurrentRepoUrl(null);
    setCurrentBranch(undefined);
  }, [contextReset]);

  const clearCache = useCallback(() => {
    if (!currentRepoUrl) return;
    const name = extractRepoFullName(currentRepoUrl);
    if (name) {
      analysisStorage.remove(name, currentBranch);
      setIsCached(false);
    }
  }, [currentRepoUrl, currentBranch]);

  return {
    analyze,
    analyzeBranch,
    refresh,
    reset,
    clearCache,
    status,
    result,
    tier,
    isLoading,
    isComplete,
    hasError,
    isIdle,
    isCached,
    currentRepoUrl,
    currentBranch,
  };
}

/**
 * Safely extract a top-level JSON field value from a potentially
 * truncated JSON string. Uses a targeted regex for simple types and
 * a bracket-balanced scan for objects/arrays.
 */
function extractField(json: string, field: string): unknown {
  const fieldPattern = new RegExp(`"${field}"\\s*:\\s*`);
  const match = fieldPattern.exec(json);
  if (!match) return undefined;

  const startIdx = match.index + match[0].length;
  const firstChar = json[startIdx];

  // Simple string value
  if (firstChar === '"') {
    const strMatch = json.slice(startIdx).match(/^"((?:[^"\\]|\\.)*)"/);
    return strMatch ? strMatch[1] : undefined;
  }

  // Object or array — scan for balanced brackets
  if (firstChar === '{' || firstChar === '[') {
    const open = firstChar === '{' ? '{' : '[';
    const close = firstChar === '{' ? '}' : ']';
    let depth = 0;
    let inString = false;
    let escape = false;

    for (let i = startIdx; i < json.length; i++) {
      const c = json[i];
      if (escape) { escape = false; continue; }
      if (c === '\\' && inString) { escape = true; continue; }
      if (c === '"') { inString = !inString; continue; }
      if (inString) continue;
      if (c === open) depth++;
      if (c === close) {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(json.slice(startIdx, i + 1));
          } catch {
            return undefined;
          }
        }
      }
    }
    return undefined;
  }

  // Number, boolean, null
  const primitiveMatch = json.slice(startIdx).match(/^(true|false|null|-?\d+(?:\.\d+)?)/);
  return primitiveMatch ? JSON.parse(primitiveMatch[1]) : undefined;
}

function processFinalResult(
  aiContent: string,
  current: Partial<AnalysisResult>,
): Partial<AnalysisResult> {
  // ── Step 1: Try full JSON parse first (fast path) ─────────────────
  try {
    const match = aiContent.match(/\{[\s\S]*\}/);
    if (match) {
      const data = JSON.parse(match[0]);
      if (data && typeof data === 'object' && data.summary !== undefined) {
        return {
          ...current,
          summary: data.summary || "",
          whatItDoes: data.whatItDoes || "",
          targetAudience: data.targetAudience || "",
          techStack: data.techStack || [],
          howToRun: data.howToRun || [],
          keyFolders: data.keyFolders || [],
          insights: data.insights || [],
          coreFeatures: data.coreFeatures || [],
          keyConcepts: data.keyConcepts || [],
          designPatterns: data.designPatterns || [],
          architecture: data.architecture || [],
          dataFlow: data.dataFlow || { nodes: [], edges: [] },
          dependencyGraph: data.dependencyGraph || { nodes: [], edges: [] },
          diagrams: data.diagrams,
          onboarding: data.onboarding || undefined,
          scores: current.scores,
          automations: current.automations,
          refactors: current.refactors,
        };
      }
    }
  } catch {
    // Fall through to field-by-field extraction
  }

  // ── Step 2: Field-by-field surgical extraction (handles truncated JSON) ──
  console.warn("[CodeAtlas] Full JSON parse failed — using field extractor");
  try {
    const extract = (field: string) => extractField(aiContent, field);

    const summary = extract("summary") as string | undefined;
    const whatItDoes = extract("whatItDoes") as string | undefined;
    const targetAudience = extract("targetAudience") as string | undefined;
    const techStack = extract("techStack") as string[] | undefined;
    const howToRun = extract("howToRun") as string[] | undefined;
    const keyFolders = extract("keyFolders");
    const insights = extract("insights");
    const coreFeatures = extract("coreFeatures");
    const keyConcepts = extract("keyConcepts");
    const designPatterns = extract("designPatterns");
    const architecture = extract("architecture");
    const dataFlow = extract("dataFlow");
    const dependencyGraph = extract("dependencyGraph");
    const diagrams = extract("diagrams");
    const onboarding = extract("onboarding");

    // Only use extracted result if we got at least a summary
    if (summary) {
      return {
        ...current,
        summary: summary || "",
        whatItDoes: whatItDoes || "",
        targetAudience: targetAudience || "",
        techStack: (techStack as string[]) || [],
        howToRun: (howToRun as string[]) || [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        keyFolders: (keyFolders as any[]) || [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        insights: (insights as any[]) || [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        coreFeatures: (coreFeatures as any[]) || [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        keyConcepts: (keyConcepts as any[]) || [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        designPatterns: (designPatterns as any[]) || [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        architecture: (architecture as any[]) || [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        dataFlow: (dataFlow as any) || { nodes: [], edges: [] },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        dependencyGraph: (dependencyGraph as any) || { nodes: [], edges: [] },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        diagrams: diagrams as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onboarding: onboarding as any || undefined,
        scores: current.scores,
        automations: current.automations,
        refactors: current.refactors,
      };
    }
  } catch (e) {
    console.error("Field extractor error:", e);
  }

  // ── Step 3: Last resort — return what we have ─────────────────────
  return {
    ...current,
    summary: "Analysis completed.",
    insights: [],
    coreFeatures: [],
    keyConcepts: [],
    designPatterns: [],
    architecture: [],
    dataFlow: { nodes: [], edges: [] },
    dependencyGraph: { nodes: [], edges: [] },
    scores: current.scores,
    automations: current.automations,
    refactors: current.refactors,
  };
}
