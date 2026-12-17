import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  Edit3,
  GraduationCap,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../context/ToastContext';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const SLOTS = ['09:00-10:00', '10:00-11:00', '11:00-12:00', '12:00-13:00', '14:00-15:00', '15:00-16:00'];

function defaultAvailability() {
  const obj = {};
  DAYS.forEach((d) => {
    obj[d] = [...SLOTS];
  });
  return obj;
}

function AvailabilityMatrix({ value, onChange, label = 'Weekly Availability Slots' }) {
  const avail = value || defaultAvailability();

  const toggleSlot = (day, slot) => {
    const current = avail[day] || [];
    const next = current.includes(slot) ? current.filter((s) => s !== slot) : [...current, slot];
    onChange({ ...avail, [day]: next });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-semibold text-slate-700">{label}</label>
        <button
          type="button"
          onClick={() => onChange(defaultAvailability())}
          className="text-[11px] font-semibold text-indigo-600 hover:underline"
        >
          Select All
        </button>
      </div>
      <div className="border border-slate-200 rounded-xl overflow-x-auto bg-slate-50/50 p-2">
        <table className="w-full text-[11px]">
          <thead>
            <tr>
              <th className="text-left px-1.5 py-1 text-slate-500">Day</th>
              {SLOTS.map((s) => (
                <th key={s} className="px-1 py-1 text-center font-mono text-slate-500">
                  {s.split('-')[0]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS.map((day) => (
              <tr key={day}>
                <td className="px-1.5 py-1 font-semibold text-slate-700">{day.slice(0, 3)}</td>
                {SLOTS.map((slot) => {
                  const checked = (avail[day] || []).includes(slot);
                  return (
                    <td key={slot} className="px-1 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => toggleSlot(day, slot)}
                        className={`w-7 h-6 rounded-md font-bold transition ${
                          checked
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-white border border-slate-200 text-slate-300 hover:border-indigo-300'
                        }`}
                      >
                        {checked ? '✓' : '—'}
                      </button>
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

export default function ManagementPage({ section, onSectionChange, onDataChanged }) {
  const { addToast } = useToast();
  const [faculty, setFaculty] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formState, setFormState] = useState({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [f, s, c, g] = await Promise.all([
        api.getFaculty(),
        api.getSubjects(),
        api.getClassrooms(),
        api.getGroups(),
      ]);
      setFaculty(f);
      setSubjects(s);
      setClassrooms(c);
      setGroups(g);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function openCreateModal() {
    setEditingItem(null);
    if (section === 'faculty') {
      setFormState({
        facultyId: '',
        name: '',
        email: '',
        department: 'Computer Applications',
        subjectsText: '',
        maxWeeklyWorkload: 16,
        availability: defaultAvailability(),
      });
    } else if (section === 'subjects') {
      setFormState({
        code: '',
        name: '',
        assignedFaculty: faculty[0]?._id || '',
        weeklyHours: 3,
        type: 'Theory',
        department: 'Computer Applications',
        semester: 1,
      });
    } else if (section === 'classrooms') {
      setFormState({
        roomNumber: '',
        building: 'Main Academic Block',
        capacity: 60,
        roomType: 'Lecture',
        availability: defaultAvailability(),
      });
    } else if (section === 'groups') {
      setFormState({
        name: '',
        department: 'Computer Applications',
        semester: 1,
        studentCount: 45,
        assignedSubjects: subjects.map((s) => s._id),
      });
    }
    setModalOpen(true);
  }

  function openEditModal(item) {
    setEditingItem(item);
    if (section === 'faculty') {
      setFormState({
        facultyId: item.facultyId,
        name: item.name,
        email: item.email || '',
        department: item.department,
        subjectsText: (item.subjects || []).join(', '),
        maxWeeklyWorkload: item.maxWeeklyWorkload,
        availability: item.availability || defaultAvailability(),
      });
    } else if (section === 'subjects') {
      setFormState({
        code: item.code,
        name: item.name,
        assignedFaculty: item.assignedFaculty?._id || item.assignedFaculty || '',
        weeklyHours: item.weeklyHours,
        type: item.type,
        department: item.department || 'Computer Applications',
        semester: item.semester || 1,
      });
    } else if (section === 'classrooms') {
      setFormState({
        roomNumber: item.roomNumber,
        building: item.building || 'Main Academic Block',
        capacity: item.capacity,
        roomType: item.roomType,
        availability: item.availability || defaultAvailability(),
      });
    } else if (section === 'groups') {
      setFormState({
        name: item.name,
        department: item.department,
        semester: item.semester,
        studentCount: item.studentCount,
        assignedSubjects: (item.assignedSubjects || []).map((s) => s._id || s),
      });
    }
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (section === 'faculty') {
        const payload = {
          facultyId: formState.facultyId,
          name: formState.name,
          email: formState.email,
          department: formState.department,
          subjects: (formState.subjectsText || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          maxWeeklyWorkload: Number(formState.maxWeeklyWorkload),
          availability: formState.availability,
        };
        if (editingItem) await api.updateFaculty(editingItem._id, payload);
        else await api.createFaculty(payload);
      } else if (section === 'subjects') {
        const payload = {
          code: formState.code,
          name: formState.name,
          assignedFaculty: formState.assignedFaculty || null,
          weeklyHours: Number(formState.weeklyHours),
          type: formState.type,
          department: formState.department,
          semester: Number(formState.semester),
        };
        if (editingItem) await api.updateSubject(editingItem._id, payload);
        else await api.createSubject(payload);
      } else if (section === 'classrooms') {
        const payload = {
          roomNumber: formState.roomNumber,
          building: formState.building,
          capacity: Number(formState.capacity),
          roomType: formState.roomType,
          availability: formState.availability,
        };
        if (editingItem) await api.updateClassroom(editingItem._id, payload);
        else await api.createClassroom(payload);
      } else if (section === 'groups') {
        const payload = {
          name: formState.name,
          department: formState.department,
          semester: Number(formState.semester),
          studentCount: Number(formState.studentCount),
          assignedSubjects: formState.assignedSubjects || [],
        };
        if (editingItem) await api.updateGroup(editingItem._id, payload);
        else await api.createGroup(payload);
      }

      addToast(`${editingItem ? 'Updated' : 'Created'} record successfully.`, 'success');
      setModalOpen(false);
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      if (section === 'faculty') await api.deleteFaculty(deleteTarget._id);
      else if (section === 'subjects') await api.deleteSubject(deleteTarget._id);
      else if (section === 'classrooms') await api.deleteClassroom(deleteTarget._id);
      else if (section === 'groups') await api.deleteGroup(deleteTarget._id);

      addToast('Record deleted.', 'warning');
      setDeleteTarget(null);
      await loadAll();
      onDataChanged?.();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  const tabs = [
    { key: 'faculty', label: `Faculty (${faculty.length})`, icon: Users },
    { key: 'subjects', label: `Subjects (${subjects.length})`, icon: BookOpen },
    { key: 'classrooms', label: `Classrooms (${classrooms.length})`, icon: Building2 },
    { key: 'groups', label: `Student Groups (${groups.length})`, icon: GraduationCap },
  ];

  const q = search.trim().toLowerCase();

  return (
    <div className="space-y-5">
      {/* Header Tabs + Action */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => {
                  setSearch('');
                  onSectionChange(tab.key);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 ${
                  section === tab.key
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

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search records..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs w-52 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <button
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl gradient-primary text-white text-xs font-semibold shadow-glow hover:opacity-95 inline-flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add {section === 'faculty' ? 'Faculty' : section === 'subjects' ? 'Subject' : section === 'classrooms' ? 'Classroom' : 'Group'}
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading academic records...</div>
        ) : (
          <div className="overflow-x-auto">
            {section === 'faculty' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5">Faculty ID</th>
                    <th className="px-5 py-3.5">Name</th>
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5">Subjects</th>
                    <th className="px-5 py-3.5">Max Workload</th>
                    <th className="px-5 py-3.5">Weekly Slots</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {faculty
                    .filter((f) => `${f.facultyId} ${f.name} ${f.department}`.toLowerCase().includes(q))
                    .map((f) => {
                      const slotCount = DAYS.reduce((acc, d) => acc + (f.availability?.[d]?.length || 0), 0);
                      return (
                        <tr key={f._id} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3.5 font-mono text-xs font-bold text-indigo-700">{f.facultyId}</td>
                          <td className="px-5 py-3.5 font-semibold text-slate-900">{f.name}</td>
                          <td className="px-5 py-3.5 text-slate-600">{f.department}</td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap gap-1">
                              {(f.subjects || []).map((s) => (
                                <span
                                  key={s}
                                  className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono text-[11px] font-semibold"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-slate-700">{f.maxWeeklyWorkload} hrs/wk</td>
                          <td className="px-5 py-3.5 text-xs text-slate-500">{slotCount} available slots</td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              onClick={() => openEditModal(f)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 mr-1"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(f)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            )}

            {section === 'subjects' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5">Code</th>
                    <th className="px-5 py-3.5">Subject Name</th>
                    <th className="px-5 py-3.5">Type</th>
                    <th className="px-5 py-3.5">Weekly Hours</th>
                    <th className="px-5 py-3.5">Assigned Faculty</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {subjects
                    .filter((s) => `${s.code} ${s.name}`.toLowerCase().includes(q))
                    .map((s) => (
                      <tr key={s._id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3.5 font-mono text-xs font-bold text-indigo-700">{s.code}</td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">{s.name}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              s.type === 'Lab' || s.type === 'Practical'
                                ? 'bg-violet-50 text-violet-700'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {s.type}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-700">{s.weeklyHours} hrs/wk</td>
                        <td className="px-5 py-3.5 text-slate-700">
                          {s.assignedFaculty?.name || (
                            <span className="text-rose-600 text-xs font-semibold">Unassigned</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={() => openEditModal(s)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 mr-1"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(s)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}

            {section === 'classrooms' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5">Room Number</th>
                    <th className="px-5 py-3.5">Building</th>
                    <th className="px-5 py-3.5">Room Type</th>
                    <th className="px-5 py-3.5">Capacity</th>
                    <th className="px-5 py-3.5">Availability</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {classrooms
                    .filter((r) => `${r.roomNumber} ${r.roomType} ${r.building}`.toLowerCase().includes(q))
                    .map((r) => {
                      const slotCount = DAYS.reduce((acc, d) => acc + (r.availability?.[d]?.length || 0), 0);
                      return (
                        <tr key={r._id} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3.5 font-mono text-xs font-bold text-indigo-700">{r.roomNumber}</td>
                          <td className="px-5 py-3.5 text-slate-600">{r.building || 'Main Block'}</td>
                          <td className="px-5 py-3.5">
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                              {r.roomType}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-slate-900">{r.capacity} seats</td>
                          <td className="px-5 py-3.5 text-xs text-slate-500">{slotCount} slots/wk</td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              onClick={() => openEditModal(r)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 mr-1"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(r)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            )}

            {section === 'groups' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5">Group Name</th>
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5">Semester</th>
                    <th className="px-5 py-3.5">Students</th>
                    <th className="px-5 py-3.5">Assigned Subjects</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {groups
                    .filter((g) => `${g.name} ${g.department}`.toLowerCase().includes(q))
                    .map((g) => (
                      <tr key={g._id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3.5 font-bold text-indigo-700">{g.name}</td>
                        <td className="px-5 py-3.5 text-slate-600">{g.department}</td>
                        <td className="px-5 py-3.5 font-semibold text-slate-700">Sem {g.semester}</td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">{g.studentCount}</td>
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap gap-1">
                            {(g.assignedSubjects || []).map((s) => (
                              <span
                                key={s._id || s}
                                className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-mono text-[11px] font-semibold"
                              >
                                {s.code || s}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={() => openEditModal(g)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 mr-1"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(g)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingItem ? 'Edit' : 'Add'}{' '}
                {section === 'faculty'
                  ? 'Faculty Member'
                  : section === 'subjects'
                  ? 'Subject Allocation'
                  : section === 'classrooms'
                  ? 'Classroom'
                  : 'Student Group'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {section === 'faculty' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Faculty ID</label>
                      <input
                        required
                        value={formState.facultyId || ''}
                        onChange={(e) => setFormState({ ...formState, facultyId: e.target.value })}
                        placeholder="FAC-105"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                      <input
                        required
                        value={formState.name || ''}
                        onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                        placeholder="Dr. Arjun Mehta"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                      <input
                        required
                        value={formState.department || ''}
                        onChange={(e) => setFormState({ ...formState, department: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Max Weekly Workload (hrs)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={40}
                        required
                        value={formState.maxWeeklyWorkload ?? 16}
                        onChange={(e) => setFormState({ ...formState, maxWeeklyWorkload: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Subject Codes (comma-separated)
                    </label>
                    <input
                      value={formState.subjectsText || ''}
                      onChange={(e) => setFormState({ ...formState, subjectsText: e.target.value })}
                      placeholder="MCA101, MCA105"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <AvailabilityMatrix
                    value={formState.availability}
                    onChange={(availability) => setFormState({ ...formState, availability })}
                  />
                </>
              )}

              {section === 'subjects' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Code</label>
                      <input
                        required
                        value={formState.code || ''}
                        onChange={(e) => setFormState({ ...formState, code: e.target.value })}
                        placeholder="MCA107"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                      <select
                        value={formState.type || 'Theory'}
                        onChange={(e) => setFormState({ ...formState, type: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="Theory">Theory</option>
                        <option value="Lab">Lab</option>
                        <option value="Practical">Practical</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Name</label>
                    <input
                      required
                      value={formState.name || ''}
                      onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                      placeholder="Cloud Computing"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Faculty</label>
                      <select
                        value={formState.assignedFaculty || ''}
                        onChange={(e) => setFormState({ ...formState, assignedFaculty: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="">-- Unassigned --</option>
                        {faculty.map((f) => (
                          <option key={f._id} value={f._id}>
                            {f.name} ({f.facultyId})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Weekly Lecture Hours
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        required
                        value={formState.weeklyHours ?? 3}
                        onChange={(e) => setFormState({ ...formState, weeklyHours: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              {section === 'classrooms' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Room Number</label>
                      <input
                        required
                        value={formState.roomNumber || ''}
                        onChange={(e) => setFormState({ ...formState, roomNumber: e.target.value })}
                        placeholder="LH-302"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Building</label>
                      <input
                        value={formState.building || ''}
                        onChange={(e) => setFormState({ ...formState, building: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Room Type</label>
                      <select
                        value={formState.roomType || 'Lecture'}
                        onChange={(e) => setFormState({ ...formState, roomType: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="Lecture">Lecture</option>
                        <option value="Lab">Lab</option>
                        <option value="Hybrid">Hybrid</option>
                        <option value="Seminar">Seminar</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Capacity</label>
                      <input
                        type="number"
                        min={5}
                        max={500}
                        required
                        value={formState.capacity ?? 60}
                        onChange={(e) => setFormState({ ...formState, capacity: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                  <AvailabilityMatrix
                    label="Classroom Availability Slots"
                    value={formState.availability}
                    onChange={(availability) => setFormState({ ...formState, availability })}
                  />
                </>
              )}

              {section === 'groups' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Group Name</label>
                      <input
                        required
                        value={formState.name || ''}
                        onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                        placeholder="MCA-C"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                      <input
                        required
                        value={formState.department || ''}
                        onChange={(e) => setFormState({ ...formState, department: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        required
                        value={formState.semester ?? 1}
                        onChange={(e) => setFormState({ ...formState, semester: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Number of Students</label>
                      <input
                        type="number"
                        min={1}
                        max={300}
                        required
                        value={formState.studentCount ?? 45}
                        onChange={(e) => setFormState({ ...formState, studentCount: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Assigned Subjects ({(formState.assignedSubjects || []).length} selected)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-2.5 rounded-xl border border-slate-200 bg-slate-50/60">
                      {subjects.map((sub) => {
                        const checked = (formState.assignedSubjects || []).includes(sub._id);
                        return (
                          <label
                            key={sub._id}
                            className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                              checked
                                ? 'bg-indigo-50 border-indigo-200 text-indigo-900 font-semibold'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const cur = formState.assignedSubjects || [];
                                const next = cur.includes(sub._id)
                                  ? cur.filter((id) => id !== sub._id)
                                  : [...cur, sub._id];
                                setFormState({ ...formState, assignedSubjects: next });
                              }}
                              className="rounded text-indigo-600"
                            />
                            <span className="truncate">
                              {sub.code} — {sub.name}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl gradient-primary text-white text-xs font-semibold shadow-sm"
                >
                  {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Academic Record?"
        message="Are you sure you want to delete this record from MongoDB? Existing generated timetables may show conflicts if referenced."
        confirmText="Delete Record"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
