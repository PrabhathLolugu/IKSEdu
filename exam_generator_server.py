import asyncio
import json
import os
import tempfile
import traceback
import uuid
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional

import pdfplumber
import PyPDF2
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI
from pydantic import BaseModel

# Load environment variables
load_dotenv()

app = FastAPI(
    title="IKS Exam Generator API",
    description="AI-powered exam question generator based on Indian Knowledge Systems (IKS)"
)

# Allow CORS for frontend - permissive for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# IKS Categories and Domains
IKS_CATEGORIES = {
    "Category 1 – Śāstra–Mūla Jñāna Paramparā": {
        "name": "Foundational Knowledge Systems",
        "domains": {
            "Veda–Jñāna": "Core Vedic ideas, ṛta, dharma, cosmology, key hymns in translation, value frameworks (truthfulness, harmony, respect for nature), age-appropriate stories anchored in Vedic ethos.",
            "Vedāṅga–Śikṣā": "Overview of the six Vedāṅgas: śikṣā (phonetics), vyākaraṇa (grammar), chandas (metre), nirukta (etymology), kalpa (ritual rules), jyotiṣa (timekeeping) – only conceptual aspects useful for language, rhythm, critical thinking.",
            "Upāṅga–Vidya": "Nyāya & Mīmāṃsā basics, Dharmaśāstra & Purāṇa as interpretive traditions, ideas of reasoning, evidence, duty, narrative framing of ethics.",
            "Ṣaḍ–Darśana": "High-level overview of Sāṅkhya, Yoga, Nyāya, Vaiśeṣika, Pūrva–Mīmāṃsā, Vedānta – their questions, methods, and how they relate to knowledge, self, world (no doctrinal insistence; focus on pluralism and reasoning).",
            "Itihāsa–Purāṇa": "Rāmāyaṇa, Mahābhārata, Bhagavad Gītā, major Purāṇic narratives; dharmic dilemmas, role models, value conflicts, civilizational memory, sacred time and space.",
            "Dharma–Śāstra": "Concepts of dharma, ṛṇa, āśrama–dharma, social responsibility; comparative view with modern rights-based language; school-appropriate value education.",
            "Artha–Śāstra": "Basic ideas from Kauṭilya: leadership, counsel, strategy, justice, public welfare; lessons for classroom leadership, teamwork, project planning, civic responsibility."
        }
    },
    "Category 2 – Ārogya–Vidyā": {
        "name": "Holistic Health & Human Well-Being",
        "domains": {
            "Āyurveda": "Tridoṣa and prakṛti ideas (non-medical), daily/seasonal routines, food and digestion, simple lifestyle guidance linked to well-being; connecting with modern health science.",
            "Yoga–Śāstra": "Asana, prāṇāyāma, relaxation, basic meditation, Yama–Niyama (ethical disciplines), integrating with school well-being and stress management programmes.",
            "Manas–Śāstra": "Concepts of manas, buddhi, ahaṃkāra; sattva–rajas–tamas; emotional regulation, habits, focus, resilience – taught with stories and reflective exercises.",
            "Sattva–Jīvana": "Linking diet, sleep, screen-time, relationships and environment to a 'sāttvic' lifestyle; project-based learning on personal routines and community well-being."
        }
    },
    "Category 3 – Vijñāna–Tattva": {
        "name": "Science, Mathematics & Technology in IKS",
        "domains": {
            "Gaṇita–Śāstra": "Place value, algorithms, combinatorics, geometry from Indian texts; history of zero, decimal system; puzzles and games inspired by traditional gaṇita.",
            "Jyotiṣa–Gaṇita": "Motion of sun and moon, nakṣatras, calendars, tithis, seasons; observational astronomy; comparison of traditional & modern timekeeping.",
            "Kr̥ṣi–Vṛkṣa–Śāstra": "Traditional farming practices, soil and water conservation, seed diversity, sacred groves, ecological ethics; linking to modern sustainability education.",
            "Jala–Yantra–Śāstra": "Stepwells, tanks, canals, rainwater harvesting, ancient hydraulic engineering; model-building and local water-mapping projects.",
            "Pāka–Rasa–Śāstra": "Concepts from Rasa-śāstra, preparation and purification methods, dyes, pigments, basic metallurgy/chemistry ideas; demonstrated via safe classroom experiments and history of science.",
            "Dhātu–Tantra": "Iron, copper, zinc technologies; rust-resistant iron pillars; alloy-making; traditional craft metallurgy linked to modern materials science.",
            "Vāstu–Śilpa–Śāstra": "Principles of layout, proportion, orientation; temple and town planning; hands-on projects in school architecture, model temples, sustainable habitats.",
            "Gavya–Śāstra": "Cow- and animal-related knowledge traditions, pastoral cultures, ethics of animal care, role of animals in agriculture and ecology."
        }
    },
    "Category 4 – Kalā–Saṃskṛti": {
        "name": "Arts, Aesthetics & Cultural Expression",
        "domains": {
            "Nāṭya–Śāstra": "Story enactment, basic abhinaya, rasa-bhāva concepts, stagecraft, integrating theatre into learning other subjects.",
            "Gāndharva–Vidya": "Śruti, svara, tāla; classical and folk music; basic rāga concepts; regional dance forms and their stories.",
            "Śilpa–Śāstra": "Proportions in images, symbolism in murti-śilpa, motifs, patterns; drawing and clay modelling inspired by traditional canons.",
            "Saṃskāra–Utsava": "Meaning behind major festivals, samskāras (life-cycle rites) in an inclusive, explanatory way; symbols like lamp, kalasha, rangoli, etc."
        }
    },
    "Category 5 – Vāṅmaya–Paramparā": {
        "name": "Literature, Storytelling & Language Traditions",
        "domains": {
            "Paurāṇika Katha–Paramparā": "Pañcatantra, Hitopadeśa, Jātaka tales, regional and tribal stories; narrative structures, morals, role-play and creative writing activities.",
            "Bhāṣā–Vyākaraṇa": "Sandhi, samāsa, dhātu (root) ideas, word formation; comparison of Sanskrit and Indian languages; cultivating love for language and precision.",
            "Loka–Sāhitya": "Riddles, proverbs, folk songs, lullabies, folk epics; multilingual exposure and documentation of local oral traditions."
        }
    },
    "Category 6 – Samāja–Nīti": {
        "name": "Society, Leadership & Ethical Systems",
        "domains": {
            "Dharma–Nīti–Śāstra": "Duty vs rights, justice, compassion, stewardship; comparative ethics; classroom charters inspired by dharmic thinking.",
            "Nṛpati–Nīti": "Case studies of leaders from Rāmāyaṇa, Mahābhārata and history; decision-making, responsibility, humility, service; student leadership programmes.",
            "Vāda–Tarka–Śāstra": "Nyāya/tarka basics, structured debate formats, respectful disagreement, conflict-resolution skills; linking to critical thinking curricula.",
            "Jāti–Jñāna": "Craftspeople, farmers, weavers, healers, fisherfolk, tribal knowledge; documentation of local skills; respectful engagement with living traditions."
        }
    },
    "Category 7 – Bhārata–Itihāsa–Bhūgola": {
        "name": "Geography & Heritage of India",
        "domains": {
            "Bhārata–Khaṇḍa Punyabhūmi": "Rivers, mountains, kṣetra-mahatmya traditions; maps of Bhārata-varṣa; linking geography with stories and ecology.",
            "Nālandā–Takṣaśilā Paramparā": "Centres of learning (Nālandā, Takṣaśilā, Ujjain, etc.), trade hubs, knowledge networks; comparison with modern universities.",
            "Tīrtha–Mārga": "Char Dham, Jyotirliṅga, Śaktipeetha, Buddhist and Jain circuits, Ramayana & Krishna routes; mapping activities and virtual journeys.",
            "Jāti–Deśa–Saṃskṛti": "State/region-wise histories, languages, festivals, dress, cuisine; celebrating diversity and unity within Bhārata."
        }
    }
}

# Class to age group and complexity mapping
CLASS_CONFIG = {
    "1": {"age_group": "6-7 years", "complexity": "very_simple", "language_level": "basic", "max_sentence_length": 10},
    "2": {"age_group": "7-8 years", "complexity": "very_simple", "language_level": "basic", "max_sentence_length": 12},
    "3": {"age_group": "8-9 years", "complexity": "simple", "language_level": "elementary", "max_sentence_length": 15},
    "4": {"age_group": "9-10 years", "complexity": "simple", "language_level": "elementary", "max_sentence_length": 18},
    "5": {"age_group": "10-11 years", "complexity": "moderate", "language_level": "intermediate", "max_sentence_length": 20},
    "6": {"age_group": "11-12 years", "complexity": "moderate", "language_level": "intermediate", "max_sentence_length": 22},
    "7": {"age_group": "12-13 years", "complexity": "moderate", "language_level": "intermediate", "max_sentence_length": 25},
    "8": {"age_group": "13-14 years", "complexity": "moderate_high", "language_level": "upper_intermediate", "max_sentence_length": 28},
    "9": {"age_group": "14-15 years", "complexity": "high", "language_level": "advanced", "max_sentence_length": 30},
    "10": {"age_group": "15-16 years", "complexity": "high", "language_level": "advanced", "max_sentence_length": 35},
    "11": {"age_group": "16-17 years", "complexity": "very_high", "language_level": "advanced", "max_sentence_length": 40},
    "12": {"age_group": "17-18 years", "complexity": "very_high", "language_level": "advanced", "max_sentence_length": 45},
}

# Retry function for API calls
async def retry_api_call(func, max_retries=2, delay=2):
    """Retry API calls with exponential backoff for rate limit errors."""
    for attempt in range(max_retries + 1):
        try:
            return await func()
        except Exception as e:
            error_msg = str(e)
            if "429" in error_msg or "rate" in error_msg.lower():
                if attempt < max_retries:
                    wait_time = delay * (2 ** attempt)
                    print(f"Rate limit hit, retrying in {wait_time} seconds... (attempt {attempt + 1}/{max_retries + 1})")
                    await asyncio.sleep(wait_time)
                    continue
            raise

# OpenRouter client initialization
def initialize_openrouter_client():
    api_key = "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"
    env_key = os.getenv("OPENROUTER_API_KEY")
    if env_key:
        print("Using environment OpenRouter API key")
        api_key = env_key
    
    return OpenAI(
        base_url="https://openrouter.ai/api/v1",
        api_key=api_key
    )

try:
    openrouter_client = initialize_openrouter_client()
except Exception as e:
    print(f"Error initializing OpenRouter client: {e}")
    openrouter_client = None

# PDF text extraction
def extract_text_from_pdf(pdf_file_path: str) -> str:
    """Extract text from PDF file using multiple methods for better coverage."""
    text_content = ""
    
    # Method 1: Try pdfplumber (better for complex layouts)
    try:
        with pdfplumber.open(pdf_file_path) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text_content += page_text + "\n"
        if text_content.strip():
            print("Successfully extracted text using pdfplumber")
            return text_content.strip()
    except Exception as e:
        print(f"pdfplumber extraction failed: {e}")
    
    # Method 2: Fallback to PyPDF2
    try:
        with open(pdf_file_path, 'rb') as file:
            pdf_reader = PyPDF2.PdfReader(file)
            for page in pdf_reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text_content += page_text + "\n"
        if text_content.strip():
            print("Successfully extracted text using PyPDF2")
            return text_content.strip()
    except Exception as e:
        print(f"PyPDF2 extraction failed: {e}")
    
    if not text_content.strip():
        raise ValueError("Could not extract text from PDF. The PDF might be image-based or corrupted.")
    
    return text_content.strip()

@app.get("/health")
async def health_check():
    """Health check endpoint."""
    try:
        if openrouter_client:
            client = openrouter_client
            client.chat.completions.create(
                model="tngtech/deepseek-r1t2-chimera:free",
                messages=[{"role": "user", "content": "Test"}],
                max_tokens=1,
            )
            return {"status": "healthy", "openrouter_available": True}
        return {"status": "healthy", "openrouter_available": False}
    except Exception as e:
        return {"status": "healthy", "openrouter_available": False, "error": str(e)}

# Pydantic models
class Question(BaseModel):
    question_number: int
    question_text: str
    question_type: str
    marks: float
    options: Optional[List[str]] = None
    correct_answer: Optional[str] = None
    expected_answer: Optional[str] = None

class ExamPaper(BaseModel):
    exam_id: str
    class_level: str
    total_questions: int
    total_marks: float
    difficulty: str
    generated_at: str
    questions: List[Question]
    iks_category: Optional[str] = None
    iks_domain: Optional[str] = None
    topic: Optional[str] = None
    exam_date: Optional[str] = None
    duration: Optional[str] = None
    instructions: Optional[str] = None
    sections: Optional[List[Dict]] = None
    answer_key: Optional[Dict] = None
    marking_scheme: Optional[Dict] = None

def distribute_marks_by_type(total_marks: float, question_count: int, question_types: List[str]) -> List[Dict]:
    """Distribute marks intelligently based on question types and total marks."""
    type_marks_map = {
        "MCQ": (1, 1),
        "True/False": (1, 1),
        "Fill in the Blanks": (1, 1),
        "One-line Answer": (1, 1),
        "Short Answer": (2, 3),
        "Long Answer": (4, 5),
        "Descriptive": (4, 5),
        "Subjective": (4, 5)
    }
    
    questions_distribution = []
    remaining_marks = total_marks
    
    for q_type in question_types[:question_count]:
        min_marks, ideal_marks = type_marks_map.get(q_type, (1, 1))
        questions_distribution.append({
            "question_type": q_type,
            "marks": ideal_marks
        })
        remaining_marks -= ideal_marks
    
    if remaining_marks != 0:
        if remaining_marks > 0:
            sorted_questions = sorted(questions_distribution, 
                                     key=lambda x: type_marks_map.get(x["question_type"], (1, 1))[1], 
                                     reverse=True)
            for q in sorted_questions:
                if remaining_marks <= 0:
                    break
                min_marks, ideal_marks = type_marks_map.get(q["question_type"], (1, 1))
                max_marks = ideal_marks + 2
                if q["marks"] < max_marks:
                    q["marks"] += 1
                    remaining_marks -= 1
        elif remaining_marks < 0:
            remaining_marks = abs(remaining_marks)
            sorted_questions = sorted(questions_distribution, 
                                     key=lambda x: (x["marks"], type_marks_map.get(x["question_type"], (1, 1))[0]))
            for q in sorted_questions:
                if remaining_marks <= 0:
                    break
                min_marks, ideal_marks = type_marks_map.get(q["question_type"], (1, 1))
                if q["marks"] > min_marks:
                    q["marks"] -= 1
                    remaining_marks -= 1
    
    current_total = sum(q["marks"] for q in questions_distribution)
    diff = total_marks - current_total
    
    if diff != 0:
        if diff > 0:
            for q in sorted(questions_distribution, key=lambda x: x["marks"], reverse=True):
                if diff <= 0:
                    break
                q["marks"] += 1
                diff -= 1
        else:
            for q in sorted(questions_distribution, key=lambda x: x["marks"]):
                if diff >= 0:
                    break
                if q["marks"] > 1:
                    q["marks"] -= 1
                    diff += 1
    
    return questions_distribution

def organize_into_sections(questions: List[Question]) -> List[Dict]:
    """Organize questions into logical sections (A, B, C) based on question types."""
    sections = []
    
    mcq_questions = [q for q in questions if q.question_type in ["MCQ", "True/False", "Fill in the Blanks"]]
    short_questions = [q for q in questions if q.question_type in ["One-line Answer", "Short Answer"]]
    long_questions = [q for q in questions if q.question_type in ["Long Answer", "Descriptive", "Subjective"]]
    
    section_num = 1
    question_num = 1
    
    if mcq_questions:
        sections.append({
            "section_name": f"Section {chr(64 + section_num)}",
            "section_type": "Objective",
            "start_question": question_num,
            "end_question": question_num + len(mcq_questions) - 1,
            "total_marks": sum(q.marks for q in mcq_questions),
            "instructions": "Answer all questions. Each question carries 1 mark."
        })
        question_num += len(mcq_questions)
        section_num += 1
    
    if short_questions:
        sections.append({
            "section_name": f"Section {chr(64 + section_num)}",
            "section_type": "Short Answer",
            "start_question": question_num,
            "end_question": question_num + len(short_questions) - 1,
            "total_marks": sum(q.marks for q in short_questions),
            "instructions": "Answer all questions. Each question carries 2-3 marks."
        })
        question_num += len(short_questions)
        section_num += 1
    
    if long_questions:
        sections.append({
            "section_name": f"Section {chr(64 + section_num)}",
            "section_type": "Long Answer",
            "start_question": question_num,
            "end_question": question_num + len(long_questions) - 1,
            "total_marks": sum(q.marks for q in long_questions),
            "instructions": "Answer all questions. Each question carries 4-5 marks. Write detailed answers."
        })
    
    return sections if sections else None

def generate_answer_key(questions: List[Question]) -> Dict:
    """Generate a comprehensive answer key for the exam."""
    answer_key = {
        "total_marks": sum(q.marks for q in questions),
        "answers": []
    }
    
    for q in questions:
        answer_entry = {
            "question_number": q.question_number,
            "question_type": q.question_type,
            "marks": q.marks
        }
        
        if q.correct_answer:
            answer_entry["correct_answer"] = q.correct_answer
        if q.expected_answer:
            answer_entry["expected_answer"] = q.expected_answer
        if q.options:
            answer_entry["options"] = q.options
        
        answer_key["answers"].append(answer_entry)
    
    return answer_key

def generate_marking_scheme(questions: List[Question]) -> Dict:
    """Generate a detailed marking scheme/rubric."""
    marking_scheme = {
        "total_marks": sum(q.marks for q in questions),
        "distribution": {},
        "rubrics": []
    }
    
    type_marks = {}
    for q in questions:
        q_type = q.question_type
        if q_type not in type_marks:
            type_marks[q_type] = 0
        type_marks[q_type] += q.marks
    
    marking_scheme["distribution"] = type_marks
    
    for q in questions:
        rubric = {
            "question_number": q.question_number,
            "question_type": q.question_type,
            "total_marks": q.marks,
            "allocation": {}
        }
        
        if q.question_type in ["Long Answer", "Descriptive", "Subjective"]:
            if q.marks == 5:
                rubric["allocation"] = {
                    "Content (3 marks)": "Relevant information, accuracy, completeness",
                    "Structure (1 mark)": "Organization, clarity, flow",
                    "Language (1 mark)": "Grammar, vocabulary, expression"
                }
            elif q.marks == 4:
                rubric["allocation"] = {
                    "Content (2.5 marks)": "Relevant information, accuracy",
                    "Structure (1 mark)": "Organization, clarity",
                    "Language (0.5 marks)": "Grammar, expression"
                }
        elif q.question_type == "Short Answer":
            rubric["allocation"] = {
                "Correct answer": f"{q.marks} marks",
                "Partial answer": f"{q.marks * 0.5} marks",
                "Wrong answer": "0 marks"
            }
        else:
            rubric["allocation"] = {
                "Correct answer": f"{q.marks} mark",
                "Wrong answer": "0 marks"
            }
        
        marking_scheme["rubrics"].append(rubric)
    
    return marking_scheme

@app.get("/iks_categories")
async def get_iks_categories():
    """Get all IKS categories."""
    return {
        "categories": {
            cat: {
                "name": info["name"],
                "domains": list(info["domains"].keys())
            }
            for cat, info in IKS_CATEGORIES.items()
        }
    }

@app.get("/iks_domains/{category}")
async def get_iks_domains(category: str):
    """Get domains for a specific IKS category."""
    if category not in IKS_CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid IKS category")
    
    return {
        "category": category,
        "category_name": IKS_CATEGORIES[category]["name"],
        "domains": {
            domain: description
            for domain, description in IKS_CATEGORIES[category]["domains"].items()
        }
    }

@app.post("/generate_exam", response_model=ExamPaper)
async def generate_exam(
    class_level: str = Form(...),
    question_count: int = Form(...),
    difficulty: str = Form(...),
    total_marks: float = Form(...),
    question_types: str = Form(...),
    material_text: str = Form(None),  # Optional if using module_id
    module_id: str = Form(None),  # Optional if using material_text
    iks_category: str = Form(...),
    iks_domain: str = Form(...),
    topic: str = Form(None),
    exam_date: str = Form(None),
    duration: str = Form(None),
    instructions: str = Form(None),
    organize_sections: str = Form("false")
):
    """Generate exam questions based on uploaded material and IKS parameters."""
    try:
        if not openrouter_client:
            raise HTTPException(status_code=503, detail="OpenRouter client not initialized.")
        
        # Validate inputs
        if class_level not in CLASS_CONFIG:
            raise HTTPException(status_code=400, detail=f"Invalid class level. Must be between 1-12.")
        
        if question_count not in [5, 10, 15, 20]:
            raise HTTPException(status_code=400, detail="Question count must be 5, 10, 15, or 20.")
        
        if difficulty not in ["easy", "moderate", "hard"]:
            raise HTTPException(status_code=400, detail="Difficulty must be easy, moderate, or hard.")
        
        if total_marks <= 0:
            raise HTTPException(status_code=400, detail="Total marks must be positive.")
        
        if iks_category not in IKS_CATEGORIES:
            raise HTTPException(status_code=400, detail="Invalid IKS category.")
        
        if iks_domain not in IKS_CATEGORIES[iks_category]["domains"]:
            raise HTTPException(status_code=400, detail="Invalid IKS domain for selected category.")
        
        # Parse question types
        try:
            selected_types = json.loads(question_types)
            if not isinstance(selected_types, list) or len(selected_types) == 0:
                raise ValueError("Question types must be a non-empty list")
        except json.JSONDecodeError:
            raise HTTPException(status_code=400, detail="Invalid question types format. Must be a JSON array.")
        
        valid_types = ["MCQ", "True/False", "Fill in the Blanks", "One-line Answer", 
                      "Short Answer", "Long Answer", "Descriptive", "Subjective"]
        for q_type in selected_types:
            if q_type not in valid_types:
                raise HTTPException(status_code=400, detail=f"Invalid question type: {q_type}")
        
        # Get material text - either from uploaded PDF or from module
        if module_id:
            # Fetch content from module
            try:
                material_text = get_module_content_text(class_level, module_id)
            except ValueError as e:
                raise HTTPException(status_code=400, detail=str(e))
        elif material_text:
            # Use provided material text
            if len(material_text.strip()) < 100:
                raise HTTPException(status_code=400, detail="Material text is too short. Please upload a valid PDF with sufficient content.")
        else:
            raise HTTPException(status_code=400, detail="Either upload a PDF or select a module from MyGurukul materials.")
        
        # Distribute question types and marks
        question_types_list = (selected_types * ((question_count // len(selected_types)) + 1))[:question_count]
        questions_distribution = distribute_marks_by_type(total_marks, question_count, question_types_list)
        
        # Get class configuration
        class_config = CLASS_CONFIG[class_level]
        age_group = class_config["age_group"]
        language_level = class_config["language_level"]
        max_sentence_length = class_config["max_sentence_length"]
        
        # Get IKS domain description
        iks_domain_description = IKS_CATEGORIES[iks_category]["domains"][iks_domain]
        
        # Truncate material text
        material_context = material_text[:8000] if len(material_text) > 8000 else material_text
        
        # Build system prompt for IKS-based question generation
        system_prompt = f"""You are an expert educational content creator specializing in Indian Knowledge Systems (IKS) and creating age-appropriate exam questions based on traditional Indian knowledge traditions.

Your task is to generate {question_count} high-quality exam questions based on the provided study material from Indian Knowledge Systems.

IKS CONTEXT:
- Category: {iks_category} ({IKS_CATEGORIES[iks_category]['name']})
- Domain: {iks_domain}
- Domain Description: {iks_domain_description}
{f"- Specific Topic: {topic}" if topic else ""}

CLASS INFORMATION:
- Class Level: {class_level}
- Age Group: {age_group}
- Language Complexity: {language_level}
- Maximum Sentence Length: {max_sentence_length} words
- Difficulty Level: {difficulty.upper()}

IKS FOCUS:
- All questions MUST be based on Indian Knowledge Systems (IKS) traditions
- Questions should reflect the depth and wisdom of traditional Indian knowledge
- Use appropriate Sanskrit terms where relevant, with clear explanations in simple language
- Connect IKS concepts to practical understanding and application
- Maintain respect for traditional knowledge while making it accessible to students
- Questions should encourage critical thinking about IKS principles and their relevance
- When using Sanskrit terms, provide transliteration and simple explanations

QUESTION GENERATION GUIDELINES:
1. All questions MUST be based ONLY on the provided study material from IKS
2. Use age-appropriate language suitable for {age_group} students
3. Keep sentences simple and clear (max {max_sentence_length} words per sentence)
4. For MCQ questions: Provide 4 options (A, B, C, D) with only ONE correct answer
5. For True/False: Provide clear statements that can be definitively answered from the material
6. For Short Answer: Questions should be answerable in 2-3 sentences
7. For Long Answer: Questions should require detailed explanation (4-5 sentences minimum)
8. Ensure questions test understanding of IKS concepts, not just memorization
9. Vary question complexity based on difficulty level:
   - EASY: Direct recall, basic understanding of IKS concepts
   - MODERATE: Application of IKS principles, analysis of traditional knowledge
   - HARD: Synthesis of IKS ideas, evaluation, critical thinking about traditional systems
10. When referencing Sanskrit terms, use proper transliteration and provide context

QUESTION DISTRIBUTION WITH MARKS:
{json.dumps([{"question_number": i+1, "type": q["question_type"], "marks": q["marks"]} for i, q in enumerate(questions_distribution)], indent=2)}

MARKS DISTRIBUTION RULES:
- 1 mark questions (MCQ, True/False, Fill in the Blanks, One-line Answer): Simple, direct questions requiring brief answers
- 2-3 mark questions (Short Answer): Require 2-3 sentence explanations
- 4-5 mark questions (Long Answer, Descriptive, Subjective): Require detailed explanations (4-5 sentences minimum), analysis, and critical thinking

RESPONSE FORMAT (JSON):
{{
  "questions": [
    {{
      "question_number": 1,
      "question_text": "Question text here",
      "question_type": "MCQ",
      "marks": 1,
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_answer": "A",
      "expected_answer": "Expected answer explanation"
    }}
  ]
}}

IMPORTANT:
- Generate exactly {question_count} questions
- Follow the question type and marks distribution exactly as provided above
- Match the marks assigned to each question type (1 mark = brief, 2-3 marks = short explanation, 4-5 marks = detailed answer)
- All questions must be answerable from the provided IKS material
- Use simple, clear language appropriate for {age_group}
- Ensure questions are fair and test genuine understanding of IKS concepts
- For Fill in the Blanks: Provide the question with blank spaces and the correct answer
- For One-line Answer: Questions should be answerable in a single sentence
- Always maintain focus on Indian Knowledge Systems and traditional knowledge traditions
- When using Sanskrit terms, ensure they are properly transliterated and explained"""

        user_prompt = f"""Generate {question_count} exam questions based on the following study material from Indian Knowledge Systems:

--- STUDY MATERIAL START ---
{material_context}
--- STUDY MATERIAL END ---

Generate questions following the guidelines above. Return ONLY valid JSON, no additional text."""

        # Generate questions using AI
        async def make_question_request():
            return await asyncio.to_thread(
                openrouter_client.chat.completions.create,
                model="tngtech/deepseek-r1t2-chimera:free",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                max_tokens=4000,
                temperature=0.7,
                response_format={"type": "json_object"}
            )
        
        completion = await retry_api_call(make_question_request)
        
        if not completion.choices or not completion.choices[0].message.content:
            raise ValueError("Empty response from question generation model")
        
        response_content = completion.choices[0].message.content.strip()
        
        # Parse JSON response
        try:
            question_data = json.loads(response_content)
            questions_list = question_data.get("questions", [])
            
            if len(questions_list) != question_count:
                print(f"Warning: Generated {len(questions_list)} questions, expected {question_count}")
            
            # Validate and format questions
            formatted_questions = []
            for idx, q in enumerate(questions_list[:question_count], 1):
                assigned_marks = questions_distribution[idx - 1]["marks"] if idx <= len(questions_distribution) else 1
                question_marks = float(q.get("marks", assigned_marks))
                
                question = Question(
                    question_number=idx,
                    question_text=q.get("question_text", ""),
                    question_type=q.get("question_type", questions_distribution[idx - 1]["question_type"] if idx <= len(questions_distribution) else "Short Answer"),
                    marks=question_marks,
                    options=q.get("options"),
                    correct_answer=q.get("correct_answer"),
                    expected_answer=q.get("expected_answer")
                )
                formatted_questions.append(question)
            
            # Create exam paper
            exam_id = str(uuid.uuid4())
            calculated_total_marks = sum(q.marks for q in formatted_questions)
            
            # Organize questions into sections if requested
            sections = None
            if organize_sections and organize_sections.lower() == "true":
                sections = organize_into_sections(formatted_questions)
            
            # Generate answer key and marking scheme
            answer_key = generate_answer_key(formatted_questions)
            marking_scheme = generate_marking_scheme(formatted_questions)
            
            exam_paper = ExamPaper(
                exam_id=exam_id,
                class_level=class_level,
                total_questions=len(formatted_questions),
                total_marks=calculated_total_marks,
                difficulty=difficulty,
                generated_at=datetime.now().isoformat(),
                questions=formatted_questions,
                iks_category=iks_category,
                iks_domain=iks_domain,
                topic=topic,
                exam_date=exam_date,
                duration=duration,
                instructions=instructions,
                sections=sections,
                answer_key=answer_key,
                marking_scheme=marking_scheme
            )
            
            return exam_paper
            
        except json.JSONDecodeError as e:
            print(f"Failed to parse question generation response: {e}")
            print(f"Raw response: {response_content[:500]}")
            raise HTTPException(
                status_code=502,
                detail="Failed to parse question generation response. Please try again."
            )
    
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error generating exam: {str(e)}")
        print(f"Traceback: {traceback.format_exc()}")
        raise HTTPException(
            status_code=500,
            detail=f"Error generating exam: {str(e)}"
        )

@app.post("/upload_and_extract")
async def upload_and_extract_pdf(file: UploadFile = File(...)):
    """Upload PDF file and extract text content."""
    try:
        if not file.filename.endswith('.pdf'):
            raise HTTPException(status_code=400, detail="Only PDF files are supported.")
        
        with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp_file:
            content = await file.read()
            tmp_file.write(content)
            tmp_file_path = tmp_file.name
        
        try:
            extracted_text = extract_text_from_pdf(tmp_file_path)
            
            if not extracted_text or len(extracted_text.strip()) < 100:
                raise HTTPException(
                    status_code=400,
                    detail="Could not extract sufficient text from PDF. The PDF might be image-based, corrupted, or empty."
                )
            
            return {
                "success": True,
                "text": extracted_text,
                "text_length": len(extracted_text),
                "filename": file.filename
            }
        
        finally:
            if os.path.exists(tmp_file_path):
                os.unlink(tmp_file_path)
    
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error processing PDF: {str(e)}")
        print(f"Traceback: {traceback.format_exc()}")
        raise HTTPException(
            status_code=500,
            detail=f"Error processing PDF: {str(e)}"
        )

@app.get("/class_info/{class_level}")
async def get_class_info(class_level: str):
    """Get information about a specific class level."""
    if class_level not in CLASS_CONFIG:
        raise HTTPException(status_code=400, detail=f"Invalid class level. Must be between 1-12.")
    
    return {
        "class_level": class_level,
        **CLASS_CONFIG[class_level]
    }

@app.get("/class_configs")
async def get_all_class_configs():
    """Get all class configurations."""
    return CLASS_CONFIG

def load_class_data(class_level: str) -> Optional[Dict]:
    """Load class data from JSON file. Works for all classes (1-12)."""
    try:
        # Get the directory where this script is located
        script_dir = Path(__file__).parent.resolve()
        
        # Try multiple path resolution strategies
        possible_paths = [
            # Strategy 1: From backend directory, go up one level to project root
            script_dir.parent / "data" / f"class{class_level}.json",
            # Strategy 2: From current working directory
            Path.cwd() / "data" / f"class{class_level}.json",
            # Strategy 3: Absolute path from script location
            script_dir / ".." / "data" / f"class{class_level}.json",
            # Strategy 4: Try relative to current working directory if it's the project root
            Path.cwd() / "data" / f"class{class_level}.json" if (Path.cwd() / "data").exists() else None,
        ]
        
        # Remove None values
        possible_paths = [p for p in possible_paths if p is not None]
        
        data_file = None
        for path in possible_paths:
            try:
                resolved_path = path.resolve()
                if resolved_path.exists() and resolved_path.is_file():
                    data_file = resolved_path
                    print(f"Found class {class_level} data file at: {data_file}")
                    break
            except (OSError, ValueError) as e:
                # Path resolution failed, try next
                continue
        
        if not data_file or not data_file.exists():
            print(f"ERROR: Data file not found for class {class_level}")
            print(f"Tried paths:")
            for path in possible_paths:
                try:
                    print(f"  - {path.resolve()}")
                except:
                    print(f"  - {path} (invalid)")
            print(f"Script dir: {script_dir}")
            print(f"Current working dir: {Path.cwd()}")
            return None
        
        print(f"Loading class {class_level} data from: {data_file}")
        with open(data_file, "r", encoding="utf-8") as f:
            data = json.load(f)
            
            # Verify the data structure
            if not isinstance(data, dict):
                print(f"ERROR: Invalid data format in class {class_level} JSON file")
                return None
            
            # Check if modules exist and count ALL modules from ALL courses
            modules = data.get("modules", {})
            total_modules = 0
            for course_id, course_modules in modules.items():
                if isinstance(course_modules, list):
                    total_modules += len(course_modules)
                    print(f"  Course {course_id}: {len(course_modules)} modules")
            print(f"Successfully loaded class {class_level} data: {total_modules} total modules found across {len(modules)} courses")
            
            return data
    except FileNotFoundError as e:
        print(f"ERROR: File not found for class {class_level}: {e}")
        return None
    except json.JSONDecodeError as e:
        print(f"ERROR: Invalid JSON in class {class_level} file: {e}")
        return None
    except Exception as e:
        print(f"ERROR: Unexpected error loading class {class_level} data: {e}")
        import traceback
        traceback.print_exc()
        return None

def map_iks_domain_to_module_title(iks_domain: str) -> List[str]:
    """Map IKS domain to possible module title patterns."""
    domain_mapping = {
        "Veda–Jñāna": ["Veda–Jñāna", "Veda-Jñāna", "Veda Jñāna"],
        "Vedāṅga–Śikṣā": ["Vedāṅga–Śikṣā", "Vedanga", "Vedanga-Siksha"],
        "Upāṅga–Vidya": ["Upāṅga", "Upanga"],
        "Ṣaḍ–Darśana": ["Ṣaḍ–Darśana", "Shat-Darshana", "Six Darśana"],
        "Itihāsa–Purāṇa": ["Itihāsa–Purāṇa", "Itihasa-Purana", "Itihasa"],
        "Dharma–Śāstra": ["Dharma–Śāstra", "Dharma Shastra"],
        "Artha–Śāstra": ["Artha–Śāstra", "Artha Shastra"],
        "Āyurveda": ["Āyurveda", "Ayurveda", "Āyurveda–Siddhānta"],
        "Yoga–Śāstra": ["Yoga–Śāstra", "Yoga Shastra", "Yoga"],
        "Manas–Śāstra": ["Manas–Śāstra", "Manas Shastra"],
        "Sattva–Jīvana": ["Sattva–Jīvana", "Sattva Jivana"],
        "Gaṇita–Śāstra": ["Gaṇita–Śāstra", "Ganita Shastra", "Gaṇita"],
        "Jyotiṣa–Gaṇita": ["Jyotiṣa–Gaṇita", "Jyotisha Ganita", "Jyotiṣa"],
        "Kr̥ṣi–Vṛkṣa–Śāstra": ["Kr̥ṣi", "Krish", "Agriculture"],
        "Jala–Yantra–Śāstra": ["Jala", "Water"],
        "Pāka–Rasa–Śāstra": ["Pāka", "Rasa"],
        "Dhātu–Tantra": ["Dhātu", "Metallurgy"],
        "Vāstu–Śilpa–Śāstra": ["Vāstu", "Vastu"],
        "Gavya–Śāstra": ["Gavya", "Animal"],
        "Nāṭya–Śāstra": ["Nāṭya–Śāstra", "Nāṭya-Śāstra", "Natya Shastra", "Natya-Shastra", "Nāṭya", "Natya"],
        "Gāndharva–Vidya": ["Gāndharva", "Gandharva", "Music"],
        "Śilpa–Śāstra": ["Śilpa", "Shilpa"],
        "Saṃskāra–Utsava": ["Saṃskāra", "Sanskara", "Festival"],
        "Paurāṇika Katha–Paramparā": ["Paurāṇika", "Pauranika", "Katha"],
        "Bhāṣā–Vyākaraṇa": ["Bhāṣā", "Bhasha", "Vyakarana"],
        "Loka–Sāhitya": ["Loka", "Lok", "Folk"],
        "Dharma–Nīti–Śāstra": ["Dharma–Nīti–Śāstra", "Dharma-Niti", "Dharma Niti"],
        "Nṛpati–Nīti": ["Nṛpati", "Nripati", "Leadership"],
        "Vāda–Tarka–Śāstra": ["Vāda", "Vada", "Tarka"],
        "Jāti–Jñāna": ["Jāti", "Jati", "Community"],
        "Bhārata–Khaṇḍa Punyabhūmi": ["Bhārata–Khaṇḍa", "Bharata Khand", "Geography"],
        "Nālandā–Takṣaśilā Paramparā": ["Nālandā", "Nalanda", "Takshashila"],
        "Tīrtha–Mārga": ["Tīrtha", "Tirtha", "Pilgrimage"],
        "Jāti–Deśa–Saṃskṛti": ["Jāti–Deśa", "Regional", "Culture"]
    }
    return domain_mapping.get(iks_domain, [iks_domain])

def extract_iks_categories_and_domains(class_data: Dict) -> Dict:
    """Extract unique IKS categories and domains from class modules."""
    categories_domains = {}
    
    if not class_data or "modules" not in class_data:
        return categories_domains
    
    # Get ALL courses, not just COURSE001
    all_modules = []
    modules_dict = class_data.get("modules", {})
    
    for course_id, course_modules in modules_dict.items():
        if isinstance(course_modules, list):
            all_modules.extend(course_modules)
            print(f"Found {len(course_modules)} modules in {course_id}")
    
    print(f"Total modules across all courses: {len(all_modules)}")
    
    # Map domains to their categories based on the IKS structure
    domain_to_category = {
        "Veda–Jñāna": "Category 1 – Śāstra–Mūla Jñāna Paramparā",
        "Vedāṅga–Śikṣā": "Category 1 – Śāstra–Mūla Jñāna Paramparā",
        "Upāṅga–Vidya": "Category 1 – Śāstra–Mūla Jñāna Paramparā",
        "Ṣaḍ–Darśana": "Category 1 – Śāstra–Mūla Jñāna Paramparā",
        "Itihāsa–Purāṇa": "Category 1 – Śāstra–Mūla Jñāna Paramparā",
        "Dharma–Śāstra": "Category 1 – Śāstra–Mūla Jñāna Paramparā",
        "Artha–Śāstra": "Category 1 – Śāstra–Mūla Jñāna Paramparā",
        "Āyurveda": "Category 2 – Ārogya–Vidyā",
        "Yoga–Śāstra": "Category 2 – Ārogya–Vidyā",
        "Manas–Śāstra": "Category 2 – Ārogya–Vidyā",
        "Sattva–Jīvana": "Category 2 – Ārogya–Vidyā",
        "Gaṇita–Śāstra": "Category 3 – Vijñāna–Tattva",
        "Jyotiṣa–Gaṇita": "Category 3 – Vijñāna–Tattva",
        "Kr̥ṣi–Vṛkṣa–Śāstra": "Category 3 – Vijñāna–Tattva",
        "Jala–Yantra–Śāstra": "Category 3 – Vijñāna–Tattva",
        "Pāka–Rasa–Śāstra": "Category 3 – Vijñāna–Tattva",
        "Dhātu–Tantra": "Category 3 – Vijñāna–Tattva",
        "Vāstu–Śilpa–Śāstra": "Category 3 – Vijñāna–Tattva",
        "Gavya–Śāstra": "Category 3 – Vijñāna–Tattva",
        "Nāṭya–Śāstra": "Category 4 – Kalā–Saṃskṛti",
        "Gāndharva–Vidya": "Category 4 – Kalā–Saṃskṛti",
        "Śilpa–Śāstra": "Category 4 – Kalā–Saṃskṛti",
        "Saṃskāra–Utsava": "Category 4 – Kalā–Saṃskṛti",
        "Paurāṇika Katha–Paramparā": "Category 5 – Vāṅmaya–Paramparā",
        "Bhāṣā–Vyākaraṇa": "Category 5 – Vāṅmaya–Paramparā",
        "Loka–Sāhitya": "Category 5 – Vāṅmaya–Paramparā",
        "Dharma–Nīti–Śāstra": "Category 6 – Samāja–Nīti",
        "Nṛpati–Nīti": "Category 6 – Samāja–Nīti",
        "Vāda–Tarka–Śāstra": "Category 6 – Samāja–Nīti",
        "Jāti–Jñāna": "Category 6 – Samāja–Nīti",
        "Bhārata–Khaṇḍa Punyabhūmi": "Category 7 – Bhārata–Itihāsa–Bhūgola",
        "Nālandā–Takṣaśilā Paramparā": "Category 7 – Bhārata–Itihāsa–Bhūgola",
        "Tīrtha–Mārga": "Category 7 – Bhārata–Itihāsa–Bhūgola",
        "Jāti–Deśa–Saṃskṛti": "Category 7 – Bhārata–Itihāsa–Bhūgola"
    }
    
    # Extract domains from module titles
    found_domains = set()
    
    def normalize_for_matching(text):
        """Normalize text for domain matching."""
        if not text:
            return ""
        text = text.lower()
        # Replace various dash types
        text = text.replace('\u2013', '-').replace('\u2014', '-').replace('\u2015', '-')
        # Remove extra whitespace
        text = ' '.join(text.split())
        return text
    
    for module in all_modules:
        title = module.get("title", "")
        if not title:
            continue
        
        title_normalized = normalize_for_matching(title)
        
        # Try to extract domain from title
        # Common patterns: "Domain — Description" or "Domain (Description)" or "Domain - Description"
        for domain, category in domain_to_category.items():
            domain_normalized = normalize_for_matching(domain)
            
            # Strategy 1: Direct match
            if domain_normalized in title_normalized:
                found_domains.add(domain)
                continue
            
            # Strategy 2: Match core domain name (remove dashes/spaces)
            domain_core = domain_normalized.replace('-', '').replace(' ', '')
            title_core = title_normalized.replace('-', '').replace(' ', '')
            if domain_core and len(domain_core) > 3 and domain_core in title_core:
                found_domains.add(domain)
                continue
            
            # Strategy 3: Check if title starts with domain (common pattern)
            # Extract text before "—" or "("
            title_prefix = title_normalized
            for separator in ['—', '-', '(']:
                if separator in title_prefix:
                    title_prefix = title_prefix.split(separator)[0].strip()
            
            if domain_normalized in title_prefix or domain_core in normalize_for_matching(title_prefix).replace('-', '').replace(' ', ''):
                found_domains.add(domain)
    
    # Group domains by category
    for domain in found_domains:
        category = domain_to_category.get(domain, "Other")
        if category not in categories_domains:
            categories_domains[category] = []
        if domain not in categories_domains[category]:
            categories_domains[category].append(domain)
    
    # Sort domains within each category
    for category in categories_domains:
        categories_domains[category].sort()
    
    # Debug: Print summary
    total_domains = sum(len(domains) for domains in categories_domains.values())
    print(f"IKS Extraction Summary: {total_domains} unique domains found across {len(categories_domains)} categories")
    for category, domains in categories_domains.items():
        print(f"  {category}: {len(domains)} domains")
    
    return categories_domains

@app.get("/iks_categories_domains/{class_level}")
async def get_iks_categories_domains(class_level: str):
    """Get IKS categories and domains available for a specific class."""
    try:
        if class_level not in CLASS_CONFIG:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid class level: {class_level}"
            )
        
        class_data = load_class_data(class_level)
        if not class_data:
            raise HTTPException(
                status_code=404,
                detail=f"No class data found for class {class_level}"
            )
        
        categories_domains = extract_iks_categories_and_domains(class_data)
        
        return {
            "class_level": class_level,
            "categories_domains": categories_domains
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error getting IKS categories/domains: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail=f"Error loading IKS data: {str(e)}"
        )

@app.get("/available_modules/{class_level}")
async def get_available_modules(class_level: str, iks_domain: Optional[str] = None):
    """Get available modules for a class, optionally filtered by IKS domain. Works for all classes (1-12)."""
    try:
        print(f"Request: class_level={class_level}, iks_domain={iks_domain}")
        
        # Validate class level
        if class_level not in CLASS_CONFIG:
            raise HTTPException(
                status_code=400, 
                detail=f"Invalid class level: {class_level}. Must be between 1-12."
            )
        
        # Load class data
        class_data = load_class_data(class_level)
        if not class_data:
            error_msg = f"No class data found for class {class_level}. Please ensure class{class_level}.json exists in the data folder."
            print(f"ERROR: {error_msg}")
            raise HTTPException(status_code=404, detail=error_msg)
        
        # Extract modules from ALL courses
        modules_dict = class_data.get("modules", {})
        if not modules_dict:
            print(f"WARNING: No 'modules' key found in class {class_level} data")
            return {"modules": []}
        
        # Get ALL modules from ALL courses
        all_modules = []
        for course_id, course_modules in modules_dict.items():
            if isinstance(course_modules, list):
                # Tag each module with its course ID for tracking
                for module in course_modules:
                    if isinstance(module, dict):
                        module['_source_course'] = course_id
                all_modules.extend(course_modules)
                print(f"Found {len(course_modules)} modules in {course_id}")
        
        print(f"Total modules across all courses: {len(all_modules)}")
        
        if not all_modules:
            print(f"WARNING: No modules found in class {class_level} data")
            return {"modules": []}
        
        modules = []
        for module in all_modules:
            try:
                module_title = module.get("title", "")
                module_id = module.get("id", "")
                
                if not module_id:
                    print(f"WARNING: Module missing ID, skipping: {module_title}")
                    continue
                
                # If domain filter is provided, check if module matches
                if iks_domain:
                    domain_patterns = map_iks_domain_to_module_title(iks_domain)
                    
                    # Normalize both strings for better matching
                    def normalize_text(text):
                        if not text:
                            return ""
                        text = str(text).lower()
                        # Replace various dash/em-dash types with standard hyphen
                        # Unicode: – (en-dash U+2013), — (em-dash U+2014), - (hyphen U+002D)
                        text = text.replace('\u2013', '-')  # en-dash
                        text = text.replace('\u2014', '-')  # em-dash
                        text = text.replace('\u2015', '-')  # horizontal bar
                        # Remove extra whitespace
                        text = ' '.join(text.split())
                        return text
                    
                    module_title_normalized = normalize_text(module_title)
                    matches = False
                    matched_pattern = None
                    
                    for pattern in domain_patterns:
                        if not pattern:
                            continue
                        pattern_normalized = normalize_text(pattern)
                        
                        # Strategy 1: Direct substring match (handles parentheses and extra text)
                        if pattern_normalized in module_title_normalized:
                            matches = True
                            matched_pattern = pattern
                            break
                        
                        # Strategy 2: Match core domain name (remove dashes and spaces)
                        pattern_core = pattern_normalized.replace('-', '').replace(' ', '').strip()
                        title_core = module_title_normalized.replace('-', '').replace(' ', '').strip()
                        if pattern_core and len(pattern_core) > 3 and pattern_core in title_core:
                            matches = True
                            matched_pattern = pattern
                            break
                        
                        # Strategy 3: Match first significant word (for compound names)
                        pattern_words = [w for w in pattern_normalized.split() if len(w) > 2]
                        if pattern_words:
                            first_word = pattern_words[0]
                            if first_word in module_title_normalized:
                                matches = True
                                matched_pattern = pattern
                                break
                    
                    if not matches:
                        print(f"  ✗ Module '{module_title}' does not match domain '{iks_domain}'")
                        print(f"    Tried patterns: {domain_patterns}")
                        print(f"    Normalized title: '{module_title_normalized}'")
                        continue
                    else:
                        print(f"  ✓ Module '{module_title}' matches domain '{iks_domain}' (pattern: {matched_pattern})")
                
                # Extract text content from materials
                materials = module.get("materials", [])
                text_content = []
                for material in materials:
                    if material.get("type") == "text":
                        content = material.get("content", "")
                        title = material.get("title", "")
                        if content:
                            text_content.append(f"{title}\n\n{content}")
                
                full_text = "\n\n".join(text_content)
                
                modules.append({
                    "id": module_id,
                    "title": module_title,
                    "order": module.get("order", 0),
                    "subModule": module.get("subModule", ""),
                    "course": module.get("_source_course", "COURSE001"),  # Track which course
                    "text_content": full_text,
                    "text_length": len(full_text)
                })
            except Exception as e:
                print(f"ERROR processing module: {e}")
                continue
        
        print(f"Returning {len(modules)} modules for class {class_level}")
        return {"modules": modules}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error in get_available_modules: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=500, 
            detail=f"Error loading modules for class {class_level}: {str(e)}"
        )

def get_module_content_text(class_level: str, module_id: str) -> str:
    """Get full text content of a specific module. Searches ALL courses."""
    class_data = load_class_data(class_level)
    if not class_data:
        raise ValueError("Class data not found")
    
    # Search ALL courses, not just COURSE001
    modules_dict = class_data.get("modules", {})
    
    for course_id, course_modules in modules_dict.items():
        if not isinstance(course_modules, list):
            continue
        
        for module in course_modules:
            if module.get("id") == module_id:
                materials = module.get("materials", [])
                text_content = []
                for material in materials:
                    if material.get("type") == "text":
                        content = material.get("content", "")
                        title = material.get("title", "")
                        if content:
                            text_content.append(f"{title}\n\n{content}")
                
                full_text = "\n\n".join(text_content)
                
                if not full_text or len(full_text.strip()) < 100:
                    raise ValueError("Module content is too short for exam generation")
                
                print(f"Found module {module_id} in {course_id}")
                return full_text
    
    raise ValueError(f"Module {module_id} not found in class {class_level}")

@app.get("/module_content/{class_level}/{module_id}")
async def get_module_content_endpoint(class_level: str, module_id: str):
    """Get full text content of a specific module. Searches ALL courses."""
    if class_level not in CLASS_CONFIG:
        raise HTTPException(status_code=400, detail="Invalid class level")
    
    try:
        text_content = get_module_content_text(class_level, module_id)
        class_data = load_class_data(class_level)
        
        # Search ALL courses for module info
        modules_dict = class_data.get("modules", {})
        
        for course_id, course_modules in modules_dict.items():
            if not isinstance(course_modules, list):
                continue
            
            for module in course_modules:
                if module.get("id") == module_id:
                    return {
                        "module_id": module_id,
                        "title": module.get("title", ""),
                        "subModule": module.get("subModule", ""),
                        "course": course_id,
                        "text_content": text_content,
                        "text_length": len(text_content)
                    }
        
        raise HTTPException(status_code=404, detail="Module not found")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

# Activity types based on age groups
ACTIVITY_TYPES_BY_AGE = {
    "very_simple": ["Drawing", "Coloring", "Simple Craft", "Story Listening", "Singing", "Dancing", "Role Play"],
    "simple": ["Drawing", "Coloring", "Craft", "Story Writing", "Poem Writing", "Poster Making", "Model Making", "Presentation"],
    "moderate": ["Essay Writing", "Project Work", "Research", "Presentation", "Debate", "Drama", "Art Work", "Model Making"],
    "moderate_high": ["Essay Writing", "Research Paper", "Project Work", "Presentation", "Debate", "Drama", "Art Work", "Case Study"],
    "high": ["Research Paper", "Essay Writing", "Project Work", "Presentation", "Debate", "Case Study", "Analysis", "Creative Writing"],
    "very_high": ["Research Paper", "Thesis Writing", "Project Work", "Presentation", "Debate", "Case Study", "Critical Analysis", "Creative Writing"]
}

class Activity(BaseModel):
    activity_number: int
    activity_title: str
    activity_type: str
    activity_description: str
    instructions: str
    materials_needed: Optional[List[str]] = None
    duration: Optional[str] = None
    learning_outcomes: Optional[List[str]] = None
    assessment_criteria: Optional[List[str]] = None
    example_or_template: Optional[str] = None
    
    @classmethod
    def from_dict(cls, data: Dict):
        """Create Activity from dict, handling instructions as either string or list."""
        # Convert instructions from list to string if needed
        instructions = data.get("instructions", "")
        if isinstance(instructions, list):
            # Join list items with newlines
            # Check if items are already numbered
            formatted_steps = []
            for i, step in enumerate(instructions):
                step_str = str(step).strip()
                # If step already starts with a number, use as-is
                if step_str and step_str[0].isdigit():
                    formatted_steps.append(step_str)
                else:
                    # Add numbering
                    formatted_steps.append(f"{i+1}. {step_str}")
            instructions = "\n".join(formatted_steps)
        elif not isinstance(instructions, str):
            instructions = str(instructions)
        
        # Ensure other list fields are properly formatted
        materials_needed = data.get("materials_needed")
        if materials_needed and not isinstance(materials_needed, list):
            materials_needed = [materials_needed] if materials_needed else None
        
        learning_outcomes = data.get("learning_outcomes")
        if learning_outcomes and not isinstance(learning_outcomes, list):
            learning_outcomes = [learning_outcomes] if learning_outcomes else None
        
        assessment_criteria = data.get("assessment_criteria")
        if assessment_criteria and not isinstance(assessment_criteria, list):
            assessment_criteria = [assessment_criteria] if assessment_criteria else None
        
        return cls(
            activity_number=data.get("activity_number", 1),
            activity_title=data.get("activity_title", ""),
            activity_type=data.get("activity_type", "General"),
            activity_description=data.get("activity_description", ""),
            instructions=instructions,
            materials_needed=materials_needed,
            duration=data.get("duration"),
            learning_outcomes=learning_outcomes,
            assessment_criteria=assessment_criteria,
            example_or_template=data.get("example_or_template")
        )

class ActivitySheet(BaseModel):
    activity_id: str
    class_level: str
    total_activities: int
    generated_at: str
    activities: List[Activity]
    iks_category: Optional[str] = None
    iks_domain: Optional[str] = None
    topic: Optional[str] = None
    theme: Optional[str] = None

@app.post("/generate_activities", response_model=ActivitySheet)
async def generate_activities(
    class_level: str = Form(...),
    activity_count: int = Form(...),
    iks_category: str = Form(...),
    iks_domain: str = Form(...),
    topic: str = Form(None),
    material_text: str = Form(None),
    module_id: str = Form(None),
    theme: str = Form(None)
):
    """Generate fun and engaging activities based on IKS content and age group."""
    try:
        if not openrouter_client:
            raise HTTPException(status_code=503, detail="OpenRouter client not initialized.")
        
        # Validate inputs
        if class_level not in CLASS_CONFIG:
            raise HTTPException(status_code=400, detail=f"Invalid class level. Must be between 1-12.")
        
        if activity_count not in [1, 2, 3, 4, 5]:
            raise HTTPException(status_code=400, detail="Activity count must be between 1-5.")
        
        if iks_category not in IKS_CATEGORIES:
            raise HTTPException(status_code=400, detail="Invalid IKS category.")
        
        if iks_domain not in IKS_CATEGORIES[iks_category]["domains"]:
            raise HTTPException(status_code=400, detail="Invalid IKS domain for selected category.")
        
        # Get material text - either from uploaded PDF or from module
        if module_id:
            try:
                material_text = get_module_content_text(class_level, module_id)
            except ValueError as e:
                raise HTTPException(status_code=400, detail=str(e))
        elif material_text:
            if len(material_text.strip()) < 100:
                raise HTTPException(status_code=400, detail="Material text is too short. Please upload a valid PDF with sufficient content.")
        else:
            raise HTTPException(status_code=400, detail="Either upload a PDF or select a module from MyGurukul materials.")
        
        # Get class configuration
        class_config = CLASS_CONFIG[class_level]
        age_group = class_config["age_group"]
        complexity = class_config["complexity"]
        language_level = class_config["language_level"]
        max_sentence_length = class_config["max_sentence_length"]
        
        # Get available activity types for this age group
        available_activity_types = ACTIVITY_TYPES_BY_AGE.get(complexity, ["Drawing", "Craft", "Writing", "Presentation"])
        
        # Get IKS domain description
        iks_domain_description = IKS_CATEGORIES[iks_category]["domains"][iks_domain]
        
        # Truncate material text
        material_context = material_text[:8000] if len(material_text) > 8000 else material_text
        
        # Build system prompt for activity generation
        system_prompt = f"""You are an expert educational content creator specializing in Indian Knowledge Systems (IKS) and creating age-appropriate, fun, and engaging activities for students.

Your task is to generate {activity_count} exciting and engaging activities based on the provided study material from Indian Knowledge Systems.

IKS CONTEXT:
- Category: {iks_category} ({IKS_CATEGORIES[iks_category]['name']})
- Domain: {iks_domain}
- Domain Description: {iks_domain_description}
{f"- Specific Topic: {topic}" if topic else ""}
{f"- Theme: {theme}" if theme else ""}

CLASS INFORMATION:
- Class Level: {class_level}
- Age Group: {age_group}
- Language Complexity: {language_level}
- Maximum Sentence Length: {max_sentence_length} words
- Complexity Level: {complexity}

ACTIVITY DESIGN PRINCIPLES:
1. Activities MUST be age-appropriate and match the {age_group} age group
2. Activities should be FUN, EXCITING, and ENGAGING - children should feel excited to do them
3. Activities should be based on Indian Knowledge Systems (IKS) traditions
4. Use appropriate Sanskrit terms where relevant, with clear explanations
5. Connect IKS concepts to practical, hands-on learning
6. Make activities visually appealing and interactive
7. Encourage creativity, critical thinking, and exploration

AGE-APPROPRIATE ACTIVITY TYPES:
For {age_group} students (Complexity: {complexity}), suitable activity types include:
{', '.join(available_activity_types)}

ACTIVITY COMPLEXITY GUIDELINES:
- VERY SIMPLE (Classes 1-2): Simple drawing, coloring, basic crafts, story listening, singing, simple role play
- SIMPLE (Classes 3-4): Drawing, coloring, crafts, short story writing, simple poems, poster making, basic models
- MODERATE (Classes 5-7): Essays (1-2 pages), projects, research, presentations, debates, drama, art work
- MODERATE-HIGH (Class 8): Essays (2-3 pages), research papers, projects, presentations, debates, case studies
- HIGH (Classes 9-10): Research papers, essays (2-3 pages), projects, presentations, debates, analysis
- VERY HIGH (Classes 11-12): Research papers, thesis-style writing, complex projects, critical analysis

ACTIVITY STRUCTURE:
Each activity should include:
1. **Activity Title**: Catchy, exciting title that makes children want to do it
2. **Activity Type**: One of the suitable types for this age group
3. **Activity Description**: Engaging description (2-3 sentences) that explains what students will do
4. **Instructions**: Step-by-step instructions as a SINGLE STRING (not a list). Write all steps in one continuous text, using line breaks or numbered format like "1. First step\n2. Second step\n3. Third step" (clear, simple, age-appropriate)
5. **Materials Needed**: List of materials (if any)
6. **Duration**: Estimated time to complete
7. **Learning Outcomes**: What students will learn (2-3 points)
8. **Assessment Criteria**: How the activity will be evaluated (if applicable)
9. **Example/Template**: Provide an example or template if helpful

RESPONSE FORMAT (JSON):
{{
  "activities": [
    {{
      "activity_number": 1,
      "activity_title": "Exciting title here",
      "activity_type": "Drawing/Craft/Writing/etc",
      "activity_description": "Engaging description",
      "instructions": "Step-by-step instructions as a single string (use \\n for line breaks, or write as numbered steps like '1. First step\\n2. Second step')",
      "materials_needed": ["Material 1", "Material 2"],
      "duration": "30 minutes",
      "learning_outcomes": ["Outcome 1", "Outcome 2"],
      "assessment_criteria": ["Criterion 1", "Criterion 2"],
      "example_or_template": "Example or template if applicable"
    }}
  ]
}}

IMPORTANT:
- Generate exactly {activity_count} activities
- Make activities EXCITING and ENGAGING - use enthusiastic language
- Activities should make children feel excited and motivated
- Use age-appropriate language (max {max_sentence_length} words per sentence)
- All activities must be based on the provided IKS material
- Vary activity types to keep it interesting
- Include creative and hands-on elements
- Make instructions clear and easy to follow
- Activities should be fun and educational simultaneously
- Use emojis in titles where appropriate to make them more appealing
- For younger classes: focus on drawing, coloring, crafts, stories
- For older classes: focus on writing, research, presentations, analysis"""

        user_prompt = f"""Generate {activity_count} fun and engaging activities based on the following study material from Indian Knowledge Systems:

--- STUDY MATERIAL START ---
{material_context}
--- STUDY MATERIAL END ---

Generate activities that will excite and engage {age_group} students. Make them feel enthusiastic about learning IKS! Return ONLY valid JSON, no additional text."""

        # Generate activities using AI
        async def make_activity_request():
            return await asyncio.to_thread(
                openrouter_client.chat.completions.create,
                model="tngtech/deepseek-r1t2-chimera:free",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                max_tokens=4000,
                temperature=0.8,  # Higher temperature for more creative activities
                response_format={"type": "json_object"}
            )
        
        completion = await retry_api_call(make_activity_request)
        
        if not completion.choices or not completion.choices[0].message.content:
            raise ValueError("Empty response from activity generation model")
        
        response_content = completion.choices[0].message.content.strip()
        
        # Parse JSON response
        try:
            activity_data = json.loads(response_content)
            activities_list = activity_data.get("activities", [])
            
            if len(activities_list) != activity_count:
                print(f"Warning: Generated {len(activities_list)} activities, expected {activity_count}")
            
            # Validate and format activities
            formatted_activities = []
            for idx, a in enumerate(activities_list[:activity_count], 1):
                # Use from_dict to handle instructions conversion
                activity_data = {
                    "activity_number": idx,
                    "activity_title": a.get("activity_title", f"Activity {idx}"),
                    "activity_type": a.get("activity_type", available_activity_types[0] if available_activity_types else "General"),
                    "activity_description": a.get("activity_description", ""),
                    "instructions": a.get("instructions", ""),
                    "materials_needed": a.get("materials_needed"),
                    "duration": a.get("duration"),
                    "learning_outcomes": a.get("learning_outcomes"),
                    "assessment_criteria": a.get("assessment_criteria"),
                    "example_or_template": a.get("example_or_template")
                }
                activity = Activity.from_dict(activity_data)
                formatted_activities.append(activity)
            
            # Create activity sheet
            activity_id = str(uuid.uuid4())
            
            activity_sheet = ActivitySheet(
                activity_id=activity_id,
                class_level=class_level,
                total_activities=len(formatted_activities),
                generated_at=datetime.now().isoformat(),
                activities=formatted_activities,
                iks_category=iks_category,
                iks_domain=iks_domain,
                topic=topic,
                theme=theme
            )
            
            return activity_sheet
            
        except json.JSONDecodeError as e:
            print(f"Failed to parse activity generation response: {e}")
            print(f"Raw response: {response_content[:500]}")
            raise HTTPException(
                status_code=502,
                detail="Failed to parse activity generation response. Please try again."
            )
    
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error generating activities: {str(e)}")
        print(f"Traceback: {traceback.format_exc()}")
        raise HTTPException(
            status_code=500,
            detail=f"Error generating activities: {str(e)}"
        )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
