"""FastAPI entrypoint for the CampusFlow Scheduling & AI Agents Engine."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.agents.conflict_detector import detect_conflicts
from app.agents.conflict_resolver import resolve_conflicts
from app.agents.requirement_analyzer import analyze_requirements
from app.agents.scheduler import generate_timetable
from app.schemas import (
    AcademicDataset,
    ConflictDetectionRequest,
    ConflictDetectionResponse,
    ConflictResolutionRequest,
    ConflictResolutionResponse,
    RequirementAnalysisResponse,
    ScheduleGenerationRequest,
    ScheduleGenerationResponse,
)

app = FastAPI(
    title="CampusFlow Scheduling & AI Agents Engine",
    version="1.0.0",
    description="Constraint Satisfaction, Optimization, Conflict Detection & Resolution Engine for CampusFlow.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "campusflow-scheduling-engine"}


@app.post("/analyze-requirements", response_model=RequirementAnalysisResponse)
def api_analyze_requirements(dataset: AcademicDataset):
    return analyze_requirements(dataset)


@app.post("/generate-timetable", response_model=ScheduleGenerationResponse)
def api_generate_timetable(payload: ScheduleGenerationRequest):
    return generate_timetable(
        dataset=payload.dataset,
        max_iterations=payload.maxIterations,
        prefer_spread_across_week=payload.preferSpreadAcrossWeek,
    )


@app.post("/detect-conflicts", response_model=ConflictDetectionResponse)
def api_detect_conflicts(payload: ConflictDetectionRequest):
    return detect_conflicts(dataset=payload.dataset, sessions=payload.sessions)


@app.post("/resolve-conflicts", response_model=ConflictResolutionResponse)
def api_resolve_conflicts(payload: ConflictResolutionRequest):
    return resolve_conflicts(
        dataset=payload.dataset,
        sessions=payload.sessions,
        provided_conflicts=payload.conflicts,
    )
