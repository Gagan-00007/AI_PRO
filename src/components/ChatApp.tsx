"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Command,
  Download,
  KeyRound,
  PanelLeft,
  Sparkles,
} from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import {
  buildSystemPrompt,
  estimateTokens,
  PROVIDERS,
} from "@/lib/providers";
import { Attachment } from "@/types/chat";
import { Sidebar } from "./Sidebar";
import { Composer } from "./Composer";
import { MessageItem } from "./MessageItem";
import { SettingsModal } from "./SettingsModal";
import { VoiceOverlay } from "./VoiceOverlay";
import { CommandPalette } from "./CommandPalette";
import { ArtifactPreview } from "./ArtifactPreview";
import { GrokLogo } from "./GrokLogo";

const STARTER_CHIPS = [
  "Explain quantum computing like I'm a senior engineer",
  "Write a sleek monochrome landing page in HTML",
  "Compare Rust vs Go for high-concurrency backends",
  "Give me 5 contrarian product ideas for 2027",
];

export function ChatApp() {
  const hydrate = useChatStore((s) => s.hydrate);
  const hydrated = useChatStore((s) => s.hydrated);
  const conversations = useChatStore((s) => s.conversations);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const settings = useChatStore((s) => s.settings);
  const sidebarOpen = useChatStore((s) => s.sidebarOpen);
  const setSidebarOpen = useChatStore((s) => s.setSidebarOpen);
  const setSettingsOpen = useChatStore((s) => s.setSettingsOpen);
  const setCommandPaletteOpen = useChatStore((s) => s.setCommandPaletteOpen);
  const createConversation = useChatStore((s) => s.createConversation);
  const addMessage = useChatStore((s) => s.addMessage);
  const updateMessage = useChatStore((s) => s.updateMessage);
  const truncateFromMessage = useChatStore((s) => s.truncateFromMessage);

  const [isStreaming, setIsStreaming] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.classList.remove("dark", "light");
    root.classList.add(settings.theme);
  }, [settings.theme, hydrated]);

  const activeConversation = conversations.find(
    (c) => c.id === activeConversationId
  );
  const messages = activeConversation?.messages || [];
  const isHero = messages.length === 0;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, messages[messages.length - 1]?.content]);

  const handleSpeak = useCallback(
    (text: string, messageId: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }
      if (speakingId === messageId) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const clean = text.replace(/[*_`#]/g, "");
      const utter = new SpeechSynthesisUtterance(clean);
      utter.rate = settings.voice.speechRate || 1.05;
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      setSpeakingId(messageId);
      window.speechSynthesis.speak(utter);
    },
    [speakingId, settings.voice.speechRate]
  );

  const runCompletion = async (convId: string) => {
    const activePid = settings.activeProvider;
    const cfg = settings.providers[activePid];
    const meta = PROVIDERS[activePid];

    if (!cfg.apiKey?.trim() && activePid !== "custom") {
      setSettingsOpen(true);
      addMessage(convId, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "",
        createdAt: Date.now(),
        error: `Please add your ${meta.name} API key in Settings to start chatting.`,
      });
      return;
    }

    const conv = useChatStore
      .getState()
      .conversations.find((c) => c.id === convId);
    const history = (conv?.messages || []).map((m) => ({
      role: m.role,
      content: m.content,
      attachments: m.attachments,
    }));

    const assistantId = crypto.randomUUID();
    addMessage(convId, {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: Date.now(),
      model: cfg.selectedModel,
      provider: activePid,
      isStreaming: true,
    });

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    let fullText = "";
    let fullReasoning = "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          provider: activePid,
          apiKey: cfg.apiKey.trim(),
          baseUrl: cfg.baseUrl?.trim() || meta.defaultBaseUrl,
          projectId: cfg.projectId?.trim(),
          model: cfg.selectedModel,
          messages: history,
          systemPrompt: buildSystemPrompt(
            settings.persona,
            settings.customSystemPrompt,
            settings.mode
          ),
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res
          .json()
          .catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(errData.error || `Request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const parsed = JSON.parse(payload);
            if (parsed.reasoning) {
              fullReasoning += parsed.reasoning;
            }
            if (parsed.text) {
              fullText += parsed.text;
            }
            updateMessage(convId, assistantId, {
              content: fullText,
              reasoning: fullReasoning || undefined,
              tokenEstimate: estimateTokens(fullText + fullReasoning),
            });
          } catch {
            // Ignore partial JSON
          }
        }
      }

      updateMessage(convId, assistantId, {
        isStreaming: false,
        tokenEstimate: estimateTokens(fullText + fullReasoning),
      });

      if (settings.voice.autoSpeak && fullText) {
        const cleanAnswer = fullText
          .replace(/<think>[\s\S]*?<\/think>/g, "")
          .trim();
        if (cleanAnswer) handleSpeak(cleanAnswer, assistantId);
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        updateMessage(convId, assistantId, { isStreaming: false });
      } else {
        const msg = err instanceof Error ? err.message : "Unknown error";
        updateMessage(convId, assistantId, {
          isStreaming: false,
          error: msg,
        });
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleSend = async (text: string, attachments: Attachment[]) => {
    const convId = activeConversationId || createConversation();
    addMessage(convId, {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      attachments: attachments.length > 0 ? attachments : undefined,
      createdAt: Date.now(),
    });
    await runCompletion(convId);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleRegenerate = async () => {
    if (!activeConversation || isStreaming) return;
    const last = activeConversation.messages[activeConversation.messages.length - 1];
    if (last && last.role === "assistant") {
      truncateFromMessage(activeConversation.id, last.id);
      await runCompletion(activeConversation.id);
    }
  };

  const exportMarkdown = () => {
    if (!activeConversation) return;
    const md = activeConversation.messages
      .map(
        (m) =>
          `### ${m.role === "user" ? "User" : "Assistant"}\n\n${m.content}\n`
      )
      .join("\n---\n\n");
    const blob = new Blob([`# ${activeConversation.title}\n\n${md}`], {
      type: "text/markdown",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeConversation.title.slice(0, 30).replace(/[^a-z0-9]/gi, "_")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activePid = settings.activeProvider;
  const activeCfg = settings.providers[activePid];
  const hasKey =
    Boolean(activeCfg?.apiKey?.trim()) || activePid === "custom";

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <Sidebar />

      <main className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Top Bar */}
        <header className="h-14 shrink-0 px-4 flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 backdrop-blur-md z-20">
          <div className="flex items-center gap-2.5">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                title="Open sidebar"
                className="p-2 rounded-xl hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs transition-colors cursor-pointer"
            >
              <span className="font-medium">
                {PROVIDERS[activePid].shortName}
              </span>
              <span className="text-[var(--text-muted)]">/</span>
              <span className="font-mono text-[var(--text-secondary)] max-w-[140px] sm:max-w-[220px] truncate">
                {activeCfg?.selectedModel}
              </span>
            </button>

            {!hasKey && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--accent-bg)] text-[var(--accent-fg)] text-xs font-medium hover:opacity-90 cursor-pointer"
              >
                <KeyRound className="w-3 h-3" />
                <span>Add API Key</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {!isHero && (
              <button
                type="button"
                onClick={exportMarkdown}
                title="Export chat as Markdown"
                className="p-2 rounded-xl hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              title="Command Palette (Ctrl+K)"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <Command className="w-3.5 h-3.5" />
              <span className="hidden sm:inline font-mono text-[11px]">K</span>
            </button>
          </div>
        </header>

        {/* Chat Area */}
        {isHero ? (
          <div className="flex-1 flex flex-col items-center justify-center px-4 pb-12 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="flex flex-col items-center text-center mb-8"
            >
              <div className="w-14 h-14 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center mb-5 animate-pulse-ring">
                <GrokLogo size={28} />
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-2">
                What&apos;s on your mind?
              </h1>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md">
                Monochrome AI workspace. Bring your own API key, type or speak
                in real time.
              </p>
            </motion.div>

            <Composer
              isHero={true}
              isStreaming={isStreaming}
              onSend={handleSend}
              onStop={handleStop}
            />

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.15, duration: 0.35 }}
              className="mt-6 flex flex-wrap items-center justify-center gap-2 max-w-2xl"
            >
              {STARTER_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void handleSend(chip, [])}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>{chip}</span>
                </button>
              ))}
            </motion.div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
              <div className="max-w-3xl mx-auto">
                {messages.map((msg, idx) => (
                  <MessageItem
                    key={msg.id}
                    message={msg}
                    isLast={idx === messages.length - 1}
                    onRegenerate={handleRegenerate}
                    onSpeak={handleSpeak}
                    speakingId={speakingId}
                  />
                ))}
                <div ref={scrollEndRef} />
              </div>
            </div>

            <div className="shrink-0 px-4 sm:px-6 pb-4 pt-2 bg-gradient-to-t from-[var(--bg-primary)] via-[var(--bg-primary)] to-transparent">
              <Composer
                isHero={false}
                isStreaming={isStreaming}
                onSend={handleSend}
                onStop={handleStop}
              />
            </div>
          </>
        )}
      </main>

      <ArtifactPreview />
      <SettingsModal />
      <VoiceOverlay />
      <CommandPalette />
    </div>
  );
}
