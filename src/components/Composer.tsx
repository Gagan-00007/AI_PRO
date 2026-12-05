"use client";

import React, { useRef, useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  ArrowUp,
  AudioLines,
  Brain,
  FileText,
  Layers,
  Mic,
  MicOff,
  Paperclip,
  Square,
  X,
  Zap,
} from "lucide-react";
import { Attachment, ChatMode, PersonaId } from "@/types/chat";
import { PERSONAS } from "@/lib/providers";
import { useChatStore } from "@/store/chatStore";

interface ComposerProps {
  isHero: boolean;
  isStreaming: boolean;
  onSend: (text: string, attachments: Attachment[]) => void;
  onStop: () => void;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function Composer({
  isHero,
  isStreaming,
  onSend,
  onStop,
}: ComposerProps) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isDictating, setIsDictating] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const mode = useChatStore((s) => s.settings.mode);
  const persona = useChatStore((s) => s.settings.persona);
  const setMode = useChatStore((s) => s.setMode);
  const setPersona = useChatStore((s) => s.setPersona);
  const setVoiceOverlayOpen = useChatStore((s) => s.setVoiceOverlayOpen);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next: Attachment[] = [];

    for (const file of Array.from(files)) {
      const id = crypto.randomUUID();
      if (file.type.startsWith("image/")) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.readAsDataURL(file);
        });
        next.push({
          id,
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl,
        });
      } else {
        const textContent = await file.text();
        next.push({
          id,
          name: file.name,
          type: file.type || "text/plain",
          size: file.size,
          textContent: textContent.slice(0, 50000),
        });
      }
    }
    setAttachments((prev) => [...prev, ...next]);
  };

  const toggleDictation = () => {
    if (isDictating) {
      recognitionRef.current?.stop();
      setIsDictating(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec =
      win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      alert("Speech recognition is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";

    const baseText = text ? `${text.trim()} ` : "";
    rec.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setText(baseText + transcript);
    };
    rec.onerror = () => setIsDictating(false);
    rec.onend = () => setIsDictating(false);

    recognitionRef.current = rec;
    rec.start();
    setIsDictating(true);
  };

  const submit = () => {
    if (isStreaming) return;
    if (!text.trim() && attachments.length === 0) return;
    if (isDictating) {
      recognitionRef.current?.stop();
      setIsDictating(false);
    }
    onSend(text.trim(), attachments);
    setText("");
    setAttachments([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const modes: { id: ChatMode; label: string; icon: React.ReactNode }[] = [
    { id: "normal", label: "Fast", icon: <Zap className="w-3 h-3" /> },
    { id: "think", label: "Think", icon: <Brain className="w-3 h-3" /> },
    { id: "deep", label: "Deep", icon: <Layers className="w-3 h-3" /> },
  ];

  const personaOrder: PersonaId[] = ["grok", "concise", "engineer", "custom"];
  const cyclePersona = () => {
    const idx = personaOrder.indexOf(persona);
    setPersona(personaOrder[(idx + 1) % personaOrder.length]);
  };

  return (
    <motion.div
      layoutId="grok-composer"
      transition={{ type: "spring", stiffness: 320, damping: 32 }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`w-full ${isHero ? "max-w-2xl" : "max-w-3xl mx-auto"}`}
    >
      <div
        className={`relative rounded-2xl border transition-colors bg-[var(--bg-elevated)] ${
          isDragging
            ? "border-[var(--text-primary)]"
            : "border-[var(--border-subtle)] focus-within:border-[var(--border-strong)]"
        } shadow-[0_8px_32px_rgba(0,0,0,0.28)]`}
      >
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3.5 pt-3">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative group flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-xs"
              >
                {att.dataUrl && att.type.startsWith("image/") ? (
                  <img
                    src={att.dataUrl}
                    alt={att.name}
                    className="w-6 h-6 rounded object-cover"
                  />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                )}
                <span className="max-w-[140px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() =>
                    setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                  }
                  className="p-0.5 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={isHero ? 2 : 1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask anything..."
          className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none max-h-[180px]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pt-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.txt,.md,.json,.ts,.tsx,.js,.py,.css,.html,.csv"
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach image or text file"
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <div className="flex items-center p-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
              {modes.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? "bg-[var(--accent-bg)] text-[var(--accent-fg)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={cyclePersona}
              title={`Persona: ${PERSONAS[persona].description} (click to switch)`}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              <span>{PERSONAS[persona].label}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleDictation}
              title={isDictating ? "Stop dictation" : "Voice dictation"}
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                isDictating
                  ? "bg-[var(--accent-bg)] text-[var(--accent-fg)] animate-pulse"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {isDictating ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setVoiceOverlayOpen(true)}
              title="Open Live Voice Mode"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              <AudioLines className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Voice</span>
            </button>

            {isStreaming ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={onStop}
                title="Stop generating"
                className="w-8 h-8 rounded-full bg-[var(--accent-bg)] text-[var(--accent-fg)] flex items-center justify-center cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={submit}
                disabled={!text.trim() && attachments.length === 0}
                title="Send message"
                className="w-8 h-8 rounded-full bg-[var(--accent-bg)] text-[var(--accent-fg)] flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-opacity"
              >
                <ArrowUp className="w-4 h-4" />
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
