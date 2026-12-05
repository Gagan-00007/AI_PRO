"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  KeyRound,
  Moon,
  Pencil,
  Pin,
  Plus,
  Search,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { PROVIDERS } from "@/lib/providers";
import { GrokLogo } from "./GrokLogo";

export function Sidebar() {
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  const sidebarOpen = useChatStore((s) => s.sidebarOpen);
  const setSidebarOpen = useChatStore((s) => s.setSidebarOpen);
  const conversations = useChatStore((s) => s.conversations);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const selectConversation = useChatStore((s) => s.selectConversation);
  const deleteConversation = useChatStore((s) => s.deleteConversation);
  const renameConversation = useChatStore((s) => s.renameConversation);
  const togglePinConversation = useChatStore((s) => s.togglePinConversation);
  const setSettingsOpen = useChatStore((s) => s.setSettingsOpen);

  const theme = useChatStore((s) => s.settings.theme);
  const setTheme = useChatStore((s) => s.setTheme);
  const activeProvider = useChatStore((s) => s.settings.activeProvider);
  const providerConfig = useChatStore(
    (s) => s.settings.providers[s.settings.activeProvider]
  );

  const hasKey =
    Boolean(providerConfig?.apiKey?.trim()) || activeProvider === "custom";

  const filtered = conversations
    .filter((c) => c.title.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return b.updatedAt - a.updatedAt;
    });

  const startRename = (id: string, currentTitle: string) => {
    setEditingId(id);
    setEditTitle(currentTitle);
  };

  const commitRename = (id: string) => {
    renameConversation(id, editTitle);
    setEditingId(null);
  };

  return (
    <AnimatePresence initial={false}>
      {sidebarOpen && (
        <>
          {/* Mobile backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs md:hidden"
          />

          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 272, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="fixed md:relative z-40 h-full shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] flex flex-col overflow-hidden"
          >
            <div className="w-[272px] h-full flex flex-col">
              {/* Top Brand + New Chat */}
              <div className="p-3.5 flex items-center justify-between border-b border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => selectConversation(null)}
                  className="flex items-center gap-2.5 text-sm font-semibold tracking-tight cursor-pointer"
                >
                  <GrokLogo size={22} />
                  <span>GROK</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => selectConversation(null)}
                    title="New Chat (Ctrl+Shift+O)"
                    className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:hidden cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Search */}
              <div className="p-3">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search chats..."
                    className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Conversation List */}
              <div className="flex-1 overflow-y-auto px-2.5 space-y-1">
                {filtered.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
                    {conversations.length === 0
                      ? "No conversations yet"
                      : "No matching chats"}
                  </p>
                ) : (
                  filtered.map((conv) => {
                    const active = conv.id === activeConversationId;
                    return (
                      <div
                        key={conv.id}
                        className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                          active
                            ? "bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                        }`}
                        onClick={() => {
                          selectConversation(conv.id);
                          if (window.innerWidth < 768) setSidebarOpen(false);
                        }}
                      >
                        {editingId === conv.id ? (
                          <div
                            className="flex items-center gap-1 flex-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              autoFocus
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") commitRename(conv.id);
                                if (e.key === "Escape") setEditingId(null);
                              }}
                              className="w-full bg-[var(--bg-primary)] px-1.5 py-0.5 rounded border border-[var(--border-strong)] text-xs focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitRename(conv.id)}
                              className="p-1 hover:text-[var(--text-primary)]"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              {conv.pinned && (
                                <Pin className="w-3 h-3 shrink-0 text-[var(--text-primary)]" />
                              )}
                              <span className="truncate">{conv.title}</span>
                            </div>
                            <div
                              className="hidden group-hover:flex items-center gap-0.5 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => togglePinConversation(conv.id)}
                                title={conv.pinned ? "Unpin" : "Pin"}
                                className="p-1 rounded hover:bg-[var(--bg-primary)]"
                              >
                                <Pin className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startRename(conv.id, conv.title)}
                                title="Rename"
                                className="p-1 rounded hover:bg-[var(--bg-primary)]"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteConversation(conv.id)}
                                title="Delete"
                                className="p-1 rounded hover:bg-[var(--bg-primary)]"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Bottom Controls: Theme + BYOK Settings */}
              <div className="p-3 border-t border-[var(--border-subtle)] space-y-2">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--border-strong)] transition-colors text-xs cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate font-medium">
                      {PROVIDERS[activeProvider].shortName} ·{" "}
                      {providerConfig?.selectedModel}
                    </span>
                  </div>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      hasKey ? "bg-[var(--text-primary)]" : "bg-[var(--text-muted)]"
                    }`}
                    title={hasKey ? "API key configured" : "No API key set"}
                  />
                </button>

                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    Ctrl+K
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setTheme(theme === "dark" ? "light" : "dark")
                    }
                    title="Toggle Obsidian Dark / Stark Light"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-[var(--bg-hover)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    {theme === "dark" ? (
                      <>
                        <Sun className="w-3.5 h-3.5" />
                        <span>Light</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5" />
                        <span>Dark</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
