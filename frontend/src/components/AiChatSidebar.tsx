"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { sendChat, type ChatMessage } from "@/lib/api";
import type { BoardData } from "@/lib/kanban";

type SidebarMessage = ChatMessage & { id: string };

type AiChatSidebarProps = {
  boardId: number;
  onBoardUpdate: (board: BoardData) => void;
};

let _msgCounter = 0;
const nextMsgId = () => `msg-${++_msgCounter}`;

export const AiChatSidebar = ({ boardId, onBoardUpdate }: AiChatSidebarProps) => {
  const [open, setOpen] = useState(true);
  const [messages, setMessages] = useState<SidebarMessage[]>([]);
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
    const userMessage: SidebarMessage = { id: nextMsgId(), role: "user", content: text };
    const history: ChatMessage[] = messages.map(({ role, content }) => ({ role, content }));
    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    try {
      const response = await sendChat(boardId, text, history);
      setMessages((prev) => [
        ...prev,
        { id: nextMsgId(), role: "assistant", content: response.message },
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
        className="fixed right-0 top-1/2 z-20 -translate-y-1/2 flex flex-col items-center gap-1.5 rounded-l-2xl border border-r-0 border-[var(--stroke)] bg-white/95 px-3 py-5 shadow-[var(--shadow)] backdrop-blur transition hover:bg-[var(--secondary-purple)] hover:text-white hover:border-[var(--secondary-purple)] text-[var(--navy-dark)]"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 2l2 5h5l-4 3 1.5 5L12 12l-4.5 3L9 10 5 7h5z" />
          <path d="M5 21l1 2.5 1-2.5 2.5-1-2.5-1-1-2.5-1 2.5L3 20z" />
        </svg>
        <span className="text-[9px] font-bold uppercase tracking-[0.2em] [writing-mode:vertical-lr]">
          AI
        </span>
      </button>
    );
  }

  return (
    <aside
      data-testid="ai-chat-sidebar"
      className="flex w-[min(100vw,340px)] shrink-0 flex-col border-l border-[var(--stroke)] bg-white/95 shadow-[var(--shadow)] backdrop-blur"
      aria-label="AI assistant"
    >
      <div className="flex items-center justify-between border-b border-[var(--stroke)] px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--secondary-purple)]">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 2l2 5h5l-4 3 1.5 5L12 12l-4.5 3L9 10 5 7h5z" />
              <path d="M5 21l1 2.5 1-2.5 2.5-1-2.5-1-1-2.5-1 2.5L3 20z" />
            </svg>
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold text-[var(--navy-dark)]">
              Board Assistant
            </h2>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
              AI powered
            </p>
          </div>
        </div>
        <button
          type="button"
          data-testid="ai-chat-close"
          aria-label="Close AI assistant"
          onClick={() => setOpen(false)}
          className="rounded-full p-1.5 text-[var(--gray-text)] transition hover:bg-[var(--surface)] hover:text-[var(--navy-dark)]"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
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
        {messages.map((message) => (
          <div
            key={message.id}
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

      <div className="border-t border-[var(--stroke)] p-3">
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
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            data-testid="ai-chat-send"
            onClick={() => void handleSend()}
            disabled={loading || !input.trim()}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--secondary-purple)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? (
              "Sending..."
            ) : (
              <>
                Send
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </>
            )}
          </button>
        </div>
        <p className="mt-2 text-center text-[10px] uppercase tracking-[0.15em] text-[var(--gray-text)]">
          Enter to send · Shift+Enter for newline
        </p>
      </div>
    </aside>
  );
};
