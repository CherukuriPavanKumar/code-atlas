"use client";

import { motion, AnimatePresence } from "framer-motion";
import { UrlInput } from "@/components/url-input";
import { FileTree } from "@/components/file-tree";
import { ScoreCard } from "@/components/score-card";
import { AIInsights } from "@/components/ai-insights";
import { DependencyGraph } from "@/components/dependency-graph";
import { OnboardingPanel } from "@/components/onboarding-panel";
import { AIChat } from "@/components/ai-chat";
import { AnalysisHeader } from "@/components/analysis-header";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { useAnalysis } from "@/hooks/use-analysis";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Network,
  Bot,
  BookOpen,
  BarChart3,
  FolderTree,
  RotateCcw,
  GitBranch,
  Database,
  RefreshCw,
  ChevronRight,
  Lightbulb,
} from "lucide-react";

// ── Section container ───────────────────────────────────────────────
function Section({
  id,
  icon: Icon,
  title,
  badge,
  accent = "cyan",
  children,
  delay = 0,
}: {
  id?: string;
  icon: React.ElementType;
  title: string;
  badge?: string | number;
  accent?: "cyan" | "violet" | "green" | "amber";
  children: React.ReactNode;
  delay?: number;
}) {
  const accentStyles = {
    cyan: {
      dot: "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.7)]",
      icon: "text-cyan-400 bg-cyan-400/10 border-cyan-400/20",
      badge: "bg-cyan-400/10 text-cyan-400 border-cyan-400/20",
    },
    violet: {
      dot: "bg-violet-400 shadow-[0_0_8px_rgba(139,92,246,0.7)]",
      icon: "text-violet-400 bg-violet-400/10 border-violet-400/20",
      badge: "bg-violet-400/10 text-violet-400 border-violet-400/20",
    },
    green: {
      dot: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]",
      icon: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
      badge: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
    },
    amber: {
      dot: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]",
      icon: "text-amber-400 bg-amber-400/10 border-amber-400/20",
      badge: "bg-amber-400/10 text-amber-400 border-amber-400/20",
    },
  };

  const s = accentStyles[accent];

  return (
    <motion.div
      id={id}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="w-full"
    >
      {/* Section header */}
      <div className="flex items-center gap-3 mb-4">
        <div className={cn("w-2 h-2 rounded-full shrink-0", s.dot)} />
        <div
          className={cn(
            "flex items-center justify-center w-8 h-8 rounded-lg border shrink-0",
            s.icon
          )}
        >
          <Icon className="w-4 h-4" />
        </div>
        <h2 className="text-sm font-semibold text-white/80">{title}</h2>
        {badge !== undefined && (
          <span
            className={cn(
              "ml-1 px-2 py-0.5 rounded-full text-[11px] font-medium border",
              s.badge
            )}
          >
            {badge}
          </span>
        )}
        <div className="flex-1 h-px bg-white/[0.05]" />
      </div>

      {/* Section content */}
      <div className="w-full">{children}</div>
    </motion.div>
  );
}

// ── Main component ──────────────────────────────────────────────────
export function RepoAnalyzer() {
  const {
    analyze,
    analyzeBranch,
    status,
    result,
    tier,
    reset,
    refresh,
    isLoading,
    isComplete,
    hasError,
    isIdle,
    isCached,
    currentBranch,
  } = useAnalysis();

  const handleReset = () => {
    reset();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ── IDLE ───────────────────────────────────────────────────────
  if (isIdle) {
    return (
      <div className="w-full">
        <UrlInput onAnalyze={analyze} isLoading={isLoading} />
      </div>
    );
  }

  // ── ERROR ──────────────────────────────────────────────────────
  if (hasError) {
    return (
      <div className="w-full space-y-4">
        <UrlInput onAnalyze={analyze} isLoading={isLoading} />
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-6 text-center"
        >
          <p className="text-sm text-rose-400 mb-4">
            {status.error || "Analysis failed. Please try again."}
          </p>
          <Button
            onClick={handleReset}
            variant="outline"
            size="sm"
            className="border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            Try Again
          </Button>
        </motion.div>
      </div>
    );
  }

  // ── LOADING ────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="w-full space-y-8">
        <UrlInput onAnalyze={analyze} isLoading={isLoading} />
        <LoadingSkeleton status={status} />
      </div>
    );
  }

  // ── COMPLETE ───────────────────────────────────────────────────
  return (
    <AnimatePresence>
      {isComplete && result?.metadata && (
        <motion.div
          key="workspace"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="w-full space-y-10"
        >
          {/* URL input — always accessible */}
          <UrlInput onAnalyze={analyze} isLoading={isLoading} />

          {/* Cache / branch badges */}
          {isCached && (
            <div className="flex items-center gap-2 justify-center flex-wrap -mt-6">
              <Badge variant="secondary" className="gap-1.5 bg-primary/10 text-primary border-primary/20">
                <Database className="w-3 h-3" />
                Loaded from cache
              </Badge>
              {result.branch && (
                <Badge variant="outline" className="gap-1.5">
                  <GitBranch className="w-3 h-3" />
                  {result.branch}
                </Badge>
              )}
              <Button variant="ghost" size="sm" onClick={refresh} disabled={isLoading} className="h-6 gap-1 text-xs">
                <RefreshCw className="w-3 h-3" />
                Refresh
              </Button>
            </div>
          )}

          {/* Repo header */}
          <AnalysisHeader
            metadata={result.metadata}
            techStack={result.techStack}
            summary={result.summary}
            result={result}
            branch={result.branch || currentBranch}
            availableBranches={result.availableBranches}
            onBranchChange={analyzeBranch}
            isLoading={isLoading}
            tier={tier}
          />

          {/* ── SECTION 1: File Explorer ───────────────────────────── */}
          {result.fileTree && result.fileStats && (
            <Section
              id="files"
              icon={FolderTree}
              title="File Explorer"
              badge={result.fileStats.totalFiles}
              accent="cyan"
              delay={0.05}
            >
              <FileTree
                tree={result.fileTree}
                stats={result.fileStats}
                branch={result.branch || currentBranch}
              />
            </Section>
          )}

          {/* ── SECTION 2: Code Score + AI Insights side by side ─────── */}
          {(result.scores || (result.insights && result.insights.length > 0)) && (
            <Section
              id="scores"
              icon={BarChart3}
              title="Code Intelligence"
              accent="violet"
              delay={0.1}
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {result.scores && <ScoreCard scores={result.scores} />}
                {result.insights && result.insights.length > 0 && (
                  <AIInsights insights={result.insights} />
                )}
              </div>
            </Section>
          )}

          {/* ── SECTION 3: Dependency Map ────────────────────────────── */}
          <Section
            id="dependency-map"
            icon={Network}
            title="Dependency Map"
            badge={
              result.dependencyGraph?.nodes?.length
                ? `${result.dependencyGraph.nodes.length} nodes`
                : undefined
            }
            accent="amber"
            delay={0.15}
          >
            {result.dependencyGraph?.nodes &&
            result.dependencyGraph.nodes.length > 0 ? (
              <DependencyGraph
                nodes={result.dependencyGraph.nodes}
                edges={result.dependencyGraph.edges || []}
              />
            ) : (
              <EmptyState
                icon={Network}
                title="No dependency graph available"
                description="The AI didn't generate dependency graph data for this repository. Try re-analyzing with a code-heavy repo."
              />
            )}
          </Section>

          {/* ── SECTION 4: Onboarding Guide ───────────────────────────── */}
          <Section
            id="onboarding"
            icon={BookOpen}
            title="Developer Onboarding Guide"
            accent="green"
            delay={0.2}
          >
            {result.onboarding ? (
              <div className="rounded-xl border border-white/[0.07] bg-[#0d0d10] p-6">
                <OnboardingPanel
                  data={result.onboarding}
                  repoName={result.metadata?.name}
                />
              </div>
            ) : (
              <EmptyState
                icon={BookOpen}
                title="Onboarding guide not available"
                description="Re-analyze this repository to generate the onboarding guide. Requires a code-heavy repository with clear structure."
                hint="Tip: Try vercel/next.js or expressjs/express for a full demo."
              />
            )}
          </Section>

          {/* ── SECTION 5: AI Chat ───────────────────────────────────── */}
          <Section
            id="ai-chat"
            icon={Bot}
            title="AI Repository Assistant"
            accent="violet"
            delay={0.25}
          >
            <div className="rounded-xl border border-white/[0.07] bg-[#0d0d10] overflow-hidden"
              style={{ minHeight: "480px" }}>
              <AIChat result={result} />
            </div>
          </Section>

          {/* Reset */}
          <div className="flex justify-center pb-12">
            <Button
              onClick={handleReset}
              variant="ghost"
              size="sm"
              className="text-white/30 hover:text-white/60 gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Analyze Another Repository
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Empty State ─────────────────────────────────────────────────────
function EmptyState({
  icon: Icon,
  title,
  description,
  hint,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-10 flex flex-col items-center text-center gap-4">
      <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-center">
        <Icon className="w-6 h-6 text-white/20" />
      </div>
      <div>
        <p className="text-sm font-medium text-white/50">{title}</p>
        <p className="text-xs text-white/30 mt-1.5 max-w-sm leading-relaxed">{description}</p>
        {hint && (
          <p className="text-xs text-amber-400/50 mt-3 flex items-center justify-center gap-1">
            <Lightbulb className="w-3 h-3" />
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}
