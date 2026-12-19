from contextlib import asynccontextmanager
from fastapi import FastAPI, Header
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import schemas as dto
from .service import init, request, Problem, PREFIX
from .deployment import cors_origins


@asynccontextmanager
async def lifespan(app):
    init()
    yield


app = FastAPI(title="Illusion API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=cors_origins(),
                   allow_methods=['GET','POST'],allow_headers=['Authorization','Content-Type'])


@app.exception_handler(Problem)
async def fault(_, exc):
    return JSONResponse(exc.body, status_code=exc.status)


@app.exception_handler(RequestValidationError)
async def invalid(_, exc):
    return await fault(_, Problem(422,'Check required fields, types and ranges.'))


@app.get(PREFIX + "/health", response_model=dict, response_model_exclude_unset=True)
def get_health(authorization: str = Header("")):
    return request("GET", "/health", None, authorization)


@app.get(PREFIX + "/topics", response_model=list[dto.Topic], response_model_exclude_unset=True)
def get_topics(authorization: str = Header("")):
    return request("GET", "/topics", None, authorization)


@app.get(PREFIX + "/dashboard", response_model=dto.Dashboard, response_model_exclude_unset=True)
def get_dashboard(authorization: str = Header("")):
    return request("GET", "/dashboard", None, authorization)


@app.get(PREFIX + "/knowledge-map", response_model=dto.KnowledgeMap, response_model_exclude_unset=True)
def get_knowledge_map(topic_id: str | None = None, authorization: str = Header("")):
    return request("GET", "/knowledge-map", None, authorization, topic_id)


@app.get(PREFIX + "/assessments", response_model=list[dto.HistoryEntry], response_model_exclude_unset=True)
def get_assessments(authorization: str = Header("")):
    return request("GET", "/assessments", None, authorization)


@app.get(PREFIX + "/reassessments", response_model=list[dto.Reassessment], response_model_exclude_unset=True)
def get_reassessments(authorization: str = Header("")):
    return request("GET", "/reassessments", None, authorization)


@app.post(PREFIX + "/materials", response_model=dict, response_model_exclude_unset=True)
def post_materials(authorization: str = Header("")):
    return request("POST", "/materials", None, authorization)


@app.post(PREFIX + "/assessments", response_model=dto.AssessmentSession, response_model_exclude_unset=True)
def post_assessments(data: dto.AssessmentCreate, authorization: str = Header("")):
    return request("POST", "/assessments", data.model_dump(exclude_unset=True), authorization)


@app.get(PREFIX + "/assessments/{id}", response_model=dto.AssessmentSession, response_model_exclude_unset=True)
def get_assessments_id_(id: str, authorization: str = Header("")):
    return request("GET", f"/assessments/{id}", None, authorization)


@app.post(PREFIX + "/assessments/{id}/answers", response_model=dto.AnswerResponse, response_model_exclude_unset=True)
def post_assessments_id_answers(id: str, data: dto.AnswerRequest, authorization: str = Header("")):
    return request("POST", f"/assessments/{id}/answers", data.model_dump(exclude_unset=True), authorization)


@app.post(PREFIX + "/assessments/{id}/complete", response_model=dto.AssessmentResult, response_model_exclude_unset=True)
def post_assessments_id_complete(id: str, authorization: str = Header("")):
    return request("POST", f"/assessments/{id}/complete", None, authorization)


@app.get(PREFIX + "/assessments/{id}/results", response_model=dto.AssessmentResult, response_model_exclude_unset=True)
def get_assessments_id_results(id: str, authorization: str = Header("")):
    return request("GET", f"/assessments/{id}/results", None, authorization)


@app.post(PREFIX + "/reassessments/{id}/start", response_model=dto.AssessmentSession, response_model_exclude_unset=True)
def post_reassessments_id_start(id: str, authorization: str = Header("")):
    return request("POST", f"/reassessments/{id}/start", None, authorization)
