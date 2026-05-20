"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { sendChat, type ChatMessage } from "@/lib/api";
import type { BoardData } from "@/lib/kanban";

type AiChatSidebarProps = {
  onBoardUpdate: (board: BoardData) => void;
};

export const AiChatSidebar = ({ onBoardUpdate }: AiChatSidebarProps) => {
  const [open, setOpen] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    const list = listRef.current;
    if (list) {
      list.scrollTop = list.scrollHeight;
    }
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) {
      return;
    }

    setError(null);
    setInput("");
    const userMessage: ChatMessage = { role: "user", content: text };
    const history = [...messages];
    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    try {
      const response = await sendChat(text, history);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: response.message },
      ]);
      if (response.board) {
        onBoardUpdate(response.board);
      }
      requestAnimationFrame(scrollToBottom);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat request failed");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        data-testid="ai-chat-toggle"
        aria-label="Open AI assistant"
        onClick={() => setOpen(true)}
        className="fixed right-0 top-1/2 z-20 -translate-y-1/2 rounded-l-2xl border border-r-0 border-[var(--stroke)] bg-[var(--secondary-purple)] px-3 py-6 text-xs font-semibold uppercase tracking-[0.2em] text-white shadow-[var(--shadow)] transition hover:brightness-110"
      >
        AI
      </button>
    );
  }

  return (
    <aside
      data-testid="ai-chat-sidebar"
      className="flex w-[min(100vw,360px)] shrink-0 flex-col border-l border-[var(--stroke)] bg-white/95 shadow-[var(--shadow)] backdrop-blur"
      aria-label="AI assistant"
    >
      <div className="flex items-center justify-between border-b border-[var(--stroke)] px-4 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--gray-text)]">
            Assistant
          </p>
          <h2 className="font-display text-lg font-semibold text-[var(--navy-dark)]">
            Board helper
          </h2>
        </div>
        <button
          type="button"
          data-testid="ai-chat-close"
          aria-label="Close AI assistant"
          onClick={() => setOpen(false)}
          className="rounded-full border border-[var(--stroke)] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:border-[var(--navy-dark)] hover:text-[var(--navy-dark)]"
        >
          Close
        </button>
      </div>

      <div
        ref={listRef}
        data-testid="ai-chat-messages"
        className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
      >
        {messages.length === 0 && (
          <p className="text-sm leading-6 text-[var(--gray-text)]">
            Ask to move cards, rename columns, or add tasks. The board updates
            when the assistant changes it.
          </p>
        )}
        {messages.map((message, index) => (
          <div
            key={`${message.role}-${index}`}
            data-testid={`ai-chat-message-${message.role}`}
            className={
              message.role === "user"
                ? "ml-6 rounded-2xl rounded-tr-sm bg-[var(--primary-blue)] px-3 py-2 text-sm text-white"
                : "mr-6 rounded-2xl rounded-tl-sm border border-[var(--stroke)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--navy-dark)]"
            }
          >
            {message.content}
          </div>
        ))}
        {loading && (
          <p
            data-testid="ai-chat-loading"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]"
          >
            Thinking...
          </p>
        )}
      </div>

      {error && (
        <p
          role="alert"
          data-testid="ai-chat-error"
          className="mx-4 mb-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="border-t border-[var(--stroke)] p-4">
        <label htmlFor="ai-chat-input" className="sr-only">
          Message to AI assistant
        </label>
        <textarea
          id="ai-chat-input"
          data-testid="ai-chat-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={3}
          placeholder="Ask about your board..."
          disabled={loading}
          className="w-full resize-none rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)] disabled:opacity-60"
        />
        <button
          type="button"
          data-testid="ai-chat-send"
          onClick={() => void handleSend()}
          disabled={loading || !input.trim()}
          className="mt-3 w-full rounded-full bg-[var(--secondary-purple)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110 disabled:opacity-60"
        >
          {loading ? "Sending..." : "Send"}
        </button>
        <p className="mt-2 text-center text-[10px] uppercase tracking-[0.15em] text-[var(--gray-text)]">
          Enter to send, Shift+Enter for newline
        </p>
      </div>
    </aside>
  );
};
