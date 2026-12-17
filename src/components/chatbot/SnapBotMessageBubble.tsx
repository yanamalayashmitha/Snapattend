import React, { useState } from 'react';
import { Copy, Check, RotateCcw, AlertCircle, ChevronRight } from 'lucide-react';
import { SnapBotAvatar, SnapBotReaction } from './SnapBotAvatar';

export interface StructuredStudentRef {
  studentId: string;
  name: string;
  rollNo: string;
  department: string;
  semester?: string;
  section?: string;
  status?: string;
  percentage?: number;
}

export interface StructuredBlock {
  type: 'table' | 'stats' | 'student_card' | 'comparison';
  title: string;
  columns?: string[];
  rows?: Array<Record<string, string | number>>;
  summaryStats?: Array<{ label: string; value: string | number }>;
  students?: StructuredStudentRef[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  reaction?: SnapBotReaction;
  structuredData?: StructuredBlock[];
  isError?: boolean;
  retryPrompt?: string;
}

interface SnapBotMessageBubbleProps {
  message: ChatMessage;
  canInspectStudents: boolean;
  onSelectStudent: (student: { name: string; rollNo: string }) => void;
  onRetry?: (prompt: string) => void;
}

function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px] text-[#5548d9] dark:text-[#bebbfa]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseMarkdownTable(lines: string[]): { headers: string[]; rows: string[][] } | null {
  if (lines.length < 2) return null;
  const parseCells = (row: string) =>
    row
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim());

  const headers = parseCells(lines[0]);
  const separator = parseCells(lines[1]);
  if (headers.length === 0 || !separator.every((s) => /^:?-{2,}:?$/.test(s))) {
    return null;
  }

  const rows = lines.slice(2).map(parseCells);
  return { headers, rows };
}

function RichTextContent({ text }: { text: string }) {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Markdown table block
    if (trimmed.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().includes('---')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i]);
        i++;
      }
      const parsed = parseMarkdownTable(tableLines);
      if (parsed) {
        elements.push(
          <div
            key={`tbl-${i}`}
            className="my-2 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-[#0b142b]/70"
          >
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700/70 bg-slate-100/80 dark:bg-[#132042]/80">
                  {parsed.headers.map((h, hIdx) => (
                    <th key={hIdx} className="px-2.5 py-1.5 font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {parsed.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-white/70 dark:hover:bg-[#132042]/40">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-2.5 py-1.5 text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {renderInlineFormatting(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    // Headings (### or ##)
    if (/^#{1,3}\s+/.test(trimmed)) {
      const headingText = trimmed.replace(/^#{1,3}\s+/, '');
      elements.push(
        <p key={`hd-${i}`} className="font-display font-semibold text-xs text-slate-900 dark:text-white mt-2 mb-1">
          {renderInlineFormatting(headingText)}
        </p>
      );
      i++;
      continue;
    }

    // Bullet / numbered list
    if (/^([-*]|\d+\.)\s+/.test(trimmed)) {
      const listItems: string[] = [];
      const isOrdered = /^\d+\.\s+/.test(trimmed);
      while (i < lines.length && /^([-*]|\d+\.)\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^([-*]|\d+\.)\s+/, ''));
        i++;
      }
      elements.push(
        isOrdered ? (
          <ol key={`ol-${i}`} className="my-1.5 pl-4 list-decimal space-y-1 text-[13px] leading-relaxed">
            {listItems.map((item, idx) => (
              <li key={idx}>{renderInlineFormatting(item)}</li>
            ))}
          </ol>
        ) : (
          <ul key={`ul-${i}`} className="my-1.5 pl-4 list-disc space-y-1 text-[13px] leading-relaxed">
            {listItems.map((item, idx) => (
              <li key={idx}>{renderInlineFormatting(item)}</li>
            ))}
          </ul>
        )
      );
      continue;
    }

    elements.push(
      <p key={`p-${i}`} className="text-[13px] leading-relaxed">
        {renderInlineFormatting(trimmed)}
      </p>
    );
    i++;
  }

  return <div className="space-y-1.5">{elements}</div>;
}

export const SnapBotMessageBubble: React.FC<SnapBotMessageBubbleProps> = ({
  message,
  canInspectStudents,
  onSelectStudent,
  onRetry,
}) => {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API fallback ignored cleanly
    }
  };

  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1 animate-fade-in">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-[#0b142b] to-[#1d2f5e] dark:from-[#5548d9] dark:to-[#4338ca] text-white px-3.5 py-2.5 shadow-sm">
          <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">{message.text}</p>
        </div>
        <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums pr-1">
          {formatMessageTime(message.timestamp)}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5 animate-fade-in group">
      <div className="mt-0.5 shrink-0">
        <SnapBotAvatar reaction={message.isError ? 'error' : message.reaction || 'helpful'} size="sm" />
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <div
          className={`rounded-2xl rounded-tl-md px-3.5 py-2.5 border transition-colors ${
            message.isError
              ? 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200'
              : 'bg-white dark:bg-[#132042]/90 border-slate-200/90 dark:border-slate-700/60 text-slate-700 dark:text-slate-200 shadow-xs'
          }`}
        >
          {message.isError && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 mb-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Connection / Assistant Error</span>
            </div>
          )}

          <RichTextContent text={message.text} />

          {/* Structured Real Database Results */}
          {message.structuredData && message.structuredData.length > 0 && (
            <div className="mt-3 space-y-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-700/60">
              {message.structuredData.map((block, bIdx) => {
                if ((block.type === 'stats' || block.type === 'student_card') && block.summaryStats) {
                  return (
                    <div
                      key={bIdx}
                      className="rounded-xl bg-[#f4f5ff]/80 dark:bg-[#0b142b]/80 border border-[#d9d8fd]/70 dark:border-slate-700/60 p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#0b142b] dark:text-[#eaeafe] truncate">
                          {block.title}
                        </span>
                        {canInspectStudents && block.students?.[0] && (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectStudent({
                                name: block.students![0].name,
                                rollNo: block.students![0].rollNo,
                              })
                            }
                            className="text-[11px] font-medium text-[#5548d9] dark:text-[#bebbfa] hover:underline inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                          >
                            <span>Full History</span>
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {block.summaryStats.map((stat, sIdx) => (
                          <div
                            key={sIdx}
                            className="bg-white/90 dark:bg-[#132042] rounded-lg px-2 py-1.5 border border-slate-200/70 dark:border-slate-700/50"
                          >
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {stat.label}
                            </div>
                            <div className="text-xs font-bold font-mono text-slate-900 dark:text-white tabular-nums truncate">
                              {stat.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                if (block.type === 'table' && block.columns && block.rows && block.rows.length > 0) {
                  return (
                    <div
                      key={bIdx}
                      className="rounded-xl border border-slate-200/90 dark:border-slate-700/60 overflow-hidden bg-slate-50/50 dark:bg-[#0b142b]/70"
                    >
                      <div className="px-2.5 py-1.5 bg-[#f4f5ff] dark:bg-[#132042] border-b border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                          {block.title}
                        </span>
                      </div>
                      <div className="overflow-x-auto max-h-52">
                        <table className="w-full text-left border-collapse text-[11px]">
                          <thead>
                            <tr className="border-b border-slate-200/80 dark:border-slate-700/60 bg-white/80 dark:bg-[#0e1730]">
                              {block.columns.map((col) => (
                                <th
                                  key={col}
                                  className="px-2.5 py-1.5 font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap"
                                >
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
                            {block.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-white dark:hover:bg-[#132042]/60">
                                {block.columns!.map((col) => {
                                  const val = row[col];
                                  const isNameCell = col === 'Name' && canInspectStudents && row['Roll No'];
                                  return (
                                    <td
                                      key={col}
                                      className="px-2.5 py-1.5 text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap"
                                    >
                                      {isNameCell ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onSelectStudent({
                                              name: String(val),
                                              rollNo: String(row['Roll No']),
                                            })
                                          }
                                          className="font-semibold text-[#5548d9] dark:text-[#bebbfa] hover:underline cursor-pointer text-left"
                                          title={`Inspect ${val}'s attendance`}
                                        >
                                          {val}
                                        </button>
                                      ) : (
                                        val
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                }

                return null;
              })}
            </div>
          )}
        </div>

        {/* Quiet Metadata & Actions */}
        <div className="flex items-center gap-3 px-1 text-[10px] text-slate-400 dark:text-slate-500">
          <span className="tabular-nums">{formatMessageTime(message.timestamp)}</span>

          {!message.isError && (
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy response"
              className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          )}

          {message.isError && message.retryPrompt && onRetry && (
            <button
              type="button"
              onClick={() => onRetry(message.retryPrompt!)}
              className="inline-flex items-center gap-1 text-[#5548d9] dark:text-[#bebbfa] font-semibold hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
