import os
from supabase import create_client, Client
import sys
import random
import json
import logging
import traceback
from datetime import datetime
from pathlib import Path

logging.basicConfig(level=logging.INFO)

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://scmqdsnkflubtsuzlbfr.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNjbXFkc25rZmx1YnRzdXpsYmZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU4MTM3MDgsImV4cCI6MjA4MTM4OTcwOH0.G8W6wZas1mmXFAMgcfBm8jvxWz6fHV89ZvkkQfvmSyk")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Example seed data for questions
def seed_questions():
    questions = [
        {
            "module_id": 1,  # Change to your actual module id
            "type": "MCQ",
            "difficulty": "easy",
            "text": "What is the capital of India?",
            "options": ["Delhi", "Mumbai", "Kolkata", "Chennai"],
            "correct": "Delhi"
        },
        {
            "module_id": 1,
            "type": "MCQ",
            "difficulty": "easy",
            "text": "Which river flows through Delhi?",
            "options": ["Ganga", "Yamuna", "Godavari", "Narmada"],
            "correct": "Yamuna"
        },
        {
            "module_id": 1,
            "type": "Short Answer",
            "difficulty": "easy",
            "text": "Name any one monument in Delhi.",
            "options": [],
            "correct": "Red Fort"
        },
        # Add more questions as needed
    ]
    for q in questions:
        res = supabase.table("questions").insert(q).execute()
        print("Inserted:", res.data)

def generate_exam(num_questions: int = 5, difficulty: str | None = None, qtypes: list | None = None, title: str | None = None):
    """
    Fetch questions from Supabase, filter locally by difficulty/types (case-insensitive),
    sample N and return exam dict. Logs helpful info for debugging.
    """
    try:
        res = supabase.table("questions").select("*").execute()
    except Exception as e:
        logging.error("Exception when fetching questions: %s", e)
        logging.debug(traceback.format_exc())
        return None
    if getattr(res, "error", None):
        logging.error("Supabase error fetching questions: %s", res.error)
        return None
    all_q = getattr(res, "data", []) or []
    logging.info("Fetched %d questions from Supabase", len(all_q))

    # case-insensitive filtering
    if difficulty:
        dl = str(difficulty).lower()
        all_q = [q for q in all_q if str(q.get("difficulty", "")).lower() == dl]
        logging.info("After difficulty filter '%s': %d", difficulty, len(all_q))
    if qtypes:
        types_set = {t.lower() for t in qtypes}
        all_q = [q for q in all_q if str(q.get("type", "")).lower() in types_set]
        logging.info("After type filter %s: %d", qtypes, len(all_q))

    if not all_q:
        logging.warning("No questions matched the filters.")
        return None

    num = min(num_questions, len(all_q))
    sampled = random.sample(all_q, num)
    # ensure questions are JSON-serializable (strip any non-serializable metadata)
    def make_serializable(q):
        return {
            k: (v if isinstance(v, (str, int, float, bool, list, dict, type(None))) else str(v))
            for k, v in q.items()
        }
    sampled_clean = [make_serializable(q) for q in sampled]

    exam = {
        "title": title or f"Auto Exam ({num} questions)",
        "num_questions": num,
        "questions": sampled_clean
    }
    return exam

def store_exam(exam: dict):
    """
    Insert exam into 'exams' table. Expects exam to be a dict with at least title/questions.
    """
    if not exam:
        return None
    payload = {
        "title": exam.get("title"),
        "num_questions": exam.get("num_questions"),
        # store questions as JSON; ensure your DB column supports json/jsonb
        "questions": exam.get("questions")
    }
    try:
        res = supabase.table("exams").insert(payload).execute()
    except Exception as e:
        logging.error("Exception when storing exam: %s", e)
        logging.debug(traceback.format_exc())
        return None
    if getattr(res, "error", None):
        logging.error("Supabase error inserting exam: %s", res.error)
    else:
        logging.info("Inserted exam, response data: %s", getattr(res, "data", None))
    return res

def save_exam_locally(exam: dict, inserted_id: str | int | None = None) -> str:
    """
    Save exam as JSON under <project_root>/generated_exams/ and return the file path.
    """
    project_root = Path(__file__).resolve().parents[1]
    out_dir = project_root / "generated_exams"
    out_dir.mkdir(parents=True, exist_ok=True)
    title = exam.get("title") or "exam"
    # simple sanitize
    safe_title = "".join(c if c.isalnum() or c in (" ", "_", "-") else "_" for c in title).strip().replace(" ", "_")
    ts = datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")
    id_part = f"{inserted_id}" if inserted_id is not None else "noid"
    filename = f"{safe_title}_{id_part}_{ts}.json"
    path = out_dir / filename
    try:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(exam, f, ensure_ascii=False, indent=2)
        logging.info("Saved local copy of exam to %s", path)
    except Exception as e:
        logging.error("Failed to save local exam file: %s", e)
    return str(path)

def check_forums_table():
    """
    Quick diagnostic: try to select one row from the 'discussion_forums' table.
    Prints helpful messages if the table/endpoint appears missing (404) or if there are permission/schema issues.
    """
    try:
        # try a minimal select; adjust column name if your table uses a different PK
        res = supabase.table("discussion_forums").select("id").limit(1).execute()
    except Exception as e:
        logging.error("Exception when querying discussion_forums: %s", e)
        logging.debug(traceback.format_exc())
        print("Diagnostic: failed to contact Supabase. Check SUPABASE_URL / SUPABASE_KEY and network.")
        return

    # supabase client returns .error on failure
    err = getattr(res, "error", None)
    data = getattr(res, "data", None)
    if err:
        logging.error("Supabase returned an error for discussion_forums: %s", err)
        # give targeted guidance for common 404 / not found scenarios
        msg = str(err)
        print("Error querying 'discussion_forums':", msg)
        if "404" in msg or "Not Found" in msg or "not found" in msg.lower():
            print("- It looks like the 'discussion_forums' endpoint/table is not found (404).")
            print("  * Check that your frontend is calling the correct API route (e.g. /api/discussion_forums) and that the route exists.")
            print("  * Verify your Supabase project has a table named 'discussion_forums' (exact casing).")
            print("  * If using a custom REST endpoint or serverless function, ensure it's deployed and reachable.")
        else:
            print("- Check Supabase table permissions, column names, and that the API key has insert/select rights.")
        return

    # no error: show result summary
    if isinstance(data, list):
        print(f"OK: 'discussion_forums' reachable. returned {len(data)} rows (sample).")
    else:
        print("OK: 'discussion_forums' reachable. Response data type:", type(data))
    print("- If frontend still shows 404, inspect the browser Network tab for the exact request path and response body.")

if __name__ == "__main__":
    # Usage:
    #   python seed_questions_supabase.py seed_questions
    #   python seed_questions_supabase.py generate_exam [num_questions] [difficulty] [types(comma)] [title]
    #   python seed_questions_supabase.py check_forums
    if len(sys.argv) > 1 and sys.argv[1] == "seed_questions":
        seed_questions()
        sys.exit(0)

    if len(sys.argv) > 1 and sys.argv[1] == "check_forums":
        check_forums_table()
        sys.exit(0)

    # parse generate args (works when called as "generate_exam" or when no args -> defaults)
    if len(sys.argv) > 1 and sys.argv[1] == "generate_exam":
        arg_start = 2
    else:
        arg_start = 1  # run with defaults if no args provided

    num = int(sys.argv[arg_start]) if len(sys.argv) > arg_start and sys.argv[arg_start].isdigit() else 5
    difficulty = None
    types = None
    title = None
    if len(sys.argv) > arg_start + 1 and sys.argv[arg_start + 1] != "None":
        difficulty = sys.argv[arg_start + 1]
    if len(sys.argv) > arg_start + 2 and sys.argv[arg_start + 2] != "None":
        types = [t.strip() for t in sys.argv[arg_start + 2].split(",") if t.strip()]
    if len(sys.argv) > arg_start + 3:
        title = sys.argv[arg_start + 3]

    logging.info("Generating exam with num=%s difficulty=%s types=%s title=%s", num, difficulty, types, title)
    exam = generate_exam(num_questions=num, difficulty=difficulty, qtypes=types, title=title)
    if exam:
        res = store_exam(exam)
        # try to extract inserted id from supabase response
        inserted_id = None
        if res and getattr(res, "data", None):
            try:
                data = getattr(res, "data")
                # supabase client often returns a list with the inserted row
                if isinstance(data, list) and len(data) > 0 and isinstance(data[0], dict):
                    inserted_id = data[0].get("id") or data[0].get("exam_id") or data[0].get("inserted_id")
                elif isinstance(data, dict):
                    inserted_id = data.get("id") or data.get("exam_id") or data.get("inserted_id")
            except Exception:
                logging.debug("Unable to parse inserted id from response")
        local_path = save_exam_locally(exam, inserted_id=inserted_id)
        print("Exam generated.")
        if inserted_id is not None:
            print(" - DB row id:", inserted_id)
        else:
            print(" - DB insert may have failed or did not return an id. Check logs.")
        print(" - Local copy:", local_path)
    else:
        print("Exam generation failed. Check logs for details.")
# Added logging, error handling, local file saving, and DB id extraction after storing the exam.
