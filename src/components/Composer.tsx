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
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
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
        className={`relative rounded-none border-[4px] border-black shadow-[6px_6px_0_#000] transition-colors duration-100 ${
          isDragging ? "bg-[#FFEB3B]" : "bg-[#FFFFFF] text-black"
        }`}
      >
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3.5 pt-3">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative group flex items-center gap-2 px-2.5 py-1.5 rounded-none border-[2px] border-black bg-[#FFEB3B] text-black text-xs font-bold"
              >
                {att.dataUrl && att.type.startsWith("image/") ? (
                  <img
                    src={att.dataUrl}
                    alt={att.name}
                    className="w-6 h-6 object-cover border border-black"
                  />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                <span className="max-w-[140px] truncate">{att.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${att.name}`}
                  onClick={() =>
                    setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                  }
                  className="p-0.5 rounded-none hover:bg-[#FF5252] text-black cursor-pointer"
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
          className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] font-medium text-black placeholder:text-[#4B5563] focus:outline-none max-h-[180px]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3 pt-2 border-t-[3px] border-black bg-[#FFFBEB]">
          <div className="flex items-center gap-2 flex-wrap">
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
              aria-label="Attach image or text file"
              title="Attach image or text file"
              className="p-2 rounded-none border-[2px] border-black bg-[#FFFFFF] text-black hover:bg-[#FFEB3B] nb-press cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <div className="flex items-center border-[2px] border-black bg-[#FFFFFF]">
              {modes.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-none text-[11px] uppercase tracking-wider font-bold transition-colors duration-100 cursor-pointer ${
                      active
                        ? "bg-black text-white"
                        : "text-black hover:bg-[#FFEB3B]"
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
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-none border-[2px] border-black bg-[#4CAF50] text-black text-[11px] uppercase tracking-wider font-bold nb-press cursor-pointer"
            >
              <span>{PERSONAS[persona].label}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDictation}
              aria-label={isDictating ? "Stop dictation" : "Voice dictation"}
              title={isDictating ? "Stop dictation" : "Voice dictation"}
              className={`p-2 rounded-none border-[2px] border-black nb-press cursor-pointer ${
                isDictating
                  ? "bg-[#FF5252] text-black"
                  : "bg-[#FFFFFF] text-black hover:bg-[#FF9800]"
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
              aria-label="Open Live Voice Mode"
              title="Open Live Voice Mode"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-none border-[2px] border-black bg-[#2196F3] text-black text-[11px] uppercase tracking-wider font-bold nb-press cursor-pointer"
            >
              <AudioLines className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Voice</span>
            </button>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generating"
                title="Stop generating"
                className="w-9 h-9 rounded-none border-[3px] border-black bg-[#FF5252] text-black shadow-[3px_3px_0_#000] nb-press flex items-center justify-center cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={submit}
                disabled={!text.trim() && attachments.length === 0}
                aria-label="Send message"
                title="Send message"
                className="w-9 h-9 rounded-none nb-button flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
