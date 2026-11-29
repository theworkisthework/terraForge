import { useRef, useState, useLayoutEffect } from "react";
import { ArrowDown } from "lucide-react";
import { TEXT_SCOPE_ATTR } from "../../utils/textScope";

interface ConsoleLogProps {
  lines: string[];
  /** Sequence number of `lines[0]`; see consoleStore. Keys the rows. */
  firstLineSeq?: number;
}

/** Within this many pixels of the bottom counts as "at the bottom". */
const STICK_THRESHOLD_PX = 8;

/**
 * Scrollable terminal output. It follows new output while scrolled to the
 * bottom; scrolled up (to read or select older lines) it stays put, and a
 * "Jump to latest" button brings it back.
 *
 * The log takes focus when clicked, so Ctrl+A selects its text and Ctrl+C
 * copies it rather than acting on the canvas (see useEditKeyboardShortcuts).
 */
export function ConsoleLog({ lines, firstLineSeq = 0 }: ConsoleLogProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const stuckRef = useRef(true);
  const [stuck, setStuck] = useState(true);

  const scrollToBottom = () => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  };

  // Before paint, so following output never flashes a frame scrolled up.
  useLayoutEffect(() => {
    if (stuckRef.current) scrollToBottom();
  }, [lines]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight <= STICK_THRESHOLD_PX;
    stuckRef.current = atBottom;
    setStuck(atBottom);
  };

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        tabIndex={0}
        role="log"
        aria-label="Console output"
        {...{ [TEXT_SCOPE_ATTR]: "" }}
        className="flex-1 min-h-0 overflow-y-auto font-mono text-xs p-2 bg-terminal text-green-400 select-text cursor-text focus:outline-none"
        style={{ minHeight: 0 }}
      >
        {lines.map((line, i) => (
          <div key={firstLineSeq + i} className="leading-5 whitespace-pre">
            {line}
          </div>
        ))}
      </div>
      {!stuck && (
        <button
          type="button"
          onClick={() => {
            stuckRef.current = true;
            setStuck(true);
            scrollToBottom();
          }}
          className="absolute bottom-2 right-4 inline-flex items-center gap-1 rounded bg-secondary px-2 py-0.5 text-xs text-content shadow hover:bg-secondary"
          title="Scroll to the newest output and follow it"
        >
          <ArrowDown size={12} strokeWidth={2.25} />
          Jump to latest
        </button>
      )}
    </div>
  );
}
