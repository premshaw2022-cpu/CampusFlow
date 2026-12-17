import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Play,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { api } from '../api/client';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../context/ToastContext';

const SEVERITY_STYLE = {
  critical: 'bg-rose-50 border-rose-200 text-rose-800',
  high: 'bg-amber-50 border-amber-200 text-amber-800',
  medium: 'bg-blue-50 border-blue-200 text-blue-800',
};

export default function ConflictsPage({
  timetables,
  selectedTimetableId,
  onSelectTimetableId,
  onRefreshAll,
  onNavigateTimetable,
}) {
  const { addToast } = useToast();
  const [detecting, setDetecting] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [applying, setApplying] = useState(false);
  const [confirmApplyOpen, setConfirmApplyOpen] = useState(false);

  const currentTimetable = useMemo(() => {
    if (!timetables?.length) return null;
    return timetables.find((t) => t._id === selectedTimetableId) || timetables[0];
  }, [timetables, selectedTimetableId]);

  async function handleRunDetection() {
    if (!currentTimetable) return;
    setDetecting(true);
    try {
      const res = await api.detectConflicts(currentTimetable._id);
      addToast(res.conflictAudit.summary, res.conflictAudit.conflictCount > 0 ? 'warning' : 'success');
      await onRefreshAll();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setDetecting(false);
    }
  }

  async function handleRunResolution() {
    if (!currentTimetable) return;
    setResolving(true);
    try {
      const res = await api.resolveConflicts(currentTimetable._id);
      addToast(res.resolution.summary, 'info');
      await onRefreshAll();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setResolving(false);
    }
  }

  async function handleApplyResolution() {
    if (!currentTimetable) return;
    setApplying(true);
    try {
      const res = await api.applyResolution(currentTimetable._id);
      if (res.forkedFromApproved) {
        addToast(
          `Approved timetable preserved! Created resolved draft "${res.timetable.name}".`,
          'success'
        );
        onSelectTimetableId(res.timetable._id);
      } else {
        addToast('Resolution changes applied and re-audited.', 'success');
      }
      setConfirmApplyOpen(false);
      await onRefreshAll();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setApplying(false);
    }
  }

  if (!currentTimetable) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-soft p-12 text-center">
        <AlertTriangle className="w-10 h-10 text-slate-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">No Timetable Available to Audit</h2>
        <p className="text-sm text-slate-500 mt-1">
          Generate a timetable first, then audit and resolve any scheduling conflicts here.
        </p>
      </div>
    );
  }

  const conflicts = currentTimetable.conflicts || [];
  const proposal = currentTimetable.resolutionProposal;

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Target Timetable
            </label>
            <select
              value={currentTimetable._id}
              onChange={(e) => onSelectTimetableId(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-900"
            >
              {timetables.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name} ({t.status.toUpperCase()})
                </option>
              ))}
            </select>
          </div>
          <div className="pt-4 flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                conflicts.length === 0
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {conflicts.length} Conflict(s) Detected
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleRunDetection}
            disabled={detecting}
            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-2"
          >
            <Play className="w-4 h-4 text-indigo-600" />
            {detecting ? 'Auditing...' : 'Run Conflict Detection'}
          </button>

          <button
            onClick={handleRunResolution}
            disabled={resolving || conflicts.length === 0}
            className="px-4 py-2.5 rounded-xl gradient-primary text-white text-xs font-semibold shadow-glow hover:opacity-95 disabled:opacity-50 inline-flex items-center gap-2"
          >
            <Wrench className="w-4 h-4" />
            {resolving ? 'Computing Fixes...' : 'Generate Resolution Plan'}
          </button>
        </div>
      </div>

      {/* Zero Conflicts State */}
      {conflicts.length === 0 && (
        <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-soft p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Schedule Passed All Constraint Checks</h3>
          <p className="text-sm text-slate-500 mt-1 max-w-lg mx-auto">
            Conflict Detection Agent verified zero faculty overlaps, zero room double-bookings, valid room
            capacities, and complete weekly subject allocations.
          </p>
          <button
            onClick={onNavigateTimetable}
            className="mt-5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-800"
          >
            View Timetable Grid
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Detected Conflicts List */}
      {conflicts.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-5 sm:p-6">
          <h3 className="text-base font-bold text-slate-900 mb-4">
            Detected Scheduling Conflicts ({conflicts.length})
          </h3>
          <div className="space-y-3">
            {conflicts.map((c) => (
              <div
                key={c.conflictId}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col md:flex-row md:items-start justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                        SEVERITY_STYLE[c.severity] || SEVERITY_STYLE.high
                      }`}
                    >
                      {c.severity}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-800">{c.type}</span>
                    {c.day && c.timeSlot && (
                      <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                        {c.day} • {c.timeSlot}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-800 font-medium">{c.description}</p>
                  <p className="text-xs text-slate-600">
                    <strong className="text-slate-700">Suggested Fix:</strong> {c.suggestedCorrection}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  {(c.affectedEntities || []).map((ent, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                    >
                      {ent}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Staged Resolution Proposals */}
      {proposal && (
        <div className="bg-white rounded-2xl border border-indigo-200 shadow-soft p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Staged Conflict Resolution Proposals (Pending Admin Approval)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">{proposal.summary}</p>
              </div>
            </div>

            <button
              onClick={() => setConfirmApplyOpen(true)}
              disabled={proposal.resolvableCount === 0}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition inline-flex items-center gap-2 shrink-0 disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              Approve & Apply Changes
            </button>
          </div>

          {currentTimetable.status === 'approved' && (
            <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Safety Guard: Applying this resolution will fork a new <strong>Draft</strong> timetable revision
              rather than overwriting your published Approved schedule.
            </div>
          )}

          <div className="mt-4 space-y-3">
            {(proposal.proposals || []).map((p) => (
              <div key={p.proposalId} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-xs font-bold text-slate-800">{p.conflictType}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      p.resolvable ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {p.resolvable ? 'Resolvable' : 'Manual Intervention Needed'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mb-2">{p.conflictDescription}</p>
                {p.recommendedAlternative && (
                  <div className="p-3 rounded-lg bg-white border border-indigo-100 text-xs text-slate-800">
                    <span className="font-bold text-indigo-700 mr-1.5">Recommended Action:</span>
                    {p.recommendedAlternative.description}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmApplyOpen}
        title="Approve & Apply Conflict Resolutions?"
        message={
          currentTimetable.status === 'approved'
            ? `Apply ${proposal?.resolvableCount || 0} resolution(s) into a new Draft revision? Your currently approved timetable will remain intact.`
            : `Apply ${proposal?.resolvableCount || 0} resolution(s) to "${currentTimetable.name}" and re-run conflict verification?`
        }
        confirmText="Approve & Apply"
        variant="primary"
        loading={applying}
        onConfirm={handleApplyResolution}
        onCancel={() => setConfirmApplyOpen(false)}
      />
    </div>
  );
}
