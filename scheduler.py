"""Module B: Constraint-Based Scheduling & Optimization Agent."""
from collections import defaultdict
import time
from typing import Dict, List, Optional, Set, Tuple
import uuid

from app.agents.requirement_analyzer import analyze_requirements, is_room_compatible
from app.schemas import (
    AcademicDataset,
    ClassroomInput,
    FacultyInput,
    ScheduleGenerationResponse,
    ScheduledSession,
    ScoreBreakdown,
)


class TaskUnit:
    def __init__(
        self,
        group_id: str,
        group_name: str,
        student_count: int,
        subject_id: str,
        subject_code: str,
        subject_name: str,
        session_type: str,
        faculty_id: str,
        faculty_name: str,
        unit_index: int,
        total_hours: int,
    ):
        self.group_id = group_id
        self.group_name = group_name
        self.student_count = student_count
        self.subject_id = subject_id
        self.subject_code = subject_code
        self.subject_name = subject_name
        self.session_type = session_type
        self.faculty_id = faculty_id
        self.faculty_name = faculty_name
        self.unit_index = unit_index
        self.total_hours = total_hours


def _is_faculty_available(faculty: FacultyInput, day: str, slot: str) -> bool:
    return slot in faculty.availability.get(day, [])


def _is_room_available(room: ClassroomInput, day: str, slot: str) -> bool:
    if not room.availability:
        return True
    return slot in room.availability.get(day, [])


def _compute_score_breakdown(
    sessions: List[ScheduledSession],
    total_required: int,
    dataset: AcademicDataset,
    faculty_map: Dict[str, FacultyInput],
) -> ScoreBreakdown:
    if total_required == 0:
        return ScoreBreakdown(
            overallScore=100.0,
            hardConstraintSatisfaction=100.0,
            compactnessScore=100.0,
            workloadBalanceScore=100.0,
            subjectDistributionScore=100.0,
            facultyPreferenceScore=100.0,
            consecutiveLimitScore=100.0,
        )

    hard_sat = round((len(sessions) / total_required) * 100.0, 2)
    slot_idx = {s: idx for idx, s in enumerate(dataset.timeSlots)}

    # 1. Compactness: minimize idle gaps per group per day
    group_day_indices: Dict[Tuple[str, str], List[int]] = defaultdict(list)
    for ses in sessions:
        if ses.timeSlot in slot_idx:
            group_day_indices[(ses.studentGroupId, ses.day)].append(slot_idx[ses.timeSlot])

    total_gaps = 0
    total_day_entries = 0
    for _, indices in group_day_indices.items():
        if len(indices) >= 2:
            s_idx = sorted(indices)
            span = s_idx[-1] - s_idx[0] + 1
            gaps = span - len(s_idx)
            total_gaps += max(0, gaps)
        total_day_entries += 1

    compactness = max(0.0, 100.0 - (total_gaps * 8.0)) if total_day_entries else 100.0

    # 2. Workload balance across Mon-Fri for groups and faculty
    group_daily_counts: Dict[str, Dict[str, int]] = defaultdict(lambda: {d: 0 for d in dataset.days})
    fac_daily_counts: Dict[str, Dict[str, int]] = defaultdict(lambda: {d: 0 for d in dataset.days})
    for ses in sessions:
        group_daily_counts[ses.studentGroupId][ses.day] += 1
        fac_daily_counts[ses.facultyId][ses.day] += 1

    imbalance_penalties = 0.0
    for _, day_map in group_daily_counts.items():
        counts = list(day_map.values())
        if counts:
            spread = max(counts) - min(counts)
            if spread > 2:
                imbalance_penalties += (spread - 2) * 5.0
    for _, day_map in fac_daily_counts.items():
        counts = list(day_map.values())
        if counts:
            spread = max(counts) - min(counts)
            if spread > 2:
                imbalance_penalties += (spread - 2) * 3.0
    workload_balance = max(0.0, 100.0 - imbalance_penalties)

    # 3. Subject distribution: spread theory subjects across days; keep 2h lab pairs adjacent
    subj_days: Dict[Tuple[str, str], List[Tuple[str, int]]] = defaultdict(list)
    subj_types: Dict[Tuple[str, str], str] = {}
    for ses in sessions:
        subj_days[(ses.studentGroupId, ses.subjectId)].append((ses.day, slot_idx.get(ses.timeSlot, 0)))
        subj_types[(ses.studentGroupId, ses.subjectId)] = ses.sessionType

    dist_penalties = 0.0
    for key, occurrences in subj_days.items():
        stype = subj_types[key]
        if stype in ("Lab", "Practical") and len(occurrences) == 2:
            # Prefer same day adjacent slots
            if occurrences[0][0] == occurrences[1][0] and abs(occurrences[0][1] - occurrences[1][1]) == 1:
                continue
            dist_penalties += 6.0
        else:
            # Theory: prefer distinct days
            unique_days = len({d for d, _ in occurrences})
            duplicates = len(occurrences) - unique_days
            dist_penalties += duplicates * 9.0
    subject_dist = max(0.0, 100.0 - dist_penalties)

    # 4. Faculty preferred slots
    pref_applicable = 0
    pref_matched = 0
    for ses in sessions:
        fac = faculty_map.get(ses.facultyId)
        if fac and any(fac.preferredSlots.values()):
            pref_applicable += 1
            if ses.timeSlot in fac.preferredSlots.get(ses.day, []):
                pref_matched += 1
    fac_pref = 100.0 if pref_applicable == 0 else round((pref_matched / pref_applicable) * 100.0, 2)

    # 5. Consecutive limit (>2 consecutive hours for faculty)
    fac_day_indices: Dict[Tuple[str, str], List[int]] = defaultdict(list)
    for ses in sessions:
        if ses.timeSlot in slot_idx:
            fac_day_indices[(ses.facultyId, ses.day)].append(slot_idx[ses.timeSlot])

    consecutive_violations = 0
    for _, indices in fac_day_indices.items():
        s_idx = sorted(indices)
        streak = 1
        for i in range(1, len(s_idx)):
            if s_idx[i] == s_idx[i - 1] + 1:
                streak += 1
                if streak > 2:
                    consecutive_violations += 1
            else:
                streak = 1
    consec_score = max(0.0, 100.0 - consecutive_violations * 12.0)

    overall = (
        hard_sat * 0.45
        + compactness * 0.15
        + workload_balance * 0.15
        + subject_dist * 0.10
        + fac_pref * 0.05
        + consec_score * 0.10
    )

    return ScoreBreakdown(
        overallScore=round(overall, 2),
        hardConstraintSatisfaction=round(hard_sat, 2),
        compactnessScore=round(compactness, 2),
        workloadBalanceScore=round(workload_balance, 2),
        subjectDistributionScore=round(subject_dist, 2),
        facultyPreferenceScore=round(fac_pref, 2),
        consecutiveLimitScore=round(consec_score, 2),
    )


def generate_timetable(
    dataset: AcademicDataset,
    max_iterations: int = 300,
    prefer_spread_across_week: bool = True,
) -> ScheduleGenerationResponse:
    analysis = analyze_requirements(dataset)
    faculty_map = {f.id: f for f in dataset.faculties}
    room_map = {r.id: r for r in dataset.classrooms}

    # Expand requirements into task units
    tasks: List[TaskUnit] = []
    for req in analysis.structuredRequirements:
        for idx in range(req.weeklyHours):
            tasks.append(
                TaskUnit(
                    group_id=req.studentGroupId,
                    group_name=req.studentGroupName,
                    student_count=req.studentCount,
                    subject_id=req.subjectId,
                    subject_code=req.subjectCode,
                    subject_name=req.subjectName,
                    session_type=req.sessionType,
                    faculty_id=req.facultyId,
                    faculty_name=req.facultyName,
                    unit_index=idx,
                    total_hours=req.weeklyHours,
                )
            )

    if not tasks:
        empty_score = _compute_score_breakdown([], 0, dataset, faculty_map)
        return ScheduleGenerationResponse(
            status="FAILED",
            sessions=[],
            unscheduledRequirements=[],
            scoreBreakdown=empty_score,
            facultyWorkload=[],
            roomUtilization=[],
            summary="No schedulable requirements found. Check academic dataset configuration.",
        )

    # Precompute domain candidates per task: list of (day, slot, room_id)
    def build_domain(task: TaskUnit) -> List[Tuple[str, str, str]]:
        fac = faculty_map[task.faculty_id]
        strict_rooms = [
            r for r in dataset.classrooms
            if r.capacity >= task.student_count and is_room_compatible(task.session_type, r.roomType)
        ]
        candidate_rooms = strict_rooms if strict_rooms else [
            r for r in dataset.classrooms if r.capacity >= task.student_count
        ]

        candidates: List[Tuple[str, str, str]] = []
        for day in dataset.days:
            for slot in dataset.timeSlots:
                if not _is_faculty_available(fac, day, slot):
                    continue
                for room in candidate_rooms:
                    if _is_room_available(room, day, slot):
                        candidates.append((day, slot, room.id))
        return candidates

    domains: List[List[Tuple[str, str, str]]] = [build_domain(t) for t in tasks]

    # Order tasks by MRV (smallest domain first, labs prioritized on ties)
    order = sorted(
        range(len(tasks)),
        key=lambda i: (len(domains[i]), 0 if tasks[i].session_type in ("Lab", "Practical") else 1, tasks[i].group_id),
    )

    faculty_busy: Set[Tuple[str, str, str]] = set()
    room_busy: Set[Tuple[str, str, str]] = set()
    group_busy: Set[Tuple[str, str, str]] = set()
    faculty_hours: Dict[str, int] = defaultdict(int)
    group_day_subj: Dict[Tuple[str, str, str], int] = defaultdict(int)
    group_day_load: Dict[Tuple[str, str], int] = defaultdict(int)
    assignment: Dict[int, Tuple[str, str, str]] = {}

    def can_place(task_idx: int, day: str, slot: str, room_id: str) -> bool:
        t = tasks[task_idx]
        if (t.faculty_id, day, slot) in faculty_busy:
            return False
        if (room_id, day, slot) in room_busy:
            return False
        if (t.group_id, day, slot) in group_busy:
            return False
        fac = faculty_map[t.faculty_id]
        if faculty_hours[t.faculty_id] >= fac.maxWeeklyWorkload:
            return False
        return True

    def place(task_idx: int, day: str, slot: str, room_id: str) -> None:
        t = tasks[task_idx]
        assignment[task_idx] = (day, slot, room_id)
        faculty_busy.add((t.faculty_id, day, slot))
        room_busy.add((room_id, day, slot))
        group_busy.add((t.group_id, day, slot))
        faculty_hours[t.faculty_id] += 1
        group_day_subj[(t.group_id, t.subject_id, day)] += 1
        group_day_load[(t.group_id, day)] += 1

    def unplace(task_idx: int) -> None:
        t = tasks[task_idx]
        day, slot, room_id = assignment.pop(task_idx)
        faculty_busy.remove((t.faculty_id, day, slot))
        room_busy.remove((room_id, day, slot))
        group_busy.remove((t.group_id, day, slot))
        faculty_hours[t.faculty_id] -= 1
        group_day_subj[(t.group_id, t.subject_id, day)] -= 1
        group_day_load[(t.group_id, day)] -= 1

    slot_index_map = {s: i for i, s in enumerate(dataset.timeSlots)}

    def candidate_heuristic(task_idx: int, cand: Tuple[str, str, str]) -> Tuple[int, int, int, int]:
        day, slot, _ = cand
        t = tasks[task_idx]
        fac = faculty_map[t.faculty_id]
        # Prefer spreading theory subjects across days
        same_subj_day_penalty = group_day_subj[(t.group_id, t.subject_id, day)]
        if t.session_type in ("Lab", "Practical") and same_subj_day_penalty == 1:
            # Encourage pairing 2-hr labs on same day
            same_subj_day_penalty = -1
        elif not prefer_spread_across_week:
            same_subj_day_penalty = 0
        # Balance daily load
        day_load = group_day_load[(t.group_id, day)]
        # Prefer faculty preferred slots
        pref_bonus = 0 if slot in fac.preferredSlots.get(day, []) else 1
        # Prefer earlier compact slots
        s_idx = slot_index_map.get(slot, 0)
        return (same_subj_day_penalty, day_load, pref_bonus, s_idx)

    start_time = time.monotonic()
    steps = 0
    max_steps = 40000
    best_partial: Dict[int, Tuple[str, str, str]] = {}

    def backtrack(pos: int) -> bool:
        nonlocal steps, best_partial
        if len(assignment) > len(best_partial):
            best_partial = dict(assignment)
        if pos == len(order):
            return True
        steps += 1
        if steps > max_steps or (time.monotonic() - start_time) > 2.5:
            return False

        task_idx = order[pos]
        valid = [c for c in domains[task_idx] if can_place(task_idx, *c)]
        valid.sort(key=lambda c: candidate_heuristic(task_idx, c))

        for day, slot, room_id in valid:
            place(task_idx, day, slot, room_id)
            if backtrack(pos + 1):
                return True
            unplace(task_idx)
        return False

    solved_all = backtrack(0)
    if not solved_all:
        # Restore best partial and greedily attempt any remaining unplaced tasks
        faculty_busy.clear()
        room_busy.clear()
        group_busy.clear()
        faculty_hours.clear()
        group_day_subj.clear()
        group_day_load.clear()
        assignment.clear()
        for tidx, val in best_partial.items():
            if can_place(tidx, *val):
                place(tidx, *val)
        for tidx in order:
            if tidx in assignment:
                continue
            valid = [c for c in domains[tidx] if can_place(tidx, *c)]
            if valid:
                valid.sort(key=lambda c: candidate_heuristic(tidx, c))
                place(tidx, *valid[0])

    def build_sessions(assign_map: Dict[int, Tuple[str, str, str]]) -> List[ScheduledSession]:
        result: List[ScheduledSession] = []
        for tidx, (day, slot, room_id) in assign_map.items():
            t = tasks[tidx]
            room = room_map[room_id]
            result.append(
                ScheduledSession(
                    sessionId=f"ses-{uuid.uuid4().hex[:10]}",
                    day=day,
                    timeSlot=slot,
                    studentGroupId=t.group_id,
                    studentGroupName=t.group_name,
                    subjectId=t.subject_id,
                    subjectCode=t.subject_code,
                    subjectName=t.subject_name,
                    sessionType=t.session_type,  # type: ignore
                    facultyId=t.faculty_id,
                    facultyName=t.faculty_name,
                    classroomId=room.id,
                    roomNumber=room.roomNumber,
                )
            )
        day_rank = {d: i for i, d in enumerate(dataset.days)}
        slot_rank = {s: i for i, s in enumerate(dataset.timeSlots)}
        result.sort(key=lambda s: (day_rank.get(s.day, 99), slot_rank.get(s.timeSlot, 99), s.studentGroupName))
        return result

    # Stage 2: Local search optimization over valid moves to improve soft score
    best_sessions = build_sessions(assignment)
    best_score = _compute_score_breakdown(best_sessions, len(tasks), dataset, faculty_map)

    placed_indices = list(assignment.keys())
    iterations = 0
    for tidx in placed_indices:
        if iterations >= max_iterations:
            break
        current = assignment[tidx]
        t = tasks[tidx]
        # Try alternative candidate slots that improve soft score
        valid_alts = []
        # Temporarily remove current placement
        unplace(tidx)
        for cand in domains[tidx]:
            if cand != current and can_place(tidx, *cand):
                valid_alts.append(cand)
        # Re-place current if needed
        best_cand = current
        place(tidx, *current)

        # Sample top 8 heuristic candidates to keep optimization fast
        valid_alts.sort(key=lambda c: candidate_heuristic(tidx, c))
        for cand in valid_alts[:8]:
            iterations += 1
            unplace(tidx)
            place(tidx, *cand)
            trial_sessions = build_sessions(assignment)
            trial_score = _compute_score_breakdown(trial_sessions, len(tasks), dataset, faculty_map)
            if trial_score.overallScore > best_score.overallScore:
                best_score = trial_score
                best_sessions = trial_sessions
                best_cand = cand
            else:
                unplace(tidx)
                place(tidx, *best_cand)
            if iterations >= max_iterations:
                break

    unscheduled = []
    for tidx in order:
        if tidx not in assignment:
            t = tasks[tidx]
            unscheduled.append(
                {
                    "studentGroupId": t.group_id,
                    "studentGroupName": t.group_name,
                    "subjectId": t.subject_id,
                    "subjectCode": t.subject_code,
                    "subjectName": t.subject_name,
                    "facultyName": t.faculty_name,
                    "reason": "No conflict-free time slot/classroom available within faculty availability & workload limits.",
                }
            )

    # Analytics summaries
    fac_hours_actual: Dict[str, int] = defaultdict(int)
    room_hours_actual: Dict[str, int] = defaultdict(int)
    for ses in best_sessions:
        fac_hours_actual[ses.facultyId] += 1
        room_hours_actual[ses.classroomId] += 1

    faculty_workload = [
        {
            "facultyId": f.id,
            "name": f.name,
            "assignedHours": fac_hours_actual[f.id],
            "maxWeeklyWorkload": f.maxWeeklyWorkload,
            "utilizationPercent": round((fac_hours_actual[f.id] / max(1, f.maxWeeklyWorkload)) * 100.0, 1),
        }
        for f in dataset.faculties
    ]

    total_slots_per_room = max(1, len(dataset.days) * len(dataset.timeSlots))
    room_utilization = [
        {
            "classroomId": r.id,
            "roomNumber": r.roomNumber,
            "roomType": r.roomType,
            "capacity": r.capacity,
            "bookedHours": room_hours_actual[r.id],
            "totalAvailableSlots": total_slots_per_room,
            "utilizationPercent": round((room_hours_actual[r.id] / total_slots_per_room) * 100.0, 1),
        }
        for r in dataset.classrooms
    ]

    if not best_sessions:
        status = "FAILED"
    elif unscheduled:
        status = "PARTIAL"
    else:
        status = "COMPLETED"

    summary = (
        f"Scheduled {len(best_sessions)}/{len(tasks)} required sessions across {len(dataset.studentGroups)} groups "
        f"with overall optimization score {best_score.overallScore}/100."
    )

    return ScheduleGenerationResponse(
        status=status,
        sessions=best_sessions,
        unscheduledRequirements=unscheduled,
        scoreBreakdown=best_score,
        facultyWorkload=faculty_workload,
        roomUtilization=room_utilization,
        summary=summary,
    )
