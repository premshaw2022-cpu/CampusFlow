"""Module D: Conflict Resolution Agent."""
from typing import Dict, List, Optional, Tuple
import uuid

from app.agents.conflict_detector import detect_conflicts
from app.agents.requirement_analyzer import is_room_compatible
from app.schemas import (
    AcademicDataset,
    ConflictResolutionProposal,
    ConflictResolutionResponse,
    DetectedConflict,
    ResolutionAlternative,
    ScheduledSession,
)


def _slot_is_free(
    sessions: List[ScheduledSession],
    ignore_session_id: Optional[str],
    day: str,
    time_slot: str,
    faculty_id: str,
    classroom_id: str,
    group_id: str,
) -> bool:
    for s in sessions:
        if ignore_session_id and s.sessionId == ignore_session_id:
            continue
        if s.day == day and s.timeSlot == time_slot:
            if s.facultyId == faculty_id or s.classroomId == classroom_id or s.studentGroupId == group_id:
                return False
    return True


def resolve_conflicts(
    dataset: AcademicDataset,
    sessions: List[ScheduledSession],
    provided_conflicts: Optional[List[DetectedConflict]] = None,
) -> ConflictResolutionResponse:
    detection = detect_conflicts(dataset, sessions) if provided_conflicts is None else None
    conflicts = provided_conflicts if provided_conflicts is not None else detection.conflicts  # type: ignore

    working_sessions: List[ScheduledSession] = [s.model_copy(deep=True) for s in sessions]
    faculty_map = {f.id: f for f in dataset.faculties}
    room_map = {r.id: r for r in dataset.classrooms}
    group_map = {g.id: g for g in dataset.studentGroups}
    subject_map = {s.id: s for s in dataset.subjects}

    proposals: List[ConflictResolutionProposal] = []
    resolvable_count = 0

    for conflict in conflicts:
        alternatives: List[ResolutionAlternative] = []

        if conflict.type == "MISSING_SUBJECT_ALLOCATION":
            # Parse affected entities or infer from IDs
            # conflictId format: cnf-missing-{group_id}-{subj_id}
            matching_group = next((g for g in dataset.studentGroups if g.name in conflict.affectedEntities), None)
            matching_subj = next((s for s in dataset.subjects if s.code in conflict.affectedEntities), None)
            if matching_group and matching_subj and matching_subj.assignedFacultyId:
                fac = faculty_map.get(matching_subj.assignedFacultyId)
                if fac:
                    for day in dataset.days:
                        for slot in dataset.timeSlots:
                            if slot not in fac.availability.get(day, []):
                                continue
                            for room in dataset.classrooms:
                                if room.capacity < matching_group.studentCount:
                                    continue
                                if not is_room_compatible(matching_subj.type, room.roomType):
                                    continue
                                if room.availability and slot not in room.availability.get(day, []):
                                    continue
                                if _slot_is_free(
                                    working_sessions, None, day, slot, fac.id, room.id, matching_group.id
                                ):
                                    alternatives.append(
                                        ResolutionAlternative(
                                            targetSessionId=None,
                                            action="ADD_MISSING_SESSION",
                                            day=day,
                                            timeSlot=slot,
                                            classroomId=room.id,
                                            roomNumber=room.roomNumber,
                                            facultyId=fac.id,
                                            facultyName=fac.name,
                                            scoreDelta=5.0,
                                            description=(
                                                f"Schedule {matching_subj.code} for {matching_group.name} on "
                                                f"{day} {slot} in {room.roomNumber} with {fac.name}."
                                            ),
                                        )
                                    )
                                    if len(alternatives) >= 3:
                                        break
                            if len(alternatives) >= 3:
                                break
                        if len(alternatives) >= 3:
                            break

            best_alt = alternatives[0] if alternatives else None
            if best_alt and matching_group and matching_subj:
                resolvable_count += 1
                working_sessions.append(
                    ScheduledSession(
                        sessionId=f"ses-{uuid.uuid4().hex[:10]}",
                        day=best_alt.day,
                        timeSlot=best_alt.timeSlot,
                        studentGroupId=matching_group.id,
                        studentGroupName=matching_group.name,
                        subjectId=matching_subj.id,
                        subjectCode=matching_subj.code,
                        subjectName=matching_subj.name,
                        sessionType=matching_subj.type,
                        facultyId=best_alt.facultyId,
                        facultyName=best_alt.facultyName,
                        classroomId=best_alt.classroomId,
                        roomNumber=best_alt.roomNumber,
                    )
                )

            proposals.append(
                ConflictResolutionProposal(
                    proposalId=f"prop-{uuid.uuid4().hex[:8]}",
                    conflictId=conflict.conflictId,
                    conflictType=conflict.type,
                    conflictDescription=conflict.description,
                    recommendedAlternative=best_alt,
                    alternatives=alternatives,
                    resolvable=best_alt is not None,
                )
            )
            continue

        # Session-level conflicts
        target_id = conflict.sessionIds[-1] if conflict.sessionIds else None
        target_ses = next((s for s in working_sessions if s.sessionId == target_id), None)
        if not target_ses:
            proposals.append(
                ConflictResolutionProposal(
                    proposalId=f"prop-{uuid.uuid4().hex[:8]}",
                    conflictId=conflict.conflictId,
                    conflictType=conflict.type,
                    conflictDescription=conflict.description,
                    recommendedAlternative=None,
                    alternatives=[],
                    resolvable=False,
                )
            )
            continue

        group = group_map.get(target_ses.studentGroupId)
        fac = faculty_map.get(target_ses.facultyId)
        student_count = group.studentCount if group else 0

        # Priority 1: Change classroom at same (day, timeSlot) if conflict is room-related
        if conflict.type in ("CLASSROOM_DOUBLE_BOOKING", "ROOM_CAPACITY_VIOLATION", "ROOM_TYPE_MISMATCH"):
            for room in dataset.classrooms:
                if room.id == target_ses.classroomId:
                    continue
                if room.capacity < student_count:
                    continue
                if not is_room_compatible(target_ses.sessionType, room.roomType):
                    continue
                if room.availability and target_ses.timeSlot not in room.availability.get(target_ses.day, []):
                    continue
                if _slot_is_free(
                    working_sessions,
                    target_ses.sessionId,
                    target_ses.day,
                    target_ses.timeSlot,
                    target_ses.facultyId,
                    room.id,
                    target_ses.studentGroupId,
                ):
                    alternatives.append(
                        ResolutionAlternative(
                            targetSessionId=target_ses.sessionId,
                            action="CHANGE_CLASSROOM",
                            day=target_ses.day,
                            timeSlot=target_ses.timeSlot,
                            classroomId=room.id,
                            roomNumber=room.roomNumber,
                            facultyId=target_ses.facultyId,
                            facultyName=target_ses.facultyName,
                            scoreDelta=4.0,
                            description=(
                                f"Move {target_ses.subjectCode} ({target_ses.studentGroupName}) on "
                                f"{target_ses.day} {target_ses.timeSlot} to room {room.roomNumber}."
                            ),
                        )
                    )

        # Priority 2: Reschedule to another (day, timeSlot, compatible room)
        if fac:
            for day in dataset.days:
                for slot in dataset.timeSlots:
                    if day == target_ses.day and slot == target_ses.timeSlot:
                        continue
                    if slot not in fac.availability.get(day, []):
                        continue
                    for room in dataset.classrooms:
                        if room.capacity < student_count:
                            continue
                        if not is_room_compatible(target_ses.sessionType, room.roomType):
                            continue
                        if room.availability and slot not in room.availability.get(day, []):
                            continue
                        if _slot_is_free(
                            working_sessions,
                            target_ses.sessionId,
                            day,
                            slot,
                            target_ses.facultyId,
                            room.id,
                            target_ses.studentGroupId,
                        ):
                            pref = 2.0 if slot in fac.preferredSlots.get(day, []) else 0.0
                            alternatives.append(
                                ResolutionAlternative(
                                    targetSessionId=target_ses.sessionId,
                                    action="RESCHEDULE_SLOT",
                                    day=day,
                                    timeSlot=slot,
                                    classroomId=room.id,
                                    roomNumber=room.roomNumber,
                                    facultyId=target_ses.facultyId,
                                    facultyName=target_ses.facultyName,
                                    scoreDelta=2.0 + pref,
                                    description=(
                                        f"Reschedule {target_ses.subjectCode} ({target_ses.studentGroupName}) "
                                        f"from {target_ses.day} {target_ses.timeSlot} to {day} {slot} in {room.roomNumber}."
                                    ),
                                )
                            )
                            if len(alternatives) >= 4:
                                break
                    if len(alternatives) >= 4:
                        break
                if len(alternatives) >= 4:
                    break

        # Priority 3: Alternative faculty qualified for same subject if needed
        if len(alternatives) < 3:
            subj = subject_map.get(target_ses.subjectId)
            for alt_fac in dataset.faculties:
                if alt_fac.id == target_ses.facultyId:
                    continue
                teaches_subject = (
                    (subj and subj.code in alt_fac.subjects)
                    or target_ses.subjectCode in alt_fac.subjects
                    or target_ses.subjectId in alt_fac.subjects
                )
                if not teaches_subject:
                    continue
                current_load = sum(1 for s in working_sessions if s.facultyId == alt_fac.id)
                if current_load >= alt_fac.maxWeeklyWorkload:
                    continue
                if target_ses.timeSlot in alt_fac.availability.get(target_ses.day, []):
                    room = room_map.get(target_ses.classroomId)
                    if room and room.capacity >= student_count and _slot_is_free(
                        working_sessions,
                        target_ses.sessionId,
                        target_ses.day,
                        target_ses.timeSlot,
                        alt_fac.id,
                        room.id,
                        target_ses.studentGroupId,
                    ):
                        alternatives.append(
                            ResolutionAlternative(
                                targetSessionId=target_ses.sessionId,
                                action="REASSIGN_FACULTY",
                                day=target_ses.day,
                                timeSlot=target_ses.timeSlot,
                                classroomId=room.id,
                                roomNumber=room.roomNumber,
                                facultyId=alt_fac.id,
                                facultyName=alt_fac.name,
                                scoreDelta=1.5,
                                description=(
                                    f"Reassign {target_ses.subjectCode} ({target_ses.studentGroupName}) on "
                                    f"{target_ses.day} {target_ses.timeSlot} from {target_ses.facultyName} to {alt_fac.name}."
                                ),
                            )
                        )

        alternatives.sort(key=lambda a: a.scoreDelta, reverse=True)
        alternatives = alternatives[:3]
        best_alt = alternatives[0] if alternatives else None
        if best_alt:
            resolvable_count += 1
            target_ses.day = best_alt.day
            target_ses.timeSlot = best_alt.timeSlot
            target_ses.classroomId = best_alt.classroomId
            target_ses.roomNumber = best_alt.roomNumber
            target_ses.facultyId = best_alt.facultyId
            target_ses.facultyName = best_alt.facultyName

        proposals.append(
            ConflictResolutionProposal(
                proposalId=f"prop-{uuid.uuid4().hex[:8]}",
                conflictId=conflict.conflictId,
                conflictType=conflict.type,
                conflictDescription=conflict.description,
                recommendedAlternative=best_alt,
                alternatives=alternatives,
                resolvable=best_alt is not None,
            )
        )

    post_check = detect_conflicts(dataset, working_sessions)
    status = "COMPLETED" if resolvable_count == len(conflicts) else "PARTIAL"
    summary = (
        f"Analyzed {len(conflicts)} conflict(s); generated {resolvable_count} actionable resolution(s). "
        f"Projected conflicts after applying proposals: {post_check.conflictCount}."
    )

    return ConflictResolutionResponse(
        status=status,
        totalConflictsAnalyzed=len(conflicts),
        resolvableCount=resolvable_count,
        proposals=proposals,
        proposedSessions=working_sessions,
        projectedConflictCount=post_check.conflictCount,
        summary=summary,
    )
