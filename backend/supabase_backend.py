# Fetch a single module by class_level and module_id
def get_module_by_id(class_level, module_id):
    response = supabase.table("modules").select("*").eq("class_level", class_level).eq("id", module_id).single().execute()
    if response.data:
        return response.data
    return None
# Supabase backend integration for exam_generator_server.py
# 1. Install supabase-py: pip install supabase
# 2. Add this code to your backend to connect and fetch data from Supabase

from supabase import create_client, Client
import os

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://scmqdsnkflubtsuzlbfr.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNjbXFkc25rZmx1YnRzdXpsYmZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU4MTM3MDgsImV4cCI6MjA4MTM4OTcwOH0.G8W6wZas1mmXFAMgcfBm8jvxWz6fHV89ZvkkQfvmSyk")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Example: Fetch all modules for a class

def get_modules_for_class(class_level):
    response = supabase.table("modules").select("*").eq("class_level", class_level).execute()
    if response.data:
        return response.data
    return []

# Example: Fetch all courses

def get_courses():
    response = supabase.table("courses").select("*").execute()
    if response.data:
        return response.data
    return []

# Example: Fetch exam paper by id

def get_exam_paper(exam_id):
    response = supabase.table("exam_papers").select("*").eq("id", exam_id).single().execute()
    if response.data:
        return response.data
    return None

# Usage in FastAPI endpoint:
# from fastapi import FastAPI
# app = FastAPI()
# @app.get("/modules/{class_level}")
# async def modules(class_level: int):
#     return get_modules_for_class(class_level)
