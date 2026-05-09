"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Bot, User, Sparkles, X, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChat, ChatMessage } from "@/hooks/use-chat";
import { AnalysisResult } from "@/lib/types";

// Suggested questions that appear before any conversation
const SUGGESTED_QUESTIONS = [
  "Where should I start contributing?",
  "What breaks if auth middleware changes?",
  "Where is the core business logic?",
  "How does a request flow end-to-end?",
  "What are the most dangerous files to edit?",
  "Which modules depend on the database layer?",
];

interface AIChatProps {
  result: Partial<AnalysisResult> | null;
}

function ThinkingDots() {
  return (
    <div className="flex items-center gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-cyan-400/60"
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
        />
      ))}
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn("flex gap-2.5", isUser && "flex-row-reverse")}
    >
      {/* Avatar */}
      <div
        className={cn(
          "w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5",
          isUser
            ? "bg-primary/20 border border-primary/30"
            : "bg-cyan-400/10 border border-cyan-400/20"
        )}
      >
        {isUser ? (
          <User className="w-3 h-3 text-primary" />
        ) : (
          <Bot className="w-3 h-3 text-cyan-400" />
        )}
      </div>

      {/* Content */}
      <div
        className={cn(
          "max-w-[85%] rounded-xl px-3 py-2",
          isUser
            ? "bg-primary/10 border border-primary/20 text-white/90"
            : "bg-white/[0.04] border border-white/[0.07] text-white/80"
        )}
      >
        {message.isStreaming && !message.content ? (
          <ThinkingDots />
        ) : (
          <MessageContent content={message.content} />
        )}
      </div>
    </motion.div>
  );
}

function MessageContent({ content }: { content: string }) {
  // Simple renderer: detect code blocks and inline code
  const parts = content.split(/(```[\s\S]*?```|`[^`]+`)/g);

  return (
    <div className="text-xs leading-relaxed space-y-1.5">
      {parts.map((part, i) => {
        if (part.startsWith("```") && part.endsWith("```")) {
          const code = part.slice(3, -3).replace(/^[a-z]+\n/, "");
          return (
            <pre
              key={i}
              className="bg-black/40 rounded-lg p-2 overflow-x-auto text-[11px] font-mono text-cyan-300/80 border border-white/[0.06]"
            >
              {code}
            </pre>
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code
              key={i}
              className="bg-black/30 text-cyan-300/80 px-1 py-0.5 rounded text-[11px] font-mono"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        // Render line breaks
        return (
          <span key={i}>
            {part.split("\n").map((line, j) => (
              <span key={j}>
                {line}
                {j < part.split("\n").length - 1 && <br />}
              </span>
            ))}
          </span>
        );
      })}
    </div>
  );
}

export function AIChat({ result }: AIChatProps) {
  const { messages, isLoading, sendMessage, clearMessages } = useChat(result);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hasMessages = messages.length > 0;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim() || isLoading) return;
    sendMessage(input);
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
          <span className="text-xs font-medium text-white/50 uppercase tracking-widest">
            AI Assistant
          </span>
        </div>
        {hasMessages && (
          <button
            onClick={clearMessages}
            className="flex items-center gap-1 text-[11px] text-white/30 hover:text-white/60 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Clear
          </button>
        )}
      </div>

      {/* Messages or Suggestions */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto min-h-0">
        <AnimatePresence mode="wait">
          {!hasMessages ? (
            <motion.div
              key="suggestions"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-4 space-y-3"
            >
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-4 h-4 text-cyan-400/70" />
                <span className="text-xs text-white/40">
                  Ask anything about{" "}
                  <span className="text-white/60">
                    {result?.metadata?.name || "this repository"}
                  </span>
                </span>
              </div>

              <div className="space-y-1.5">
                {SUGGESTED_QUESTIONS.map((q, i) => (
                  <motion.button
                    key={q}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => sendMessage(q)}
                    className="w-full text-left text-xs px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-white/50 hover:bg-white/[0.07] hover:text-white/80 hover:border-cyan-400/20 transition-all duration-200 group"
                  >
                    <span className="text-cyan-400/50 group-hover:text-cyan-400 mr-1.5 transition-colors">
                      /
                    </span>
                    {q}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="messages"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="p-4 space-y-4"
            >
              {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Input */}
      <div className="p-3 border-t border-white/[0.06]">
        <div className="flex items-end gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2 focus-within:border-cyan-400/30 transition-colors">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about the codebase..."
            rows={1}
            className="flex-1 bg-transparent text-xs text-white/80 placeholder:text-white/25 resize-none outline-none min-h-[20px] max-h-[80px] leading-relaxed"
            style={{ scrollbarWidth: "none" }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className={cn(
              "flex items-center justify-center w-6 h-6 rounded-lg transition-all duration-200 shrink-0",
              input.trim() && !isLoading
                ? "bg-cyan-400/20 text-cyan-400 hover:bg-cyan-400/30 shadow-[0_0_12px_rgba(34,211,238,0.2)]"
                : "bg-white/[0.04] text-white/20 cursor-not-allowed"
            )}
          >
            <Send className="w-3 h-3" />
          </button>
        </div>
        <p className="text-[10px] text-white/20 text-center mt-1.5">
          Enter ↵ to send · Shift+Enter for newline
        </p>
      </div>
    </div>
  );
}
