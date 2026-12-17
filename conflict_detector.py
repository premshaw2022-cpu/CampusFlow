"""Module C: Conflict Detection Agent."""
from collections import defaultdict
from typing import Dict, List, Tuple

from app.agents.requirement_analyzer import is_room_compatible
from app.schemas import (
    AcademicDataset,
    ConflictDetectionResponse,
    DetectedConflict,
    ScheduledSession,
)


def detect_conflicts(dataset: AcademicDataset, sessions: List[ScheduledSession]) -> ConflictDetectionResponse:
    conflicts: List[DetectedConflict] = []
    faculty_map = {f.id: f for f in dataset.faculties}
    room_map = {r.id: r for r in dataset.classrooms}
    group_map = {g.id: g for g in dataset.studentGroups}
    subject_map = {s.id: s for s in dataset.subjects}

    # Group by (entity, day, timeSlot) for double-booking detection
    fac_slot: Dict[Tuple[str, str, str], List[ScheduledSession]] = defaultdict(list)
    room_slot: Dict[Tuple[str, str, str], List[ScheduledSession]] = defaultdict(list)
    group_slot: Dict[Tuple[str, str, str], List[ScheduledSession]] = defaultdict(list)
    faculty_total_hours: Dict[str, int] = defaultdict(int)
    group_subj_counts: Dict[Tuple[str, str], int] = defaultdict(int)

    for ses in sessions:
        fac_slot[(ses.facultyId, ses.day, ses.timeSlot)].append(ses)
        room_slot[(ses.classroomId, ses.day, ses.timeSlot)].append(ses)
        group_slot[(ses.studentGroupId, ses.day, ses.timeSlot)].append(ses)
        faculty_total_hours[ses.facultyId] += 1
        group_subj_counts[(ses.studentGroupId, ses.subjectId)] += 1

        # 1. Faculty availability violation
        fac = faculty_map.get(ses.facultyId)
        if fac:
            if ses.timeSlot not in fac.availability.get(ses.day, []):
                conflicts.append(
                    DetectedConflict(
                        conflictId=f"cnf-fac-avail-{ses.sessionId}",
                        type="FACULTY_AVAILABILITY_VIOLATION",
                        severity="high",
                        day=ses.day,
                        timeSlot=ses.timeSlot,
                        affectedEntities=[fac.name, ses.studentGroupName, ses.subjectCode],
                        sessionIds=[ses.sessionId],
                        description=(
                            f"{fac.name} is scheduled for {ses.subjectCode} ({ses.studentGroupName}) on "
                            f"{ses.day} at {ses.timeSlot}, outside declared availability."
                        ),
                        suggestedCorrection=f"Move {ses.subjectCode} for {ses.studentGroupName} to an available slot for {fac.name}.",
                    )
                )

        # 2. Classroom capacity & type checks
        room = room_map.get(ses.classroomId)
        group = group_map.get(ses.studentGroupId)
        if room and group:
            if room.capacity < group.studentCount:
                conflicts.append(
                    DetectedConflict(
                        conflictId=f"cnf-cap-{ses.sessionId}",
                        type="ROOM_CAPACITY_VIOLATION",
                        severity="high",
                        day=ses.day,
                        timeSlot=ses.timeSlot,
                        affectedEntities=[room.roomNumber, group.name],
                        sessionIds=[ses.sessionId],
                        description=(
                            f"Room {room.roomNumber} (capacity {room.capacity}) cannot accommodate "
                            f"{group.name} ({group.studentCount} students) on {ses.day} {ses.timeSlot}."
                        ),
                        suggestedCorrection=f"Reassign session to a classroom with capacity >= {group.studentCount}.",
                    )
                )
            if not is_room_compatible(ses.sessionType, room.roomType):
                conflicts.append(
                    DetectedConflict(
                        conflictId=f"cnf-rtype-{ses.sessionId}",
                        type="ROOM_TYPE_MISMATCH",
                        severity="medium",
                        day=ses.day,
                        timeSlot=ses.timeSlot,
                        affectedEntities=[room.roomNumber, ses.subjectCode],
                        sessionIds=[ses.sessionId],
                        description=(
                            f"{ses.sessionType} session {ses.subjectCode} ({ses.studentGroupName}) is placed in "
                            f"{room.roomType} room {room.roomNumber}."
                        ),
                        suggestedCorrection=f"Reassign to a compatible classroom type for {ses.sessionType}.",
                    )
                )

    # 3. Faculty double booking
    for (fac_id, day, slot), list_ses in fac_slot.items():
        if len(list_ses) > 1:
            fac_name = list_ses[0].facultyName
            groups = ", ".join(s.studentGroupName for s in list_ses)
            conflicts.append(
                DetectedConflict(
                    conflictId=f"cnf-fac-dbl-{fac_id}-{day}-{slot}",
                    type="FACULTY_DOUBLE_BOOKING",
                    severity="critical",
                    day=day,
                    timeSlot=slot,
                    affectedEntities=[fac_name] + [s.studentGroupName for s in list_ses],
                    sessionIds=[s.sessionId for s in list_ses],
                    description=(
                        f"{fac_name} is double-booked on {day} at {slot} across groups: {groups}."
                    ),
                    suggestedCorrection=f"Reschedule one of {fac_name}'s overlapping sessions on {day} {slot} to a free slot.",
                )
            )

    # 4. Classroom double booking
    for (room_id, day, slot), list_ses in room_slot.items():
        if len(list_ses) > 1:
            room_num = list_ses[0].roomNumber
            groups = ", ".join(f"{s.studentGroupName} ({s.subjectCode})" for s in list_ses)
            conflicts.append(
                DetectedConflict(
                    conflictId=f"cnf-room-dbl-{room_id}-{day}-{slot}",
                    type="CLASSROOM_DOUBLE_BOOKING",
                    severity="critical",
                    day=day,
                    timeSlot=slot,
                    affectedEntities=[room_num] + [s.studentGroupName for s in list_ses],
                    sessionIds=[s.sessionId for s in list_ses],
                    description=(
                        f"Classroom {room_num} is double-booked on {day} at {slot}: {groups}."
                    ),
                    suggestedCorrection=f"Move one session to another available classroom or time slot.",
                )
            )

    # 5. Student group overlapping classes
    for (group_id, day, slot), list_ses in group_slot.items():
        if len(list_ses) > 1:
            grp_name = list_ses[0].studentGroupName
            subjs = ", ".join(s.subjectCode for s in list_ses)
            conflicts.append(
                DetectedConflict(
                    conflictId=f"cnf-grp-ovl-{group_id}-{day}-{slot}",
                    type="GROUP_OVERLAP",
                    severity="critical",
                    day=day,
                    timeSlot=slot,
                    affectedEntities=[grp_name] + [s.subjectCode for s in list_ses],
                    sessionIds=[s.sessionId for s in list_ses],
                    description=(
                        f"Student group {grp_name} has {len(list_ses)} overlapping classes on {day} at {slot}: {subjs}."
                    ),
                    suggestedCorrection=f"Move one of {grp_name}'s sessions on {day} {slot} to an open time slot.",
                )
            )

    # 6. Faculty weekly workload exceeded
    for fac_id, hours in faculty_total_hours.items():
        fac = faculty_map.get(fac_id)
        if fac and hours > fac.maxWeeklyWorkload:
            conflicts.append(
                DetectedConflict(
                    conflictId=f"cnf-fac-load-{fac_id}",
                    type="FACULTY_WORKLOAD_EXCEEDED",
                    severity="high",
                    affectedEntities=[fac.name],
                    sessionIds=[s.sessionId for s in sessions if s.facultyId == fac_id],
                    description=(
                        f"{fac.name} is scheduled for {hours} hrs/week, exceeding max workload of {fac.maxWeeklyWorkload} hrs."
                    ),
                    suggestedCorrection=f"Reassign {hours - fac.maxWeeklyWorkload} hrs to another qualified faculty member.",
                )
            )

    # 7. Missing subject allocations
    for group in dataset.studentGroups:
        for subj_id in group.assignedSubjectIds:
            subj = subject_map.get(subj_id)
            if not subj:
                continue
            actual = group_subj_counts.get((group.id, subj.id), 0)
            if actual < subj.weeklyHours:
                conflicts.append(
                    DetectedConflict(
                        conflictId=f"cnf-missing-{group.id}-{subj.id}",
                        type="MISSING_SUBJECT_ALLOCATION",
                        severity="high",
                        affectedEntities=[group.name, subj.code],
                        sessionIds=[],
                        description=(
                            f"{group.name} requires {subj.weeklyHours} hrs/week of {subj.code} ({subj.name}), "
                            f"but only {actual} hrs are scheduled."
                        ),
                        suggestedCorrection=f"Add {subj.weeklyHours - actual} session(s) of {subj.code} for {group.name}.",
                    )
                )

    critical_count = sum(1 for c in conflicts if c.severity == "critical")
    high_count = sum(1 for c in conflicts if c.severity == "high")
    medium_count = sum(1 for c in conflicts if c.severity == "medium")

    summary = (
        f"Audited {len(sessions)} scheduled sessions. Detected {len(conflicts)} conflict(s): "
        f"{critical_count} critical, {high_count} high, {medium_count} medium."
    )

    return ConflictDetectionResponse(
        status="COMPLETED",
        conflictCount=len(conflicts),
        criticalCount=critical_count,
        highCount=high_count,
        mediumCount=medium_count,
        conflicts=conflicts,
        summary=summary,
    )
