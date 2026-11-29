import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Bot, Send, Sparkles, Trash2, User } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import { ErrorBanner } from '../components/UIStates';

const SUGGESTED_PROMPTS = [
  'Explain my dataset and its key characteristics.',
  'Which columns contain missing values and how should I handle them?',
  'Which variables are highly correlated?',
  'Which statistical test should I use for my variables?',
  'Which machine learning model should I select and why?',
  'What additional analysis should I perform next?',
];

export default function AIScientistPage() {
  const { activeDatasetId, activeDataset, sessionId, aiStatus, markStepDone } = useApp();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    api
      .get('/ai/chat/history', { params: { dataset_id: activeDatasetId || undefined, session_id: sessionId } })
      .then((res) => setMessages(res.data.messages || []))
      .catch(() => {});
  }, [activeDatasetId, sessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textOverride = null) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setInput('');
    setError('');

    const optimistic = { id: Date.now(), role: 'user', message: text };
    setMessages((prev) => [...prev, optimistic]);
    setSending(true);
    try {
      const res = await api.post('/ai/chat', {
        dataset_id: activeDatasetId || null,
        session_id: sessionId,
        message: text,
      });
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: 'assistant', message: res.data.reply }]);
      markStepDone('ai_chat');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const clearHistory = async () => {
    await api.delete('/ai/chat/history', { params: { dataset_id: activeDatasetId || undefined, session_id: sessionId } });
    setMessages([]);
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">AI Data Scientist</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {activeDataset
              ? `Grounded in active dataset: ${activeDataset.name} (${activeDataset.row_count}×${activeDataset.column_count})`
              : 'Ask data science questions or upload a dataset for context-aware analysis.'}
          </p>
        </div>
        <button onClick={clearHistory} className="btn-secondary text-xs">
          <Trash2 className="h-3.5 w-3.5" /> Clear Chat
        </button>
      </div>

      {!aiStatus.configured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Gemini API key is not configured in <code>backend/.env</code>. Add your key to enable live AI Data Scientist responses.
        </div>
      )}

      <ErrorBanner message={error} />

      <div className="card-surface flex flex-1 flex-col overflow-hidden">
        {/* Suggested prompts */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
          {SUGGESTED_PROMPTS.map((p) => (
            <button
              key={p}
              onClick={() => sendMessage(p)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              <Sparkles className="h-3 w-3 text-indigo-500" /> {p}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
              <Bot className="h-12 w-12 text-indigo-500" />
              <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">
                Ask anything about your dataset, statistical tests, or ML models.
              </p>
              <p className="mt-1 max-w-md text-xs">
                Only computed summaries, test results, and model metrics are sent to Gemini—never raw data dumps or arbitrary code execution.
              </p>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div
                className={`max-w-3xl rounded-2xl px-4 py-3 text-sm ${
                  m.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                {m.role === 'assistant' ? (
                  <div className="prose prose-sm max-w-none dark:prose-invert">
                    <ReactMarkdown>{m.message}</ReactMarkdown>
                  </div>
                ) : (
                  m.message
                )}
              </div>
              {m.role === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Bot className="h-4 w-4 animate-pulse text-indigo-600" />
              AI Data Scientist is analyzing your computed summaries...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
          className="flex gap-3 border-t border-slate-200 p-4 dark:border-slate-800"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask AI Data Scientist about patterns, tests, or ML recommendations..."
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
          />
          <button type="submit" disabled={sending || !input.trim()} className="btn-primary">
            <Send className="h-4 w-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
