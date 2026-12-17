import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Minus,
  Maximize2,
  Minimize2,
  Send,
  Trash2,
  SlidersHorizontal,
  Search,
  RefreshCw,
  Calendar,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import client from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { SnapBotAvatar, SnapBotReaction } from './SnapBotAvatar';
import { SnapBotMessageBubble, ChatMessage } from './SnapBotMessageBubble';

interface QuickStat {
  label: string;
  value: string | number;
}

interface ChatbotContextData {
  role: 'Admin' | 'Teacher' | 'Student';
  todayDate: string;
  quickStats: QuickStat[];
  suggestedQuestions: string[];
  filters: {
    subjects: string[];
    classes: string[];
  };
}

export const SnapBotWidget: React.FC = () => {
  const { user } = useAuth();
  const canInspectStudents = user?.role === 'Admin' || user?.role === 'Teacher';
  const storageKey = user
    ? `snapbot_chat_${user.role}_${user.uid || user.teacherId || user.studentId || 'user'}`
    : 'snapbot_chat_guest';

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [botReaction, setBotReaction] = useState<SnapBotReaction>('idle');

  const [contextData, setContextData] = useState<ChatbotContextData | null>(null);
  const [contextLoading, setContextLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const [dateFilter, setDateFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [studentLookup, setStudentLookup] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const sendingLockRef = useRef(false);

  // Sync messages when user identity changes
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      setMessages(saved ? JSON.parse(saved) : []);
    } catch {
      setMessages([]);
    }
  }, [storageKey]);

  // Persist session messages
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, storageKey]);

  const fetchContext = useCallback(async () => {
    if (!user) return;
    setContextLoading(true);
    try {
      const res = await client.get<ChatbotContextData>('/chatbot/context');
      setContextData(res.data);
    } catch (err) {
      console.warn('Could not load SnapBot context:', err);
    } finally {
      setContextLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (isOpen && !isMinimized && !contextData) {
      fetchContext();
    }
  }, [isOpen, isMinimized, contextData, fetchContext]);

  // Auto-scroll on new messages or typing indicator
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSending, isOpen, isMinimized]);

  // Auto-resize textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [inputValue]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || sendingLockRef.current) return;

      sendingLockRef.current = true;
      setIsSending(true);
      setBotReaction('thinking');

      const userMsg: ChatMessage = {
        id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        text: trimmed,
        timestamp: new Date().toISOString(),
      };

      const historySnapshot = messages
        .filter((m) => !m.isError)
        .slice(-10)
        .map((m) => ({
          role: m.role,
          text: m.text,
        }));

      setMessages((prev) => [...prev, userMsg]);
      setInputValue('');

      try {
        const activeFilters: Record<string, string> = {};
        if (dateFilter) activeFilters.date = dateFilter;
        if (subjectFilter) activeFilters.subject = subjectFilter;
        if (classFilter) activeFilters.classFilter = classFilter;

        const response = await client.post(
          '/chatbot/message',
          {
            message: trimmed,
            history: historySnapshot,
            filters: Object.keys(activeFilters).length > 0 ? activeFilters : undefined,
          },
          { timeout: 120000 }
        );

        const data = response.data;
        const reaction: SnapBotReaction = data.reaction || 'happy';
        setBotReaction(reaction);

        const botMsg: ChatMessage = {
          id: `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: data.reply || 'I retrieved the latest attendance records for you.',
          timestamp: data.timestamp || new Date().toISOString(),
          reaction,
          structuredData: data.structuredData || [],
        };

        setMessages((prev) => [...prev, botMsg]);
        fetchContext();
      } catch (err: any) {
        setBotReaction('error');
        const errMsgText =
          err?.code === 'ECONNABORTED'
            ? 'The request timed out while waiting for SnapBot. Please try again.'
            : err?.response?.data?.error ||
              (!navigator.onLine
                ? 'You appear to be offline. Check your connection and retry.'
                : 'SnapBot could not reach the attendance server. Please retry.');

        const errorMsg: ChatMessage = {
          id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: errMsgText,
          timestamp: new Date().toISOString(),
          reaction: 'error',
          isError: true,
          retryPrompt: trimmed,
        };

        setMessages((prev) => [...prev, errorMsg]);
      } finally {
        sendingLockRef.current = false;
        setIsSending(false);
      }
    },
    [messages, dateFilter, subjectFilter, classFilter, fetchContext]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue);
    }
  };

  const handleClearChat = () => {
    setMessages([]);
    setBotReaction('idle');
    sessionStorage.removeItem(storageKey);
  };

  const handleSelectStudent = (student: { name: string; rollNo: string }) => {
    if (!canInspectStudents) return;
    sendMessage(`Show attendance percentage and recent history for ${student.name} (${student.rollNo})`);
  };

  const handleStudentQuickLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const q = studentLookup.trim();
    if (!q) return;
    setStudentLookup('');
    sendMessage(`Find student "${q}" and show their attendance percentage and today's status`);
  };

  const handleApplyDateQuickQuery = (newDate: string) => {
    setDateFilter(newDate);
    if (newDate) {
      sendMessage(`Show attendance summary for ${newDate}`);
    }
  };

  if (!user) return null;

  const activeFilterCount = [dateFilter, subjectFilter, classFilter].filter(Boolean).length;

  return (
    <>
      {/* Floating Launcher (shown when closed) */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            key="snapbot-launcher"
            id="snapbot-launcher-btn"
            type="button"
            onClick={() => {
              setIsOpen(true);
              setIsMinimized(false);
            }}
            initial={{ opacity: 0, scale: 0.88, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: 12 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Open SnapBot Smart Attendance Assistant"
            className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex items-center gap-2.5 pl-2.5 pr-3.5 sm:pr-4 py-2 rounded-2xl bg-[#0b142b] dark:bg-[#132042] text-white border border-indigo-400/30 shadow-xl shadow-indigo-950/25 hover:border-[#9993f5]/60 transition-colors cursor-pointer min-h-[48px]"
          >
            <SnapBotAvatar reaction={botReaction} size="md" floating />
            <div className="hidden sm:flex flex-col items-start text-left pr-0.5">
              <span className="font-display text-xs font-bold leading-none text-white">SnapBot</span>
              <span className="text-[10px] text-[#bebbfa] mt-1 leading-none">Ask Attendance AI</span>
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Minimized Compact Dock Bar */}
      <AnimatePresence>
        {isOpen && isMinimized && (
          <motion.div
            key="snapbot-minimized"
            id="snapbot-minimized-bar"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[#0b142b]/95 backdrop-blur-md text-white border border-indigo-400/30 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              className="flex items-center gap-2.5 text-left cursor-pointer pr-2"
            >
              <SnapBotAvatar reaction={isSending ? 'thinking' : botReaction} size="sm" />
              <div>
                <p className="font-display text-xs font-bold leading-none">SnapBot</p>
                <p className="text-[10px] text-[#bebbfa] mt-0.5 leading-none">
                  {isSending ? 'Thinking...' : `${messages.length} messages · Click to expand`}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              aria-label="Restore SnapBot"
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setIsMinimized(false);
              }}
              aria-label="Close SnapBot"
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Expandable Glassmorphism Chat Window */}
      <AnimatePresence>
        {isOpen && !isMinimized && (
          <motion.section
            key="snapbot-window"
            id="snapbot-chat-window"
            role="dialog"
            aria-label="SnapBot Smart Attendance Assistant"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed z-50 flex flex-col overflow-hidden rounded-2xl bg-white/95 dark:bg-[#0b142b]/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-700/75 shadow-2xl shadow-indigo-950/25 ${
              isExpanded
                ? 'inset-3 sm:inset-auto sm:bottom-5 sm:right-5 sm:w-[640px] sm:max-w-[92vw] sm:h-[740px] sm:max-h-[88vh]'
                : 'inset-x-3 bottom-3 h-[84vh] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[430px] sm:h-[620px] sm:max-h-[84vh]'
            }`}
          >
            {/* Header */}
            <header className="px-4 py-3 bg-[#0b142b] text-white flex items-center justify-between gap-2 shrink-0 border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <SnapBotAvatar reaction={isSending ? 'thinking' : botReaction} size="md" />
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-sm text-white leading-tight truncate">
                    SnapBot
                  </h2>
                  <p className="text-[11px] text-[#bebbfa] leading-tight truncate mt-0.5">
                    Smart Attendance Assistant · {user.role}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  id="snapbot-filters-toggle-btn"
                  onClick={() => setShowFilters((prev) => !prev)}
                  title="Date, subject & student filters"
                  aria-label="Toggle search and date filters"
                  className={`relative p-2 rounded-xl transition-colors cursor-pointer ${
                    showFilters || activeFilterCount > 0
                      ? 'bg-[#5548d9] text-white'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  {activeFilterCount > 0 && (
                    <span className="sr-only">{activeFilterCount} filters active</span>
                  )}
                </button>

                {messages.length > 0 && (
                  <button
                    type="button"
                    id="snapbot-clear-btn"
                    onClick={handleClearChat}
                    title="Clear conversation"
                    aria-label="Clear conversation"
                    className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  id="snapbot-expand-btn"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  title={isExpanded ? 'Restore default width' : 'Expand chat window'}
                  aria-label={isExpanded ? 'Restore default width' : 'Expand chat window'}
                  className="hidden sm:inline-flex p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  id="snapbot-minimize-btn"
                  onClick={() => setIsMinimized(true)}
                  title="Minimize"
                  aria-label="Minimize SnapBot"
                  className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  id="snapbot-close-btn"
                  onClick={() => {
                    setIsOpen(false);
                    setIsMinimized(false);
                  }}
                  title="Close"
                  aria-label="Close SnapBot"
                  className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Real-Time Role-Scoped Quick Stats Strip */}
            {contextData && contextData.quickStats.length > 0 && (
              <div className="px-4 py-2 bg-[#f4f5ff] dark:bg-[#132042]/90 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 overflow-x-auto shrink-0">
                <div className="flex items-center gap-4 text-[11px] min-w-0">
                  {contextData.quickStats.map((stat, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 whitespace-nowrap">
                      <span className="text-slate-500 dark:text-slate-400">{stat.label}:</span>
                      <span className="font-mono font-bold text-[#0b142b] dark:text-white tabular-nums">
                        {stat.value}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={fetchContext}
                  disabled={contextLoading}
                  aria-label="Refresh quick stats"
                  className="p-1 rounded-lg text-slate-400 hover:text-[#5548d9] dark:hover:text-[#bebbfa] transition-colors shrink-0 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${contextLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            )}

            {/* Collapsible Smart Context Filters & Student Search */}
            {showFilters && (
              <div className="px-4 py-3 bg-slate-50/90 dark:bg-[#0e1730] border-b border-slate-200/80 dark:border-slate-800 space-y-2.5 shrink-0 animate-fade-in">
                {canInspectStudents && (
                  <form onSubmit={handleStudentQuickLookup} className="flex gap-1.5">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={studentLookup}
                        onChange={(e) => setStudentLookup(e.target.value)}
                        placeholder="Search student name or roll no..."
                        id="snapbot-student-search-input"
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-white dark:bg-[#132042] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6e63eb]/30"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={!studentLookup.trim() || isSending}
                      className="px-3 py-1.5 rounded-xl bg-[#0b142b] dark:bg-[#5548d9] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      Find
                    </button>
                  </form>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="flex items-center gap-1.5 bg-white dark:bg-[#132042] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#5548d9] dark:text-[#bebbfa] shrink-0" />
                    <input
                      type="date"
                      value={dateFilter}
                      onChange={(e) => handleApplyDateQuickQuery(e.target.value)}
                      aria-label="Filter by attendance date"
                      id="snapbot-date-filter"
                      className="w-full bg-transparent text-xs text-slate-800 dark:text-slate-100 focus:outline-none font-mono"
                    />
                  </div>

                  {contextData?.filters.subjects && contextData.filters.subjects.length > 0 && (
                    <select
                      value={subjectFilter}
                      onChange={(e) => setSubjectFilter(e.target.value)}
                      aria-label="Filter by subject"
                      id="snapbot-subject-filter"
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#132042] border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
                    >
                      <option value="">All Subjects</option>
                      {contextData.filters.subjects.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  )}

                  {canInspectStudents && contextData?.filters.classes && contextData.filters.classes.length > 0 && (
                    <select
                      value={classFilter}
                      onChange={(e) => setClassFilter(e.target.value)}
                      aria-label="Filter by class"
                      id="snapbot-class-filter"
                      className="sm:col-span-2 w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#132042] border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
                    >
                      <option value="">All Authorized Classes</option>
                      {contextData.filters.classes.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {activeFilterCount > 0 && (
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Filters apply to follow-up queries</span>
                    <button
                      type="button"
                      onClick={() => {
                        setDateFilter('');
                        setSubjectFilter('');
                        setClassFilter('');
                      }}
                      className="text-[#5548d9] dark:text-[#bebbfa] font-semibold hover:underline cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Chat Feed Area */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-2 py-4 space-y-4">
                  <SnapBotAvatar reaction="happy" size="xl" floating />
                  <div className="space-y-1.5 max-w-xs">
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                      Hi {user.name.split(' ')[0]}, I’m SnapBot
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {user.role === 'Student'
                        ? 'Ask about your attendance percentage, today’s check-in status, subject breakdown, or personal history.'
                        : user.role === 'Teacher'
                        ? 'Query today’s class roster, absent students, subject stats, date comparisons, or students below 75%.'
                        : 'Ask for school-wide present/absent counts, low-attendance alerts, department stats, or multi-day trends.'}
                    </p>
                  </div>

                  {/* Suggested Question Chips */}
                  <div className="w-full space-y-1.5 pt-1">
                    <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                      Suggested questions
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {(contextData?.suggestedQuestions || [
                        'What is today’s attendance summary?',
                        'How does SnapAttend work?',
                      ]).map((q, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => sendMessage(q)}
                          disabled={isSending}
                          className="text-left text-xs font-medium px-3 py-2 rounded-xl bg-[#f4f5ff] dark:bg-[#132042] hover:bg-[#eaeafe] dark:hover:bg-[#1d2f5e] text-[#0b142b] dark:text-[#eaeafe] border border-[#d9d8fd]/80 dark:border-slate-700/70 transition-colors cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg) => (
                    <SnapBotMessageBubble
                      key={msg.id}
                      message={msg}
                      canInspectStudents={canInspectStudents}
                      onSelectStudent={handleSelectStudent}
                      onRetry={(prompt) => sendMessage(prompt)}
                    />
                  ))}

                  {/* Three-dot Typing Indicator */}
                  {isSending && (
                    <div className="flex items-start gap-2.5 animate-fade-in" aria-live="polite">
                      <div className="mt-0.5 shrink-0">
                        <SnapBotAvatar reaction="thinking" size="sm" />
                      </div>
                      <div className="rounded-2xl rounded-tl-md px-4 py-3 bg-white dark:bg-[#132042]/90 border border-slate-200/90 dark:border-slate-700/60 shadow-xs flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#6e63eb] dark:bg-[#bebbfa] snapbot-typing-dot" />
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#6e63eb] dark:bg-[#bebbfa] snapbot-typing-dot"
                          style={{ animationDelay: '0.18s' }}
                        />
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#6e63eb] dark:bg-[#bebbfa] snapbot-typing-dot"
                          style={{ animationDelay: '0.36s' }}
                        />
                        <span className="sr-only">SnapBot is typing...</span>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            {/* Composer Footer */}
            <footer className="p-3 bg-white/95 dark:bg-[#0b142b] border-t border-slate-200/80 dark:border-slate-800 shrink-0">
              {messages.length > 0 && contextData?.suggestedQuestions && contextData.suggestedQuestions.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2">
                  {contextData.suggestedQuestions.slice(0, 3).map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendMessage(q)}
                      disabled={isSending}
                      className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#f4f5ff] dark:bg-[#132042] hover:bg-[#eaeafe] dark:hover:bg-[#1d2f5e] text-slate-700 dark:text-slate-200 border border-[#d9d8fd]/70 dark:border-slate-700/60 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-end gap-2 bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/80 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-[#6e63eb]/25 focus-within:border-[#5548d9] transition-all">
                <textarea
                  ref={textareaRef}
                  id="snapbot-input"
                  rows={1}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  maxLength={1500}
                  disabled={isSending}
                  placeholder={
                    user.role === 'Student'
                      ? 'Ask about your attendance or stats...'
                      : 'Ask who is present, absent, below 75%...'
                  }
                  className="flex-1 bg-transparent resize-none px-2 py-1.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none max-h-28 disabled:opacity-60"
                />
                <button
                  type="button"
                  id="snapbot-send-btn"
                  onClick={() => sendMessage(inputValue)}
                  disabled={!inputValue.trim() || isSending}
                  aria-label="Send message"
                  className="h-9 w-9 rounded-xl bg-[#0b142b] hover:bg-[#1d2f5e] dark:bg-[#5548d9] dark:hover:bg-[#6e63eb] text-white flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between mt-1.5 px-1 text-[10px] text-slate-400 dark:text-slate-500">
                <span>Enter to send · Shift+Enter for new line</span>
                {inputValue.length > 1200 && (
                  <span className="font-mono tabular-nums">{inputValue.length}/1500</span>
                )}
              </div>
            </footer>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
};
