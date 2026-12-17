"""Pydantic schemas for the CampusFlow Scheduling & AI Agent Engine."""
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
DEFAULT_TIME_SLOTS = [
    "09:00-10:00",
    "10:00-11:00",
    "11:00-12:00",
    "12:00-13:00",
    "14:00-15:00",
    "15:00-16:00",
]


class FacultyInput(BaseModel):
    id: str
    facultyId: str
    name: str
    department: str
    subjects: List[str] = Field(default_factory=list)
    availability: Dict[str, List[str]] = Field(default_factory=dict)
    preferredSlots: Dict[str, List[str]] = Field(default_factory=dict)
    maxWeeklyWorkload: int = 18


class SubjectInput(BaseModel):
    id: str
    code: str
    name: str
    assignedFacultyId: Optional[str] = None
    assignedFacultyName: Optional[str] = None
    weeklyHours: int = 3
    type: Literal["Theory", "Practical", "Lab"] = "Theory"
    department: Optional[str] = None
    semester: Optional[int] = None


class ClassroomInput(BaseModel):
    id: str
    roomNumber: str
    capacity: int
    roomType: Literal["Lecture", "Lab", "Hybrid", "Seminar"] = "Lecture"
    availability: Dict[str, List[str]] = Field(default_factory=dict)


class StudentGroupInput(BaseModel):
    id: str
    name: str
    department: str
    semester: int
    studentCount: int
    assignedSubjectIds: List[str] = Field(default_factory=list)


class AcademicDataset(BaseModel):
    academicYear: str = "2026-2027"
    days: List[str] = Field(default_factory=lambda: list(DAYS_OF_WEEK))
    timeSlots: List[str] = Field(default_factory=lambda: list(DEFAULT_TIME_SLOTS))
    faculties: List[FacultyInput] = Field(default_factory=list)
    subjects: List[SubjectInput] = Field(default_factory=list)
    classrooms: List[ClassroomInput] = Field(default_factory=list)
    studentGroups: List[StudentGroupInput] = Field(default_factory=list)


class ScheduledSession(BaseModel):
    sessionId: str
    day: str
    timeSlot: str
    studentGroupId: str
    studentGroupName: str
    subjectId: str
    subjectCode: str
    subjectName: str
    sessionType: Literal["Theory", "Practical", "Lab"]
    facultyId: str
    facultyName: str
    classroomId: str
    roomNumber: str


class RequirementIssue(BaseModel):
    severity: Literal["error", "warning", "info"]
    category: str
    message: str
    entityId: Optional[str] = None
    entityName: Optional[str] = None


class StructuredRequirement(BaseModel):
    studentGroupId: str
    studentGroupName: str
    studentCount: int
    subjectId: str
    subjectCode: str
    subjectName: str
    sessionType: Literal["Theory", "Practical", "Lab"]
    weeklyHours: int
    facultyId: str
    facultyName: str
    eligibleRoomIds: List[str]
    eligibleSlotsCount: int


class RequirementAnalysisResponse(BaseModel):
    agent: str = "Requirement Analysis Agent"
    status: Literal["READY", "BLOCKED", "WARNING"]
    readinessScore: float
    totalRequiredSessions: int
    totalAvailableRoomSlots: int
    issues: List[RequirementIssue]
    structuredRequirements: List[StructuredRequirement]
    summary: str


class ScheduleGenerationRequest(BaseModel):
    dataset: AcademicDataset
    maxIterations: int = 300
    preferSpreadAcrossWeek: bool = True


class ScoreBreakdown(BaseModel):
    overallScore: float
    hardConstraintSatisfaction: float
    compactnessScore: float
    workloadBalanceScore: float
    subjectDistributionScore: float
    facultyPreferenceScore: float
    consecutiveLimitScore: float


class ScheduleGenerationResponse(BaseModel):
    agent: str = "Scheduling Agent"
    status: Literal["COMPLETED", "PARTIAL", "FAILED"]
    sessions: List[ScheduledSession]
    unscheduledRequirements: List[dict] = Field(default_factory=list)
    scoreBreakdown: ScoreBreakdown
    facultyWorkload: List[dict]
    roomUtilization: List[dict]
    summary: str


class ConflictDetectionRequest(BaseModel):
    dataset: AcademicDataset
    sessions: List[ScheduledSession]


class DetectedConflict(BaseModel):
    conflictId: str
    type: Literal[
        "FACULTY_DOUBLE_BOOKING",
        "CLASSROOM_DOUBLE_BOOKING",
        "GROUP_OVERLAP",
        "FACULTY_AVAILABILITY_VIOLATION",
        "ROOM_CAPACITY_VIOLATION",
        "ROOM_TYPE_MISMATCH",
        "FACULTY_WORKLOAD_EXCEEDED",
        "MISSING_SUBJECT_ALLOCATION",
    ]
    severity: Literal["critical", "high", "medium"]
    day: Optional[str] = None
    timeSlot: Optional[str] = None
    affectedEntities: List[str]
    sessionIds: List[str] = Field(default_factory=list)
    description: str
    suggestedCorrection: str


class ConflictDetectionResponse(BaseModel):
    agent: str = "Conflict Detection Agent"
    status: Literal["COMPLETED"] = "COMPLETED"
    conflictCount: int
    criticalCount: int
    highCount: int
    mediumCount: int
    conflicts: List[DetectedConflict]
    summary: str


class ResolutionAlternative(BaseModel):
    targetSessionId: Optional[str] = None
    action: Literal["RESCHEDULE_SLOT", "CHANGE_CLASSROOM", "REASSIGN_FACULTY", "ADD_MISSING_SESSION"]
    day: str
    timeSlot: str
    classroomId: str
    roomNumber: str
    facultyId: str
    facultyName: str
    scoreDelta: float
    description: str


class ConflictResolutionProposal(BaseModel):
    proposalId: str
    conflictId: str
    conflictType: str
    conflictDescription: str
    recommendedAlternative: Optional[ResolutionAlternative] = None
    alternatives: List[ResolutionAlternative] = Field(default_factory=list)
    resolvable: bool


class ConflictResolutionRequest(BaseModel):
    dataset: AcademicDataset
    sessions: List[ScheduledSession]
    conflicts: Optional[List[DetectedConflict]] = None


class ConflictResolutionResponse(BaseModel):
    agent: str = "Conflict Resolution Agent"
    status: Literal["COMPLETED", "PARTIAL"]
    totalConflictsAnalyzed: int
    resolvableCount: int
    proposals: List[ConflictResolutionProposal]
    proposedSessions: List[ScheduledSession]
    projectedConflictCount: int
    summary: str
