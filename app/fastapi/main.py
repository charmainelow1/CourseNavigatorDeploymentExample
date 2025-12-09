#run with ```uvicorn main:app --reload```

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import TypedDict, List, Optional

from utils.utils import retrieve_courses, retrieve_courses_by_code, retrieve_courses_by_type, retrieve_courses_by_specialisation, retrieve_bde_courses
from utils.workflow import get_response

app = FastAPI()

# Allow frontend to talk to backend

"""
app.add_middleware(
    CORSMiddleware,
    allow_origins = [
        "http://localhost:3000",
        "https://course-navigator-ten.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
"""

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # allow any origin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request body model
class Profile(BaseModel):
    degree: str
    degreeCode: str
    specialisation: Optional[str]
    
class RequestBody(BaseModel):
    query: str
    profile: Profile
    chat_history: str

@app.get("/")
async def default():
    return "The server is running"
    
@app.get("/api/courses/{degreeCode}")
async def get_courses(degreeCode: str):
    result = retrieve_courses(degreeCode) + retrieve_bde_courses(degreeCode)
    return result

@app.get("/api/course/{courseCode}")
async def get_courses_by_code(courseCode: str):
    result = retrieve_courses_by_code(courseCode)
    return result

@app.get("/api/courses/{degreeCode}/{courseType}")
async def get_courses_by_type(degreeCode: str, courseType:str):
    result = retrieve_courses_by_type(degreeCode, courseType)
    return result

@app.get("/api/courses/{degreeCode}/MPE/{specialisationId}")
async def get_courses_by_type(degreeCode: str, specialisationId:str):
    result = retrieve_courses_by_specialisation(degreeCode, specialisationId)
    return result

@app.get("/api/bde/{degreeCode}")
async def get_bde_courses(degreeCode: str):
    result = retrieve_bde_courses(degreeCode)
    return result

@app.post("/api/message")
async def receive_message(input: RequestBody):
    message = get_response(input)["response"]
    return {
        "message": message
    }