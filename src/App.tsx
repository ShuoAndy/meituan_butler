import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { useGateway } from './hooks/useGateway';
import { useSecondarySession } from './hooks/useSecondarySession';
import { useExecApprovals } from './hooks/useExecApprovals';
import { ExecApprovalModal } from './components/ExecApprovalModal';
import { useNotifications, setBaseTitle } from './hooks/useNotifications';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { LoginScreen } from './components/LoginScreen';
import { ConnectionBanner } from './components/ConnectionBanner';
import { KeyboardShortcuts } from './components/KeyboardShortcuts';
import { Toast } from './components/Toast';
import { TracePanel } from './components/TracePanel';
import { ToolCollapseProvider } from './contexts/ToolCollapseContext';
import { sessionDisplayName, extractAgentIdFromKey, formatAgentId } from './lib/sessionName';
import { X } from 'lucide-react';
import { useT } from './hooks/useLocale';
import { useSwipeSidebar } from './hooks/useSwipeSidebar';
import { useSessionDeepLink } from './hooks/useSessionDeepLink';
import type { ChatMessage } from './types';

const Chat = lazy(() => import('./components/Chat').then(m => ({ default: m.Chat })));

const SPLIT_WIDTH_KEY = 'pinchchat-split-width';
const MIN_SPLIT = 250;
const DEMO_SESSION_KEY = 'demo-session';
const DEMO_SESSION = [{ key: DEMO_SESSION_KEY, label: '演示会话', agentId: 'meituan-assistant', messageCount: 2 }];
const DEMO_INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'demo-user-1',
    role: 'user',
    content: '周六下午我想和朋友出去玩，预算人均300以内，不想太累，最好别太晒，晚上顺便吃饭。',
    timestamp: Date.now() - 60000,
    blocks: [{ type: 'text', text: '周六下午我想和朋友出去玩，预算人均300以内，不想太累，最好别太晒，晚上顺便吃饭。' }],
  },
  {
    id: 'demo-assistant-1',
    role: 'assistant',
    content: `15:10 从复旦大学出发
16:00 到达室内展览
18:00 前往附近不辣餐厅
18:20 开始排队
系统将持续监控天气、活动名额、餐厅排队和路线时间`,
    timestamp: Date.now() - 20000,
    blocks: [{ type: 'text', text: `15:10 从复旦大学出发
16:00 到达室内展览
18:00 前往附近不辣餐厅
18:20 开始排队
系统将持续监控天气、活动名额、餐厅排队和路线时间` }],
  },
];

function getSavedSplitRatio(): number {
  try {
    const v = localStorage.getItem(SPLIT_WIDTH_KEY);
    if (v) { const n = Number(v); if (n >= 20 && n <= 80) return n; }
  } catch { /* noop */ }
  return 50;
}

export default function App() {
  const {
    status, messages, sessions, agents, activeSession, isGenerating, isLoadingHistory,
    sendMessage, abort, switchSession, deleteSession, createNewSession, createSessionForAgent,
    authenticated, login, logout, connectError, isConnecting, agentIdentity,
    getClient, addEventListener, isSessionsLoaded,
  } = useGateway();
  const [demoMode, setDemoMode] = useState(false);
  const [demoMessages, setDemoMessages] = useState<ChatMessage[]>(DEMO_INITIAL_MESSAGES);
  const [splitSession, setSplitSession] = useState<string | null>(null);
  const [splitRatio, setSplitRatio] = useState(getSavedSplitRatio);
  const [splitDragging, setSplitDragging] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const splitRatioRef = useRef(splitRatio);
  const secondary = useSecondarySession(getClient, addEventListener, splitSession);
  const { currentApproval, pendingApprovals, resolve: resolveApproval } = useExecApprovals(getClient, addEventListener, status);
  const t = useT();
  const [demoSessionActiveKey] = useState(DEMO_SESSION_KEY);
  const demoSessions = DEMO_SESSION;
  const currentStatus = demoMode ? 'connected' : status;
  const currentMessages = demoMode ? demoMessages : messages;
  const currentSessions = demoMode ? demoSessions : sessions;
  const currentAgents = demoMode ? [] : agents;
  const currentActiveSession = demoMode ? demoSessionActiveKey : activeSession;
  const currentActiveSessionData = currentSessions.find((s) => s.key === currentActiveSession);
  const resolveAgentDisplayName = useCallback((sessionKey: string | null | undefined): string | undefined => {
    if (!sessionKey) return agentIdentity?.name;
    const session = currentSessions.find((s) => s.key === sessionKey);
    const sessionAgentId = session?.agentId || extractAgentIdFromKey(sessionKey);
    const connectedAgentId = agentIdentity?.agentId;

    // agent.identity.get is gateway-level (typically main agent), not per-session.
    // For sub-agent sessions, prefer the session agent id to avoid showing the main agent name.
    if (sessionAgentId && connectedAgentId && sessionAgentId !== connectedAgentId) {
      return formatAgentId(sessionAgentId) || sessionAgentId;
    }
    return agentIdentity?.name || (sessionAgentId && formatAgentId(sessionAgentId)) || sessionAgentId;
  }, [agentIdentity?.name, agentIdentity?.agentId, currentSessions]);
  const handleSplit = useCallback((key: string) => {
    setSplitSession(prev => prev === key ? null : key);
  }, []);

  const handleCompact = useCallback(async (key: string): Promise<boolean> => {
    const client = getClient();
    if (!client) return false;
    try {
      const res = await client.send('sessions.compact', { key });
      // Reload history after compaction to reflect new state
      if (res?.compacted) {
        switchSession(key);
      }
      return !!res?.compacted;
    } catch {
      return false;
    }
  }, [getClient, switchSession]);

  const handleRename = useCallback(async (key: string, label: string): Promise<boolean> => {
    const client = getClient();
    if (!client) return false;
    try {
      await client.send('sessions.patch', { key, label });
      return true;
    } catch {
      return false;
    }
  }, [getClient]);

  const handleDemoSend = useCallback((text: string) => {
    const now = Date.now();
    setDemoMessages((prev) => [
      ...prev,
      {
        id: `demo-user-${now}`,
        role: 'user',
        content: text,
        timestamp: now,
        blocks: [{ type: 'text', text }],
        sendStatus: 'sent',
      },
    ]);
    setTimeout(() => {
      const reply = `已收到，正在继续监控天气和名额。
建议：
- 优先选择室内活动路线
- 关注餐厅排队变化
- 预留至少 15 分钟路程缓冲时间`;
      const later = Date.now();
      setDemoMessages((prev) => [
        ...prev,
        {
          id: `demo-assistant-${later}`,
          role: 'assistant',
          content: reply,
          timestamp: later,
          blocks: [{ type: 'text', text: reply }],
        },
      ]);
    }, 600);
  }, []);

  const noop = useCallback(() => undefined, []);
  const noopAsync = useCallback(async () => {}, []);
  const onLogout = demoMode ? () => setDemoMode(false) : logout;

  // Split pane drag
  useEffect(() => {
    if (!splitDragging) return;
    const onMove = (e: MouseEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const total = rect.width;
      if (total < MIN_SPLIT * 2) return;
      const x = e.clientX - rect.left;
      const pct = Math.max(20, Math.min(80, (x / total) * 100));
      setSplitRatio(pct);
      splitRatioRef.current = pct;
    };
    const onUp = () => {
      setSplitDragging(false);
      localStorage.setItem(SPLIT_WIDTH_KEY, String(Math.round(splitRatioRef.current)));
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
  }, [splitDragging, splitRatio]);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  useSwipeSidebar(sidebarOpen, () => setSidebarOpen(true), () => setSidebarOpen(false));

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'warning'; leaving?: boolean } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastLeaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((options: { message: string; type: 'success' | 'warning' }) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    if (toastLeaveTimerRef.current) clearTimeout(toastLeaveTimerRef.current);
    setToast(options);
    toastLeaveTimerRef.current = setTimeout(() => setToast(prev => prev ? { ...prev, leaving: true } : null), 1700);
    toastTimerRef.current = setTimeout(() => setToast(null), 2000);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    if (toastLeaveTimerRef.current) clearTimeout(toastLeaveTimerRef.current);
  }, []);

  useSessionDeepLink({
    sessions,
    authenticated,
    isSessionsLoaded,
    switchSession,
    onNotFound: useCallback(() => showToast({ message: t('session.notFound'), type: 'warning' }), [showToast, t]),
  });

  const { notify, soundEnabled, toggleSound } = useNotifications();
  const prevMessageCountRef = useRef(messages.length);

  // Notify on new assistant messages when tab is not focused
  useEffect(() => {
    const prevCount = prevMessageCountRef.current;
    prevMessageCountRef.current = messages.length;
    if (messages.length > prevCount) {
      const last = messages[messages.length - 1];
      if (last && last.role === 'assistant' && !last.isStreaming) {
        const preview = last.content?.slice(0, 100) || 'New message';
        notify('美团私人管家', preview);
      }
    }
  }, [messages, notify]);

  // Update document title with active session label
  useEffect(() => {
    const session = sessions.find(s => s.key === activeSession);
    setBaseTitle(session?.label || session?.key);
    return () => setBaseTitle(undefined);
  }, [activeSession, sessions]);

  // Keyboard shortcuts: Escape, ?, Alt+↑/↓ for session navigation
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape' && sidebarOpen) {
      setSidebarOpen(false);
    }
    // Open shortcuts help with ? (only when not typing in an input)
    if (e.key === '?' && !shortcutsOpen) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable) return;
      e.preventDefault();
      setShortcutsOpen(true);
    }
    // Alt+↑ / Alt+↓ — switch to previous/next session
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      if (sessions.length < 2) return;
      const idx = sessions.findIndex(s => s.key === activeSession);
      if (idx === -1) return;
      const next = e.key === 'ArrowUp'
        ? (idx - 1 + sessions.length) % sessions.length
        : (idx + 1) % sessions.length;
      switchSession(sessions[next].key);
    }
  }, [sidebarOpen, shortcutsOpen, sessions, activeSession, switchSession]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Still checking stored credentials
  if (authenticated === null && !demoMode) {
    return (
      <div className="h-dvh flex items-center justify-center bg-[var(--pc-bg-base)] text-pc-text-muted">
        <div className="animate-pulse text-sm">Connecting…</div>
      </div>
    );
  }

  // Not authenticated and not in demo mode — show login
  if (!authenticated && !demoMode) {
    return <LoginScreen onConnect={login} onDemoMode={() => setDemoMode(true)} error={connectError} isConnecting={isConnecting} />;
  }

  return (
    <ToolCollapseProvider>
    <div className="h-dvh flex overflow-x-hidden bg-[var(--pc-bg-base)] text-pc-text bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.02),transparent_50%),radial_gradient(ellipse_at_bottom_right,rgba(99,102,241,0.04),transparent_50%)]" role="application" aria-label="美团私人管家">
      <a href="#chat-input" className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-2 focus:left-2 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-pc-accent focus:text-white focus:text-sm focus:font-medium">{t('app.skipToChat')}</a>
      <Sidebar
        sessions={currentSessions}
        agents={currentAgents}
        activeSession={currentActiveSession}
        onSwitch={demoMode ? noop : switchSession}
        onDelete={demoMode ? noop : deleteSession}
        onSplit={demoMode ? noop : handleSplit}
        splitSession={splitSession}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onRename={
          demoMode
            ? async (_key, _label) => true
            : handleRename
        }
        onNewSession={demoMode ? noopAsync : createNewSession}
        onNewSessionForAgent={demoMode ? noopAsync : createSessionForAgent}
        onToast={showToast}
      />
      <div ref={splitContainerRef} className="flex-1 flex min-w-0" aria-hidden={sidebarOpen ? true : undefined}>
        {/* Primary pane */}
        <main className="flex flex-col min-w-0" style={splitSession ? { width: `${splitRatio}%` } : { flex: 1 }} aria-label={t('app.mainChat')}>
          <Header status={currentStatus} sessionKey={currentActiveSession} onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} activeSessionData={currentActiveSessionData} onLogout={onLogout} soundEnabled={soundEnabled} onToggleSound={toggleSound} messages={currentMessages} agentAvatarUrl={demoMode ? undefined : agentIdentity?.avatar} agentName={resolveAgentDisplayName(currentActiveSession)} onCompact={handleCompact} />
          <ConnectionBanner status={currentStatus} />
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
            <div className="flex-1 min-w-0">
              <Suspense fallback={<div className="flex-1 flex items-center justify-center text-pc-text-muted"><div className="animate-pulse text-sm">Loading…</div></div>}>
                <Chat messages={currentMessages} isGenerating={demoMode ? false : isGenerating} isLoadingHistory={demoMode ? false : isLoadingHistory} status={currentStatus} sessionKey={currentActiveSession} onSend={demoMode ? handleDemoSend : sendMessage} onNewSession={demoMode ? noopAsync : createNewSession} onAbort={demoMode ? noop : abort} agentAvatarUrl={demoMode ? undefined : agentIdentity?.avatar} agentName={resolveAgentDisplayName(currentActiveSession)} />
              </Suspense>
            </div>
            <TracePanel />
          </div>
        </main>
        {/* Split divider + secondary pane */}
        {splitSession && (
          <>
            <div
              className={`w-1 cursor-col-resize flex-shrink-0 transition-colors ${splitDragging ? 'bg-pc-accent/60' : 'bg-pc-border hover:bg-pc-accent/40'}`}
              onMouseDown={() => setSplitDragging(true)}
              role="separator"
              aria-orientation="vertical"
            />
            <section className="flex flex-col min-w-0" style={{ width: `${100 - splitRatio}%` }} aria-label={t('app.splitPane')}>
              {/* Secondary header */}
              <div className="flex items-center gap-2 px-3 py-2 border-b border-pc-border bg-[var(--pc-bg-surface)]">
                <span className="text-sm font-medium text-pc-text truncate flex-1">
                  {(() => { const s = sessions.find(s => s.key === splitSession); return s ? sessionDisplayName(s) : splitSession; })()}
                </span>
                <button
                  onClick={() => setSplitSession(null)}
                  className="p-1 rounded-lg text-pc-text-muted hover:text-pc-text hover:bg-[var(--pc-hover)] transition-colors"
                  title={t('split.close')}
                  aria-label={t('split.close')}
                >
                  <X size={14} />
                </button>
              </div>
              <Suspense fallback={<div className="flex-1 flex items-center justify-center text-pc-text-muted"><div className="animate-pulse text-sm">Loading…</div></div>}>
                <Chat messages={secondary.messages} isGenerating={secondary.isGenerating} isLoadingHistory={secondary.isLoadingHistory} status={status} sessionKey={splitSession} onSend={secondary.sendMessage} onNewSession={createNewSession} onAbort={secondary.abort} agentAvatarUrl={agentIdentity?.avatar} agentName={resolveAgentDisplayName(splitSession)} />
              </Suspense>
            </section>
          </>
        )}
      </div>
      <KeyboardShortcuts open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      {currentApproval && (
        <ExecApprovalModal
          approval={currentApproval}
          queueSize={pendingApprovals.length}
          onResolve={resolveApproval}
        />
      )}
    </div>
    {toast && <Toast message={toast.message} type={toast.type} leaving={toast.leaving} />}
    </ToolCollapseProvider>
  );
}
