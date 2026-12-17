import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../context/ToastContext';
import { exportTimetableToExcel, exportTimetableToPDF } from '../utils/exportTimetable';

const SESSION_BADGE = {
  Theory: 'bg-indigo-50/90 border-indigo-200 text-indigo-900',
  Lab: 'bg-violet-50/90 border-violet-200 text-violet-900',
  Practical: 'bg-blue-50/90 border-blue-200 text-blue-900',
};

export default function TimetablePage({
  timetables,
  selectedTimetableId,
  onSelectTimetableId,
  onRefreshAll,
  onOpenGenerate,
  onNavigateConflicts,
}) {
  const { addToast } = useToast();
  const [viewMode, setViewMode] = useState('group'); // group | faculty | classroom | all
  const [entityFilter, setEntityFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [faculties, setFaculties] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [groups, setGroups] = useState([]);

  const [editingSession, setEditingSession] = useState(null);
  const [editForm, setEditForm] = useState({ day: '', timeSlot: '', classroomId: '', facultyId: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteVersionTarget, setDeleteVersionTarget] = useState(null);
  const [approving, setApproving] = useState(false);

  useEffect(() => {
    Promise.all([api.getFaculty(), api.getClassrooms(), api.getGroups()])
      .then(([f, c, g]) => {
        setFaculties(f);
        setClassrooms(c);
        setGroups(g);
      })
      .catch(() => {});
  }, []);

  const currentTimetable = useMemo(() => {
    if (!timetables?.length) return null;
    return timetables.find((t) => t._id === selectedTimetableId) || timetables[0];
  }, [timetables, selectedTimetableId]);

  const entityOptions = useMemo(() => {
    if (!currentTimetable) return [];
    if (viewMode === 'group') {
      const seen = new Map();
      groups.forEach((g) => seen.set(g._id, g.name));
      currentTimetable.sessions.forEach((s) => seen.set(s.studentGroupId, s.studentGroupName));
      return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
    }
    if (viewMode === 'faculty') {
      const seen = new Map();
      faculties.forEach((f) => seen.set(f._id, f.name));
      currentTimetable.sessions.forEach((s) => seen.set(s.facultyId, s.facultyName));
      return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
    }
    if (viewMode === 'classroom') {
      const seen = new Map();
      classrooms.forEach((c) => seen.set(c._id, c.roomNumber));
      currentTimetable.sessions.forEach((s) => seen.set(s.classroomId, s.roomNumber));
      return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
    }
    return [];
  }, [viewMode, currentTimetable, groups, faculties, classrooms]);

  useEffect(() => {
    if (viewMode === 'all') {
      setEntityFilter('');
      return;
    }
    if (entityOptions.length > 0 && !entityOptions.some((o) => o.id === entityFilter)) {
      setEntityFilter(entityOptions[0].id);
    }
  }, [viewMode, entityOptions, entityFilter]);

  const filteredSessions = useMemo(() => {
    if (!currentTimetable) return [];
    return currentTimetable.sessions.filter((s) => {
      if (viewMode === 'group' && entityFilter && s.studentGroupId !== entityFilter) return false;
      if (viewMode === 'faculty' && entityFilter && s.facultyId !== entityFilter) return false;
      if (viewMode === 'classroom' && entityFilter && s.classroomId !== entityFilter) return false;
      if (typeFilter !== 'ALL' && s.sessionType !== typeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${s.subjectCode} ${s.subjectName} ${s.facultyName} ${s.roomNumber} ${s.studentGroupName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [currentTimetable, viewMode, entityFilter, typeFilter, searchQuery]);

  const activeEntityLabel =
    viewMode === 'all'
      ? 'All-Campus'
      : entityOptions.find((o) => o.id === entityFilter)?.name || 'Filtered';

  function openEditModal(session) {
    setEditingSession(session);
    setEditForm({
      day: session.day,
      timeSlot: session.timeSlot,
      classroomId: session.classroomId,
      facultyId: session.facultyId,
    });
  }

  async function handleSaveSessionEdit(e) {
    e.preventDefault();
    if (!currentTimetable || !editingSession) return;
    setSavingEdit(true);
    try {
      const res = await api.updateSession(currentTimetable._id, editingSession.sessionId, editForm);
      if (res.forkedFromApproved) {
        addToast(
          `Approved schedule preserved! Created new draft "${res.timetable.name}" with your edit.`,
          'info'
        );
        onSelectTimetableId(res.timetable._id);
      } else {
        addToast('Session updated and conflict audit refreshed.', 'success');
      }
      setEditingSession(null);
      await onRefreshAll();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDeleteSession() {
    if (!currentTimetable || !deleteTarget) return;
    try {
      const res = await api.deleteSession(currentTimetable._id, deleteTarget.sessionId);
      if (res.forkedFromApproved) {
        addToast(`Created new draft "${res.timetable.name}" without deleting approved baseline.`, 'info');
        onSelectTimetableId(res.timetable._id);
      } else {
        addToast('Session removed from timetable.', 'warning');
      }
      setDeleteTarget(null);
      await onRefreshAll();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleApproveTimetable() {
    if (!currentTimetable) return;
    setApproving(true);
    try {
      await api.approveTimetable(currentTimetable._id);
      addToast(`"${currentTimetable.name}" approved and published!`, 'success');
      await onRefreshAll();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setApproving(false);
    }
  }

  async function handleDeleteTimetableVersion() {
    if (!deleteVersionTarget) return;
    try {
      await api.deleteTimetable(deleteVersionTarget._id);
      addToast(`Deleted "${deleteVersionTarget.name}".`, 'warning');
      setDeleteVersionTarget(null);
      await onRefreshAll();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  if (!currentTimetable) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-soft p-12 text-center">
        <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-4">
          <Sparkles className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">No Timetables Generated Yet</h2>
        <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
          Run the AI Constraint Optimization Scheduling Engine to automatically build a conflict-free weekly
          timetable from your MongoDB academic records.
        </p>
        <button
          onClick={onOpenGenerate}
          className="mt-6 px-5 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-glow hover:opacity-95 transition inline-flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          Generate First Timetable
        </button>
      </div>
    );
  }

  const days = currentTimetable.days || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const timeSlots = currentTimetable.timeSlots || [];
  const conflictCount = currentTimetable.conflicts?.length || 0;

  return (
    <div className="space-y-5">
      {/* Top Toolbar: Version Switcher, Approval, Export */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-4 sm:p-5 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Timetable Version
              </label>
              <select
                value={currentTimetable._id}
                onChange={(e) => onSelectTimetableId(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {timetables.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name} ({t.status.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 pt-4">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                  currentTimetable.status === 'approved'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : currentTimetable.status === 'draft'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {currentTimetable.status}
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                Score: {currentTimetable.scoreBreakdown?.overallScore ?? 0}/100
              </span>
              {conflictCount > 0 ? (
                <button
                  onClick={onNavigateConflicts}
                  className="px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1 hover:bg-rose-100"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {conflictCount} Conflict(s)
                </button>
              ) : (
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  0 Conflicts
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentTimetable.status !== 'approved' && (
              <button
                onClick={handleApproveTimetable}
                disabled={approving}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                {approving ? 'Approving...' : 'Approve Timetable'}
              </button>
            )}
            <button
              onClick={() => exportTimetableToPDF(currentTimetable, filteredSessions, activeEntityLabel)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <FileText className="w-4 h-4 text-rose-600" />
              Export PDF
            </button>
            <button
              onClick={() => exportTimetableToExcel(currentTimetable, filteredSessions, activeEntityLabel)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              Export Excel
            </button>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4 text-indigo-600" />
              Print
            </button>
            <button
              onClick={() => setDeleteVersionTarget(currentTimetable)}
              className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
              title="Delete this timetable version"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* View Mode Tabs & Filters */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            {[
              { key: 'group', label: 'Student Group', icon: GraduationCap },
              { key: 'faculty', label: 'Faculty-wise', icon: Users },
              { key: 'classroom', label: 'Classroom-wise', icon: Building2 },
              { key: 'all', label: 'All Sessions', icon: Download },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  onClick={() => setViewMode(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 ${
                    viewMode === tab.key
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {viewMode !== 'all' && entityOptions.length > 0 && (
              <select
                value={entityFilter}
                onChange={(e) => setEntityFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
              >
                {entityOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
            >
              <option value="ALL">All Types</option>
              <option value="Theory">Theory</option>
              <option value="Lab">Lab</option>
              <option value="Practical">Practical</option>
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subject, faculty..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs w-48 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block mb-4">
        <h2 className="text-xl font-bold text-slate-900">
          CampusFlow — {currentTimetable.name} ({activeEntityLabel})
        </h2>
        <p className="text-xs text-slate-500">
          Academic Year {currentTimetable.academicYear} • Status: {currentTimetable.status.toUpperCase()}
        </p>
      </div>

      {/* Weekly Timetable Grid */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="w-32 px-4 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 border-r border-slate-200">
                  Time Slot
                </th>
                {days.map((day) => (
                  <th
                    key={day}
                    className="px-3 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-slate-700 border-r last:border-r-0 border-slate-200"
                  >
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {timeSlots.map((slot, slotIdx) => {
                const showLunchAfter = slot === '12:00-13:00';
                return (
                  <React.Fragment key={slot}>
                    <tr className="border-b border-slate-100 hover:bg-slate-50/30">
                      <td className="px-4 py-3 text-xs font-mono font-semibold text-slate-600 bg-slate-50/70 border-r border-slate-200 align-top">
                        {slot}
                      </td>
                      {days.map((day) => {
                        const cellSessions = filteredSessions.filter(
                          (s) => s.day === day && s.timeSlot === slot
                        );
                        return (
                          <td
                            key={`${day}-${slot}`}
                            className="p-2 border-r last:border-r-0 border-slate-100 align-top min-w-[140px]"
                          >
                            {cellSessions.length === 0 ? (
                              <div className="h-16 rounded-xl border border-dashed border-slate-200/70 flex items-center justify-center text-[11px] text-slate-300">
                                Free
                              </div>
                            ) : (
                              <div className="space-y-1.5">
                                {cellSessions.map((ses) => {
                                  const cardColor =
                                    SESSION_BADGE[ses.sessionType] || SESSION_BADGE.Theory;
                                  return (
                                    <div
                                      key={ses.sessionId}
                                      className={`group relative p-2.5 rounded-xl border transition shadow-xs hover:shadow-md ${cardColor}`}
                                    >
                                      <div className="flex items-start justify-between gap-1">
                                        <span className="font-mono text-[11px] font-bold">
                                          {ses.subjectCode}
                                        </span>
                                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/70">
                                          {ses.sessionType}
                                        </span>
                                      </div>
                                      <p className="text-xs font-semibold leading-tight mt-1 line-clamp-2">
                                        {ses.subjectName}
                                      </p>
                                      <div className="mt-1.5 text-[11px] opacity-85 space-y-0.5">
                                        <p className="truncate font-medium">{ses.facultyName}</p>
                                        <p className="flex items-center justify-between font-mono text-[10px]">
                                          <span>{ses.studentGroupName}</span>
                                          <span>{ses.roomNumber}</span>
                                        </p>
                                      </div>

                                      {/* Edit / Delete Quick Actions */}
                                      <div className="absolute top-1.5 right-1.5 hidden group-hover:flex items-center gap-1 bg-white/95 rounded-lg p-0.5 shadow border border-slate-200 no-print">
                                        <button
                                          onClick={() => openEditModal(ses)}
                                          className="p-1 text-slate-600 hover:text-indigo-600"
                                          title="Edit session"
                                        >
                                          <Edit3 className="w-3 h-3" />
                                        </button>
                                        <button
                                          onClick={() => setDeleteTarget(ses)}
                                          className="p-1 text-slate-600 hover:text-rose-600"
                                          title="Remove session"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                    {showLunchAfter && slotIdx < timeSlots.length - 1 && (
                      <tr className="bg-amber-50/50 border-b border-amber-100">
                        <td className="px-4 py-1.5 text-[11px] font-mono font-semibold text-amber-700 border-r border-amber-100">
                          13:00-14:00
                        </td>
                        <td
                          colSpan={days.length}
                          className="px-4 py-1.5 text-center text-[11px] font-bold uppercase tracking-widest text-amber-700"
                        >
                          Lunch & Campus Break
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Session Modal */}
      {editingSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Edit Scheduled Session</h3>
                <p className="text-xs text-slate-500">
                  {editingSession.subjectCode} • {editingSession.studentGroupName}
                </p>
              </div>
              <button
                onClick={() => setEditingSession(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {currentTimetable.status === 'approved' && (
              <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                This timetable is <strong>Approved</strong>. Saving changes will create a new Draft version so
                the approved baseline is never silently overwritten.
              </div>
            )}

            <form onSubmit={handleSaveSessionEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Day</label>
                <select
                  value={editForm.day}
                  onChange={(e) => setEditForm({ ...editForm, day: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  {days.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Time Slot</label>
                <select
                  value={editForm.timeSlot}
                  onChange={(e) => setEditForm({ ...editForm, timeSlot: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  {timeSlots.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Classroom</label>
                <select
                  value={editForm.classroomId}
                  onChange={(e) => setEditForm({ ...editForm, classroomId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  {classrooms.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.roomNumber} ({r.roomType}, cap {r.capacity})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Faculty</label>
                <select
                  value={editForm.facultyId}
                  onChange={(e) => setEditForm({ ...editForm, facultyId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  {faculties.map((f) => (
                    <option key={f._id} value={f._id}>
                      {f.name} ({f.facultyId})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingSession(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl gradient-primary text-white text-xs font-semibold shadow-sm"
                >
                  {savingEdit ? 'Saving...' : 'Save & Re-Audit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Scheduled Session?"
        message={
          deleteTarget
            ? `Remove ${deleteTarget.subjectCode} (${deleteTarget.studentGroupName}) on ${deleteTarget.day} at ${deleteTarget.timeSlot}?`
            : ''
        }
        confirmText="Remove Session"
        onConfirm={handleConfirmDeleteSession}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteVersionTarget)}
        title="Delete Timetable Version?"
        message={
          deleteVersionTarget
            ? `Permanently delete "${deleteVersionTarget.name}" (${deleteVersionTarget.status})?`
            : ''
        }
        confirmText="Delete Version"
        onConfirm={handleDeleteTimetableVersion}
        onCancel={() => setDeleteVersionTarget(null)}
      />
    </div>
  );
}
