"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  MapPin,
  AlertTriangle,
  ShieldCheck,
  Route,
  GitMerge,
  Package,
  BookOpen,
  Zap,
  Code2,
  ArrowRight,
  FileCode,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { OnboardingData } from "@/lib/types";

interface OnboardingPanelProps {
  data: OnboardingData;
  repoName?: string;
}

// ── Section wrapper with collapsible toggle ────────────────────────

function Section({
  title,
  icon: Icon,
  children,
  accent = "cyan",
  defaultOpen = true,
}: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
  accent?: "cyan" | "violet" | "green" | "amber" | "rose";
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  const accentColors = {
    cyan: "text-cyan-400 bg-cyan-400/10 border-cyan-400/20",
    violet: "text-violet-400 bg-violet-400/10 border-violet-400/20",
    green: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
    amber: "text-amber-400 bg-amber-400/10 border-amber-400/20",
    rose: "text-rose-400 bg-rose-400/10 border-rose-400/20",
  };

  return (
    <div className="border border-white/[0.06] rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/[0.03] transition-colors text-left"
      >
        <span
          className={cn(
            "flex items-center justify-center w-7 h-7 rounded-lg border shrink-0",
            accentColors[accent]
          )}
        >
          <Icon className="w-3.5 h-3.5" />
        </span>
        <span className="text-sm font-medium text-white/90 flex-1">{title}</span>
        <ChevronDown
          className={cn(
            "w-4 h-4 text-white/30 transition-transform duration-200 shrink-0",
            open && "rotate-180"
          )}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── File chip ───────────────────────────────────────────────────────

function FileChip({ path }: { path: string }) {
  const name = path.split("/").pop() || path;
  return (
    <span
      title={path}
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.08] text-[11px] font-mono text-white/60 hover:text-white/90 hover:bg-white/[0.1] transition-colors cursor-default max-w-[180px] truncate"
    >
      <FileCode className="w-3 h-3 shrink-0 text-cyan-400/70" />
      {name}
    </span>
  );
}

// ── Difficulty badge ────────────────────────────────────────────────

function DifficultyBadge({ level }: { level: "easy" | "medium" | "hard" }) {
  const styles = {
    easy: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
    medium: "bg-amber-400/10 text-amber-400 border-amber-400/20",
    hard: "bg-rose-400/10 text-rose-400 border-rose-400/20",
  };
  return (
    <span
      className={cn(
        "px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider border",
        styles[level]
      )}
    >
      {level}
    </span>
  );
}

// ── Main Panel ──────────────────────────────────────────────────────

export function OnboardingPanel({ data, repoName }: OnboardingPanelProps) {
  return (
    <div className="flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center gap-2 pb-1">
        <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
        <span className="text-xs font-medium text-white/50 uppercase tracking-widest">
          Onboarding Guide
        </span>
      </div>

      {/* Architecture Overview */}
      {data.architectureOverview && (
        <div className="px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
          <p className="text-sm text-white/70 leading-relaxed">
            {data.architectureOverview}
          </p>
        </div>
      )}

      {/* Where To Start */}
      {data.whereToStart && data.whereToStart.length > 0 && (
        <Section title="Where To Start" icon={MapPin} accent="cyan">
          <div className="space-y-3 pt-1">
            {data.whereToStart
              .sort((a, b) => a.priority - b.priority)
              .map((item, i) => (
                <div key={i} className="flex gap-3">
                  <div className="flex items-center justify-center w-5 h-5 rounded-full bg-cyan-400/10 border border-cyan-400/20 text-cyan-400 text-[10px] font-bold shrink-0 mt-0.5">
                    {item.priority}
                  </div>
                  <div className="flex-1 min-w-0">
                    <FileChip path={item.file} />
                    <p className="text-xs text-white/50 mt-1.5 leading-relaxed">
                      {item.reason}
                    </p>
                  </div>
                </div>
              ))}
          </div>
        </Section>
      )}

      {/* Request Flow / Execution Flow */}
      {data.requestFlow && data.requestFlow.length > 0 && (
        <Section title="Request Lifecycle" icon={Route} accent="violet">
          <div className="space-y-2 pt-1">
            {data.requestFlow.map((step, i) => (
              <div key={i} className="flex gap-3 items-start">
                <div className="flex flex-col items-center shrink-0">
                  <div className="w-5 h-5 rounded-full bg-violet-400/10 border border-violet-400/20 flex items-center justify-center text-violet-400 text-[10px] font-bold">
                    {step.step}
                  </div>
                  {i < data.requestFlow.length - 1 && (
                    <div className="w-px h-4 bg-violet-400/10 my-0.5" />
                  )}
                </div>
                <div className="flex-1 min-w-0 pb-2">
                  <p className="text-xs text-white/70 leading-relaxed">
                    {step.description}
                  </p>
                  {step.files && step.files.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {step.files.map((f) => (
                        <FileChip key={f} path={f} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Execution Flow */}
      {data.executionFlow && data.executionFlow.length > 0 && (
        <Section
          title="Execution Flow"
          icon={Zap}
          accent="amber"
          defaultOpen={false}
        >
          <div className="space-y-2 pt-1">
            {data.executionFlow.map((step, i) => (
              <div key={i} className="flex gap-3 items-start">
                <div className="flex flex-col items-center shrink-0">
                  <div className="w-5 h-5 rounded-full bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 text-[10px] font-bold">
                    {step.step}
                  </div>
                  {i < data.executionFlow.length - 1 && (
                    <div className="w-px h-3 bg-amber-400/10 my-0.5" />
                  )}
                </div>
                <div className="flex-1 min-w-0 pb-1.5">
                  <span className="text-xs font-medium text-white/80">
                    {step.name}
                  </span>
                  <p className="text-xs text-white/50 mt-0.5 leading-relaxed">
                    {step.description}
                  </p>
                  {step.files && step.files.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {step.files.slice(0, 3).map((f) => (
                        <FileChip key={f} path={f} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Business Logic */}
      {data.businessLogicLocations &&
        data.businessLogicLocations.length > 0 && (
          <Section title="Business Logic" icon={Code2} accent="green">
            <div className="space-y-3 pt-1">
              {data.businessLogicLocations.map((item, i) => (
                <div
                  key={i}
                  className="p-3 rounded-lg bg-emerald-400/5 border border-emerald-400/10"
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-xs font-semibold text-emerald-400">
                      {item.name}
                    </span>
                  </div>
                  <FileChip path={item.file} />
                  <p className="text-xs text-white/50 mt-1.5 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </Section>
        )}

      {/* Critical Dependencies */}
      {data.criticalDependencies && data.criticalDependencies.length > 0 && (
        <Section
          title="Critical Dependencies"
          icon={Package}
          accent="amber"
          defaultOpen={false}
        >
          <div className="space-y-3 pt-1">
            {data.criticalDependencies.map((dep, i) => (
              <div
                key={i}
                className="p-3 rounded-lg bg-amber-400/5 border border-amber-400/10"
              >
                <span className="text-xs font-semibold text-amber-400">
                  {dep.name}
                </span>
                <p className="text-xs text-white/50 mt-1 leading-relaxed">
                  {dep.impact}
                </p>
                {dep.files && dep.files.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {dep.files.map((f) => (
                      <FileChip key={f} path={f} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* High Risk Areas */}
      {data.highRiskAreas && data.highRiskAreas.length > 0 && (
        <Section title="High-Risk Areas" icon={AlertTriangle} accent="rose">
          <div className="space-y-3 pt-1">
            {data.highRiskAreas.map((area, i) => (
              <div
                key={i}
                className="p-3 rounded-lg bg-rose-400/5 border border-rose-400/15"
              >
                <div className="flex items-center gap-2 mb-1">
                  <AlertTriangle className="w-3 h-3 text-rose-400" />
                  <span className="text-xs font-semibold text-rose-400">
                    {area.area}
                  </span>
                </div>
                <p className="text-xs text-white/50 leading-relaxed">
                  {area.reason}
                </p>
                {area.files && area.files.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {area.files.map((f) => (
                      <FileChip key={f} path={f} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Safe Contribution Areas */}
      {data.safeContributionAreas &&
        data.safeContributionAreas.length > 0 && (
          <Section
            title="Safe to Contribute"
            icon={ShieldCheck}
            accent="green"
            defaultOpen={false}
          >
            <div className="space-y-2 pt-1">
              {data.safeContributionAreas.map((area, i) => (
                <div
                  key={i}
                  className="flex gap-2.5 items-start p-3 rounded-lg bg-emerald-400/5 border border-emerald-400/10"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-medium text-emerald-400">
                      {area.area}
                    </span>
                    <p className="text-xs text-white/50 mt-0.5 leading-relaxed">
                      {area.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Section>
        )}

      {/* Contributor Roadmap */}
      {data.contributorRoadmap && data.contributorRoadmap.length > 0 && (
        <Section
          title="Contributor Roadmap"
          icon={GitMerge}
          accent="violet"
          defaultOpen={false}
        >
          <div className="space-y-2 pt-1">
            {data.contributorRoadmap.map((item, i) => (
              <div
                key={i}
                className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-medium text-white/80">
                    {item.area}
                  </span>
                  <DifficultyBadge level={item.difficulty} />
                </div>
                {item.files && item.files.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {item.files.map((f) => (
                      <FileChip key={f} path={f} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
