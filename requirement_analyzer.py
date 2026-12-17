"""Module A: Requirement Analysis Agent."""
from collections import defaultdict
from typing import Dict, List

from app.schemas import (
    AcademicDataset,
    ClassroomInput,
    RequirementAnalysisResponse,
    RequirementIssue,
    StructuredRequirement,
)


def is_room_compatible(session_type: str, room_type: str) -> bool:
    if room_type == "Hybrid":
        return True
    if session_type in ("Lab", "Practical"):
        return room_type == "Lab"
    return room_type in ("Lecture", "Seminar")


def count_available_slots(availability: Dict[str, List[str]], days: List[str], time_slots: List[str]) -> int:
    total = 0
    valid_slots = set(time_slots)
    for d in days:
        day_slots = availability.get(d, [])
        total += sum(1 for s in day_slots if s in valid_slots)
    return total


def analyze_requirements(dataset: AcademicDataset) -> RequirementAnalysisResponse:
    issues: List[RequirementIssue] = []
    structured: List[StructuredRequirement] = []

    faculty_map = {f.id: f for f in dataset.faculties}
    subject_map = {s.id: s for s in dataset.subjects}

    if not dataset.faculties:
        issues.append(RequirementIssue(severity="error", category="missing_data", message="No faculty members configured in the database."))
    if not dataset.subjects:
        issues.append(RequirementIssue(severity="error", category="missing_data", message="No subjects configured in the database."))
    if not dataset.classrooms:
        issues.append(RequirementIssue(severity="error", category="missing_data", message="No classrooms configured in the database."))
    if not dataset.studentGroups:
        issues.append(RequirementIssue(severity="error", category="missing_data", message="No student groups configured in the database."))

    faculty_demand_hours: Dict[str, int] = defaultdict(int)
    total_required_sessions = 0

    for group in dataset.studentGroups:
        if not group.assignedSubjectIds:
            issues.append(
                RequirementIssue(
                    severity="warning",
                    category="group_subjects",
                    message=f"Student group {group.name} has no assigned subjects.",
                    entityId=group.id,
                    entityName=group.name,
                )
            )
            continue

        group_total_hours = 0
        for subj_id in group.assignedSubjectIds:
            subj = subject_map.get(subj_id)
            if not subj:
                issues.append(
                    RequirementIssue(
                        severity="error",
                        category="missing_subject",
                        message=f"Student group {group.name} references missing subject ID '{subj_id}'.",
                        entityId=group.id,
                        entityName=group.name,
                    )
                )
                continue

            if not subj.assignedFacultyId or subj.assignedFacultyId not in faculty_map:
                issues.append(
                    RequirementIssue(
                        severity="error",
                        category="faculty_allocation",
                        message=f"Subject {subj.code} ({subj.name}) for {group.name} has no valid assigned faculty.",
                        entityId=subj.id,
                        entityName=subj.name,
                    )
                )
                continue

            faculty = faculty_map[subj.assignedFacultyId]
            faculty_demand_hours[faculty.id] += subj.weeklyHours
            group_total_hours += subj.weeklyHours
            total_required_sessions += subj.weeklyHours

            capable_rooms: List[ClassroomInput] = [
                r for r in dataset.classrooms
                if r.capacity >= group.studentCount and is_room_compatible(subj.type, r.roomType)
            ]

            if not capable_rooms:
                capacity_only = [r for r in dataset.classrooms if r.capacity >= group.studentCount]
                if not capacity_only:
                    issues.append(
                        RequirementIssue(
                            severity="error",
                            category="classroom_capacity",
                            message=(
                                f"No classroom has sufficient capacity (>={group.studentCount}) "
                                f"for {group.name} - {subj.code}."
                            ),
                            entityId=group.id,
                            entityName=group.name,
                        )
                    )
                else:
                    issues.append(
                        RequirementIssue(
                            severity="warning",
                            category="room_type",
                            message=(
                                f"No dedicated {subj.type} room fits {group.name} ({group.studentCount} students) "
                                f"for {subj.code}; compatible-capacity fallback may be required."
                            ),
                            entityId=subj.id,
                            entityName=subj.name,
                        )
                    )
                    capable_rooms = capacity_only

            avail_slots = count_available_slots(faculty.availability, dataset.days, dataset.timeSlots)
            if avail_slots < subj.weeklyHours:
                issues.append(
                    RequirementIssue(
                        severity="error",
                        category="faculty_availability",
                        message=(
                            f"Faculty {faculty.name} has only {avail_slots} available slots, "
                            f"fewer than {subj.weeklyHours} hrs required for {subj.code}."
                        ),
                        entityId=faculty.id,
                        entityName=faculty.name,
                    )
                )

            structured.append(
                StructuredRequirement(
                    studentGroupId=group.id,
                    studentGroupName=group.name,
                    studentCount=group.studentCount,
                    subjectId=subj.id,
                    subjectCode=subj.code,
                    subjectName=subj.name,
                    sessionType=subj.type,
                    weeklyHours=subj.weeklyHours,
                    facultyId=faculty.id,
                    facultyName=faculty.name,
                    eligibleRoomIds=[r.id for r in capable_rooms],
                    eligibleSlotsCount=avail_slots,
                )
            )

        max_group_slots = len(dataset.days) * len(dataset.timeSlots)
        if group_total_hours > max_group_slots:
            issues.append(
                RequirementIssue(
                    severity="error",
                    category="group_capacity",
                    message=(
                        f"Student group {group.name} requires {group_total_hours} weekly hours, "
                        f"exceeding {max_group_slots} available weekly slots."
                    ),
                    entityId=group.id,
                    entityName=group.name,
                )
            )

    # Faculty workload & availability vs total assigned demand
    for fac_id, demand in faculty_demand_hours.items():
        fac = faculty_map[fac_id]
        if demand > fac.maxWeeklyWorkload:
            issues.append(
                RequirementIssue(
                    severity="error",
                    category="faculty_workload",
                    message=(
                        f"Faculty {fac.name} is allocated {demand} hrs/week, exceeding max workload "
                        f"of {fac.maxWeeklyWorkload} hrs/week."
                    ),
                    entityId=fac.id,
                    entityName=fac.name,
                )
            )
        avail = count_available_slots(fac.availability, dataset.days, dataset.timeSlots)
        if demand > avail:
            issues.append(
                RequirementIssue(
                    severity="error",
                    category="faculty_availability",
                    message=(
                        f"Faculty {fac.name} requires {demand} teaching hours across groups, "
                        f"but only has {avail} available slots."
                    ),
                    entityId=fac.id,
                    entityName=fac.name,
                )
            )

    total_room_slots = 0
    for room in dataset.classrooms:
        if room.availability:
            total_room_slots += count_available_slots(room.availability, dataset.days, dataset.timeSlots)
        else:
            total_room_slots += len(dataset.days) * len(dataset.timeSlots)

    if total_required_sessions > total_room_slots and dataset.classrooms:
        issues.append(
            RequirementIssue(
                severity="error",
                category="room_capacity_total",
                message=(
                    f"Total required sessions ({total_required_sessions}) exceed total available "
                    f"classroom slots ({total_room_slots})."
                ),
            )
        )

    errors = sum(1 for i in issues if i.severity == "error")
    warnings = sum(1 for i in issues if i.severity == "warning")

    if errors > 0 or not structured:
        status = "BLOCKED"
    elif warnings > 0:
        status = "WARNING"
    else:
        status = "READY"

    penalty = errors * 22 + warnings * 6
    readiness_score = max(0.0, min(100.0, float(100 - penalty)))

    summary = (
        f"Analyzed {len(dataset.studentGroups)} student groups, {len(dataset.faculties)} faculty, "
        f"{len(dataset.subjects)} subjects, and {len(dataset.classrooms)} classrooms. "
        f"Prepared {len(structured)} scheduling requirements ({total_required_sessions} weekly sessions). "
        f"Errors: {errors}, Warnings: {warnings}."
    )

    return RequirementAnalysisResponse(
        status=status,
        readinessScore=readiness_score,
        totalRequiredSessions=total_required_sessions,
        totalAvailableRoomSlots=total_room_slots,
        issues=issues,
        structuredRequirements=structured,
        summary=summary,
    )
