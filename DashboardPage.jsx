import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Building2,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Download,
  GraduationCap,
  Layers,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import ActivityFeed from '../components/ActivityFeed';
import AgentMonitoringPanel from '../components/AgentMonitoringPanel';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../context/ToastContext';

export default function DashboardPage({
  overview,
  loading,
  onRefresh,
  onNavigate,
  onOpenGenerate,
  onQuickExport,
}) {
  const { addToast } = useToast();
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const kpis = overview?.kpis || {
    totalClasses: 0,
    facultyMembers: 0,
    availableClassrooms: 0,
    detectedConflicts: 0,
    academicYear: '2026-2027',
    activeStudentGroups: 0,
    totalSubjects: 0,
  };

  async function handleAnalyzeRequirements() {
    setAnalyzing(true);
    try {
      const res = await api.analyzeRequirements();
      setAnalysisResult(res);
      addToast(`Requirement Analysis: ${res.status} (${res.readinessScore}/100)`, res.status === 'BLOCKED' ? 'error' : 'success');
      onRefresh();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleResetDemo() {
    setResetting(true);
    try {
      await api.resetSeed();
      addToast('Demo academic dataset (MCA-A & MCA-B) reset successfully.', 'success');
      setAnalysisResult(null);
      setResetConfirmOpen(false);
      onRefresh();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setResetting(false);
    }
  }

  const kpiCards = [
    {
      label: 'Total Classes',
      value: kpis.totalClasses,
      sub: overview?.activeTimetable ? `${overview.activeTimetable.status.toUpperCase()} schedule` : 'No schedule generated',
      icon: Layers,
      accent: 'from-indigo-500 to-indigo-600',
      bg: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Faculty Members',
      value: kpis.facultyMembers,
      sub: `${kpis.totalSubjects} allocated subjects`,
      icon: Users,
      accent: 'from-blue-500 to-blue-600',
      bg: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Available Classrooms',
      value: kpis.availableClassrooms,
      sub: 'Lecture & Lab spaces',
      icon: Building2,
      accent: 'from-violet-500 to-purple-600',
      bg: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Detected Conflicts',
      value: kpis.detectedConflicts,
      sub: kpis.detectedConflicts === 0 ? 'Zero hard violations' : 'Requires resolution',
      icon: AlertTriangle,
      accent: kpis.detectedConflicts > 0 ? 'from-rose-500 to-orange-500' : 'from-emerald-500 to-teal-600',
      bg: kpis.detectedConflicts > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Academic Year',
      value: kpis.academicYear,
      sub: 'Mon – Fri • 6 slots/day',
      icon: Calendar,
      accent: 'from-sky-500 to-cyan-600',
      bg: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Active Student Groups',
      value: kpis.activeStudentGroups,
      sub: 'Cohorts & sections',
      icon: GraduationCap,
      accent: 'from-fuchsia-500 to-purple-600',
      bg: 'bg-fuchsia-50 text-fuchsia-600',
    },
  ];

  const mainActions = [
    { label: 'Generate Timetable', icon: Sparkles, onClick: onOpenGenerate, primary: true },
    { label: 'View Full Timetable', icon: CalendarDays, onClick: () => onNavigate('timetable') },
    { label: 'Manage Faculty', icon: Users, onClick: () => onNavigate('faculty') },
    { label: 'Manage Subjects', icon: BookOpen, onClick: () => onNavigate('subjects') },
    { label: 'Manage Classrooms', icon: Building2, onClick: () => onNavigate('classrooms') },
    { label: 'Manage Student Groups', icon: GraduationCap, onClick: () => onNavigate('groups') },
    { label: 'Conflict Management', icon: AlertTriangle, onClick: () => onNavigate('conflicts') },
    { label: 'Export Timetable', icon: Download, onClick: onQuickExport },
  ];

  const facultyChartData = (overview?.facultySummary || []).map((f) => ({
    name: f.name.replace(/^(Dr\.|Prof\.)\s*/i, '').split(' ')[0],
    Assigned: f.assignedHours,
    MaxLimit: f.maxWeeklyWorkload,
  }));

  const roomChartData = (overview?.classroomSummary || []).map((r) => ({
    name: r.roomNumber,
    Booked: r.bookedHours,
    Capacity: r.capacity,
  }));

  if (loading && !overview) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 bg-white rounded-2xl border border-slate-200" />
          ))}
        </div>
        <div className="h-64 bg-white rounded-2xl border border-slate-200" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-2xl gradient-primary p-6 sm:p-7 text-white shadow-glow flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-sm mb-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            Constraint-Driven Academic Scheduler
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Academic Command Dashboard
          </h2>
          <p className="text-sm text-indigo-100 mt-1 max-w-2xl">
            Manage faculty, subjects, rooms, and student cohorts—then run the multi-agent CSP engine to
            generate, audit, approve, and export conflict-free weekly timetables.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={handleAnalyzeRequirements}
            disabled={analyzing}
            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/20 text-sm font-semibold transition flex items-center gap-2"
          >
            <Play className="w-4 h-4" />
            {analyzing ? 'Analyzing...' : 'Run Requirement Audit'}
          </button>
          <button
            onClick={onOpenGenerate}
            className="px-4 py-2.5 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-sm font-bold shadow-sm transition flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            Generate Timetable
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-4 hover:border-indigo-200 transition"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500">{card.label}</span>
                <div className={`p-2 rounded-xl ${card.bg}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-slate-900 tracking-tight">{card.value}</p>
              <p className="text-[11px] text-slate-500 mt-1 truncate">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Main Actions Strip */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <h3 className="text-sm font-bold text-slate-900">Quick Operations</h3>
          <button
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reset Demo Dataset
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {mainActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.label}
                onClick={act.onClick}
                className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl text-center text-xs font-semibold transition border ${
                  act.primary
                    ? 'gradient-primary text-white border-transparent shadow-sm hover:opacity-95'
                    : 'bg-slate-50/70 text-slate-700 border-slate-200/80 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="leading-tight">{act.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Requirement Analysis Result Banner (when triggered) */}
      {analysisResult && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2
                className={`w-5 h-5 ${
                  analysisResult.status === 'READY'
                    ? 'text-emerald-600'
                    : analysisResult.status === 'WARNING'
                    ? 'text-amber-600'
                    : 'text-rose-600'
                }`}
              />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Requirement Analysis Result — {analysisResult.status} ({analysisResult.readinessScore}/100)
                </h3>
                <p className="text-xs text-slate-500">{analysisResult.summary}</p>
              </div>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
              {analysisResult.totalRequiredSessions} sessions / {analysisResult.totalAvailableRoomSlots} room-slots
            </span>
          </div>
          {analysisResult.issues?.length > 0 && (
            <div className="space-y-1.5 mt-3">
              {analysisResult.issues.map((issue, idx) => (
                <div
                  key={idx}
                  className={`text-xs px-3 py-2 rounded-lg border ${
                    issue.severity === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  <span className="font-bold uppercase mr-1.5">[{issue.severity}]</span>
                  {issue.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Active Timetable Score + Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quality Score Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-violet-50 text-violet-600">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Schedule Optimization</h3>
                  <p className="text-xs text-slate-500">
                    {overview?.activeTimetable?.name || 'No active timetable yet'}
                  </p>
                </div>
              </div>
              {overview?.activeTimetable && (
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                    overview.activeTimetable.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {overview.activeTimetable.status}
                </span>
              )}
            </div>

            {overview?.activeTimetable?.scoreBreakdown ? (
              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-900">Overall Quality Score</span>
                  <span className="text-2xl font-extrabold text-indigo-700">
                    {overview.activeTimetable.scoreBreakdown.overallScore}
                    <span className="text-xs font-semibold text-indigo-400">/100</span>
                  </span>
                </div>

                {[
                  ['Hard Constraints', overview.activeTimetable.scoreBreakdown.hardConstraintSatisfaction],
                  ['Compactness (Low Gaps)', overview.activeTimetable.scoreBreakdown.compactnessScore],
                  ['Daily Load Balance', overview.activeTimetable.scoreBreakdown.workloadBalanceScore],
                  ['Subject Distribution', overview.activeTimetable.scoreBreakdown.subjectDistributionScore],
                  ['Consecutive Limits', overview.activeTimetable.scoreBreakdown.consecutiveLimitScore],
                ].map(([label, val]) => (
                  <div key={label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-600">{label}</span>
                      <span className="font-bold text-slate-900">{val}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full gradient-primary transition-all duration-500"
                        style={{ width: `${Math.min(100, val || 0)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center">
                <p className="text-sm text-slate-500 mb-4">
                  Generate your first timetable to inspect hard & soft constraint optimization metrics.
                </p>
                <button
                  onClick={onOpenGenerate}
                  className="px-4 py-2 rounded-xl gradient-primary text-white text-xs font-semibold shadow-sm"
                >
                  Generate Now
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Faculty Workload Chart */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-5 sm:p-6">
          <h3 className="text-base font-bold text-slate-900">Faculty Weekly Workload</h3>
          <p className="text-xs text-slate-500 mb-4">Assigned teaching hours vs configured weekly limit</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={facultyChartData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 8px 20px rgba(15,23,42,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Assigned" fill="#6366f1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="MaxLimit" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Classroom Utilization Chart */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-5 sm:p-6">
          <h3 className="text-base font-bold text-slate-900">Classroom Allocation & Capacity</h3>
          <p className="text-xs text-slate-500 mb-4">Booked weekly hours alongside room seating capacity</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roomChartData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 8px 20px rgba(15,23,42,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Booked" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Capacity" fill="#93c5fd" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* AI Agent Monitoring Panel */}
      <AgentMonitoringPanel agents={overview?.agents || []} />

      {/* Recent System Activity */}
      <ActivityFeed activities={overview?.activities || []} />

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset Sample Academic Dataset?"
        message="This will clear existing faculty, subjects, classrooms, student groups, timetables, and logs, and reload the fresh MCA-A & MCA-B demonstration dataset."
        confirmText="Reset Dataset"
        loading={resetting}
        onConfirm={handleResetDemo}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
}
