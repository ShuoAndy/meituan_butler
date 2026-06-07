import { useState } from 'react';
import { Activity, Database, CloudRain, CalendarDays, ForkKnife, MapPin, ShieldCheck, Eye, Sparkles } from 'lucide-react';

const initialState = [
  { label: 'Orchestrator', value: 'Running', status: 'Active', icon: Activity },
  { label: 'Memory', value: '24 entries', status: 'Healthy', icon: Database },
  { label: 'Weather Skill', value: 'Sunny · 22°C', status: 'Idle', icon: CloudRain },
  { label: 'Event Skill', value: '20 seats left', status: 'Ready', icon: CalendarDays },
  { label: 'Food Skill', value: '12 tables waiting', status: 'Monitoring', icon: ForkKnife },
  { label: 'Route Skill', value: '35 min transit', status: 'Ready', icon: MapPin },
  { label: 'Critic Agent', value: 'OK', status: 'Nominal', icon: ShieldCheck },
  { label: 'Monitor', value: 'Healthy', status: 'Stable', icon: Eye },
];

const simulatedState = [
  { label: 'Orchestrator', value: 'Steering adaptively', status: 'Active', icon: Activity },
  { label: 'Memory', value: '25 entries', status: 'Updated', icon: Database },
  { label: 'Weather Skill', value: 'Light rain · 18°C', status: 'Alert', icon: CloudRain },
  { label: 'Event Skill', value: '3 seats left', status: 'Critical', icon: CalendarDays },
  { label: 'Food Skill', value: '5 tables waiting', status: 'Busy', icon: ForkKnife },
  { label: 'Route Skill', value: '48 min transit', status: 'Adjusted', icon: MapPin },
  { label: 'Critic Agent', value: 'Re-evaluating plan', status: 'Active', icon: ShieldCheck },
  { label: 'Monitor', value: 'Attention needed', status: 'Watching', icon: Eye },
];

const statusColors: Record<string, string> = {
  Active: 'bg-emerald-500/10 text-emerald-300',
  Healthy: 'bg-emerald-500/10 text-emerald-300',
  Idle: 'bg-slate-500/10 text-slate-300',
  Ready: 'bg-sky-500/10 text-sky-300',
  Monitoring: 'bg-cyan-500/10 text-cyan-300',
  Stable: 'bg-emerald-500/10 text-emerald-300',
  Alert: 'bg-amber-500/10 text-amber-300',
  Busy: 'bg-orange-500/10 text-orange-300',
  Adjusted: 'bg-violet-500/10 text-violet-300',
  Updated: 'bg-emerald-500/10 text-emerald-300',
  Critical: 'bg-red-500/10 text-red-300',
  'Filling fast': 'bg-orange-500/10 text-orange-300',
  'Re-evaluating plan': 'bg-sky-500/10 text-sky-300',
  'Attention needed': 'bg-rose-500/10 text-rose-300',
};

export function TracePanel() {
  const [rows, setRows] = useState(initialState);
  const [reminders, setReminders] = useState<string[]>(['Waiting for live changes from the local agent network.']);
  const [simulated, setSimulated] = useState(false);

  const handleSimulate = () => {
    setRows(simulatedState);
    setReminders([
      '活动名额从 20 变为 3，系统已触发优先抢占策略。',
      '天气由晴转为小雨，推荐切换室内活动路线。',
      '餐厅排队由 12 桌降至 5 桌，路线预计从 35 分钟延长到 48 分钟。',
    ]);
    setSimulated(true);
  };

  return (
    <aside className="hidden lg:flex flex-col min-w-[280px] w-[320px] border-l border-pc-border bg-[var(--pc-bg-surface)]/95 backdrop-blur-xl p-4 gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-pc-text-muted">Trace Panel</p>
          <h2 className="mt-2 text-lg font-semibold text-pc-text">本地生活多 Agent 追踪</h2>
          <p className="mt-1 text-sm text-pc-text-muted">实时展示协同组件与策略状态。</p>
        </div>
        <Sparkles className="h-7 w-7 text-pc-accent-light" />
      </div>

      <div className="space-y-3">
        {rows.map((row) => {
          const Icon = row.icon;
          const badgeClass = statusColors[row.status] ?? 'bg-slate-500/10 text-slate-300';
          return (
            <div key={row.label} className="rounded-3xl border border-pc-border bg-pc-elevated/80 p-3 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-2xl bg-pc-bg-base text-pc-accent-light shadow-inner">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="text-sm font-medium text-pc-text">{row.label}</div>
                    <div className="text-xs text-pc-text-muted">{row.value}</div>
                  </div>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${badgeClass}`}>{row.status}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-3xl border border-pc-border bg-pc-elevated/90 p-4 shadow-lg">
        <div className="text-xs uppercase tracking-[0.25em] text-pc-text-faint">Live Alert</div>
        <div className="mt-3 space-y-2">
          {reminders.map((item, index) => (
            <p key={index} className="text-sm text-pc-text">{item}</p>
          ))}
        </div>
      </div>

      <button
        onClick={handleSimulate}
        className="mt-auto inline-flex items-center justify-center rounded-2xl border border-pc-border bg-pc-accent text-sm font-semibold text-white px-4 py-3 shadow-lg shadow-pc-accent/20 hover:bg-[color:var(--pc-accent-light)] transition-colors"
      >
        Simulate Live Changes
      </button>
      {simulated && (
        <div className="rounded-3xl border border-amber-400/20 bg-amber-500/5 p-3 text-sm text-amber-100">
          已模拟：天气趋势、活动名额、餐厅排队已更新。
        </div>
      )}
    </aside>
  );
}
