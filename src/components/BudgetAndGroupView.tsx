import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BudgetSummary, DestinationInfo, TravelGroup } from '../types/travel';
import { api } from '../lib/api';

interface BudgetAndGroupViewProps {
  mode: 'budget' | 'group';
  onSwitchMode: (m: 'budget' | 'group') => void;
  budget: BudgetSummary | null;
  groups: TravelGroup[];
  destinations: DestinationInfo[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const PIE_COLORS = ['#0284C7', '#0D9488', '#7C3AED', '#0EA5E9', '#14B8A6', '#64748B'];

export function BudgetAndGroupView({
  mode,
  onSwitchMode,
  budget,
  groups,
  destinations,
  onRefresh,
  onToast,
}: BudgetAndGroupViewProps) {
  const [newBudgetAmount, setNewBudgetAmount] = useState('');

  // Create group state
  const [groupName, setGroupName] = useState('Weekend Friends Trip');
  const [groupDest, setGroupDest] = useState('Ooty');
  const [groupStart, setGroupStart] = useState('2026-12-26');
  const [groupEnd, setGroupEnd] = useState('2026-12-28');
  const [groupBudget, setGroupBudget] = useState(20000);
  const [splitMode, setSplitMode] = useState<'equal' | 'custom'>('equal');
  const [memberNamesRaw, setMemberNamesRaw] = useState('You, Karthik, Meera, Rohan');
  const [creatingGroup, setCreatingGroup] = useState(false);

  const handleUpdateBudget = async () => {
    const val = Number(newBudgetAmount);
    if (!Number.isFinite(val) || val < 1000 || !budget) return;
    try {
      await api.allocateBudget(val, budget.tripId);
      setNewBudgetAmount('');
      onRefresh();
      onToast(`Updated trip budget target to ₹${val.toLocaleString('en-IN')}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update budget', 'error');
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingGroup(true);
    try {
      const memberNames = memberNamesRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await api.createGroup({
        name: groupName,
        destination: groupDest,
        startDate: groupStart,
        endDate: groupEnd,
        commonBudgetInr: groupBudget,
        splitMode,
        memberNames,
      });
      onRefresh();
      onToast(`Created group "${groupName}" with ${memberNames.length} travellers.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create group', 'error');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleToggleSettled = async (groupId: string, memberId: string, settled: boolean) => {
    try {
      await api.updateGroupMember(groupId, memberId, { settled: !settled });
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update settlement status', 'error');
    }
  };

  const handleCustomShareChange = async (groupId: string, memberId: string, val: number) => {
    try {
      await api.updateGroupMember(groupId, memberId, { shareInr: val });
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update share amount', 'error');
    }
  };

  const progressPct = budget
    ? Math.min(
        100,
        Math.round(
          ((budget.confirmedExpensesInr + budget.pendingPaymentsInr) / Math.max(budget.totalAllocatedInr, 1)) * 100
        )
      )
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {mode === 'budget' ? 'Real-Time Budget Dashboard' : 'Group Travel & Expense Splitting'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {mode === 'budget'
              ? 'Live INR (₹) expense telemetry, category breakdown, overspend alerts, and AI savings advice.'
              : 'Coordinate shared preferences, common budgets, equal or custom splits, and group itineraries.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => onSwitchMode('budget')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              mode === 'budget'
                ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Budget Dashboard
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('group')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              mode === 'group'
                ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Group Travel ({groups.length})
          </button>
        </div>
      </div>

      {mode === 'budget' && budget && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Allocated', value: budget.totalAllocatedInr, accent: 'text-slate-900 dark:text-white' },
              { label: 'Estimated Spend', value: budget.estimatedExpensesInr, accent: 'text-sky-700 dark:text-sky-300' },
              { label: 'Confirmed Spend', value: budget.confirmedExpensesInr, accent: 'text-teal-700 dark:text-teal-300' },
              { label: 'Pending Payments', value: budget.pendingPaymentsInr, accent: 'text-amber-700 dark:text-amber-300' },
              { label: 'Refunded', value: budget.refundAmountsInr, accent: 'text-violet-700 dark:text-violet-300' },
              {
                label: 'Remaining Budget',
                value: budget.remainingBudgetInr,
                accent:
                  budget.remainingBudgetInr < 0
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-300',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className={`text-lg sm:text-xl font-extrabold font-mono tabular-nums mt-1 ${kpi.accent}`}>
                  ₹{kpi.value.toLocaleString('en-IN')}
                </p>
              </div>
            ))}
          </div>

          {/* Progress Bar + Adjust Budget + Overspend Alert */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>{budget.tripTitle} — Utilization</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Confirmed + Pending spend uses <span className="font-mono font-semibold">{progressPct}%</span> of allocated budget.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1000}
                  step={500}
                  placeholder="New limit ₹"
                  value={newBudgetAmount}
                  onChange={(e) => setNewBudgetAmount(e.target.value)}
                  className="w-36 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => void handleUpdateBudget()}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
                >
                  Update Limit
                </button>
              </div>
            </div>

            <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  budget.overspendingAlert ? 'bg-rose-600' : 'bg-gradient-to-r from-sky-600 to-teal-500'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {budget.overspendingAlert && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Overspending Alert: Combined confirmed &amp; estimated costs exceed your ₹
                  {budget.totalAllocatedInr.toLocaleString('en-IN')} cap by ₹
                  {budget.overspendAmountInr.toLocaleString('en-IN')}.
                </span>
              </div>
            )}
          </div>

          {/* Interactive Pie Chart & Daily Timeline */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Category-Wise Spending</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={budget.categoryBreakdown.filter((c) => c.amountInr > 0)}
                      dataKey="amountInr"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {budget.categoryBreakdown
                        .filter((c) => c.amountInr > 0)
                        .map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                    </Pie>
                    <Tooltip formatter={(v) => `₹${Number(v ?? 0).toLocaleString('en-IN')}`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {budget.categoryBreakdown.map((c, idx) => (
                  <div key={c.category} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="truncate">{c.category}</span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      ₹{c.amountInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Daily Expense Timeline</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={budget.dailyTimeline}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v) => `₹${Number(v ?? 0).toLocaleString('en-IN')}`} />
                    <Bar dataKey="amountInr" fill="#0284C7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Cost-Saving Suggestions</span>
                </p>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {budget.aiSavingsSuggestions.map((tip, i) => (
                    <li key={i}>· {tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === 'group' && (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Create Group Form */}
          <form
            onSubmit={(e) => void handleCreateGroup(e)}
            className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>Create Travel Group</span>
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Group Name</label>
              <input
                type="text"
                required
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Destination</label>
                <select
                  value={groupDest}
                  onChange={(e) => setGroupDest(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {destinations.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Common Budget (₹)</label>
                <input
                  type="number"
                  min={2000}
                  value={groupBudget}
                  onChange={(e) => setGroupBudget(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Start Date</label>
                <input
                  type="date"
                  value={groupStart}
                  onChange={(e) => setGroupStart(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">End Date</label>
                <input
                  type="date"
                  value={groupEnd}
                  onChange={(e) => setGroupEnd(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Split Method</label>
              <select
                value={splitMode}
                onChange={(e) => setSplitMode(e.target.value as 'equal' | 'custom')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="equal">Equal Split</option>
                <option value="custom">Custom Split</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Invite Travellers (comma separated)
              </label>
              <input
                type="text"
                required
                value={memberNamesRaw}
                onChange={(e) => setMemberNamesRaw(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <button
              type="submit"
              disabled={creatingGroup}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{creatingGroup ? 'Creating Group...' : 'Create Group & Split'}</span>
            </button>
          </form>

          {/* Group List */}
          <div className="lg:col-span-8 space-y-4">
            {groups.map((grp) => (
              <div
                key={grp.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      {grp.destination} · {grp.startDate} to {grp.endDate} · {grp.splitMode.toUpperCase()} SPLIT
                    </p>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{grp.name}</h3>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Common Budget</p>
                    <p className="text-lg font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-300">
                      ₹{grp.commonBudgetInr.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 text-xs text-slate-700 dark:text-slate-200">
                  {grp.groupRecommendation}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 pr-3">Traveller</th>
                        <th className="py-2 pr-3">Preferences</th>
                        <th className="py-2 pr-3 text-right">Share (₹)</th>
                        <th className="py-2 pr-3 text-right">Paid (₹)</th>
                        <th className="py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {grp.members.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">
                            {m.name}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{m.preferenceNote}</td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                            {grp.splitMode === 'custom' ? (
                              <input
                                type="number"
                                defaultValue={m.shareInr}
                                onBlur={(e) => void handleCustomShareChange(grp.id, m.id, Number(e.target.value))}
                                className="w-20 text-right px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                              />
                            ) : (
                              `₹${m.shareInr.toLocaleString('en-IN')}`
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                            ₹{m.contributionInr.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => void handleToggleSettled(grp.id, m.id, m.settled)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                                m.settled
                                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30'
                                  : 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{m.settled ? 'Settled' : 'Pending'}</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
