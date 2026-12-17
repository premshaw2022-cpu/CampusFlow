"""Unit and integration tests for CampusFlow Python Scheduling Engine."""
from fastapi.testclient import TestClient

from app.agents.conflict_detector import detect_conflicts
from app.agents.conflict_resolver import resolve_conflicts
from app.agents.requirement_analyzer import analyze_requirements
from app.agents.scheduler import generate_timetable
from app.main import app
from app.schemas import (
    AcademicDataset,
    ClassroomInput,
    DAYS_OF_WEEK,
    DEFAULT_TIME_SLOTS,
    FacultyInput,
    ScheduledSession,
    StudentGroupInput,
    SubjectInput,
)

client = TestClient(app)


def full_week_slots():
    return {d: list(DEFAULT_TIME_SLOTS) for d in DAYS_OF_WEEK}


def build_sample_dataset() -> AcademicDataset:
    faculties = [
        FacultyInput(
            id="fac-1",
            facultyId="FAC-101",
            name="Dr. Ananya Sharma",
            department="Computer Applications",
            subjects=["MCA101", "MCA105"],
            availability=full_week_slots(),
            preferredSlots={"Monday": ["09:00-10:00", "10:00-11:00"], "Wednesday": ["09:00-10:00"]},
            maxWeeklyWorkload=16,
        ),
        FacultyInput(
            id="fac-2",
            facultyId="FAC-102",
            name="Prof. Rajesh Verma",
            department="Computer Applications",
            subjects=["MCA102", "MCA106"],
            availability=full_week_slots(),
            maxWeeklyWorkload=16,
        ),
        FacultyInput(
            id="fac-3",
            facultyId="FAC-103",
            name="Dr. Meera Iyer",
            department="Computer Applications",
            subjects=["MCA103"],
            availability=full_week_slots(),
            maxWeeklyWorkload=14,
        ),
        FacultyInput(
            id="fac-4",
            facultyId="FAC-104",
            name="Prof. Vikram Kulkarni",
            department="Computer Applications",
            subjects=["MCA104"],
            availability=full_week_slots(),
            maxWeeklyWorkload=14,
        ),
    ]

    subjects = [
        SubjectInput(
            id="sub-1",
            code="MCA101",
            name="Data Structures & Algorithms",
            assignedFacultyId="fac-1",
            weeklyHours=3,
            type="Theory",
        ),
        SubjectInput(
            id="sub-2",
            code="MCA102",
            name="Database Management Systems",
            assignedFacultyId="fac-2",
            weeklyHours=3,
            type="Theory",
        ),
        SubjectInput(
            id="sub-3",
            code="MCA103",
            name="Operating Systems",
            assignedFacultyId="fac-3",
            weeklyHours=3,
            type="Theory",
        ),
        SubjectInput(
            id="sub-4",
            code="MCA104",
            name="Computer Networks",
            assignedFacultyId="fac-4",
            weeklyHours=3,
            type="Theory",
        ),
        SubjectInput(
            id="sub-5",
            code="MCA105",
            name="DSA & Python Lab",
            assignedFacultyId="fac-1",
            weeklyHours=2,
            type="Lab",
        ),
        SubjectInput(
            id="sub-6",
            code="MCA106",
            name="DBMS Practical Lab",
            assignedFacultyId="fac-2",
            weeklyHours=2,
            type="Lab",
        ),
    ]

    classrooms = [
        ClassroomInput(
            id="room-1",
            roomNumber="LH-301",
            capacity=65,
            roomType="Lecture",
            availability=full_week_slots(),
        ),
        ClassroomInput(
            id="room-2",
            roomNumber="CS-LAB-1",
            capacity=55,
            roomType="Lab",
            availability=full_week_slots(),
        ),
    ]

    student_groups = [
        StudentGroupInput(
            id="grp-a",
            name="MCA-A",
            department="Computer Applications",
            semester=1,
            studentCount=48,
            assignedSubjectIds=["sub-1", "sub-2", "sub-3", "sub-4", "sub-5", "sub-6"],
        ),
        StudentGroupInput(
            id="grp-b",
            name="MCA-B",
            department="Computer Applications",
            semester=1,
            studentCount=45,
            assignedSubjectIds=["sub-1", "sub-2", "sub-3", "sub-4", "sub-5", "sub-6"],
        ),
    ]

    return AcademicDataset(
        academicYear="2026-2027",
        faculties=faculties,
        subjects=subjects,
        classrooms=classrooms,
        studentGroups=student_groups,
    )


def test_requirement_analysis_ready():
    dataset = build_sample_dataset()
    res = analyze_requirements(dataset)
    assert res.status == "READY"
    assert res.readinessScore == 100.0
    assert res.totalRequiredSessions == 32  # (3*4 + 2*2) * 2 groups
    assert len(res.structuredRequirements) == 12


def test_requirement_analysis_blocks_capacity_and_workload():
    dataset = build_sample_dataset()
    dataset.classrooms = [
        ClassroomInput(id="room-small", roomNumber="SM-10", capacity=20, roomType="Lecture", availability=full_week_slots())
    ]
    dataset.faculties[0].maxWeeklyWorkload = 2
    res = analyze_requirements(dataset)
    assert res.status == "BLOCKED"
    categories = {issue.category for issue in res.issues}
    assert "classroom_capacity" in categories
    assert "faculty_workload" in categories


def test_generate_timetable_zero_conflicts():
    dataset = build_sample_dataset()
    gen = generate_timetable(dataset)
    assert gen.status == "COMPLETED"
    assert len(gen.sessions) == 32
    assert gen.scoreBreakdown.hardConstraintSatisfaction == 100.0
    assert gen.scoreBreakdown.overallScore >= 75.0

    audit = detect_conflicts(dataset, gen.sessions)
    assert audit.conflictCount == 0


def test_conflict_detection_and_resolution():
    dataset = build_sample_dataset()
    # Add a second lecture room so classroom change/reschedule has rich options
    dataset.classrooms.append(
        ClassroomInput(id="room-3", roomNumber="LH-302", capacity=60, roomType="Lecture", availability=full_week_slots())
    )
    gen = generate_timetable(dataset)
    sessions = [s.model_copy(deep=True) for s in gen.sessions]

    # Inject a classroom & faculty double booking by moving session[1] onto session[0]'s slot, room, and faculty
    sessions[1].day = sessions[0].day
    sessions[1].timeSlot = sessions[0].timeSlot
    sessions[1].classroomId = sessions[0].classroomId
    sessions[1].roomNumber = sessions[0].roomNumber
    sessions[1].facultyId = sessions[0].facultyId
    sessions[1].facultyName = sessions[0].facultyName

    audit = detect_conflicts(dataset, sessions)
    assert audit.conflictCount >= 2
    types = {c.type for c in audit.conflicts}
    assert "CLASSROOM_DOUBLE_BOOKING" in types
    assert "FACULTY_DOUBLE_BOOKING" in types

    resolution = resolve_conflicts(dataset, sessions, audit.conflicts)
    assert resolution.resolvableCount >= 1
    assert resolution.projectedConflictCount < audit.conflictCount


def test_fastapi_endpoints():
    dataset = build_sample_dataset()
    health_res = client.get("/health")
    assert health_res.status_code == 200

    req_res = client.post("/analyze-requirements", json=dataset.model_dump())
    assert req_res.status_code == 200
    assert req_res.json()["status"] == "READY"

    gen_res = client.post("/generate-timetable", json={"dataset": dataset.model_dump()})
    assert gen_res.status_code == 200
    body = gen_res.json()
    assert body["status"] == "COMPLETED"
    assert len(body["sessions"]) == 32
