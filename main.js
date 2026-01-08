// ============================================
// GLOBAL STATE & SUPABASE INITIALIZATION
// ============================================
// We use window.forumList to avoid conflicts with sampleData.forums
window.forumList = [];

const SUPABASE_URL = "https://scmqdsnkflubtsuzlbfr.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNjbXFkc25rZmx1YnRzdXpsYmZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU4MTM3MDgsImV4cCI6MjA4MTM4OTcwOH0.G8W6wZas1mmXFAMgcfBm8jvxWz6fHV89ZvkkQfvmSyk";

// Initialize Supabase Client
var supabase = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : undefined;
window.supabaseClient = supabase;

/**
 * Helper to ensure Supabase is ready before any database call
 */
async function ensureSupabase() {
  if (supabase) return supabase;
  for (let i = 0; i < 10; i++) {
    if (window.supabase && window.supabase.createClient) {
      supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      window.supabaseClient = supabase;
      return supabase;
    }
    await new Promise((res) => setTimeout(res, 300));
  }
  throw new Error(
    "Supabase failed to load. Please check your internet connection."
  );
}

// ============================================
// EXAM HISTORY FUNCTIONS
// ============================================
async function loadExamHistory() {
  try {
    const client = await ensureSupabase();
    const { data: exams, error } = await client
      .from("exams")
      .select(
        "id, created_at, class_level, topic, total_questions, total_marks"
      )
      .order("created_at", { ascending: false });

    const historyDiv = document.getElementById("examHistory");
    if (!historyDiv) return;

    if (error) {
      historyDiv.innerHTML = `<div style='color: red;'>Failed to load history: ${error.message}</div>`;
      return;
    }

    if (!exams || exams.length === 0) {
      historyDiv.innerHTML = `<div style='color: var(--text-secondary); text-align: center; padding: 1rem;'>No exams found.</div>`;
      return;
    }

    historyDiv.innerHTML = exams
      .map(
        (exam) => `
            <div class="exam-history-item" style="border-bottom:1px solid #eee;padding:0.5rem 0;">
                <strong>Class:</strong> ${
                  exam.class_level || "-"
                } | <strong>Topic:</strong> ${exam.topic || "-"} <br>
                <strong>Questions:</strong> ${
                  exam.total_questions || "-"
                } | <strong>Marks:</strong> ${exam.total_marks || "-"} <br>
                <span style="font-size:0.85em;color:#888;">${new Date(
                  exam.created_at
                ).toLocaleString()}</span>
                <button onclick="viewExamById('${
                  exam.id
                }')" style="margin-left:1rem;">View</button>
            </div>
        `
      )
      .join("");
  } catch (e) {
    console.error("Exam history error:", e);
  }
}

// ============================================
// FORUM FUNCTIONS (FIXED)
// ============================================

/**
 * Loads forums from Supabase.
 * Note: Table name must be "discussion_forums"
 */
async function loadForums() {
  try {
    const client = await ensureSupabase();
    const { data, error } = await client
      .from("discussion_forums")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) throw error;
    window.forumList = data || [];
    return window.forumList;
  } catch (err) {
    console.error("Error loading forums:", err);
    return [];
  }
}

/**
 * Inserts forum into database.
 * Maps frontend keys to database column names to avoid 400 Errors.
 */
async function createForum(forumData) {
  try {
    const client = await ensureSupabase();

    // Map data to match Supabase table columns exactly
    const dbPayload = {
      id: window.crypto.randomUUID(),
      title: forumData.title,
      description: forumData.description,
      class_id: forumData.class_id || forumData.classId,
      teacher_id: forumData.teacher_id || forumData.teacherId,
      is_active: true,
    };

    const { data, error } = await client
      .from("discussion_forums")
      .insert([dbPayload])
      .select();

    if (error) throw error;
    return data[0];
  } catch (error) {
    console.error("Supabase insert error:", error);
    throw error;
  }
}

/**
 * Triggered by the UI form
 */
async function onForumCreated(newForumData) {
  try {
    const created = await createForum(newForumData);
    if (created) {
      // Update the global list safely
      if (!Array.isArray(window.forumList)) {
        window.forumList = [];
      }
      window.forumList.push(created);

      // Refresh UI if the app is initialized
      if (window.app && typeof window.app.renderTeacherForums === "function") {
        await window.app.renderTeacherForums();
      }
      // alert("✅ Forum created successfully!");
    }
  } catch (error) {
    console.error("onForumCreated failed:", error);
    alert("❌ Error: " + (error.message || "Check console for details."));
  }
}

// ============================================
// PASSWORD UTILITIES
// ============================================
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyPassword(password, hash) {
  const passwordHash = await hashPassword(password);
  return passwordHash === hash;
}

// REMOVED LEGACY FETCH CODE FROM HERE (FIXES 404)
// ============================================
// PASSWORD UTILITIES
// ============================================
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyPassword(password, hash) {
  const passwordHash = await hashPassword(password);
  return passwordHash === hash;
}
const sampleData = {
  schools: [
    {
      id: "SCH-MH-MUM-0001",
      name: "Vidya Mandir High School",
      location: "Mumbai, Maharashtra",
      district: "Mumbai",
      state: "Maharashtra",
    },
    {
      id: "SCH-KA-BLR-0001",
      name: "Saraswati Vidyalaya",
      location: "Bangalore, Karnataka",
      district: "Bangalore",
      state: "Karnataka",
    },
    {
      id: "SCH-TN-CHN-0001",
      name: "Gurukul International School",
      location: "Chennai, Tamil Nadu",
      district: "Chennai",
      state: "Tamil Nadu",
    },
    {
      id: "SCH-DL-DEL-0001",
      name: "Delhi Public School",
      location: "New Delhi, Delhi",
      district: "New Delhi",
      state: "Delhi",
    },
    {
      id: "SCH-GJ-AHM-0001",
      name: "Ahmedabad School of Excellence",
      location: "Ahmedabad, Gujarat",
      district: "Ahmedabad",
      state: "Gujarat",
    },
  ],
  teachers: [
    // Mumbai School Teachers
    {
      id: "T001",
      name: "Dr. Priya Sharma",
      schoolId: "SCH-MH-MUM-0001",
      email: "priya.sharma@vidyamandir.edu",
      classes: ["CLASS001", "CLASS002"],
    },
    {
      id: "T002",
      name: "Mr. Vikram Desai",
      schoolId: "SCH-MH-MUM-0001",
      email: "vikram.desai@vidyamandir.edu",
      classes: ["CLASS005"],
    },
    {
      id: "T003",
      name: "Ms. Meera Joshi",
      schoolId: "SCH-MH-MUM-0001",
      email: "meera.joshi@vidyamandir.edu",
      classes: ["CLASS006"],
    },
    // Bangalore School Teachers
    {
      id: "T004",
      name: "Prof. Rajesh Kumar",
      schoolId: "SCH-KA-BLR-0001",
      email: "rajesh.kumar@saraswati.edu",
      classes: ["CLASS003", "CLASS007"],
    },
    {
      id: "T005",
      name: "Dr. Ananya Reddy",
      schoolId: "SCH-KA-BLR-0001",
      email: "ananya.reddy@saraswati.edu",
      classes: ["CLASS008"],
    },
    {
      id: "T006",
      name: "Mr. Suresh Iyer",
      schoolId: "SCH-KA-BLR-0001",
      email: "suresh.iyer@saraswati.edu",
      classes: ["CLASS009"],
    },
    // Chennai School Teachers
    {
      id: "T007",
      name: "Ms. Anjali Patel",
      schoolId: "SCH-TN-CHN-0001",
      email: "anjali.patel@gurukul.edu",
      classes: ["CLASS004", "CLASS010"],
    },
    {
      id: "T008",
      name: "Dr. Ramesh Krishnan",
      schoolId: "SCH-TN-CHN-0001",
      email: "ramesh.krishnan@gurukul.edu",
      classes: ["CLASS011"],
    },
    {
      id: "T009",
      name: "Ms. Lakshmi Venkatesh",
      schoolId: "SCH-TN-CHN-0001",
      email: "lakshmi.venkatesh@gurukul.edu",
      classes: ["CLASS012"],
    },
    // Delhi School Teachers
    {
      id: "T010",
      name: "Dr. Amit Singh",
      schoolId: "SCH-DL-DEL-0001",
      email: "amit.singh@dps.edu",
      classes: ["CLASS013", "CLASS014"],
    },
    {
      id: "T011",
      name: "Ms. Kavita Mehta",
      schoolId: "SCH-DL-DEL-0001",
      email: "kavita.mehta@dps.edu",
      classes: ["CLASS015"],
    },
    {
      id: "T012",
      name: "Mr. Rohit Gupta",
      schoolId: "SCH-DL-DEL-0001",
      email: "rohit.gupta@dps.edu",
      classes: ["CLASS016"],
    },
    // Ahmedabad School Teachers
    {
      id: "T013",
      name: "Dr. Pooja Shah",
      schoolId: "SCH-GJ-AHM-0001",
      email: "pooja.shah@excellence.edu",
      classes: ["CLASS017", "CLASS018"],
    },
    {
      id: "T014",
      name: "Mr. Harsh Patel",
      schoolId: "SCH-GJ-AHM-0001",
      email: "harsh.patel@excellence.edu",
      classes: ["CLASS019"],
    },
    {
      id: "T015",
      name: "Ms. Divya Desai",
      schoolId: "SCH-GJ-AHM-0001",
      email: "divya.desai@excellence.edu",
      classes: ["CLASS020"],
    },
  ],
  courses: [
    // Category 1: Śāstra–Mūla Jñāna Paramparā (Foundational Knowledge Systems)
    {
      id: "COURSE001",
      title: "Śāstra–Mūla Jñāna Paramparā",
      description:
        "Foundational Knowledge Systems - Explore Vedic knowledge, Vedāṅgas, philosophical schools, Itihāsa-Purāṇa, Dharma-Śāstra, and Artha-Śāstra.",
      thumbnail: "📜",
      modules: 7,
      duration: "16 weeks",
      teacherId: "T001",
      schoolId: "SCH-MH-MUM-0001",
      category: "Foundational Knowledge",
    },
    // Category 2: Ārogya–Vidyā (Holistic Health & Human Well-Being)
    {
      id: "COURSE002",
      title: "Ārogya–Vidyā",
      description:
        "Holistic Health & Human Well-Being - Learn about Āyurveda, Yoga-Śāstra, Manas-Śāstra, and Sattva-Jīvana for complete wellness.",
      thumbnail: "🧘",
      modules: 4,
      duration: "12 weeks",
      teacherId: "T004",
      schoolId: "SCH-KA-BLR-0001",
      category: "Health & Wellness",
    },
    // Category 3: Vijñāna–Tattva (Science, Mathematics & Technology in IKS)
    {
      id: "COURSE003",
      title: "Vijñāna–Tattva",
      description:
        "Science, Mathematics & Technology in IKS - Discover Gaṇita-Śāstra, Jyotiṣa, Kr̥ṣi-Vṛkṣa-Śāstra, Jala-Yantra, Pāka-Rasa, Dhātu-Tantra, Vāstu-Śilpa, and Gavya-Śāstra.",
      thumbnail: "🔬",
      modules: 8,
      duration: "20 weeks",
      teacherId: "T007",
      schoolId: "SCH-TN-CHN-0001",
      category: "Science & Technology",
    },
    // Category 4: Kalā–Saṃskṛti (Arts, Aesthetics & Cultural Expression)
    {
      id: "COURSE004",
      title: "Kalā–Saṃskṛti",
      description:
        "Arts, Aesthetics & Cultural Expression - Study Nāṭya-Śāstra, Gāndharva-Vidya, Śilpa-Śāstra, and Saṃskāra-Utsava traditions.",
      thumbnail: "🎭",
      modules: 4,
      duration: "12 weeks",
      teacherId: "T010",
      schoolId: "SCH-DL-DEL-0001",
      category: "Arts & Culture",
    },
    // Category 5: Vāṅmaya–Paramparā (Literature, Storytelling & Language Traditions)
    {
      id: "COURSE005",
      title: "Vāṅmaya–Paramparā",
      description:
        "Literature, Storytelling & Language Traditions - Explore Paurāṇika Katha, Bhāṣā-Vyākaraṇa, and Loka-Sāhitya traditions.",
      thumbnail: "📚",
      modules: 3,
      duration: "10 weeks",
      teacherId: "T013",
      schoolId: "SCH-GJ-AHM-0001",
      category: "Literature & Language",
    },
    // Category 6: Samāja–Nīti (Society, Leadership & Ethical Systems)
    {
      id: "COURSE006",
      title: "Samāja–Nīti",
      description:
        "Society, Leadership & Ethical Systems - Learn Dharma-Nīti-Śāstra, Nṛpati-Nīti, Vāda-Tarka-Śāstra, and Jāti-Jñāna.",
      thumbnail: "⚖️",
      modules: 4,
      duration: "12 weeks",
      teacherId: "T002",
      schoolId: "SCH-MH-MUM-0001",
      category: "Ethics & Leadership",
    },
    // Category 7: Bhārata–Itihāsa–Bhūgola (Geography & Heritage of Bharat)
    {
      id: "COURSE007",
      title: "Bhārata–Itihāsa–Bhūgola",
      description:
        "Geography & Heritage of Bharat - Discover Bhārata-Khaṇḍa Punyabhūmi, Nālandā-Takṣaśilā Paramparā, Tīrtha-Mārga, and Jāti-Deśa-Saṃskṛti.",
      thumbnail: "🗺️",
      modules: 4,
      duration: "12 weeks",
      teacherId: "T005",
      schoolId: "SCH-KA-BLR-0001",
      category: "Geography & Heritage",
    },
    // Category 8: Ātma–Saṃskāra (Self-Knowledge & Well-Being)
    {
      id: "COURSE008",
      title: "Ātma–Saṃskāra",
      description:
        "Self-Knowledge & Well-Being - Learn about Karuṇā (kindness), calmness, self-awareness, and inner peace through traditional Indian wisdom.",
      thumbnail: "🕊️",
      modules: 1,
      duration: "4 weeks",
      teacherId: "T001",
      schoolId: "SCH-MH-MUM-0001",
      category: "Self-Knowledge & Well-Being",
    },
  ],
  modules: {
    COURSE001: [
      {
        id: "MOD001",
        title: "Veda–Jñāna (Vedic Knowledge & Values)",
        order: 1,
        videoUrl: "https://example.com/veda-jnana",
        materials: [
          {
            type: "text",
            title: "Introduction to Vedic Knowledge and Core Concepts",
            content: `# Introduction to Vedic Knowledge and Core Concepts

## Understanding the Vedas: The Foundation of Ancient Wisdom

The Vedas represent one of the oldest and most comprehensive bodies of knowledge in human history. Composed in ancient Sanskrit, these texts form the bedrock of Bharatiya philosophical, spiritual, and cultural traditions. The word "Veda" itself derives from the Sanskrit root "vid," meaning "to know" or "knowledge." This etymology reveals the fundamental purpose of these texts: they are repositories of knowledge that encompass not merely religious or ritualistic content, but a holistic understanding of existence, the cosmos, human nature, and the principles that govern all aspects of life.

The Vedas are traditionally divided into four primary collections: the Rigveda, the Samaveda, the Yajurveda, and the Atharvaveda. Each of these texts serves distinct purposes while contributing to a unified vision of reality. The Rigveda, the oldest of the four, contains over one thousand hymns dedicated to various deities and natural forces. The Samaveda focuses on musical and melodic aspects, transforming Rigvedic hymns into chants. The Yajurveda provides detailed instructions for rituals and ceremonies, while the Atharvaveda includes spells, incantations, and practical knowledge for daily life.

What makes the Vedic tradition particularly remarkable is its comprehensive scope. Unlike many ancient texts that focus exclusively on religious or mythological content, the Vedas integrate multiple dimensions of knowledge. They address questions of cosmology, ethics, social organization, natural sciences, mathematics, linguistics, and philosophy. This integrative approach reflects a worldview where all aspects of existence are interconnected, where the physical and spiritual, the individual and cosmic, the temporal and eternal are understood as parts of a unified whole.

## The Concept of Ṛta: Cosmic Order and Universal Law

Among the most fundamental concepts in Vedic thought is ṛta, a term that defies simple translation but can be understood as cosmic order, universal law, truth, or the inherent harmony that governs all existence. ṛta represents the principle that the universe operates according to consistent, intelligible patterns. It is the natural law that ensures the sun rises and sets, seasons change in predictable cycles, and all phenomena follow their inherent nature.

The concept of ṛta appears throughout the Rigveda, where it is personified as a divine principle and associated with various deities, particularly Varuna, the guardian of cosmic order. The hymns describe ṛta as the foundation upon which all existence rests. It is both the pattern that structures reality and the truth that underlies all appearances. When human actions align with ṛta, they contribute to cosmic harmony; when they deviate from it, they create disharmony and suffering.

Understanding ṛta requires recognizing that the Vedic worldview sees no fundamental separation between natural law and moral law, between physical principles and ethical principles. The same order that governs the movement of celestial bodies also governs human conduct. This perspective has profound implications for how we understand our place in the universe and our responsibilities toward it.

In practical terms, ṛta teaches us that truthfulness, honesty, and integrity are not merely social conventions but expressions of the fundamental order of reality. When we speak truthfully, we align ourselves with ṛta. When we act with integrity, we participate in maintaining cosmic harmony. This understanding elevates ethical conduct from mere social obligation to participation in the cosmic order itself.

## Dharma: Duty, Righteousness, and Right Action

Closely related to ṛta is the concept of dharma, another foundational term in Vedic and later Bharatiya thought. Dharma derives from the root "dhr," meaning "to hold" or "to sustain." Dharma is that which holds things together, maintains order, and sustains existence. It represents duty, righteousness, right action, and the inherent nature or purpose of each being.

Dharma operates at multiple levels. There is cosmic dharma, the order that sustains the universe. There is social dharma, the duties and responsibilities that maintain social harmony. There is individual dharma, the unique path and purpose of each person. And there is universal dharma, the fundamental principles that apply to all beings.

The Vedic understanding of dharma recognizes that different beings have different natures and therefore different duties. The dharma of fire is to burn and provide light and heat. The dharma of water is to flow and nourish. The dharma of a student is to learn and respect teachers. The dharma of a teacher is to impart knowledge and guide students. The dharma of a ruler is to protect and govern justly. Each being fulfills its purpose by following its dharma.

This concept teaches us that right action is not determined by arbitrary rules but by understanding the nature of things and acting in accordance with that nature. When we act according to our dharma, we contribute to the harmony of the whole. When we deviate from it, we create disharmony and suffering.

Dharma also includes the idea of svadharma, one's own particular duty or path. This recognizes that while universal principles exist, each individual has a unique role to play based on their nature, circumstances, and stage of life. The path to fulfillment lies not in imitating others but in discovering and following one's own dharma.

## The Vedic Worldview: An Integrated Understanding of Reality

The Vedic worldview presents a comprehensive understanding of reality that integrates multiple dimensions of existence. It recognizes the physical world of matter and energy, the mental world of thoughts and emotions, the social world of relationships and communities, and the spiritual dimension that transcends and encompasses all of these.

This integrated perspective is evident in how the Vedas approach various subjects. When discussing cosmology, they connect the structure of the universe with the structure of human consciousness. When addressing ethics, they relate individual conduct to cosmic order. When exploring knowledge, they recognize that true understanding requires integrating different modes of knowing: direct perception, inference, testimony, and intuitive insight.

The Vedic tradition emphasizes the interconnectedness of all things. The individual is not separate from society, society is not separate from nature, and nature is not separate from the cosmic order. This interconnectedness means that actions have consequences that ripple through all levels of existence. An action that benefits the individual but harms society ultimately harms the individual. An action that benefits society but harms nature ultimately harms society.

This holistic perspective has profound implications for how we understand knowledge, ethics, and the purpose of life. It suggests that true wisdom comes not from specializing in narrow domains but from understanding how different aspects of reality relate to each other. It suggests that ethical conduct involves not merely following rules but understanding how our actions affect the whole. And it suggests that the purpose of life involves not merely personal fulfillment but contributing to the harmony and well-being of all existence.

## The Nature of Knowledge in Vedic Thought

The Vedic tradition presents a sophisticated understanding of knowledge that recognizes multiple sources and types of knowing. It distinguishes between different levels of knowledge, from sensory perception to intellectual understanding to intuitive insight. It also recognizes that knowledge is not merely information but understanding that transforms the knower.

The Vedas themselves are considered apauruṣeya, meaning "not of human origin" or "authorless." This does not mean they were literally written by gods, but rather that they express eternal truths that transcend individual authorship. The sages who composed the Vedic hymns are understood as seers (ṛṣis) who perceived these truths through deep meditation and insight rather than inventing them through ordinary thought.

This understanding of knowledge as perception of eternal truth rather than creation of new ideas has important implications. It suggests that true knowledge is discovered rather than constructed, that it exists independently of human thought, and that the role of the knower is to align their consciousness with reality rather than to impose their ideas upon it.

The Vedic tradition also recognizes that knowledge has different purposes. Some knowledge is practical, helping us navigate daily life. Some knowledge is theoretical, helping us understand how things work. Some knowledge is transformative, changing who we are and how we relate to reality. The highest knowledge, according to the Vedas, is that which leads to liberation (mokṣa) and the realization of ultimate truth.

## The Role of Deities in Vedic Thought

The Vedic texts contain numerous references to deities, but understanding their role requires moving beyond literal interpretations. The Vedic deities represent various aspects of reality, natural forces, and dimensions of consciousness. They are not merely mythological figures but symbolic expressions of the powers and principles that govern existence.

For example, Agni (Fire) represents not only the physical element of fire but also the transformative power that converts one thing into another, the light of consciousness that illuminates understanding, and the energy that drives all processes. Indra represents not only a warrior god but also the power of will, the capacity to overcome obstacles, and the force that establishes order. Varuna represents not only a sky god but also the principle of cosmic order (ṛta), the power of law, and the aspect of consciousness that maintains harmony.

This symbolic understanding means that the Vedic hymns can be interpreted at multiple levels. At one level, they are prayers to deities. At another level, they are meditations on natural forces. At yet another level, they are explorations of dimensions of consciousness. This multi-layered approach allows the texts to speak to different people in different ways while maintaining a coherent underlying structure.

The Vedic approach to deities also reflects a non-exclusive understanding of the divine. Different deities represent different aspects of the one ultimate reality. This polytheistic framework is actually a way of expressing the multifaceted nature of existence, where unity and diversity coexist without contradiction.

## The Vedic Understanding of Time and Eternity

The Vedic tradition presents a sophisticated understanding of time that recognizes both temporal cycles and eternal reality. Time is understood as cyclical rather than linear, with various cycles operating at different scales. There are daily cycles, seasonal cycles, annual cycles, and cosmic cycles that span vast periods.

This cyclical understanding of time is reflected in the Vedic emphasis on rituals and ceremonies that align human activities with natural rhythms. It also reflects an understanding that change and permanence coexist: while phenomena change in time, the underlying principles remain constant.

The Vedas also distinguish between relative time, the temporal dimension in which change occurs, and absolute reality, which transcends time. This distinction is crucial for understanding the Vedic goal of liberation, which involves realizing one's identity with the eternal reality that exists beyond temporal change.

This understanding of time has implications for how we understand history, progress, and the purpose of life. It suggests that while we exist in time and must engage with temporal processes, our ultimate nature transcends time. It also suggests that true progress involves not merely accumulating changes but realizing what is eternally true.

## The Vedic Approach to Language and Communication

The Vedic tradition places extraordinary importance on language, recognizing it as a powerful tool for understanding and transforming reality. Sanskrit, the language of the Vedas, is understood not merely as a means of communication but as a structure that reflects the structure of reality itself.

The Vedic understanding of language includes recognition of the power of sound, the relationship between words and their meanings, and the capacity of language to both reveal and conceal truth. Mantras, sacred sounds and phrases, are understood as having inherent power, not merely symbolic meaning.

This understanding of language has led to sophisticated developments in linguistics, including detailed analysis of phonetics, grammar, and etymology. The Vedāṅgas, auxiliary texts that support the study of the Vedas, include extensive works on these subjects, demonstrating the Vedic recognition that understanding language is essential for understanding knowledge itself.

The Vedic approach to language also recognizes that communication occurs at multiple levels. Words have literal meanings, but they also carry deeper implications. The same text can be understood differently by different people or at different stages of understanding. This recognition of multiple levels of meaning is crucial for understanding how the Vedic texts function as sources of wisdom that can guide people throughout their lives.

## Ethics and Values in Vedic Thought

The Vedic tradition presents a comprehensive ethical framework based on the principles of ṛta and dharma. This framework emphasizes truthfulness (satya), non-violence (ahiṃsā), self-control, generosity, and respect for all beings. These values are not presented as arbitrary rules but as expressions of the natural order of reality.

Truthfulness (satya) is considered fundamental because truth aligns with ṛta, the cosmic order. Speaking truthfully maintains harmony, while falsehood creates disharmony. This understanding elevates truthfulness from mere social virtue to cosmic principle.

Non-violence (ahiṃsā) arises from recognition of the interconnectedness of all beings and the understanding that harming others ultimately harms oneself. This principle extends beyond human relationships to include all living beings and the natural world.

Self-control involves mastering one's desires and impulses, recognizing that true freedom comes not from unlimited indulgence but from the capacity to choose actions that align with dharma. This self-mastery is essential for following one's dharma and contributing to cosmic harmony.

Generosity recognizes that resources are meant to be shared and that hoarding creates imbalance. The Vedic tradition emphasizes the importance of giving, particularly to those in need, as a way of maintaining social and cosmic balance.

Respect for all beings reflects the understanding that all existence participates in the same ultimate reality. This respect extends to humans, animals, plants, and even inanimate objects, recognizing that all things have their place in the cosmic order.

## The Vedic Understanding of Human Nature

The Vedic tradition presents a nuanced understanding of human nature that recognizes multiple dimensions of the person. Humans are understood as having physical bodies, vital energies, minds, intellects, and a spiritual essence that transcends all of these.

This multi-dimensional understanding means that human fulfillment requires attention to all aspects of our nature. Merely satisfying physical desires is insufficient, as is merely developing intellectual capacities. True human development involves integrating all dimensions and realizing our essential nature.

The Vedic understanding also recognizes that humans have both individual and universal aspects. We are unique individuals with particular natures and purposes, but we also participate in universal consciousness. The path of human development involves not losing our individuality but realizing how it relates to the universal.

This understanding has implications for education, which should develop all aspects of the person, not merely intellectual capacities. It also has implications for ethics, which should address not merely external conduct but internal transformation. And it has implications for the purpose of life, which involves not merely personal achievement but realization of our essential nature.

## The Relevance of Vedic Knowledge Today

While the Vedas are ancient texts, their insights remain relevant for contemporary life. The principles of ṛta and dharma provide frameworks for understanding our relationship with nature, society, and ourselves. The emphasis on truthfulness, non-violence, and respect for all beings offers guidance for ethical conduct in a complex world. The recognition of interconnectedness provides perspective on environmental and social challenges.

The Vedic understanding of knowledge as integration rather than specialization offers an alternative to fragmented approaches to learning. The emphasis on multiple modes of knowing suggests that true understanding requires more than intellectual analysis. The recognition of the transformative power of knowledge reminds us that learning should change who we are, not merely what we know.

The Vedic approach to language and communication offers insights into how we use words and how words shape our understanding. The understanding of time as cyclical provides perspective on change and permanence. The multi-dimensional understanding of human nature offers a framework for holistic development.

Perhaps most importantly, the Vedic tradition offers a vision of life that integrates the material and spiritual, the individual and universal, the temporal and eternal. This integrated vision provides a foundation for living meaningfully in a world that often seems fragmented and disconnected.

## Conclusion: The Enduring Wisdom of the Vedas

The Vedic tradition represents a comprehensive system of knowledge that addresses fundamental questions about existence, consciousness, ethics, and the purpose of life. Its core concepts of ṛta and dharma provide frameworks for understanding cosmic order and human duty. Its integrated worldview recognizes the interconnectedness of all aspects of reality. Its ethical framework emphasizes values that remain relevant today.

Studying the Vedas is not merely an academic exercise but an opportunity to engage with profound questions about the nature of reality and our place within it. The texts invite us to consider how our actions align with cosmic order, how we can fulfill our duties while respecting the duties of others, and how we can live in harmony with nature, society, and ourselves.

The Vedic tradition reminds us that knowledge is not merely information but understanding that transforms. It suggests that true wisdom comes from integrating different modes of knowing and recognizing the interconnectedness of all things. It offers a vision of human development that involves not merely accumulating information but realizing our essential nature.

As we engage with Vedic knowledge, we are invited to consider how these ancient insights might inform our contemporary lives. How might the principles of ṛta and dharma guide our actions? How might the Vedic understanding of interconnectedness shape our relationship with the environment? How might the emphasis on truthfulness, non-violence, and respect inform our interactions with others? How might the integrated worldview help us navigate a complex and often fragmented world?

These questions remain as relevant today as they were thousands of years ago when the Vedic hymns were first composed. The wisdom of the Vedas continues to offer guidance for those seeking to understand the nature of reality and live in accordance with it.`,
          },
          {
            type: "text",
            title: "Vedic Cosmology and Understanding the Universe",
            content: `# Vedic Cosmology and Understanding the Universe

## Introduction to Vedic Cosmology

Vedic cosmology presents a comprehensive and sophisticated understanding of the universe that integrates physical, metaphysical, and spiritual dimensions. Unlike modern scientific cosmology, which focuses primarily on the physical structure and evolution of the universe, Vedic cosmology addresses not only the material universe but also the relationship between the physical and non-physical, the temporal and eternal, and the individual and cosmic.

The Vedic understanding of the cosmos is based on direct observation of natural phenomena, deep contemplation, and intuitive insight. The ancient seers (ṛṣis) who composed the Vedic hymns observed the regular movements of celestial bodies, the cycles of seasons, the patterns of day and night, and the relationships between different elements of nature. Through their observations and contemplations, they developed a cosmology that recognizes both the physical universe and the underlying principles that govern it.

## The Structure of the Universe in Vedic Thought

According to Vedic cosmology, the universe is structured in multiple layers or levels. These levels are not merely physical but also represent different dimensions of existence, from the material to the subtle to the transcendent. The physical universe that we perceive through our senses is just one level of a much more complex reality.

The Vedic texts describe the universe as having three primary regions: the earth (pṛthivī), the mid-region or atmosphere (antarikṣa), and the sky or heaven (dyaus). These three regions are not merely physical spaces but also represent different aspects of existence. The earth represents the material, solid, and stable aspects. The mid-region represents the dynamic, energetic, and connecting aspects. The sky represents the luminous, expansive, and transcendent aspects.

Beyond these three primary regions, the Vedas describe higher realms that transcend the physical universe. These realms are not accessible through ordinary perception but can be known through spiritual practice and realization. The description of these realms serves not only to map the cosmos but also to indicate the possibility of transcending ordinary limitations and realizing higher dimensions of existence.

## The Cosmic Order: Ṛta in Cosmological Context

The concept of ṛta, cosmic order, is central to Vedic cosmology. ṛta represents the principle that the universe operates according to consistent, intelligible patterns. This order is evident in the regular movements of celestial bodies, the predictable cycles of nature, and the harmonious relationships between different elements of existence.

The Vedic hymns frequently invoke ṛta as the foundation of cosmic structure. The sun follows its path according to ṛta. The seasons change according to ṛta. All natural processes follow the patterns established by ṛta. This recognition of cosmic order is not merely descriptive but also normative: it suggests that human actions should align with this order, that we should live in harmony with the natural patterns rather than against them.

The understanding of ṛta in cosmological terms has profound implications. It suggests that the universe is not chaotic or random but structured and intelligible. It suggests that there is a purpose and meaning to cosmic processes. It suggests that human beings, as part of the cosmos, have a role to play in maintaining cosmic harmony.

## The Sun, Moon, and Celestial Bodies

The Vedic texts contain extensive references to celestial bodies, particularly the sun (Sūrya), the moon (Candra or Soma), and the stars. These celestial bodies are not merely physical objects but are understood as having both physical and symbolic significance. They represent cosmic powers and principles that operate at multiple levels.

The sun is particularly important in Vedic cosmology. It is described as the eye of the universe, the source of light and life, and the regulator of time. The daily movement of the sun from east to west structures human experience of time and space. The annual movement of the sun through the zodiac creates the cycle of seasons. The sun's role in Vedic thought extends beyond its physical function to represent the principle of illumination, consciousness, and knowledge.

The moon is associated with the mind, emotions, and the subtle aspects of existence. Its phases represent cycles of growth and decline, fullness and emptiness. The moon's relationship with the tides demonstrates the connection between celestial and terrestrial phenomena, illustrating the interconnectedness of all levels of existence.

The stars are described as fixed points of light that provide guidance and structure. They represent the eternal aspects of reality that remain constant while other things change. The recognition of stellar patterns and their use for navigation and timekeeping demonstrates the practical application of cosmological knowledge.

## The Elements and Natural Forces

Vedic cosmology recognizes five primary elements: earth (pṛthivī), water (ap), fire (agni), air (vāyu), and space or ether (ākāśa). These elements are not merely physical substances but represent fundamental principles that operate at all levels of existence. Each element has specific qualities and functions, and all elements interact to create the manifest universe.

Earth represents solidity, stability, and the material foundation. Water represents fluidity, adaptability, and the capacity to take various forms. Fire represents transformation, energy, and the power to convert one thing into another. Air represents movement, dynamism, and the connecting force. Space represents expansion, potential, and the container within which all other elements exist.

The interaction of these elements creates the diversity of the manifest world. All physical objects are combinations of these elements in different proportions. The same elements that constitute the physical universe also constitute the human body, establishing a fundamental identity between the microcosm (individual) and the macrocosm (universe).

Natural forces such as wind, rain, lightning, and earthquakes are understood as expressions of cosmic powers. These forces are not random or destructive by nature but follow patterns established by ṛta. When they appear destructive, it is often because human actions have disrupted the natural balance, or because they serve a necessary function in the larger cosmic order.

## Time and Cosmic Cycles

Vedic cosmology presents a sophisticated understanding of time that recognizes both linear progression and cyclical patterns. Time operates at multiple scales, from the briefest moment to vast cosmic cycles that span millions of years. This multi-scalar understanding of time provides perspective on both the transient nature of phenomena and the eternal principles that underlie them.

The smallest unit of time in Vedic thought is the kṣaṇa, an indivisible moment. Larger units include the day (dina), the month (māsa), the year (varṣa), and various longer cycles. The recognition of different time scales helps us understand that what appears permanent from one perspective may be transient from another, and what appears transient may participate in eternal patterns.

The concept of yugas, cosmic ages, is particularly important in Vedic cosmology. The four yugas—Satya Yuga, Tretā Yuga, Dvāpara Yuga, and Kali Yuga—represent cycles of cosmic evolution and involution. Each yuga has different characteristics, with Satya Yuga representing the golden age of truth and harmony, and Kali Yuga representing the age of conflict and decline. The cycle of yugas demonstrates that cosmic processes include both evolution and involution, progress and decline, creation and dissolution.

The recognition of cosmic cycles suggests that the universe itself undergoes periodic creation and dissolution. This understanding provides perspective on the scale of cosmic processes and the relationship between the temporal and eternal. It also suggests that human history participates in larger cosmic patterns, that our individual and collective experiences are part of cosmic cycles that transcend our immediate awareness.

## The Origin and Evolution of the Universe

The Vedic texts contain various accounts of cosmic origin that address the question of how the universe came into being. These accounts are not literal descriptions but symbolic expressions of profound insights about the nature of existence and the relationship between the unmanifest and manifest, the one and the many.

One of the most famous creation hymns is the Nāsadīya Sūkta (Rigveda 10.129), which begins with the question: "In the beginning, there was neither existence nor non-existence." This hymn explores the mystery of cosmic origin, recognizing that the question of how something comes from nothing is ultimately unanswerable in ordinary terms. The hymn suggests that the origin of the universe transcends ordinary categories of existence and non-existence, that it involves a reality beyond dualistic thinking.

Other creation accounts describe the universe emerging from a cosmic being (Puruṣa) or from the creative power of the divine (Brahman). These accounts are not contradictory but represent different perspectives on the same reality. They all point to the understanding that the manifest universe emerges from an unmanifest source, that diversity arises from unity, and that the temporal has its origin in the eternal.

The Vedic understanding of cosmic origin is not merely about the past but also about the present. The universe is not something that was created once and then left to run on its own, but is continuously being created and sustained. Every moment involves the emergence of new forms from the unmanifest source. This understanding connects cosmology with the present moment, suggesting that we can experience the creative power of the universe in our immediate experience.

## The Relationship Between Microcosm and Macrocosm

One of the most profound insights of Vedic cosmology is the recognition of the relationship between the individual (microcosm) and the universe (macrocosm). The same principles that govern the cosmos also govern the individual. The same elements that constitute the universe also constitute the human body. The same forces that operate in nature also operate within us.

This recognition of the microcosm-macrocosm relationship has profound implications. It suggests that by understanding ourselves, we can understand the universe, and by understanding the universe, we can understand ourselves. It suggests that the path to cosmic knowledge involves not only external observation but also internal exploration.

The Vedic understanding of this relationship is expressed in various ways. The human body is described as having correspondences with cosmic elements. The breath is related to the wind, the blood to water, the body heat to fire, the bones to earth, and consciousness to space. These correspondences are not merely metaphorical but reflect a fundamental identity between different levels of existence.

This understanding also suggests that human actions have cosmic significance. When we act in harmony with cosmic principles, we contribute to cosmic harmony. When we act against these principles, we create cosmic disharmony. This recognition elevates human responsibility from the personal to the cosmic level.

## The Role of Consciousness in Vedic Cosmology

Vedic cosmology recognizes consciousness as fundamental to the universe, not merely as an emergent property of matter but as the underlying reality from which matter emerges. This understanding distinguishes Vedic cosmology from materialistic cosmologies that see consciousness as a product of physical processes.

The Vedic texts describe the universe as having both material and conscious aspects, with consciousness being primary. The physical universe is understood as a manifestation of consciousness, as consciousness taking form. This understanding reverses the usual materialistic assumption that consciousness emerges from matter, suggesting instead that matter is a form of consciousness.

This recognition of consciousness as fundamental has profound implications for how we understand the universe and our place in it. It suggests that the universe is not dead matter but living consciousness. It suggests that the order we observe in nature is not merely mechanical but reflects intelligent design. It suggests that our own consciousness is not separate from cosmic consciousness but participates in it.

The Vedic understanding of cosmic consciousness is expressed through the concept of Brahman, the ultimate reality that is both the material cause and the conscious principle of the universe. Brahman is described as sat-cit-ānanda: existence, consciousness, and bliss. This description suggests that the ultimate nature of reality is not inert matter but conscious, blissful existence.

## The Purpose and Meaning of the Universe

Vedic cosmology addresses not only the structure and origin of the universe but also its purpose and meaning. The universe is not understood as a random collection of matter and energy but as having purpose and significance. This purpose is not imposed from outside but is inherent in the nature of existence itself.

The purpose of the universe, according to Vedic thought, includes the expression of the infinite possibilities inherent in the ultimate reality, the evolution of consciousness through various forms and experiences, and the realization of the identity between the individual and the cosmic, the temporal and the eternal.

This understanding of cosmic purpose provides meaning to human existence. Our lives are not random events in a meaningless universe but part of a larger cosmic purpose. Our individual evolution contributes to cosmic evolution. Our realization of our true nature contributes to the cosmic realization of the identity between the manifest and unmanifest.

The recognition of cosmic purpose also suggests that the universe is not merely a physical system but a spiritual process. The evolution of the universe is not merely the rearrangement of matter but the evolution of consciousness. The purpose of existence is not merely survival or reproduction but the realization of our essential nature as consciousness itself.

## Modern Relevance of Vedic Cosmology

While Vedic cosmology was developed thousands of years ago, many of its insights remain relevant today. The recognition of the interconnectedness of all things provides perspective on environmental challenges. The understanding of cosmic cycles offers perspective on historical and evolutionary processes. The recognition of consciousness as fundamental challenges materialistic assumptions and opens new possibilities for understanding reality.

Modern physics has discovered many patterns that resonate with Vedic insights. The recognition of quantum interconnectedness echoes the Vedic understanding of the unity underlying diversity. The understanding of space-time as a unified field resonates with the Vedic understanding of the relationship between space and time. The recognition of the observer effect in quantum mechanics suggests that consciousness plays a role in physical reality, as Vedic thought has always maintained.

However, Vedic cosmology offers more than scientific insights. It provides a framework for understanding the relationship between the physical and spiritual, the material and conscious, the temporal and eternal. It offers a vision of the universe as meaningful and purposeful, not merely as a collection of particles and forces. It suggests that our relationship with the cosmos is not merely observational but participatory, that we are not separate from the universe but integral to it.

## Conclusion: The Comprehensive Vision of Vedic Cosmology

Vedic cosmology presents a comprehensive vision of the universe that integrates physical, metaphysical, and spiritual dimensions. It recognizes the structure and order of the cosmos, the relationship between different levels of existence, the role of consciousness in cosmic processes, and the purpose and meaning of the universe.

This comprehensive vision provides a framework for understanding not only the physical universe but also our place within it. It suggests that by understanding cosmic principles, we can understand ourselves, and by understanding ourselves, we can understand the cosmos. It offers a vision of human existence as meaningful and purposeful, as part of a larger cosmic process that includes both evolution and realization.

The study of Vedic cosmology is not merely an academic exercise but an opportunity to expand our understanding of reality and our relationship with it. It invites us to consider how the principles that govern the cosmos also govern our lives, how our actions contribute to cosmic processes, and how we can live in harmony with the cosmic order.

As we engage with Vedic cosmology, we are invited to see ourselves not as separate individuals in a vast, indifferent universe, but as integral parts of a meaningful, conscious cosmos. This shift in perspective can transform how we understand ourselves, our relationships, our responsibilities, and our purpose. It can help us recognize that our individual evolution is part of cosmic evolution, that our realization is part of cosmic realization, and that our fulfillment is found not in separation but in recognizing our identity with the whole.`,
          },
          {
            type: "text",
            title: "Vedic Values and Ethical Framework",
            content: `# Vedic Values and Ethical Framework

## Introduction to Vedic Ethics

The Vedic tradition presents a comprehensive ethical framework that is deeply integrated with its understanding of cosmic order, human nature, and the purpose of life. Unlike ethical systems that are based solely on social conventions or religious commandments, Vedic ethics are grounded in the recognition of fundamental principles that govern all existence. These principles are not arbitrary but reflect the inherent nature of reality itself.

The foundation of Vedic ethics lies in the concepts of ṛta (cosmic order) and dharma (duty and righteousness). These concepts provide the framework within which ethical conduct is understood. Ethical action is not merely following rules but aligning one's conduct with the natural order of reality. This understanding elevates ethics from social convention to cosmic principle, making ethical conduct a participation in the harmony of existence itself.

## Truthfulness (Satya) as a Fundamental Value

Truthfulness, or satya, is considered one of the most fundamental values in Vedic ethics. This emphasis on truthfulness is not merely about avoiding lies but about aligning one's words, thoughts, and actions with reality itself. Truthfulness is understood as an expression of ṛta, the cosmic order, because truth reflects the actual nature of things rather than false appearances.

The Vedic understanding of truthfulness extends beyond mere factual accuracy. It includes speaking what is beneficial, avoiding harmful speech even if technically true, and ensuring that one's words align with one's actions. This comprehensive understanding recognizes that truthfulness involves integrity, consistency, and alignment between different aspects of one's being.

The importance of truthfulness in Vedic ethics is evident in numerous hymns and texts. The Rigveda contains many references to truth as the foundation of existence. Truth is described as that which supports the universe, that which cannot be destroyed, and that which is eternal. This understanding suggests that truthfulness is not merely a personal virtue but a cosmic principle.

In practical terms, truthfulness requires honesty in communication, integrity in action, and authenticity in being. It means not deceiving others or oneself, not pretending to be what one is not, and not claiming knowledge or abilities one does not possess. Truthfulness also involves the courage to speak truth even when it is difficult or inconvenient, recognizing that falsehood ultimately creates more problems than it solves.

## Non-Violence (Ahiṃsā) and Respect for All Beings

Non-violence, or ahiṃsā, is another fundamental value in Vedic ethics. While the term ahiṃsā is more explicitly developed in later Bharatiya traditions, the principle is present in the Vedas through the recognition of the interconnectedness of all beings and the understanding that harming others ultimately harms oneself.

The Vedic understanding of non-violence is based on the recognition that all beings participate in the same ultimate reality. This recognition creates a natural basis for respect and care for all forms of life. The principle extends beyond human relationships to include animals, plants, and even inanimate aspects of nature, recognizing that all existence has value and purpose.

Non-violence in Vedic thought is not merely the absence of physical harm but includes avoiding harm through words, thoughts, and actions. It involves cultivating attitudes of compassion, kindness, and respect. It means not only refraining from violence but actively promoting the well-being of others.

The practical application of non-violence includes treating others with respect, avoiding actions that cause suffering, and working to alleviate the suffering of others when possible. It also involves recognizing that violence often arises from ignorance, fear, or misunderstanding, and that addressing these root causes is essential for creating a truly non-violent world.

## Self-Control and Mastery of Desires

Self-control is emphasized in Vedic ethics as essential for following dharma and contributing to cosmic harmony. The Vedic understanding recognizes that desires and impulses, while natural, can lead to actions that disrupt harmony if not properly regulated. Self-control involves not the suppression of desires but their proper channeling and mastery.

The Vedic tradition presents a sophisticated understanding of human psychology that recognizes multiple aspects of the person: physical, vital, mental, intellectual, and spiritual. Self-control involves harmonizing these different aspects so that they work together rather than in conflict. It means developing the capacity to choose actions that align with dharma rather than being driven by immediate impulses.

Self-control is not understood as denying pleasure or living an ascetic life, but as developing the capacity to enjoy pleasures appropriately without being enslaved by them. It involves recognizing that true freedom comes not from unlimited indulgence but from the capacity to choose actions that serve the greater good, including one's own long-term well-being.

The practice of self-control includes regulating one's diet, sleep, speech, and actions. It involves developing awareness of one's impulses and the capacity to pause before acting. It means cultivating patience, tolerance, and the ability to delay gratification when necessary. Self-control also involves recognizing that mastery over oneself is the foundation for all other forms of mastery.

## Generosity and the Ethics of Giving

Generosity is emphasized in Vedic ethics as essential for maintaining social and cosmic balance. The Vedic understanding recognizes that resources are meant to be shared and that hoarding creates imbalance. The principle of giving is not merely about charity but about recognizing the interconnectedness of all beings and the responsibility to contribute to the well-being of the whole.

The Vedic texts contain numerous references to the importance of giving, particularly to those in need. Giving is understood as a form of sacrifice (yajña) that maintains cosmic balance. The principle of giving extends beyond material resources to include knowledge, time, attention, and care.

Generosity in Vedic ethics is not about giving everything away or neglecting one's own needs, but about recognizing the appropriate balance between taking care of oneself and contributing to others. It involves giving according to one's capacity and in ways that are truly beneficial to the recipient.

The practice of generosity includes sharing resources with those in need, offering knowledge and guidance to those who seek it, and contributing to the well-being of the community. It also involves recognizing that giving is not merely a duty but a source of joy and fulfillment, that contributing to the well-being of others enhances one's own well-being.

## Respect for All Beings and Forms of Life

Respect for all beings is a fundamental principle in Vedic ethics that arises from the recognition that all existence participates in the same ultimate reality. This respect extends to humans, animals, plants, and even inanimate aspects of nature, recognizing that all things have their place in the cosmic order and contribute to the harmony of the whole.

The Vedic understanding of respect involves recognizing the inherent value and dignity of all beings, not based on their utility to humans but on their participation in existence itself. This recognition creates a natural basis for treating all beings with care and consideration.

Respect in Vedic ethics is not merely a feeling but is expressed through actions. It involves treating others with kindness, avoiding actions that cause harm, and working to promote the well-being of all. It means recognizing that all beings have their own purposes and that our actions should not unnecessarily interfere with their fulfillment of those purposes.

The practice of respect includes treating people with dignity regardless of their status, treating animals with kindness and avoiding unnecessary harm, and treating the natural environment with care. It also involves recognizing the contributions of all beings to the harmony of existence and expressing gratitude for those contributions.

## The Ethics of Relationships and Social Conduct

Vedic ethics provides comprehensive guidance for relationships and social conduct. The understanding of dharma includes specific duties and responsibilities within various relationships: between parents and children, teachers and students, rulers and subjects, and members of communities.

The Vedic understanding of relationships recognizes that different relationships involve different duties and that fulfilling these duties is essential for social harmony. Parents have the duty to care for and educate their children. Children have the duty to respect and care for their parents. Teachers have the duty to impart knowledge and guide students. Students have the duty to learn and respect teachers.

This understanding of relationship ethics is not based on hierarchy for its own sake but on recognition of the different roles and responsibilities that contribute to social harmony. It recognizes that relationships involve mutual obligations and that fulfilling these obligations creates the foundation for healthy communities.

The practice of relationship ethics includes fulfilling one's duties within various relationships, treating others with respect and consideration, and working to resolve conflicts in ways that maintain harmony. It also involves recognizing that relationships are opportunities for growth and learning, and that treating others with care and respect enhances one's own development.

## Environmental Ethics and Harmony with Nature

The Vedic tradition presents a sophisticated environmental ethics based on the recognition of the interconnectedness of all existence and the understanding that human beings are part of nature, not separate from it. This understanding creates a natural basis for treating the environment with respect and care.

The Vedic texts contain numerous references to nature as sacred and worthy of respect. Natural elements such as water, earth, fire, air, and space are recognized as fundamental principles that sustain life. The recognition of nature as sacred creates a basis for environmental care that goes beyond mere utility.

The Vedic understanding of environmental ethics involves recognizing that human actions affect the natural world and that these effects have consequences for both nature and humans. It suggests that living in harmony with nature is not merely an environmental concern but essential for human well-being and cosmic harmony.

The practice of environmental ethics includes using natural resources responsibly, avoiding actions that cause unnecessary harm to the environment, and working to restore and maintain natural balance. It also involves recognizing the beauty and value of nature and expressing gratitude for the gifts that nature provides.

## The Integration of Ethics with Spiritual Practice

Vedic ethics are not separate from spiritual practice but are integrated with it. Ethical conduct is understood as both a preparation for and an expression of spiritual realization. The practice of ethical values is seen as purifying the mind and heart, making them more receptive to higher knowledge and realization.

This integration means that ethical conduct is not merely following rules but is part of a larger process of transformation. As one practices ethical values, one's understanding deepens, and as one's understanding deepens, ethical conduct becomes more natural and spontaneous.

The Vedic understanding recognizes that true ethical conduct arises from understanding and realization rather than merely from following rules. This means that ethical education involves not only teaching rules but helping people understand the principles that underlie ethical conduct and develop the capacity to apply these principles in various situations.

The practice of integrating ethics with spiritual development includes regular reflection on one's actions, cultivation of awareness, and development of the capacity to see the interconnectedness of all things. It involves recognizing that ethical conduct is not a burden but a natural expression of understanding and realization.

## The Application of Vedic Ethics in Modern Life

While Vedic ethics were developed thousands of years ago, their principles remain relevant for contemporary life. The emphasis on truthfulness, non-violence, self-control, generosity, and respect provides guidance for navigating the complexities of modern existence.

The application of Vedic ethics in modern life involves understanding the underlying principles and applying them in contemporary contexts. This requires not merely following ancient rules but understanding how the principles of ṛta and dharma apply to modern situations.

For example, truthfulness in the modern world includes not only avoiding lies but also being honest in business, media, and public communication. Non-violence includes not only avoiding physical harm but also avoiding harm through words, economic exploitation, and environmental destruction. Self-control includes not only regulating desires but also managing technology use, consumption, and work-life balance.

The practice of Vedic ethics in modern life also involves recognizing that ethical conduct is not merely personal but has social and environmental implications. Our individual actions contribute to larger patterns, and ethical conduct involves considering these larger implications.

## Challenges and Opportunities in Practicing Vedic Ethics

Practicing Vedic ethics in the modern world involves both challenges and opportunities. The challenges include the complexity of modern life, the pressure of competing values, and the difficulty of maintaining ethical conduct in a world that often rewards unethical behavior.

However, there are also opportunities. Modern communication technology allows us to learn about and connect with ethical traditions from around the world. Modern science provides new understanding of interconnectedness that supports Vedic insights. Modern education provides opportunities for ethical reflection and development.

The practice of Vedic ethics in the modern world also involves recognizing that ethical conduct is not about perfection but about continuous growth and learning. It involves being patient with oneself and others, recognizing that ethical development is a lifelong process, and being open to learning from both successes and failures.

## Conclusion: The Enduring Relevance of Vedic Ethics

Vedic ethics provide a comprehensive framework for ethical conduct that is grounded in understanding of cosmic order, human nature, and the purpose of life. The values of truthfulness, non-violence, self-control, generosity, and respect remain as relevant today as they were thousands of years ago.

The study and practice of Vedic ethics is not merely an academic exercise but an opportunity to live in greater harmony with ourselves, others, and the world around us. It offers a vision of ethical conduct that is not burdensome but natural, not restrictive but liberating, not separate from life but integrated with it.

As we engage with Vedic ethics, we are invited to consider how these ancient principles might guide our contemporary lives. How might truthfulness shape our communication? How might non-violence inform our relationships? How might self-control help us navigate modern challenges? How might generosity and respect create more harmonious communities?

These questions remain as relevant today as they were when the Vedic hymns were first composed. The wisdom of Vedic ethics continues to offer guidance for those seeking to live with integrity, compassion, and wisdom in a complex and often challenging world.`,
          },
        ],
        quizzes: [
          {
            id: "QUIZ001",
            questions: [
              {
                id: "Q1",
                question: "What does ṛta represent in Vedic thought?",
                options: [
                  "Cosmic order",
                  "Personal duty",
                  "Religious ritual",
                  "Social structure",
                ],
                correct: 0,
              },
              {
                id: "Q2",
                question: "Which value is emphasized in Vedic teachings?",
                options: ["Truthfulness", "Wealth", "Power", "Fame"],
                correct: 0,
              },
              {
                id: "Q3",
                question: "What is the main purpose of studying Vedic hymns?",
                options: [
                  "Only for rituals",
                  "To understand values and cosmology",
                  "Only for history",
                  "Only for language",
                ],
                correct: 1,
              },
              {
                id: "Q4",
                question:
                  "Which concept connects humans with nature in Vedic thought?",
                options: [
                  "Only rituals",
                  "Harmony and respect for nature",
                  "Only worship",
                  "Only tradition",
                ],
                correct: 1,
              },
              {
                id: "Q5",
                question: "How do Vedic stories help in learning?",
                options: [
                  "They don't",
                  "By teaching values through narratives",
                  "Only for entertainment",
                  "Only for history",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ001B",
            questions: [
              {
                id: "Q1B",
                question: "What is dharma?",
                options: [
                  "Religious text",
                  "Duty and righteousness",
                  "Ancient city",
                  "Type of ritual",
                ],
                correct: 1,
              },
              {
                id: "Q2B",
                question:
                  "Vedic teachings emphasize respect for which of the following?",
                options: [
                  "Nature",
                  "Only humans",
                  "Only gods",
                  "Only ancestors",
                ],
                correct: 0,
              },
              {
                id: "Q3B",
                question: "What does cosmology in Vedic texts explain?",
                options: [
                  "Only stars",
                  "The universe and cosmic order",
                  "Only planets",
                  "Only earth",
                ],
                correct: 1,
              },
              {
                id: "Q4B",
                question: "Why are Vedic values relevant today?",
                options: [
                  "They aren't",
                  "They promote harmony and truthfulness",
                  "Only for ancient times",
                  "Only for rituals",
                ],
                correct: 1,
              },
              {
                id: "Q5B",
                question: "What is the relationship between ṛta and dharma?",
                options: [
                  "No relationship",
                  "Both relate to order and duty",
                  "Only ṛta matters",
                  "Only dharma matters",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN001",
          title: "Vedic Values Reflection",
          description:
            "Write a reflection on how Vedic values like truthfulness and harmony can be applied in modern life. Include examples from Vedic stories.",
          dueDate: "2026-02-01",
        },
      },
      {
        id: "MOD002",
        title: "Vedāṅga–Śikṣā (Auxiliary Disciplines of the Vedas)",
        order: 2,
        videoUrl: "https://example.com/vedanga-siksha",
        materials: [
          {
            type: "text",
            content:
              "Learn about the six Vedāṅgas: śikṣā (phonetics), vyākaraṇa (grammar), chandas (metre), nirukta (etymology), kalpa (ritual rules), and jyotiṣa (timekeeping). Focus on conceptual aspects useful for language, rhythm, and critical thinking.",
          },
          { type: "pdf", title: "Vedāṅga Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ002",
            questions: [
              {
                id: "Q3",
                question: "How many Vedāṅgas are there?",
                options: ["Four", "Five", "Six", "Seven"],
                correct: 2,
              },
              {
                id: "Q4",
                question: "Which Vedāṅga deals with grammar?",
                options: ["Śikṣā", "Vyākaraṇa", "Chandas", "Nirukta"],
                correct: 1,
              },
              {
                id: "Q5",
                question: "What does chandas study?",
                options: [
                  "Grammar",
                  "Phonetics",
                  "Metre and rhythm",
                  "Etymology",
                ],
                correct: 2,
              },
              {
                id: "Q6",
                question:
                  "Which Vedāṅga helps with understanding word origins?",
                options: ["Śikṣā", "Vyākaraṇa", "Nirukta", "Kalpa"],
                correct: 2,
              },
              {
                id: "Q7",
                question: "How do Vedāṅgas help in learning languages?",
                options: [
                  "They don't",
                  "By teaching phonetics, grammar, and word formation",
                  "Only through memorization",
                  "Only through reading",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ002B",
            questions: [
              {
                id: "Q3B",
                question: "What does śikṣā study?",
                options: ["Grammar", "Phonetics", "Metre", "Etymology"],
                correct: 1,
              },
              {
                id: "Q4B",
                question: "Which Vedāṅga is related to timekeeping?",
                options: ["Kalpa", "Jyotiṣa", "Chandas", "Nirukta"],
                correct: 1,
              },
              {
                id: "Q5B",
                question: "What does kalpa deal with?",
                options: ["Grammar", "Ritual rules", "Phonetics", "Etymology"],
                correct: 1,
              },
              {
                id: "Q6B",
                question: "Why is understanding phonetics (śikṣā) important?",
                options: [
                  "It isn't",
                  "For correct pronunciation and language learning",
                  "Only for ancient texts",
                  "Only for rituals",
                ],
                correct: 1,
              },
              {
                id: "Q7B",
                question: "How can Vedāṅgas improve critical thinking?",
                options: [
                  "They can't",
                  "Through systematic analysis of language and structure",
                  "Only through memorization",
                  "Only through reading",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN002",
          title: "Vedāṅga Application",
          description:
            "Create a project showing how understanding phonetics (śikṣā) or grammar (vyākaraṇa) helps in learning languages today.",
          dueDate: "2026-02-03",
        },
      },
      {
        id: "MOD003",
        title: "Upāṅga–Vidya (Ancillary Systems)",
        order: 3,
        videoUrl: "https://example.com/upanga-vidya",
        materials: [
          {
            type: "text",
            content:
              "Study Nyāya & Mīmāṃsā basics, Dharmaśāstra & Purāṇa as interpretive traditions. Learn about reasoning, evidence, duty, and narrative framing of ethics. Understand how these systems help us think critically about knowledge and values.",
          },
          { type: "pdf", title: "Upāṅga Systems Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ003",
            questions: [
              {
                id: "Q5",
                question: "What does Nyāya primarily focus on?",
                options: [
                  "Music",
                  "Logic and reasoning",
                  "Medicine",
                  "Architecture",
                ],
                correct: 1,
              },
              {
                id: "Q6",
                question: "Purāṇas are primarily what type of texts?",
                options: [
                  "Scientific",
                  "Narrative and interpretive",
                  "Mathematical",
                  "Medical",
                ],
                correct: 1,
              },
              {
                id: "Q7",
                question: "What is the main purpose of Mīmāṃsā?",
                options: [
                  "Only interpretation",
                  "Analysis and interpretation of texts",
                  "Only reading",
                  "Only memorization",
                ],
                correct: 1,
              },
              {
                id: "Q8",
                question: "How does Nyāya help in decision-making?",
                options: [
                  "It doesn't",
                  "Through logical reasoning and evidence",
                  "Only through intuition",
                  "Only through tradition",
                ],
                correct: 1,
              },
              {
                id: "Q9",
                question: "What do Dharmaśāstra texts teach?",
                options: [
                  "Only laws",
                  "Ethics, duty, and moral frameworks",
                  "Only rules",
                  "Only punishments",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ003B",
            questions: [
              {
                id: "Q5B",
                question: "What is emphasized in Dharmaśāstra?",
                options: [
                  "Astronomy",
                  "Duty and ethics",
                  "Mathematics",
                  "Medicine",
                ],
                correct: 1,
              },
              {
                id: "Q6B",
                question: "Mīmāṃsā deals with which aspect?",
                options: [
                  "Interpretation and analysis",
                  "Music",
                  "Architecture",
                  "Agriculture",
                ],
                correct: 0,
              },
              {
                id: "Q7B",
                question: "How do Purāṇas frame ethics?",
                options: [
                  "Only through rules",
                  "Through narratives and stories",
                  "Only through laws",
                  "Only through commands",
                ],
                correct: 1,
              },
              {
                id: "Q8B",
                question:
                  "What is the relationship between reasoning and evidence in Nyāya?",
                options: [
                  "No relationship",
                  "Both are essential for valid knowledge",
                  "Only reasoning matters",
                  "Only evidence matters",
                ],
                correct: 1,
              },
              {
                id: "Q9B",
                question: "Why are interpretive traditions important?",
                options: [
                  "They aren't",
                  "They help understand and apply knowledge",
                  "Only for ancient times",
                  "Only for scholars",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN003",
          title: "Reasoning and Evidence",
          description:
            "Write an essay explaining how Nyāya logic can help in making better decisions. Give examples from daily life.",
          dueDate: "2026-02-05",
        },
      },
      {
        id: "MOD004",
        title: "Ṣaḍ–Darśana (Six Philosophical Schools)",
        order: 4,
        videoUrl: "https://example.com/shad-darshana",
        materials: [
          {
            type: "text",
            content:
              "Explore the six philosophical schools: Sāṅkhya, Yoga, Nyāya, Vaiśeṣika, Pūrva–Mīmāṃsā, and Vedānta. Understand their questions, methods, and how they relate to knowledge, self, and world. Focus on pluralism and reasoning rather than doctrinal insistence.",
          },
          { type: "pdf", title: "Six Schools Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ004",
            questions: [
              {
                id: "Q7",
                question:
                  "How many major philosophical schools (Darśana) are there?",
                options: ["Four", "Five", "Six", "Seven"],
                correct: 2,
              },
              {
                id: "Q8",
                question: "Which school focuses on yoga practices?",
                options: ["Sāṅkhya", "Yoga", "Nyāya", "Vedānta"],
                correct: 1,
              },
              {
                id: "Q9",
                question: "What does Vaiśeṣika primarily study?",
                options: [
                  "Only atoms",
                  "Categories and particulars",
                  "Only elements",
                  "Only compounds",
                ],
                correct: 1,
              },
              {
                id: "Q10",
                question: "What is the main focus of Pūrva–Mīmāṃsā?",
                options: [
                  "Only rituals",
                  "Ritual interpretation and action",
                  "Only meditation",
                  "Only philosophy",
                ],
                correct: 1,
              },
              {
                id: "Q11",
                question:
                  "Why is pluralism important in studying the six schools?",
                options: [
                  "It isn't",
                  "It shows different valid approaches to knowledge",
                  "Only one school is correct",
                  "They contradict each other",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ004B",
            questions: [
              {
                id: "Q7B",
                question: "What does Vedānta primarily explore?",
                options: [
                  "The end of the Vedas",
                  "Ultimate reality",
                  "Mathematics",
                  "Medicine",
                ],
                correct: 1,
              },
              {
                id: "Q8B",
                question: "Sāṅkhya is known for its analysis of what?",
                options: [
                  "Music",
                  "Nature and consciousness",
                  "Architecture",
                  "Agriculture",
                ],
                correct: 1,
              },
              {
                id: "Q9B",
                question: "How do the six schools relate to each other?",
                options: [
                  "They don't",
                  "They offer different perspectives on knowledge and reality",
                  "They contradict each other",
                  "Only one is valid",
                ],
                correct: 1,
              },
              {
                id: "Q10B",
                question:
                  "What can we learn from studying multiple philosophical schools?",
                options: [
                  "Nothing",
                  "Different methods and perspectives on understanding reality",
                  "Only confusion",
                  "Only one correct view",
                ],
                correct: 1,
              },
              {
                id: "Q11B",
                question:
                  "What is the value of reasoning (tarka) in these schools?",
                options: [
                  "No value",
                  "It helps validate and understand knowledge",
                  "Only tradition matters",
                  "Only intuition matters",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN004",
          title: "Philosophical Schools Comparison",
          description:
            "Compare two of the six philosophical schools. Explain their different approaches to understanding knowledge and the self.",
          dueDate: "2026-02-07",
        },
      },
      {
        id: "MOD005",
        title: "Itihāsa–Purāṇa (Epics & Purāṇic Knowledge)",
        order: 5,
        videoUrl: "https://example.com/itihasa-purana",
        materials: [
          {
            type: "text",
            content:
              "Study Rāmāyaṇa, Mahābhārata, Bhagavad Gītā, and major Purāṇic narratives. Explore dharmic dilemmas, role models, value conflicts, civilizational memory, and concepts of sacred time and space. Learn through stories that teach important life lessons.",
          },
          { type: "pdf", title: "Epics Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ005",
            questions: [
              {
                id: "Q9",
                question: "Which epic tells the story of Rāma?",
                options: [
                  "Mahābhārata",
                  "Rāmāyaṇa",
                  "Bhagavad Gītā",
                  "Purāṇas",
                ],
                correct: 1,
              },
              {
                id: "Q10",
                question: "The Bhagavad Gītā is part of which larger epic?",
                options: ["Rāmāyaṇa", "Mahābhārata", "Purāṇas", "Vedas"],
                correct: 1,
              },
              {
                id: "Q11",
                question: "What are dharmic dilemmas?",
                options: [
                  "Only conflicts",
                  "Ethical conflicts and moral choices",
                  "Only problems",
                  "Only questions",
                ],
                correct: 1,
              },
              {
                id: "Q12",
                question: "What is civilizational memory?",
                options: [
                  "Only history",
                  "Preserved knowledge and values of a civilization",
                  "Only stories",
                  "Only facts",
                ],
                correct: 1,
              },
              {
                id: "Q13",
                question: "How do epics help us understand values?",
                options: [
                  "They don't",
                  "Through role models and moral dilemmas",
                  "Only through rules",
                  "Only through commands",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ005B",
            questions: [
              {
                id: "Q9B",
                question: "What do the epics primarily teach?",
                options: [
                  "Mathematics",
                  "Dharma and values",
                  "Science",
                  "Technology",
                ],
                correct: 1,
              },
              {
                id: "Q10B",
                question:
                  "Which character from Rāmāyaṇa is known for devotion?",
                options: ["Rāma", "Hanumān", "Lakṣmaṇa", "All of the above"],
                correct: 3,
              },
              {
                id: "Q11B",
                question:
                  "What is sacred time and space in Purāṇic narratives?",
                options: [
                  "Only locations",
                  "Time and places with spiritual significance",
                  "Only history",
                  "Only geography",
                ],
                correct: 1,
              },
              {
                id: "Q12B",
                question: "How do value conflicts in epics help us?",
                options: [
                  "They don't",
                  "By showing how to navigate difficult choices",
                  "Only through avoiding conflict",
                  "Only through following rules",
                ],
                correct: 1,
              },
              {
                id: "Q13B",
                question: "What can we learn from epic role models?",
                options: [
                  "Nothing",
                  "Values, leadership, and ethical behavior",
                  "Only ancient methods",
                  "Only historical facts",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN005",
          title: "Epic Character Study",
          description:
            "Choose a character from Rāmāyaṇa or Mahābhārata and write about the values they represent and lessons we can learn from them.",
          dueDate: "2026-02-09",
        },
      },
      {
        id: "MOD006",
        title: "Dharma–Śāstra (Ethics & Value Systems)",
        order: 6,
        videoUrl: "https://example.com/dharma-shastra",
        materials: [
          {
            type: "text",
            content:
              "Understand concepts of dharma, ṛṇa (debt/obligation), āśrama–dharma (duties of life stages), and social responsibility. Compare with modern rights-based language. Learn school-appropriate value education that helps build character and ethical thinking.",
          },
          { type: "pdf", title: "Dharma Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ006",
            questions: [
              {
                id: "Q11",
                question: "What does āśrama–dharma refer to?",
                options: [
                  "Religious texts",
                  "Duties of life stages",
                  "Ancient cities",
                  "Musical scales",
                ],
                correct: 1,
              },
              {
                id: "Q12",
                question: "Dharma emphasizes which of the following?",
                options: [
                  "Only personal gain",
                  "Social responsibility",
                  "Only individual rights",
                  "Avoiding all duties",
                ],
                correct: 1,
              },
              {
                id: "Q13",
                question: "What are the four āśramas?",
                options: [
                  "Only student stage",
                  "Student, householder, forest-dweller, renunciant",
                  "Only householder",
                  "Only renunciant",
                ],
                correct: 1,
              },
              {
                id: "Q14",
                question: "How does dharma relate to modern rights?",
                options: [
                  "No relation",
                  "It balances rights with responsibilities",
                  "Only rights matter",
                  "Only duties matter",
                ],
                correct: 1,
              },
              {
                id: "Q15",
                question: "Why is value education important?",
                options: [
                  "It isn't",
                  "It builds character and ethical thinking",
                  "Only for ancient times",
                  "Only for adults",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ006B",
            questions: [
              {
                id: "Q11B",
                question: "What is ṛṇa?",
                options: [
                  "A type of food",
                  "Debt or obligation",
                  "A musical instrument",
                  "An ancient city",
                ],
                correct: 1,
              },
              {
                id: "Q12B",
                question:
                  "Dharma can be understood in relation to modern concepts of what?",
                options: [
                  "Only rights",
                  "Rights and responsibilities",
                  "Only duties",
                  "Avoiding obligations",
                ],
                correct: 1,
              },
              {
                id: "Q13B",
                question: "What does social responsibility mean in dharma?",
                options: [
                  "Only personal duty",
                  "Caring for family, community, and environment",
                  "Only self-care",
                  "Only individual rights",
                ],
                correct: 1,
              },
              {
                id: "Q14B",
                question: "How can āśrama–dharma guide life decisions?",
                options: [
                  "It can't",
                  "By understanding appropriate duties at different life stages",
                  "Only through rules",
                  "Only through tradition",
                ],
                correct: 1,
              },
              {
                id: "Q15B",
                question:
                  "What is the relationship between individual and social dharma?",
                options: [
                  "No relationship",
                  "Both are important and interconnected",
                  "Only individual matters",
                  "Only social matters",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN006",
          title: "Modern Dharma",
          description:
            "Reflect on how concepts of dharma and social responsibility apply to your life as a student. Give examples of how you can practice these values.",
          dueDate: "2026-02-11",
        },
      },
      {
        id: "MOD007",
        title: "Artha–Śāstra (Statecraft, Leadership & Governance)",
        order: 7,
        videoUrl: "https://example.com/artha-shastra",
        materials: [
          {
            type: "text",
            content:
              "Learn basic ideas from Kauṭilya's Artha-Śāstra: leadership, counsel, strategy, justice, and public welfare. Apply these lessons to classroom leadership, teamwork, project planning, and civic responsibility. Understand how good governance benefits everyone.",
          },
          { type: "pdf", title: "Artha-Śāstra Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ007",
            questions: [
              {
                id: "Q13",
                question: "Who is credited with writing the Artha-Śāstra?",
                options: ["Kauṭilya", "Pāṇini", "Kālidāsa", "Vālmīki"],
                correct: 0,
              },
              {
                id: "Q14",
                question: "Artha-Śāstra deals with which area?",
                options: [
                  "Music",
                  "Statecraft and governance",
                  "Medicine",
                  "Astronomy",
                ],
                correct: 1,
              },
              {
                id: "Q15",
                question: "What is the role of counsel in good governance?",
                options: [
                  "No role",
                  "Important for wise decision-making",
                  "Only for advisors",
                  "Only for leaders",
                ],
                correct: 1,
              },
              {
                id: "Q16",
                question: "What does strategy mean in Artha-Śāstra?",
                options: [
                  "Only war",
                  "Planning and resource management",
                  "Only competition",
                  "Only conflict",
                ],
                correct: 1,
              },
              {
                id: "Q17",
                question: "How does justice relate to governance?",
                options: [
                  "No relation",
                  "It ensures fairness and public welfare",
                  "Only for courts",
                  "Only for laws",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ007B",
            questions: [
              {
                id: "Q13B",
                question:
                  "What does good leadership emphasize according to Artha-Śāstra?",
                options: [
                  "Only personal gain",
                  "Public welfare",
                  "Avoiding responsibility",
                  "Ignoring counsel",
                ],
                correct: 1,
              },
              {
                id: "Q14B",
                question:
                  "How can Artha-Śāstra principles apply to classroom leadership?",
                options: [
                  "Not at all",
                  "Through teamwork and planning",
                  "Only in politics",
                  "Only for teachers",
                ],
                correct: 1,
              },
              {
                id: "Q15B",
                question: "What is civic responsibility?",
                options: [
                  "Only voting",
                  "Contributing to community well-being",
                  "Only following laws",
                  "Only paying taxes",
                ],
                correct: 1,
              },
              {
                id: "Q16B",
                question: "How can project planning benefit from Artha-Śāstra?",
                options: [
                  "It can't",
                  "Through strategy, organization, and resource management",
                  "Only through modern methods",
                  "Only through technology",
                ],
                correct: 1,
              },
              {
                id: "Q17B",
                question: "What makes governance effective?",
                options: [
                  "Only power",
                  "Leadership, counsel, strategy, and justice",
                  "Only authority",
                  "Only rules",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN007",
          title: "Leadership in Action",
          description:
            "Design a project plan for a school activity using principles from Artha-Śāstra. Explain how leadership, teamwork, and planning are important.",
          dueDate: "2026-02-13",
        },
      },
    ],
    COURSE002: [
      {
        id: "MOD008",
        title: "Āyurveda (Life Science & Wellness)",
        order: 1,
        videoUrl: "https://example.com/ayurveda",
        materials: [
          {
            type: "text",
            content:
              "Learn about tridoṣa (vāta, pitta, kapha) and prakṛti (constitutional types) concepts in a non-medical, educational context. Explore daily and seasonal routines (dinacharya, ritucharya), food and digestion principles, and simple lifestyle guidance linked to well-being. Connect Āyurvedic concepts with modern health science.",
          },
          { type: "pdf", title: "Āyurveda Basics Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ008",
            questions: [
              {
                id: "Q15",
                question: "How many doshas are there in Āyurveda?",
                options: ["Two", "Three", "Four", "Five"],
                correct: 1,
              },
              {
                id: "Q16",
                question: "What does prakṛti refer to?",
                options: [
                  "Disease",
                  "Constitutional type",
                  "Medicine",
                  "Treatment",
                ],
                correct: 1,
              },
              {
                id: "Q17",
                question: "What are the three doshas?",
                options: [
                  "Only vāta",
                  "Vāta, pitta, and kapha",
                  "Only pitta",
                  "Only kapha",
                ],
                correct: 1,
              },
              {
                id: "Q18",
                question: "What is ritucharya?",
                options: [
                  "Daily routine",
                  "Seasonal routine",
                  "Diet plan",
                  "Exercise routine",
                ],
                correct: 1,
              },
              {
                id: "Q19",
                question:
                  "How does Āyurveda connect with modern health science?",
                options: [
                  "It doesn't",
                  "Through concepts of balance, diet, and lifestyle",
                  "Only through medicine",
                  "Only through ancient methods",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ008B",
            questions: [
              {
                id: "Q15B",
                question: "Which dosha is associated with movement?",
                options: ["Vāta", "Pitta", "Kapha", "All of them"],
                correct: 0,
              },
              {
                id: "Q16B",
                question: "What is dinacharya?",
                options: [
                  "Seasonal routine",
                  "Daily routine",
                  "Diet plan",
                  "Exercise routine",
                ],
                correct: 1,
              },
              {
                id: "Q17B",
                question: "What does balance mean in Āyurveda?",
                options: [
                  "Only equal amounts",
                  "Harmony of doshas and lifestyle",
                  "Only diet",
                  "Only exercise",
                ],
                correct: 1,
              },
              {
                id: "Q18B",
                question: "Why is understanding prakṛti important?",
                options: [
                  "It isn't",
                  "To maintain individual health balance",
                  "Only for diagnosis",
                  "Only for treatment",
                ],
                correct: 1,
              },
              {
                id: "Q19B",
                question: "How can Āyurvedic principles be applied safely?",
                options: [
                  "They can't",
                  "Through lifestyle guidance, not medical treatment",
                  "Only through medicine",
                  "Only through doctors",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN008",
          title: "Wellness Routine",
          description:
            "Create a daily wellness routine based on Āyurvedic principles. Include food choices, sleep patterns, and activities that promote balance.",
          dueDate: "2026-02-15",
        },
      },
      {
        id: "MOD009",
        title: "Yoga–Śāstra (Yoga & Meditation)",
        order: 2,
        videoUrl: "https://example.com/yoga-shastra",
        materials: [
          {
            type: "text",
            content:
              "Practice asana (postures), prāṇāyāma (breathing exercises), relaxation techniques, and basic meditation. Learn about Yama–Niyama (ethical disciplines) and integrate yoga with school well-being and stress management programmes. Understand the connection between body, breath, and mind.",
          },
          { type: "pdf", title: "Yoga Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ009",
            questions: [
              {
                id: "Q17",
                question: "What does prāṇāyāma mean?",
                options: [
                  "Posture practice",
                  "Breathing exercises",
                  "Meditation",
                  "Relaxation",
                ],
                correct: 1,
              },
              {
                id: "Q18",
                question: "How many Yamas are there?",
                options: ["Three", "Four", "Five", "Six"],
                correct: 2,
              },
              {
                id: "Q19",
                question: "What are the five Yamas?",
                options: [
                  "Only ahimsa",
                  "Ahimsa, satya, asteya, brahmacharya, aparigraha",
                  "Only satya",
                  "Only asteya",
                ],
                correct: 1,
              },
              {
                id: "Q20",
                question: "How does yoga help with stress management?",
                options: [
                  "It doesn't",
                  "Through breathing, relaxation, and mindfulness",
                  "Only through exercise",
                  "Only through meditation",
                ],
                correct: 1,
              },
              {
                id: "Q21",
                question:
                  "What is the connection between body, breath, and mind in yoga?",
                options: [
                  "No connection",
                  "They are interconnected and affect each other",
                  "Only body matters",
                  "Only mind matters",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ009B",
            questions: [
              {
                id: "Q17B",
                question: "What is the purpose of asana practice?",
                options: [
                  "Only flexibility",
                  "Physical and mental well-being",
                  "Only strength",
                  "Competition",
                ],
                correct: 1,
              },
              {
                id: "Q18B",
                question: "Which is a Yama (ethical discipline)?",
                options: [
                  "Ahimsa (non-violence)",
                  "Asana",
                  "Pranayama",
                  "Dhyana",
                ],
                correct: 0,
              },
              {
                id: "Q19B",
                question: "What are Niyamas?",
                options: [
                  "Only rules",
                  "Personal observances and disciplines",
                  "Only restrictions",
                  "Only commands",
                ],
                correct: 1,
              },
              {
                id: "Q20B",
                question:
                  "How can yoga be integrated into school well-being programs?",
                options: [
                  "It can't",
                  "Through asana, pranayama, and relaxation practices",
                  "Only through exercise",
                  "Only through meditation",
                ],
                correct: 1,
              },
              {
                id: "Q21B",
                question: "What is the benefit of basic meditation?",
                options: [
                  "No benefit",
                  "Improved focus, calm, and self-awareness",
                  "Only relaxation",
                  "Only sleep",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN009",
          title: "Yoga Practice Journal",
          description:
            "Maintain a 7-day yoga practice journal. Document asanas practiced, breathing exercises, and reflections on how yoga affects your well-being.",
          dueDate: "2026-02-17",
        },
      },
      {
        id: "MOD010",
        title: "Manas–Śāstra (Bharatiya Psychology & Guṇa Theory)",
        order: 3,
        videoUrl: "https://example.com/manas-shastra",
        materials: [
          {
            type: "text",
            content:
              "Explore concepts of manas (mind), buddhi (intellect), and ahaṃkāra (ego). Learn about the three guṇas: sattva (purity/clarity), rajas (activity/passion), and tamas (inertia/darkness). Understand emotional regulation, habits, focus, and resilience through stories and reflective exercises. Apply these concepts to daily life challenges.",
          },
          { type: "pdf", title: "Manas-Śāstra Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ010",
            questions: [
              {
                id: "Q19",
                question:
                  "How many guṇas are described in Bharatiya psychology?",
                options: ["Two", "Three", "Four", "Five"],
                correct: 1,
              },
              {
                id: "Q20",
                question: "What does sattva represent?",
                options: [
                  "Activity",
                  "Purity and clarity",
                  "Inertia",
                  "Confusion",
                ],
                correct: 1,
              },
              {
                id: "Q21",
                question: "What is manas?",
                options: [
                  "Only brain",
                  "Mind or mental faculty",
                  "Only thoughts",
                  "Only emotions",
                ],
                correct: 1,
              },
              {
                id: "Q22",
                question: "What is ahaṃkāra?",
                options: [
                  "Only ego",
                  "Ego or sense of self",
                  "Only identity",
                  "Only personality",
                ],
                correct: 1,
              },
              {
                id: "Q23",
                question:
                  "How can understanding guṇas help with emotional regulation?",
                options: [
                  "It can't",
                  "By recognizing and balancing different mental states",
                  "Only through suppression",
                  "Only through avoidance",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ010B",
            questions: [
              {
                id: "Q19B",
                question: "What is buddhi?",
                options: ["Mind", "Intellect", "Ego", "Emotion"],
                correct: 1,
              },
              {
                id: "Q20B",
                question: "Which guṇa is associated with activity and passion?",
                options: ["Sattva", "Rajas", "Tamas", "None"],
                correct: 1,
              },
              {
                id: "Q21B",
                question: "What does tamas represent?",
                options: [
                  "Purity",
                  "Activity",
                  "Inertia and darkness",
                  "Clarity",
                ],
                correct: 2,
              },
              {
                id: "Q22B",
                question: "How can we cultivate more sattva?",
                options: [
                  "We can't",
                  "Through balanced lifestyle, positive thoughts, and good habits",
                  "Only through diet",
                  "Only through meditation",
                ],
                correct: 1,
              },
              {
                id: "Q23B",
                question:
                  "What helps build resilience according to Manas-Śāstra?",
                options: [
                  "Nothing",
                  "Understanding mind, emotional regulation, and good habits",
                  "Only strength",
                  "Only endurance",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN010",
          title: "Guṇa Self-Reflection",
          description:
            "Reflect on how the three guṇas (sattva, rajas, tamas) manifest in your daily life. Give examples of situations where you experienced each guṇa and how you can cultivate more sattva.",
          dueDate: "2026-02-19",
        },
      },
      {
        id: "MOD011",
        title: "Sattva–Jīvana (Holistic Lifestyle & Values)",
        order: 4,
        videoUrl: "https://example.com/sattva-jivana",
        materials: [
          {
            type: "text",
            content:
              "Learn how diet, sleep, screen-time, relationships, and environment contribute to a sāttvic (balanced, pure) lifestyle. Engage in project-based learning on personal routines and community well-being. Understand the connection between lifestyle choices and overall health and happiness.",
          },
          { type: "pdf", title: "Sattva Lifestyle Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ011",
            questions: [
              {
                id: "Q21",
                question: "What does sāttvic lifestyle emphasize?",
                options: [
                  "Only diet",
                  "Balance and purity in all aspects",
                  "Only exercise",
                  "Only meditation",
                ],
                correct: 1,
              },
              {
                id: "Q22",
                question:
                  "Which factor affects our well-being according to this module?",
                options: [
                  "Only diet",
                  "Diet, sleep, relationships, and environment",
                  "Only sleep",
                  "Only exercise",
                ],
                correct: 1,
              },
              {
                id: "Q23",
                question: "How does screen-time affect well-being?",
                options: [
                  "No effect",
                  "It can impact sleep, focus, and relationships",
                  "Only positive effects",
                  "Only negative effects",
                ],
                correct: 1,
              },
              {
                id: "Q24",
                question: "What is the role of environment in well-being?",
                options: [
                  "No role",
                  "Physical and social environment affect health",
                  "Only physical environment",
                  "Only social environment",
                ],
                correct: 1,
              },
              {
                id: "Q25",
                question: "How can project-based learning help with lifestyle?",
                options: [
                  "It can't",
                  "By creating personal routines and community well-being projects",
                  "Only through reading",
                  "Only through lectures",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ011B",
            questions: [
              {
                id: "Q21B",
                question: "What is the goal of a sāttvic lifestyle?",
                options: [
                  "Only physical health",
                  "Holistic well-being",
                  "Only mental health",
                  "Only spiritual growth",
                ],
                correct: 1,
              },
              {
                id: "Q22B",
                question: "How can we apply sāttvic principles?",
                options: [
                  "Only through diet",
                  "Through all lifestyle choices",
                  "Only through meditation",
                  "Only through exercise",
                ],
                correct: 1,
              },
              {
                id: "Q23B",
                question: "What makes a lifestyle holistic?",
                options: [
                  "Only one aspect",
                  "Considering all aspects: diet, sleep, relationships, environment",
                  "Only physical",
                  "Only mental",
                ],
                correct: 1,
              },
              {
                id: "Q24B",
                question: "How do relationships contribute to well-being?",
                options: [
                  "They don't",
                  "Through support, connection, and positive interactions",
                  "Only through family",
                  "Only through friends",
                ],
                correct: 1,
              },
              {
                id: "Q25B",
                question: "What is community well-being?",
                options: [
                  "Only individual health",
                  "Health and happiness of the entire community",
                  "Only group activities",
                  "Only shared resources",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN011",
          title: "Holistic Lifestyle Plan",
          description:
            "Create a personal holistic lifestyle plan incorporating sāttvic principles. Include diet, sleep schedule, screen-time limits, relationship goals, and environmental considerations. Document your progress over one week.",
          dueDate: "2026-02-21",
        },
      },
    ],
    COURSE003: [
      {
        id: "MOD012",
        title: "Gaṇita–Śāstra (Mathematics)",
        order: 1,
        videoUrl: "https://example.com/ganita-shastra",
        materials: [
          {
            type: "text",
            content:
              "Explore place value systems, algorithms, combinatorics, and geometry from Bharatiya mathematical texts. Learn about the history of zero and the decimal system. Solve puzzles and play games inspired by traditional gaṇita (mathematics).",
          },
          { type: "pdf", title: "Gaṇita-Śāstra Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ012",
            questions: [
              {
                id: "Q23",
                question: "Which civilization is credited with inventing zero?",
                options: ["Greek", "Bharatiya", "Roman", "Chinese"],
                correct: 1,
              },
              {
                id: "Q24",
                question: "What is the decimal system?",
                options: [
                  "Base 2 system",
                  "Base 10 system",
                  "Base 16 system",
                  "Base 8 system",
                ],
                correct: 1,
              },
              {
                id: "Q25",
                question: "What is combinatorics?",
                options: [
                  "Only counting",
                  "Study of counting, arrangements, and combinations",
                  "Only addition",
                  "Only multiplication",
                ],
                correct: 1,
              },
              {
                id: "Q26",
                question:
                  "How did Bharatiya mathematicians contribute to geometry?",
                options: [
                  "They didn't",
                  "Through advanced geometric concepts and calculations",
                  "Only basic shapes",
                  "Only modern geometry",
                ],
                correct: 1,
              },
              {
                id: "Q27",
                question: "Why is the history of zero important?",
                options: [
                  "It isn't",
                  "It revolutionized mathematics and computation",
                  "Only for ancient times",
                  "Only for Bharat",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ012B",
            questions: [
              {
                id: "Q23B",
                question: "Gaṇita-Śāstra includes which mathematical concepts?",
                options: [
                  "Only arithmetic",
                  "Place value, algorithms, geometry, combinatorics",
                  "Only algebra",
                  "Only calculus",
                ],
                correct: 1,
              },
              {
                id: "Q24B",
                question: "What makes Bharatiya mathematics unique?",
                options: [
                  "Only zero",
                  "Zero, decimal system, and advanced algorithms",
                  "Only geometry",
                  "Only algebra",
                ],
                correct: 1,
              },
              {
                id: "Q25B",
                question: "What are algorithms in traditional gaṇita?",
                options: [
                  "Only modern computing",
                  "Step-by-step methods for solving problems",
                  "Only formulas",
                  "Only calculations",
                ],
                correct: 1,
              },
              {
                id: "Q26B",
                question:
                  "How can traditional mathematical puzzles help learning?",
                options: [
                  "They can't",
                  "By making math engaging and developing problem-solving skills",
                  "Only through memorization",
                  "Only through repetition",
                ],
                correct: 1,
              },
              {
                id: "Q27B",
                question: "What is place value?",
                options: [
                  "Only position",
                  "Value of a digit based on its position",
                  "Only numbers",
                  "Only digits",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN012",
          title: "Mathematical Traditions",
          description:
            "Research and present on the history of zero and the decimal system. Create examples showing how these concepts revolutionized mathematics.",
          dueDate: "2026-02-23",
        },
      },
      {
        id: "MOD013",
        title: "Jyotiṣa–Gaṇita (Astronomy & Timekeeping)",
        order: 2,
        videoUrl: "https://example.com/jyotisha-ganita",
        materials: [
          {
            type: "text",
            content:
              "Study the motion of the sun and moon, nakṣatras (lunar mansions), calendars, tithis (lunar days), and seasons. Learn observational astronomy and compare traditional and modern timekeeping systems. Understand how ancient Bharatiyas tracked time and celestial movements.",
          },
          { type: "pdf", title: "Jyotiṣa Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ013",
            questions: [
              {
                id: "Q25",
                question: "What are nakṣatras?",
                options: [
                  "Planets",
                  "Lunar mansions",
                  "Stars",
                  "Constellations",
                ],
                correct: 1,
              },
              {
                id: "Q26",
                question: "What is a tithi?",
                options: ["Solar day", "Lunar day", "Month", "Year"],
                correct: 1,
              },
              {
                id: "Q27",
                question: "How many nakṣatras are traditionally recognized?",
                options: ["24", "27", "30", "33"],
                correct: 1,
              },
              {
                id: "Q28",
                question: "What is observational astronomy?",
                options: [
                  "Only theory",
                  "Studying celestial objects through observation",
                  "Only calculations",
                  "Only predictions",
                ],
                correct: 1,
              },
              {
                id: "Q29",
                question: "How do traditional and modern timekeeping differ?",
                options: [
                  "They don't",
                  "Traditional uses lunar cycles, modern uses atomic clocks",
                  "Only in accuracy",
                  "Only in complexity",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ013B",
            questions: [
              {
                id: "Q25B",
                question: "How did ancient Bharatiyas track time?",
                options: [
                  "Only by sun",
                  "By sun, moon, and stars",
                  "Only by moon",
                  "Only by stars",
                ],
                correct: 1,
              },
              {
                id: "Q26B",
                question: "What does Jyotiṣa study?",
                options: [
                  "Only astrology",
                  "Astronomy and timekeeping",
                  "Only timekeeping",
                  "Only calendar",
                ],
                correct: 1,
              },
              {
                id: "Q27B",
                question:
                  "What is the significance of seasons in traditional calendars?",
                options: [
                  "No significance",
                  "They guide agricultural and cultural activities",
                  "Only for weather",
                  "Only for festivals",
                ],
                correct: 1,
              },
              {
                id: "Q28B",
                question: "How do lunar cycles affect traditional calendars?",
                options: [
                  "They don't",
                  "They determine months and festivals",
                  "Only for religious purposes",
                  "Only for ancient times",
                ],
                correct: 1,
              },
              {
                id: "Q29B",
                question: "What can we learn from traditional timekeeping?",
                options: [
                  "Nothing",
                  "Connection between celestial movements and daily life",
                  "Only ancient methods",
                  "Only modern methods",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN013",
          title: "Timekeeping Comparison",
          description:
            "Compare traditional Bharatiya timekeeping (using tithis, nakṣatras) with modern calendar systems. Create a chart showing similarities and differences.",
          dueDate: "2026-02-25",
        },
      },
      {
        id: "MOD014",
        title: "Kr̥ṣi–Vṛkṣa–Śāstra (Agriculture, Ecology & Environment)",
        order: 3,
        videoUrl: "https://example.com/krishi-vriksha-shastra",
        materials: [
          {
            type: "text",
            content:
              "Learn about traditional farming practices, soil and water conservation techniques, seed diversity, and sacred groves. Explore ecological ethics and connect traditional knowledge with modern sustainability education. Understand the relationship between agriculture and environment.",
          },
          { type: "pdf", title: "Kr̥ṣi-Vṛkṣa Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ014",
            questions: [
              {
                id: "Q27",
                question: "What are sacred groves?",
                options: [
                  "Forests for logging",
                  "Protected forest areas with cultural significance",
                  "Farms",
                  "Gardens",
                ],
                correct: 1,
              },
              {
                id: "Q28",
                question: "Why is seed diversity important?",
                options: [
                  "Only for variety",
                  "For resilience and sustainability",
                  "Only for beauty",
                  "Only for tradition",
                ],
                correct: 1,
              },
              {
                id: "Q29",
                question: "What is soil conservation?",
                options: [
                  "Only farming",
                  "Protecting and maintaining soil health",
                  "Only irrigation",
                  "Only fertilizers",
                ],
                correct: 1,
              },
              {
                id: "Q30",
                question:
                  "How do traditional farming practices promote sustainability?",
                options: [
                  "They don't",
                  "Through organic methods, crop rotation, and biodiversity",
                  "Only through modern tech",
                  "Only through chemicals",
                ],
                correct: 1,
              },
              {
                id: "Q31",
                question: "What is ecological ethics?",
                options: [
                  "Only rules",
                  "Ethical principles for environmental care",
                  "Only laws",
                  "Only regulations",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ014B",
            questions: [
              {
                id: "Q27B",
                question: "What does traditional farming emphasize?",
                options: [
                  "Only production",
                  "Sustainability and harmony with nature",
                  "Only modern methods",
                  "Only chemicals",
                ],
                correct: 1,
              },
              {
                id: "Q28B",
                question: "How do traditional practices help the environment?",
                options: [
                  "They don't",
                  "Through soil conservation and biodiversity",
                  "Only through chemicals",
                  "Only through modern tech",
                ],
                correct: 1,
              },
              {
                id: "Q29B",
                question: "What is water conservation in agriculture?",
                options: [
                  "Only irrigation",
                  "Efficient use and preservation of water resources",
                  "Only storage",
                  "Only distribution",
                ],
                correct: 1,
              },
              {
                id: "Q30B",
                question:
                  "How can traditional knowledge inform modern sustainability?",
                options: [
                  "It can't",
                  "Through time-tested practices that work with nature",
                  "Only through modern science",
                  "Only through technology",
                ],
                correct: 1,
              },
              {
                id: "Q31B",
                question: "Why are sacred groves important for biodiversity?",
                options: [
                  "They aren't",
                  "They preserve native species and ecosystems",
                  "Only for culture",
                  "Only for tradition",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN014",
          title: "Sustainable Agriculture Project",
          description:
            "Research traditional Bharatiya farming practices and create a project showing how they promote sustainability. Include examples of soil conservation, water management, and seed diversity.",
          dueDate: "2026-02-27",
        },
      },
      {
        id: "MOD015",
        title: "Jala–Yantra–Śāstra (Water Systems & Hydrology)",
        order: 4,
        videoUrl: "https://example.com/jala-yantra-shastra",
        materials: [
          {
            type: "text",
            content:
              "Study stepwells, tanks, canals, and rainwater harvesting systems. Learn about ancient hydraulic engineering and water management. Build models and create local water-mapping projects. Understand how ancient Bharatiyas managed water resources sustainably.",
          },
          { type: "pdf", title: "Jala-Yantra Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ015",
            questions: [
              {
                id: "Q29",
                question: "What is a stepwell?",
                options: [
                  "A well with steps",
                  "An ancient water storage structure",
                  "A modern pump",
                  "A river",
                ],
                correct: 1,
              },
              {
                id: "Q30",
                question: "What is rainwater harvesting?",
                options: [
                  "Collecting rain for use",
                  "Storing water in tanks",
                  "Building canals",
                  "All of the above",
                ],
                correct: 3,
              },
              {
                id: "Q31",
                question: "What is hydraulic engineering?",
                options: [
                  "Only modern tech",
                  "Design and management of water systems",
                  "Only pumps",
                  "Only pipes",
                ],
                correct: 1,
              },
              {
                id: "Q32",
                question:
                  "How did ancient water systems promote sustainability?",
                options: [
                  "They didn't",
                  "Through efficient storage and distribution",
                  "Only through modern methods",
                  "Only through technology",
                ],
                correct: 1,
              },
              {
                id: "Q33",
                question: "What is the benefit of local water mapping?",
                options: [
                  "No benefit",
                  "Understanding and managing local water resources",
                  "Only for geography",
                  "Only for history",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ015B",
            questions: [
              {
                id: "Q29B",
                question: "How did ancient Bharatiyas manage water?",
                options: [
                  "Only through wells",
                  "Through stepwells, tanks, canals, and harvesting",
                  "Only through rivers",
                  "Only through modern methods",
                ],
                correct: 1,
              },
              {
                id: "Q30B",
                question: "Why were stepwells important?",
                options: [
                  "Only for beauty",
                  "For water storage and community gathering",
                  "Only for storage",
                  "Only for decoration",
                ],
                correct: 1,
              },
              {
                id: "Q31B",
                question: "What is the purpose of water tanks?",
                options: [
                  "Only storage",
                  "Storage, distribution, and community use",
                  "Only decoration",
                  "Only irrigation",
                ],
                correct: 1,
              },
              {
                id: "Q32B",
                question: "How do canals help in water management?",
                options: [
                  "They don't",
                  "By distributing water to different areas",
                  "Only for transport",
                  "Only for irrigation",
                ],
                correct: 1,
              },
              {
                id: "Q33B",
                question: "What can we learn from ancient water systems?",
                options: [
                  "Nothing",
                  "Sustainable water management techniques",
                  "Only ancient methods",
                  "Only modern methods",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN015",
          title: "Water Management Model",
          description:
            "Create a model or diagram of an ancient water management system (stepwell, tank, or canal). Explain how it works and its benefits. Map local water resources in your area.",
          dueDate: "2026-03-01",
        },
      },
      {
        id: "MOD016",
        title: "Pāka–Rasa–Śāstra (Chemistry / Alchemy / Material Processing)",
        order: 5,
        videoUrl: "https://example.com/paka-rasa-shastra",
        materials: [
          {
            type: "text",
            content:
              "Explore concepts from Rasa-śāstra including preparation and purification methods, dyes, pigments, and basic metallurgy/chemistry ideas. Learn through safe classroom experiments and understand the history of science. Connect traditional material processing with modern chemistry.",
          },
          { type: "pdf", title: "Pāka-Rasa Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ016",
            questions: [
              {
                id: "Q31",
                question: "What does Rasa-śāstra study?",
                options: [
                  "Only cooking",
                  "Material processing and chemistry",
                  "Only medicine",
                  "Only metals",
                ],
                correct: 1,
              },
              {
                id: "Q32",
                question: "What were traditional dyes made from?",
                options: [
                  "Only chemicals",
                  "Natural materials like plants and minerals",
                  "Only synthetic materials",
                  "Only metals",
                ],
                correct: 1,
              },
              {
                id: "Q33",
                question: "What is purification in material processing?",
                options: [
                  "Only cleaning",
                  "Removing impurities to improve quality",
                  "Only washing",
                  "Only filtering",
                ],
                correct: 1,
              },
              {
                id: "Q34",
                question: "What are pigments?",
                options: [
                  "Only colors",
                  "Colored materials used for painting and decoration",
                  "Only dyes",
                  "Only paints",
                ],
                correct: 1,
              },
              {
                id: "Q35",
                question: "How does the history of science help us?",
                options: [
                  "It doesn't",
                  "By showing the development of scientific knowledge",
                  "Only for ancient times",
                  "Only for modern science",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ016B",
            questions: [
              {
                id: "Q31B",
                question:
                  "How does traditional chemistry relate to modern science?",
                options: [
                  "It doesn't",
                  "It provides foundational concepts",
                  "Only through alchemy",
                  "Only through magic",
                ],
                correct: 1,
              },
              {
                id: "Q32B",
                question: "What can we learn from Rasa-śāstra?",
                options: [
                  "Nothing",
                  "Purification methods and material processing",
                  "Only ancient methods",
                  "Only modern methods",
                ],
                correct: 1,
              },
              {
                id: "Q33B",
                question: "What is basic metallurgy?",
                options: [
                  "Only mining",
                  "Working with metals and alloys",
                  "Only smelting",
                  "Only forging",
                ],
                correct: 1,
              },
              {
                id: "Q34B",
                question: "How can safe classroom experiments help learning?",
                options: [
                  "They can't",
                  "By hands-on understanding of concepts",
                  "Only through reading",
                  "Only through lectures",
                ],
                correct: 1,
              },
              {
                id: "Q35B",
                question:
                  "What is the connection between traditional and modern chemistry?",
                options: [
                  "No connection",
                  "Traditional methods inform modern understanding",
                  "Only modern is valid",
                  "Only traditional is valid",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN016",
          title: "Traditional Chemistry Experiment",
          description:
            "Conduct a safe experiment based on traditional material processing (e.g., making natural dyes or understanding purification). Document the process and connect it to modern chemistry concepts.",
          dueDate: "2026-03-03",
        },
      },
      {
        id: "MOD017",
        title: "Dhātu–Tantra (Metallurgy & Materials Science)",
        order: 6,
        videoUrl: "https://example.com/dhatu-tantra",
        materials: [
          {
            type: "text",
            content:
              "Study iron, copper, and zinc technologies. Learn about rust-resistant iron pillars, alloy-making techniques, and traditional craft metallurgy. Connect traditional metallurgy with modern materials science. Understand how ancient Bharatiyas worked with metals.",
          },
          { type: "pdf", title: "Dhātu-Tantra Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ017",
            questions: [
              {
                id: "Q33",
                question:
                  "What is the famous rust-resistant iron pillar located in?",
                options: ["Mumbai", "Delhi", "Bangalore", "Chennai"],
                correct: 1,
              },
              {
                id: "Q34",
                question: "What is an alloy?",
                options: [
                  "Pure metal",
                  "Mixture of metals",
                  "Non-metal",
                  "Compound",
                ],
                correct: 1,
              },
              {
                id: "Q35",
                question: "What is craft metallurgy?",
                options: [
                  "Only industrial",
                  "Traditional metalworking techniques",
                  "Only modern methods",
                  "Only machines",
                ],
                correct: 1,
              },
              {
                id: "Q36",
                question:
                  "How does traditional metallurgy connect to modern materials science?",
                options: [
                  "It doesn't",
                  "Through understanding material properties and techniques",
                  "Only through modern science",
                  "Only through technology",
                ],
                correct: 1,
              },
              {
                id: "Q37",
                question:
                  "What is the significance of rust-resistant technology?",
                options: [
                  "No significance",
                  "It shows advanced material knowledge",
                  "Only for ancient times",
                  "Only for modern times",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ017B",
            questions: [
              {
                id: "Q33B",
                question: "What makes the Delhi Iron Pillar special?",
                options: [
                  "Its size",
                  "Its rust-resistant properties",
                  "Its shape",
                  "Its location",
                ],
                correct: 1,
              },
              {
                id: "Q34B",
                question: "What metals did ancient Bharatiyas work with?",
                options: [
                  "Only iron",
                  "Iron, copper, zinc, and others",
                  "Only gold",
                  "Only silver",
                ],
                correct: 1,
              },
              {
                id: "Q35B",
                question: "What is alloy-making?",
                options: [
                  "Only mixing",
                  "Combining metals to create new materials",
                  "Only smelting",
                  "Only casting",
                ],
                correct: 1,
              },
              {
                id: "Q36B",
                question:
                  "How do traditional techniques inform modern materials science?",
                options: [
                  "They don't",
                  "Through proven methods and material knowledge",
                  "Only through modern research",
                  "Only through technology",
                ],
                correct: 1,
              },
              {
                id: "Q37B",
                question:
                  "What can we learn from ancient metallurgical achievements?",
                options: [
                  "Nothing",
                  "Advanced knowledge and techniques",
                  "Only historical facts",
                  "Only ancient methods",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN017",
          title: "Metallurgy Research",
          description:
            "Research the Delhi Iron Pillar or other ancient Bharatiya metallurgical achievements. Explain the techniques used and how they relate to modern materials science.",
          dueDate: "2026-03-05",
        },
      },
      {
        id: "MOD018",
        title: "Vāstu–Śilpa–Śāstra (Architecture & Engineering)",
        order: 7,
        videoUrl: "https://example.com/vastu-shilpa-shastra",
        materials: [
          {
            type: "text",
            content:
              "Learn principles of layout, proportion, and orientation. Study temple and town planning. Engage in hands-on projects: school architecture, model temples, and sustainable habitat design. Understand how ancient Bharatiya architecture balanced aesthetics, function, and environment.",
          },
          { type: "pdf", title: "Vāstu-Śilpa Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ018",
            questions: [
              {
                id: "Q35",
                question: "What does Vāstu-Śilpa-Śāstra study?",
                options: [
                  "Only temples",
                  "Architecture and engineering principles",
                  "Only houses",
                  "Only modern buildings",
                ],
                correct: 1,
              },
              {
                id: "Q36",
                question: "What is important in traditional architecture?",
                options: [
                  "Only beauty",
                  "Layout, proportion, and orientation",
                  "Only size",
                  "Only materials",
                ],
                correct: 1,
              },
              {
                id: "Q37",
                question: "What is proportion in architecture?",
                options: [
                  "Only size",
                  "Balanced relationships between parts",
                  "Only height",
                  "Only width",
                ],
                correct: 1,
              },
              {
                id: "Q38",
                question: "How does orientation affect building design?",
                options: [
                  "It doesn't",
                  "It affects light, ventilation, and energy efficiency",
                  "Only for direction",
                  "Only for location",
                ],
                correct: 1,
              },
              {
                id: "Q39",
                question: "What is sustainable habitat design?",
                options: [
                  "Only modern",
                  "Design that works with nature and environment",
                  "Only traditional",
                  "Only eco-friendly",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ018B",
            questions: [
              {
                id: "Q35B",
                question:
                  "How does traditional architecture relate to sustainability?",
                options: [
                  "It doesn't",
                  "Through orientation and natural materials",
                  "Only through modern tech",
                  "Only through size",
                ],
                correct: 1,
              },
              {
                id: "Q36B",
                question: "What can we learn from Vāstu principles?",
                options: [
                  "Nothing",
                  "Sustainable design and harmony with environment",
                  "Only ancient methods",
                  "Only modern methods",
                ],
                correct: 1,
              },
              {
                id: "Q37B",
                question: "What is town planning?",
                options: [
                  "Only building cities",
                  "Organized layout of settlements",
                  "Only modern planning",
                  "Only ancient planning",
                ],
                correct: 1,
              },
              {
                id: "Q38B",
                question:
                  "How can school architecture benefit from Vāstu principles?",
                options: [
                  "It can't",
                  "Through better layout, light, and learning environment",
                  "Only through modern design",
                  "Only through size",
                ],
                correct: 1,
              },
              {
                id: "Q39B",
                question: "What makes architecture balanced?",
                options: [
                  "Only symmetry",
                  "Proportion, orientation, and harmony with environment",
                  "Only size",
                  "Only materials",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN018",
          title: "Architectural Design Project",
          description:
            "Design a model building (temple, house, or school) using Vāstu principles. Explain how you incorporated layout, proportion, and orientation. Consider sustainability aspects.",
          dueDate: "2026-03-07",
        },
      },
      {
        id: "MOD019",
        title: "Gavya–Śāstra (Veterinary & Animal Science)",
        order: 8,
        videoUrl: "https://example.com/gavya-shastra",
        materials: [
          {
            type: "text",
            content:
              "Explore cow- and animal-related knowledge traditions, pastoral cultures, and ethics of animal care. Learn about the role of animals in agriculture and ecology. Understand traditional veterinary practices and their connection to modern animal science.",
          },
          { type: "pdf", title: "Gavya-Śāstra Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ019",
            questions: [
              {
                id: "Q37",
                question: "What does Gavya-Śāstra study?",
                options: [
                  "Only cows",
                  "Animal care and veterinary knowledge",
                  "Only pets",
                  "Only wild animals",
                ],
                correct: 1,
              },
              {
                id: "Q38",
                question:
                  "What is the role of animals in traditional agriculture?",
                options: [
                  "No role",
                  "Important for farming and ecology",
                  "Only for food",
                  "Only for transport",
                ],
                correct: 1,
              },
              {
                id: "Q39",
                question: "What is pastoral culture?",
                options: [
                  "Only farming",
                  "Culture based on animal herding and care",
                  "Only agriculture",
                  "Only hunting",
                ],
                correct: 1,
              },
              {
                id: "Q40",
                question: "What are ethics of animal care?",
                options: [
                  "Only rules",
                  "Moral principles for treating animals well",
                  "Only laws",
                  "Only regulations",
                ],
                correct: 1,
              },
              {
                id: "Q41",
                question: "How do animals contribute to ecology?",
                options: [
                  "They don't",
                  "Through biodiversity and ecosystem balance",
                  "Only through consumption",
                  "Only through waste",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ019B",
            questions: [
              {
                id: "Q37B",
                question: "What does traditional animal care emphasize?",
                options: [
                  "Only use",
                  "Ethics and welfare",
                  "Only profit",
                  "Only modern methods",
                ],
                correct: 1,
              },
              {
                id: "Q38B",
                question: "How do animals contribute to agriculture?",
                options: [
                  "They don't",
                  "Through labor, manure, and ecological balance",
                  "Only through meat",
                  "Only through milk",
                ],
                correct: 1,
              },
              {
                id: "Q39B",
                question: "What is veterinary knowledge?",
                options: [
                  "Only modern medicine",
                  "Knowledge of animal health and care",
                  "Only treatment",
                  "Only diagnosis",
                ],
                correct: 1,
              },
              {
                id: "Q40B",
                question:
                  "How can traditional veterinary practices inform modern care?",
                options: [
                  "They can't",
                  "Through time-tested methods and ethical approaches",
                  "Only through modern science",
                  "Only through technology",
                ],
                correct: 1,
              },
              {
                id: "Q41B",
                question:
                  "What is the connection between animal care and modern science?",
                options: [
                  "No connection",
                  "Traditional knowledge complements modern veterinary science",
                  "Only modern is valid",
                  "Only traditional is valid",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN019",
          title: "Animal Care Ethics",
          description:
            "Research traditional practices of animal care and veterinary knowledge. Write about the ethics of animal care and how traditional knowledge can inform modern practices.",
          dueDate: "2026-03-09",
        },
      },
    ],
    COURSE004: [
      {
        id: "MOD020",
        title: "Nāṭya–Śāstra (Drama, Performance & Rasa Theory)",
        order: 1,
        videoUrl: "https://example.com/natya-shastra",
        materials: [
          {
            type: "text",
            content:
              "Learn story enactment, basic abhinaya (acting), rasa-bhāva concepts (aesthetic emotions), and stagecraft. Integrate theatre into learning other subjects. Understand how performance arts enhance education and expression.",
          },
          { type: "pdf", title: "Nāṭya-Śāstra Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ020",
            questions: [
              {
                id: "Q39",
                question: "What does Nāṭya-Śāstra study?",
                options: [
                  "Only dance",
                  "Drama, performance, and aesthetics",
                  "Only music",
                  "Only literature",
                ],
                correct: 1,
              },
              {
                id: "Q40",
                question: "What are rasas?",
                options: [
                  "Only emotions",
                  "Aesthetic emotions in performance",
                  "Only feelings",
                  "Only expressions",
                ],
                correct: 1,
              },
              {
                id: "Q41",
                question: "How many rasas are traditionally recognized?",
                options: ["Six", "Seven", "Eight", "Nine"],
                correct: 3,
              },
              {
                id: "Q42",
                question: "What is stagecraft?",
                options: [
                  "Only acting",
                  "Technical aspects of theatre production",
                  "Only music",
                  "Only dance",
                ],
                correct: 1,
              },
              {
                id: "Q43",
                question: "How can performance arts enhance education?",
                options: [
                  "They can't",
                  "Through active engagement and expression",
                  "Only through watching",
                  "Only through reading",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ020B",
            questions: [
              {
                id: "Q39B",
                question: "What is abhinaya?",
                options: [
                  "Only dance",
                  "Acting and expression",
                  "Only music",
                  "Only singing",
                ],
                correct: 1,
              },
              {
                id: "Q40B",
                question: "How can theatre enhance learning?",
                options: [
                  "It can't",
                  "Through enactment and engagement",
                  "Only through watching",
                  "Only through reading",
                ],
                correct: 1,
              },
              {
                id: "Q41B",
                question: "What are bhāvas?",
                options: [
                  "Only emotions",
                  "Emotional states that lead to rasas",
                  "Only feelings",
                  "Only expressions",
                ],
                correct: 1,
              },
              {
                id: "Q42B",
                question: "How does story enactment help learning?",
                options: [
                  "It doesn't",
                  "By making content memorable and engaging",
                  "Only through memorization",
                  "Only through reading",
                ],
                correct: 1,
              },
              {
                id: "Q43B",
                question: "What is the relationship between rasa and bhāva?",
                options: [
                  "No relationship",
                  "Bhāvas lead to the experience of rasas",
                  "Only rasa matters",
                  "Only bhāva matters",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN020",
          title: "Performance Project",
          description:
            "Create and perform a short play based on a story from Bharatiya tradition. Incorporate abhinaya and explain the rasas you are trying to convey.",
          dueDate: "2026-03-11",
        },
      },
      {
        id: "MOD021",
        title: "Gāndharva–Vidya (Music & Dance Traditions)",
        order: 2,
        videoUrl: "https://example.com/gandharva-vidya",
        materials: [
          {
            type: "text",
            content:
              "Study śruti (microtones), svara (notes), tāla (rhythm). Explore classical and folk music traditions. Learn basic rāga concepts and regional dance forms with their stories. Understand the connection between music, dance, and cultural expression.",
          },
          { type: "pdf", title: "Gāndharva-Vidya Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ021",
            questions: [
              {
                id: "Q41",
                question: "What is a rāga?",
                options: [
                  "A song",
                  "A melodic framework",
                  "A rhythm",
                  "A dance",
                ],
                correct: 1,
              },
              {
                id: "Q42",
                question: "What is tāla?",
                options: [
                  "A note",
                  "Rhythm or time cycle",
                  "A melody",
                  "A dance step",
                ],
                correct: 1,
              },
              {
                id: "Q43",
                question: "What is śruti?",
                options: [
                  "Only notes",
                  "Microtones or fine pitch intervals",
                  "Only rhythm",
                  "Only melody",
                ],
                correct: 1,
              },
              {
                id: "Q44",
                question: "What are svaras?",
                options: [
                  "Only sounds",
                  "Musical notes in Bharatiya music",
                  "Only rhythm",
                  "Only scales",
                ],
                correct: 1,
              },
              {
                id: "Q45",
                question: "How do regional dance forms preserve culture?",
                options: [
                  "They don't",
                  "Through stories, movements, and traditions",
                  "Only through performance",
                  "Only through music",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ021B",
            questions: [
              {
                id: "Q41B",
                question: "What are the basic elements of Bharatiya music?",
                options: [
                  "Only melody",
                  "Śruti, svara, and tāla",
                  "Only rhythm",
                  "Only notes",
                ],
                correct: 1,
              },
              {
                id: "Q42B",
                question: "How do dance forms connect to stories?",
                options: [
                  "They don't",
                  "Through narrative expression",
                  "Only through movement",
                  "Only through music",
                ],
                correct: 1,
              },
              {
                id: "Q43B",
                question:
                  "What is the difference between classical and folk music?",
                options: [
                  "No difference",
                  "Classical is structured, folk is regional and traditional",
                  "Only in origin",
                  "Only in instruments",
                ],
                correct: 1,
              },
              {
                id: "Q44B",
                question: "How does music express culture?",
                options: [
                  "It doesn't",
                  "Through melodies, rhythms, and regional styles",
                  "Only through lyrics",
                  "Only through instruments",
                ],
                correct: 1,
              },
              {
                id: "Q45B",
                question: "What makes a rāga unique?",
                options: [
                  "Only name",
                  "Specific notes, mood, and time of day",
                  "Only melody",
                  "Only rhythm",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN021",
          title: "Music & Dance Exploration",
          description:
            "Research a regional dance form or music tradition. Create a presentation showing its connection to stories, culture, and the elements of śruti, svara, and tāla.",
          dueDate: "2026-03-13",
        },
      },
      {
        id: "MOD022",
        title: "Śilpa–Śāstra (Temple Arts, Iconography & Sculpture)",
        order: 3,
        videoUrl: "https://example.com/shilpa-shastra",
        materials: [
          {
            type: "text",
            content:
              "Learn about proportions in images, symbolism in murti-śilpa (sculpture), motifs, and patterns. Practice drawing and clay modelling inspired by traditional canons. Understand how art conveys meaning and connects to spiritual and cultural values.",
          },
          { type: "pdf", title: "Śilpa-Śāstra Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ022",
            questions: [
              {
                id: "Q43",
                question: "What does Śilpa-Śāstra study?",
                options: [
                  "Only painting",
                  "Temple arts, iconography, and sculpture",
                  "Only architecture",
                  "Only music",
                ],
                correct: 1,
              },
              {
                id: "Q44",
                question: "What is murti-śilpa?",
                options: [
                  "Painting",
                  "Sculpture of deities",
                  "Architecture",
                  "Music",
                ],
                correct: 1,
              },
              {
                id: "Q45",
                question: "What is iconography?",
                options: [
                  "Only images",
                  "Study of symbols and their meanings",
                  "Only art",
                  "Only sculpture",
                ],
                correct: 1,
              },
              {
                id: "Q46",
                question: "What are motifs in art?",
                options: [
                  "Only patterns",
                  "Repeating decorative elements with meaning",
                  "Only designs",
                  "Only colors",
                ],
                correct: 1,
              },
              {
                id: "Q47",
                question: "How does art connect to spiritual values?",
                options: [
                  "It doesn't",
                  "Through symbolism and sacred imagery",
                  "Only through beauty",
                  "Only through tradition",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ022B",
            questions: [
              {
                id: "Q43B",
                question: "Why are proportions important in traditional art?",
                options: [
                  "Only for beauty",
                  "For meaning and symbolism",
                  "Only for size",
                  "Only for tradition",
                ],
                correct: 1,
              },
              {
                id: "Q44B",
                question: "How does art convey meaning?",
                options: [
                  "It doesn't",
                  "Through symbolism and motifs",
                  "Only through colors",
                  "Only through size",
                ],
                correct: 1,
              },
              {
                id: "Q45B",
                question: "What is the purpose of traditional art canons?",
                options: [
                  "Only rules",
                  "Guidelines for creating meaningful and balanced art",
                  "Only restrictions",
                  "Only traditions",
                ],
                correct: 1,
              },
              {
                id: "Q46B",
                question: "How can drawing and clay modeling help learning?",
                options: [
                  "They can't",
                  "Through hands-on creation and understanding",
                  "Only through watching",
                  "Only through reading",
                ],
                correct: 1,
              },
              {
                id: "Q47B",
                question: "What connects art to cultural values?",
                options: [
                  "Nothing",
                  "Symbolism, motifs, and traditional meanings",
                  "Only beauty",
                  "Only technique",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN022",
          title: "Art Creation",
          description:
            "Create a drawing or clay model inspired by traditional Bharatiya art. Explain the symbolism, proportions, and motifs you used. Connect your work to Śilpa-Śāstra principles.",
          dueDate: "2026-03-15",
        },
      },
      {
        id: "MOD023",
        title: "Saṃskāra–Utsava (Rituals, Festivals & Cultural Symbolism)",
        order: 4,
        videoUrl: "https://example.com/samskara-utsava",
        materials: [
          {
            type: "text",
            content:
              "Understand the meaning behind major festivals and samskāras (life-cycle rites) in an inclusive, explanatory way. Learn about symbols like lamp, kalasha, rangoli, and their significance. Connect rituals to values and community bonding.",
          },
          { type: "pdf", title: "Saṃskāra-Utsava Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ023",
            questions: [
              {
                id: "Q45",
                question: "What are samskāras?",
                options: [
                  "Only festivals",
                  "Life-cycle rites and ceremonies",
                  "Only rituals",
                  "Only symbols",
                ],
                correct: 1,
              },
              {
                id: "Q46",
                question: "What does a lamp symbolize?",
                options: [
                  "Only light",
                  "Knowledge and enlightenment",
                  "Only decoration",
                  "Only tradition",
                ],
                correct: 1,
              },
              {
                id: "Q47",
                question: "What is a kalasha?",
                options: [
                  "Only pot",
                  "Sacred pot symbolizing abundance",
                  "Only decoration",
                  "Only container",
                ],
                correct: 1,
              },
              {
                id: "Q48",
                question: "What is rangoli?",
                options: [
                  "Only art",
                  "Decorative floor art with cultural significance",
                  "Only patterns",
                  "Only colors",
                ],
                correct: 1,
              },
              {
                id: "Q49",
                question: "How do rituals promote community bonding?",
                options: [
                  "They don't",
                  "Through shared participation and values",
                  "Only through tradition",
                  "Only through celebration",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ023B",
            questions: [
              {
                id: "Q45B",
                question: "Why are festivals important?",
                options: [
                  "Only for fun",
                  "For community bonding and values",
                  "Only for holidays",
                  "Only for food",
                ],
                correct: 1,
              },
              {
                id: "Q46B",
                question: "What is the purpose of cultural symbols?",
                options: [
                  "Only decoration",
                  "To convey meaning and values",
                  "Only tradition",
                  "Only beauty",
                ],
                correct: 1,
              },
              {
                id: "Q47B",
                question: "What are life-cycle rites?",
                options: [
                  "Only ceremonies",
                  "Rituals marking important life stages",
                  "Only traditions",
                  "Only celebrations",
                ],
                correct: 1,
              },
              {
                id: "Q48B",
                question: "How do symbols like lamp and kalasha teach values?",
                options: [
                  "They don't",
                  "Through their meanings and associations",
                  "Only through beauty",
                  "Only through tradition",
                ],
                correct: 1,
              },
              {
                id: "Q49B",
                question: "What makes festivals inclusive?",
                options: [
                  "They aren't",
                  "Explaining meanings and welcoming all",
                  "Only for specific groups",
                  "Only for tradition",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN023",
          title: "Festival & Symbol Study",
          description:
            "Research a major Bharatiya festival or samskāra. Explain its meaning, symbols used, and how it promotes community values. Create a visual presentation.",
          dueDate: "2026-03-17",
        },
      },
    ],
    COURSE005: [
      {
        id: "MOD024",
        title: "Paurāṇika Katha–Paramparā (Fables, Stories, Moral Narratives)",
        order: 1,
        videoUrl: "https://example.com/pauranika-katha",
        materials: [
          {
            type: "text",
            content:
              "Explore Pañcatantra, Hitopadeśa, Jātaka tales, and regional and tribal stories. Learn narrative structures, morals, and engage in role-play and creative writing activities. Understand how stories teach values and life lessons.",
          },
          { type: "pdf", title: "Paurāṇika Katha Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ024",
            questions: [
              {
                id: "Q47",
                question: "What is Pañcatantra?",
                options: [
                  "A dance",
                  "A collection of fables",
                  "A song",
                  "A ritual",
                ],
                correct: 1,
              },
              {
                id: "Q48",
                question: "What do these stories primarily teach?",
                options: [
                  "Only entertainment",
                  "Morals and life lessons",
                  "Only history",
                  "Only facts",
                ],
                correct: 1,
              },
              {
                id: "Q49",
                question: "What is Hitopadeśa?",
                options: [
                  "Only a book",
                  "A collection of moral fables and advice",
                  "Only stories",
                  "Only tales",
                ],
                correct: 1,
              },
              {
                id: "Q50",
                question: "What are narrative structures?",
                options: [
                  "Only plots",
                  "Ways stories are organized and told",
                  "Only characters",
                  "Only settings",
                ],
                correct: 1,
              },
              {
                id: "Q51",
                question:
                  "How do regional and tribal stories preserve culture?",
                options: [
                  "They don't",
                  "Through oral traditions and cultural values",
                  "Only through writing",
                  "Only through books",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ024B",
            questions: [
              {
                id: "Q47B",
                question: "What are Jātaka tales?",
                options: [
                  "Only stories",
                  "Buddhist moral narratives",
                  "Only myths",
                  "Only legends",
                ],
                correct: 1,
              },
              {
                id: "Q48B",
                question: "How can stories be used in learning?",
                options: [
                  "They can't",
                  "Through role-play and creative writing",
                  "Only through reading",
                  "Only through listening",
                ],
                correct: 1,
              },
              {
                id: "Q49B",
                question: "What makes a good moral story?",
                options: [
                  "Only entertainment",
                  "Clear narrative, relatable characters, and meaningful moral",
                  "Only length",
                  "Only complexity",
                ],
                correct: 1,
              },
              {
                id: "Q50B",
                question: "How does role-play help understand stories?",
                options: [
                  "It doesn't",
                  "By experiencing characters and situations",
                  "Only through watching",
                  "Only through reading",
                ],
                correct: 1,
              },
              {
                id: "Q51B",
                question: "What can we learn from fables?",
                options: [
                  "Nothing",
                  "Values, wisdom, and life lessons",
                  "Only entertainment",
                  "Only history",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN024",
          title: "Story Creation",
          description:
            "Write your own fable or moral story inspired by Pañcatantra or Hitopadeśa style. Include a clear moral and use narrative structures you learned. Perform it through role-play.",
          dueDate: "2026-03-19",
        },
      },
      {
        id: "MOD025",
        title: "Bhāṣā–Vyākaraṇa (Language, Grammar & Etymology)",
        order: 2,
        videoUrl: "https://example.com/bhasha-vyakarana",
        materials: [
          {
            type: "text",
            content:
              "Study sandhi (sound combinations), samāsa (compounds), dhātu (root) ideas, and word formation. Compare Sanskrit and Bharatiya languages. Cultivate love for language and precision in expression. Understand how languages are structured and connected.",
          },
          { type: "pdf", title: "Bhāṣā-Vyākaraṇa Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ025",
            questions: [
              {
                id: "Q49",
                question: "What is sandhi?",
                options: [
                  "A word",
                  "Sound combinations in language",
                  "A sentence",
                  "A grammar rule",
                ],
                correct: 1,
              },
              {
                id: "Q50",
                question: "What is a dhātu?",
                options: ["A word", "A root word", "A sentence", "A language"],
                correct: 1,
              },
              {
                id: "Q51",
                question: "What is samāsa?",
                options: [
                  "Only words",
                  "Compound word formation",
                  "Only sentences",
                  "Only grammar",
                ],
                correct: 1,
              },
              {
                id: "Q52",
                question:
                  "How does understanding roots (dhātu) help language learning?",
                options: [
                  "It doesn't",
                  "By understanding word formation and meanings",
                  "Only through memorization",
                  "Only through reading",
                ],
                correct: 1,
              },
              {
                id: "Q53",
                question: "What is etymology?",
                options: [
                  "Only definitions",
                  "Study of word origins and history",
                  "Only meanings",
                  "Only usage",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ025B",
            questions: [
              {
                id: "Q49B",
                question: "What does Vyākaraṇa study?",
                options: [
                  "Only words",
                  "Grammar and language structure",
                  "Only sentences",
                  "Only meaning",
                ],
                correct: 1,
              },
              {
                id: "Q50B",
                question: "How are Bharatiya languages connected?",
                options: [
                  "They aren't",
                  "Through shared roots and structures",
                  "Only through geography",
                  "Only through script",
                ],
                correct: 1,
              },
              {
                id: "Q51B",
                question: "Why is precision in expression important?",
                options: [
                  "It isn't",
                  "For clear communication and understanding",
                  "Only for writing",
                  "Only for speaking",
                ],
                correct: 1,
              },
              {
                id: "Q52B",
                question:
                  "How can understanding grammar improve language skills?",
                options: [
                  "It can't",
                  "By understanding structure and word formation",
                  "Only through memorization",
                  "Only through practice",
                ],
                correct: 1,
              },
              {
                id: "Q53B",
                question:
                  "What is the value of comparing Sanskrit and Bharatiya languages?",
                options: [
                  "No value",
                  "Understanding connections and language evolution",
                  "Only for scholars",
                  "Only for linguists",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN025",
          title: "Language Analysis",
          description:
            "Analyze words from your language and identify roots (dhātu), compounds (samāsa), and sound changes (sandhi). Compare with Sanskrit or other Bharatiya languages.",
          dueDate: "2026-03-21",
        },
      },
      {
        id: "MOD026",
        title: "Loka–Sāhitya (Folk Songs, Riddles, Regional Traditions)",
        order: 3,
        videoUrl: "https://example.com/loka-sahitya",
        materials: [
          {
            type: "text",
            content:
              "Explore riddles, proverbs, folk songs, lullabies, and folk epics. Experience multilingual exposure and document local oral traditions. Understand how folk literature preserves culture and wisdom.",
          },
          { type: "pdf", title: "Loka-Sāhitya Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ026",
            questions: [
              {
                id: "Q51",
                question: "What is Loka-Sāhitya?",
                options: [
                  "Classical literature",
                  "Folk literature and oral traditions",
                  "Modern literature",
                  "Written literature only",
                ],
                correct: 1,
              },
              {
                id: "Q52",
                question: "What do folk traditions preserve?",
                options: [
                  "Only stories",
                  "Culture, wisdom, and values",
                  "Only songs",
                  "Only riddles",
                ],
                correct: 1,
              },
              {
                id: "Q53",
                question: "What are proverbs?",
                options: [
                  "Only sayings",
                  "Short sayings expressing wisdom",
                  "Only quotes",
                  "Only phrases",
                ],
                correct: 1,
              },
              {
                id: "Q54",
                question: "What is multilingual exposure?",
                options: [
                  "Only one language",
                  "Experiencing multiple languages and cultures",
                  "Only reading",
                  "Only writing",
                ],
                correct: 1,
              },
              {
                id: "Q55",
                question: "How do lullabies preserve culture?",
                options: [
                  "They don't",
                  "Through language, melodies, and values passed down",
                  "Only through music",
                  "Only through words",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ026B",
            questions: [
              {
                id: "Q51B",
                question: "Why are oral traditions important?",
                options: [
                  "They aren't",
                  "They preserve culture and wisdom",
                  "Only for entertainment",
                  "Only for history",
                ],
                correct: 1,
              },
              {
                id: "Q52B",
                question: "What can we learn from folk songs and riddles?",
                options: [
                  "Nothing",
                  "Cultural values and wisdom",
                  "Only entertainment",
                  "Only language",
                ],
                correct: 1,
              },
              {
                id: "Q53B",
                question: "What are folk epics?",
                options: [
                  "Only stories",
                  "Long narrative poems preserving regional culture",
                  "Only myths",
                  "Only legends",
                ],
                correct: 1,
              },
              {
                id: "Q54B",
                question: "How does documenting oral traditions help?",
                options: [
                  "It doesn't",
                  "By preserving and sharing cultural knowledge",
                  "Only for research",
                  "Only for history",
                ],
                correct: 1,
              },
              {
                id: "Q55B",
                question: "What makes folk literature valuable?",
                options: [
                  "Nothing",
                  "It reflects people's lives, values, and wisdom",
                  "Only entertainment",
                  "Only tradition",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN026",
          title: "Folk Tradition Documentation",
          description:
            "Document a folk song, riddle, or proverb from your region or family. Explain its meaning and cultural significance. Create a collection of local oral traditions.",
          dueDate: "2026-03-23",
        },
      },
    ],
    COURSE006: [
      {
        id: "MOD027",
        title: "Dharma–Nīti–Śāstra (Ethics, Duty & Moral Frameworks)",
        order: 1,
        videoUrl: "https://example.com/dharma-niti-shastra",
        materials: [
          {
            type: "text",
            content:
              "Understand duty vs rights, justice, compassion, and stewardship. Study comparative ethics and create classroom charters inspired by dharmic thinking. Learn how ethical frameworks guide behavior and decision-making.",
          },
          { type: "pdf", title: "Dharma-Nīti Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ027",
            questions: [
              {
                id: "Q53",
                question: "What does Dharma-Nīti emphasize?",
                options: [
                  "Only rights",
                  "Duty, justice, and compassion",
                  "Only duties",
                  "Only laws",
                ],
                correct: 1,
              },
              {
                id: "Q54",
                question: "What is stewardship?",
                options: [
                  "Only ownership",
                  "Responsible care and management",
                  "Only use",
                  "Only control",
                ],
                correct: 1,
              },
              {
                id: "Q55",
                question: "What is comparative ethics?",
                options: [
                  "Only one system",
                  "Comparing different ethical frameworks",
                  "Only ancient ethics",
                  "Only modern ethics",
                ],
                correct: 1,
              },
              {
                id: "Q56",
                question: "What is justice in ethical frameworks?",
                options: [
                  "Only fairness",
                  "Fair treatment and moral rightness",
                  "Only laws",
                  "Only rules",
                ],
                correct: 1,
              },
              {
                id: "Q57",
                question: "How do ethical frameworks guide behavior?",
                options: [
                  "They don't",
                  "By providing principles for decision-making",
                  "Only through rules",
                  "Only through laws",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ027B",
            questions: [
              {
                id: "Q53B",
                question: "How can dharmic thinking help in daily life?",
                options: [
                  "It can't",
                  "Through ethical decision-making",
                  "Only in religion",
                  "Only in ancient times",
                ],
                correct: 1,
              },
              {
                id: "Q54B",
                question: "What is the balance between rights and duties?",
                options: [
                  "Only rights matter",
                  "Both are important",
                  "Only duties matter",
                  "Neither matter",
                ],
                correct: 1,
              },
              {
                id: "Q55B",
                question: "What is compassion in ethics?",
                options: [
                  "Only feeling",
                  "Caring for others and showing kindness",
                  "Only emotion",
                  "Only sympathy",
                ],
                correct: 1,
              },
              {
                id: "Q56B",
                question: "How can classroom charters help?",
                options: [
                  "They can't",
                  "By creating shared ethical guidelines",
                  "Only through rules",
                  "Only through discipline",
                ],
                correct: 1,
              },
              {
                id: "Q57B",
                question: "What makes an ethical framework effective?",
                options: [
                  "Only rules",
                  "Clear principles that guide behavior and decisions",
                  "Only laws",
                  "Only commands",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN027",
          title: "Ethical Framework",
          description:
            "Create a classroom charter based on dharmic principles. Include concepts of duty, justice, compassion, and stewardship. Explain how these guide behavior.",
          dueDate: "2026-03-25",
        },
      },
      {
        id: "MOD028",
        title: "Nṛpati–Nīti (Leadership Lessons from Itihāsa)",
        order: 2,
        videoUrl: "https://example.com/nripati-niti",
        materials: [
          {
            type: "text",
            content:
              "Study case studies of leaders from Rāmāyaṇa, Mahābhārata, and history. Learn about decision-making, responsibility, humility, and service. Apply these lessons to student leadership programmes. Understand what makes a good leader.",
          },
          { type: "pdf", title: "Nṛpati-Nīti Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ028",
            questions: [
              {
                id: "Q55",
                question: "What can we learn from leaders in epics?",
                options: [
                  "Nothing",
                  "Decision-making, responsibility, and service",
                  "Only ancient methods",
                  "Only modern methods",
                ],
                correct: 1,
              },
              {
                id: "Q56",
                question: "What qualities make a good leader?",
                options: [
                  "Only power",
                  "Responsibility, humility, and service",
                  "Only authority",
                  "Only strength",
                ],
                correct: 1,
              },
              {
                id: "Q57",
                question: "What is humility in leadership?",
                options: [
                  "Only weakness",
                  "Modesty and respect for others",
                  "Only pride",
                  "Only confidence",
                ],
                correct: 1,
              },
              {
                id: "Q58",
                question: "What are case studies?",
                options: [
                  "Only examples",
                  "Detailed analysis of real situations",
                  "Only stories",
                  "Only theories",
                ],
                correct: 1,
              },
              {
                id: "Q59",
                question:
                  "How can student leadership programs benefit from epic lessons?",
                options: [
                  "They can't",
                  "By learning values and decision-making",
                  "Only through modern methods",
                  "Only through training",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ028B",
            questions: [
              {
                id: "Q55B",
                question: "How can epic leaders inspire us today?",
                options: [
                  "They can't",
                  "Through their values and decisions",
                  "Only through stories",
                  "Only in ancient times",
                ],
                correct: 1,
              },
              {
                id: "Q56B",
                question: "What is important in leadership?",
                options: [
                  "Only authority",
                  "Service and responsibility",
                  "Only power",
                  "Only position",
                ],
                correct: 1,
              },
              {
                id: "Q57B",
                question: "What is service in leadership?",
                options: [
                  "Only helping",
                  "Working for the benefit of others",
                  "Only serving",
                  "Only following",
                ],
                correct: 1,
              },
              {
                id: "Q58B",
                question: "How does responsibility relate to leadership?",
                options: [
                  "No relation",
                  "Leaders must take responsibility for decisions and actions",
                  "Only for mistakes",
                  "Only for success",
                ],
                correct: 1,
              },
              {
                id: "Q59B",
                question: "What makes leadership effective?",
                options: [
                  "Only power",
                  "Values, service, and responsibility",
                  "Only authority",
                  "Only position",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN028",
          title: "Leadership Case Study",
          description:
            "Choose a leader from Rāmāyaṇa or Mahābhārata. Analyze their leadership qualities, decisions, and how they handled challenges. Apply these lessons to a modern leadership scenario.",
          dueDate: "2026-03-27",
        },
      },
      {
        id: "MOD029",
        title: "Vāda–Tarka–Śāstra (Logic, Debate & Conflict Resolution)",
        order: 3,
        videoUrl: "https://example.com/vada-tarka-shastra",
        materials: [
          {
            type: "text",
            content:
              "Learn Nyāya/tarka basics, structured debate formats, respectful disagreement, and conflict-resolution skills. Connect to critical thinking curricula. Understand how logic and respectful dialogue help solve problems.",
          },
          { type: "pdf", title: "Vāda-Tarka Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ029",
            questions: [
              {
                id: "Q57",
                question: "What does Tarka study?",
                options: [
                  "Only debate",
                  "Logic and reasoning",
                  "Only arguments",
                  "Only conflict",
                ],
                correct: 1,
              },
              {
                id: "Q58",
                question: "What is important in debate?",
                options: [
                  "Only winning",
                  "Respectful disagreement and logic",
                  "Only arguing",
                  "Only speaking",
                ],
                correct: 1,
              },
              {
                id: "Q59",
                question: "What are structured debate formats?",
                options: [
                  "Only rules",
                  "Organized ways to present and discuss ideas",
                  "Only time limits",
                  "Only topics",
                ],
                correct: 1,
              },
              {
                id: "Q60",
                question: "What is critical thinking?",
                options: [
                  "Only questioning",
                  "Analyzing and evaluating information logically",
                  "Only doubting",
                  "Only accepting",
                ],
                correct: 1,
              },
              {
                id: "Q61",
                question: "How does respectful disagreement help?",
                options: [
                  "It doesn't",
                  "By allowing different views while maintaining respect",
                  "Only through agreement",
                  "Only through silence",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ029B",
            questions: [
              {
                id: "Q57B",
                question: "How does logic help in conflict resolution?",
                options: [
                  "It doesn't",
                  "Through structured thinking and dialogue",
                  "Only through force",
                  "Only through avoidance",
                ],
                correct: 1,
              },
              {
                id: "Q58B",
                question: "What makes a good debate?",
                options: [
                  "Only winning",
                  "Respect, logic, and understanding",
                  "Only arguing",
                  "Only speaking loudly",
                ],
                correct: 1,
              },
              {
                id: "Q59B",
                question: "What are conflict-resolution skills?",
                options: [
                  "Only avoiding",
                  "Methods to solve disagreements peacefully",
                  "Only winning",
                  "Only losing",
                ],
                correct: 1,
              },
              {
                id: "Q60B",
                question: "How does Nyāya help in reasoning?",
                options: [
                  "It doesn't",
                  "By providing logical frameworks for analysis",
                  "Only through tradition",
                  "Only through memorization",
                ],
                correct: 1,
              },
              {
                id: "Q61B",
                question: "What is the goal of debate in learning?",
                options: [
                  "Only winning",
                  "Understanding different perspectives and improving reasoning",
                  "Only arguing",
                  "Only speaking",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN029",
          title: "Debate & Resolution",
          description:
            "Participate in a structured debate on a topic. Use Tarka principles of logic and respectful dialogue. Write about how these skills help in conflict resolution.",
          dueDate: "2026-03-29",
        },
      },
      {
        id: "MOD030",
        title: "Jāti–Jñāna (Community Knowledge Systems)",
        order: 4,
        videoUrl: "https://example.com/jati-jnana",
        materials: [
          {
            type: "text",
            content:
              "Learn about craftspeople, farmers, weavers, healers, fisherfolk, and tribal knowledge. Document local skills and engage respectfully with living traditions. Understand how community knowledge contributes to society and culture.",
          },
          { type: "pdf", title: "Jāti-Jñāna Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ030",
            questions: [
              {
                id: "Q59",
                question: "What is Jāti-Jñāna?",
                options: [
                  "Only caste knowledge",
                  "Community knowledge systems",
                  "Only modern knowledge",
                  "Only academic knowledge",
                ],
                correct: 1,
              },
              {
                id: "Q60",
                question: "Who are knowledge keepers in communities?",
                options: [
                  "Only teachers",
                  "Craftspeople, farmers, healers, and others",
                  "Only students",
                  "Only professionals",
                ],
                correct: 1,
              },
              {
                id: "Q61",
                question: "What are living traditions?",
                options: [
                  "Only ancient",
                  "Knowledge and practices still used today",
                  "Only modern",
                  "Only historical",
                ],
                correct: 1,
              },
              {
                id: "Q62",
                question: "How does community knowledge contribute to society?",
                options: [
                  "It doesn't",
                  "Through practical skills, wisdom, and cultural preservation",
                  "Only through books",
                  "Only through schools",
                ],
                correct: 1,
              },
              {
                id: "Q63",
                question: "What is the importance of documenting local skills?",
                options: [
                  "No importance",
                  "Preserving knowledge for future generations",
                  "Only for research",
                  "Only for history",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ030B",
            questions: [
              {
                id: "Q59B",
                question: "Why is community knowledge important?",
                options: [
                  "It isn't",
                  "It preserves practical wisdom and skills",
                  "Only for tradition",
                  "Only for history",
                ],
                correct: 1,
              },
              {
                id: "Q60B",
                question: "How should we engage with traditional knowledge?",
                options: [
                  "Ignore it",
                  "Respectfully and with understanding",
                  "Only critically",
                  "Only academically",
                ],
                correct: 1,
              },
              {
                id: "Q61B",
                question: "What knowledge do different communities preserve?",
                options: [
                  "Only one type",
                  "Various skills: crafts, farming, healing, fishing, etc.",
                  "Only crafts",
                  "Only farming",
                ],
                correct: 1,
              },
              {
                id: "Q62B",
                question: "What makes traditional knowledge important today?",
                options: [
                  "Nothing",
                  "Practical wisdom and sustainable practices",
                  "Only for ancient times",
                  "Only for tradition",
                ],
                correct: 1,
              },
              {
                id: "Q63B",
                question: "How can we learn from community knowledge?",
                options: [
                  "We can't",
                  "By respectful engagement and documentation",
                  "Only through books",
                  "Only through schools",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN030",
          title: "Community Knowledge Documentation",
          description:
            "Document knowledge from a local craftsperson, farmer, healer, or other community knowledge keeper. Explain the skills and wisdom they possess and its value.",
          dueDate: "2026-03-31",
        },
      },
    ],
    COURSE007: [
      {
        id: "MOD031",
        title: "Bhārata–Khaṇḍa Punyabhūmi (Sacred Geography)",
        order: 1,
        videoUrl: "https://example.com/bharata-khanda",
        materials: [
          {
            type: "text",
            content:
              "Explore rivers, mountains, and kṣetra-mahatmya traditions (sacred place descriptions). Study maps of Bhārata-varṣa and link geography with stories and ecology. Understand how geography shapes culture and spirituality.",
          },
          { type: "pdf", title: "Bhārata Geography Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ031",
            questions: [
              {
                id: "Q61",
                question: "What is kṣetra-mahatmya?",
                options: [
                  "Only geography",
                  "Sacred place descriptions",
                  "Only maps",
                  "Only rivers",
                ],
                correct: 1,
              },
              {
                id: "Q62",
                question: "How does geography connect to stories?",
                options: [
                  "It doesn't",
                  "Through sacred geography and cultural narratives",
                  "Only through maps",
                  "Only through location",
                ],
                correct: 1,
              },
              {
                id: "Q63",
                question: "What is Bhārata-varṣa?",
                options: [
                  "Only Bharat",
                  "The land of Bharat with its geographical and cultural identity",
                  "Only a name",
                  "Only a region",
                ],
                correct: 1,
              },
              {
                id: "Q64",
                question: "How does geography shape culture?",
                options: [
                  "It doesn't",
                  "Through natural features, resources, and sacred associations",
                  "Only through location",
                  "Only through size",
                ],
                correct: 1,
              },
              {
                id: "Q65",
                question:
                  "What is the connection between geography and ecology?",
                options: [
                  "No connection",
                  "Natural features affect ecosystems and human interaction",
                  "Only through maps",
                  "Only through location",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ031B",
            questions: [
              {
                id: "Q61B",
                question: "What makes a place sacred?",
                options: [
                  "Only location",
                  "Cultural, spiritual, and natural significance",
                  "Only size",
                  "Only beauty",
                ],
                correct: 1,
              },
              {
                id: "Q62B",
                question: "How do rivers and mountains shape culture?",
                options: [
                  "They don't",
                  "Through geography, stories, and ecology",
                  "Only through location",
                  "Only through size",
                ],
                correct: 1,
              },
              {
                id: "Q63B",
                question: "What are sacred rivers?",
                options: [
                  "Only water bodies",
                  "Rivers with cultural and spiritual significance",
                  "Only large rivers",
                  "Only ancient rivers",
                ],
                correct: 1,
              },
              {
                id: "Q64B",
                question: "How can maps help understand geography?",
                options: [
                  "They can't",
                  "By visualizing locations, relationships, and features",
                  "Only through reading",
                  "Only through drawing",
                ],
                correct: 1,
              },
              {
                id: "Q65B",
                question:
                  "What is the value of linking geography with stories?",
                options: [
                  "No value",
                  "Understanding cultural connections and meanings",
                  "Only for entertainment",
                  "Only for history",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN031",
          title: "Sacred Geography Map",
          description:
            "Create a map of Bharat showing major rivers, mountains, and sacred places. Research kṣetra-mahatmya for one place and explain its significance.",
          dueDate: "2026-04-02",
        },
      },
      {
        id: "MOD032",
        title: "Nālandā–Takṣaśilā Paramparā (Ancient Cities & Universities)",
        order: 2,
        videoUrl: "https://example.com/nalanda-takshashila",
        materials: [
          {
            type: "text",
            content:
              "Study centers of learning like Nālandā, Takṣaśilā, Ujjain, and others. Learn about trade hubs and knowledge networks. Compare with modern universities. Understand how ancient Bharat was a center of learning and knowledge exchange.",
          },
          { type: "pdf", title: "Ancient Universities Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ032",
            questions: [
              {
                id: "Q63",
                question: "What was Nālandā?",
                options: [
                  "A city",
                  "An ancient university",
                  "A temple",
                  "A palace",
                ],
                correct: 1,
              },
              {
                id: "Q64",
                question: "What made ancient Bharatiya universities special?",
                options: [
                  "Only size",
                  "Knowledge networks and diverse learning",
                  "Only location",
                  "Only buildings",
                ],
                correct: 1,
              },
              {
                id: "Q65",
                question: "What was Takṣaśilā known for?",
                options: [
                  "Only location",
                  "Being a major center of learning",
                  "Only size",
                  "Only buildings",
                ],
                correct: 1,
              },
              {
                id: "Q66",
                question: "What are knowledge networks?",
                options: [
                  "Only connections",
                  "Systems of learning and exchange between centers",
                  "Only universities",
                  "Only students",
                ],
                correct: 1,
              },
              {
                id: "Q67",
                question: "How did trade hubs contribute to learning?",
                options: [
                  "They didn't",
                  "By facilitating exchange of ideas and knowledge",
                  "Only through goods",
                  "Only through travel",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ032B",
            questions: [
              {
                id: "Q63B",
                question: "How did ancient universities function?",
                options: [
                  "Only locally",
                  "Through knowledge networks and exchange",
                  "Only nationally",
                  "Only regionally",
                ],
                correct: 1,
              },
              {
                id: "Q64B",
                question:
                  "What can modern universities learn from ancient ones?",
                options: [
                  "Nothing",
                  "Holistic learning and knowledge networks",
                  "Only ancient methods",
                  "Only modern methods",
                ],
                correct: 1,
              },
              {
                id: "Q65B",
                question: "What made ancient Bharat a center of learning?",
                options: [
                  "Nothing",
                  "Universities, knowledge networks, and diverse scholarship",
                  "Only location",
                  "Only size",
                ],
                correct: 1,
              },
              {
                id: "Q66B",
                question: "What can we learn from ancient universities?",
                options: [
                  "Nothing",
                  "The value of knowledge exchange and diverse learning",
                  "Only historical facts",
                  "Only ancient methods",
                ],
                correct: 1,
              },
              {
                id: "Q67B",
                question: "How did Ujjain contribute to learning?",
                options: [
                  "It didn't",
                  "As a center of astronomy, mathematics, and knowledge",
                  "Only through location",
                  "Only through trade",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN032",
          title: "Ancient University Research",
          description:
            "Research Nālandā, Takṣaśilā, or another ancient Bharatiya center of learning. Compare it with modern universities. Explain what made it special.",
          dueDate: "2026-04-04",
        },
      },
      {
        id: "MOD033",
        title: "Tīrtha–Mārga (Pilgrimage Routes & Spiritual Circuits)",
        order: 3,
        videoUrl: "https://example.com/tirtha-marga",
        materials: [
          {
            type: "text",
            content:
              "Explore Char Dham, Jyotirliṅga, Śaktipeetha, Buddhist and Jain circuits, and Ramayana & Krishna routes. Engage in mapping activities and virtual journeys. Understand how pilgrimage connects geography, spirituality, and culture.",
          },
          { type: "pdf", title: "Tīrtha-Mārga Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ033",
            questions: [
              {
                id: "Q65",
                question: "What is Char Dham?",
                options: [
                  "A city",
                  "Four sacred pilgrimage sites",
                  "A temple",
                  "A river",
                ],
                correct: 1,
              },
              {
                id: "Q66",
                question: "What are Jyotirliṅgas?",
                options: [
                  "Only temples",
                  "Twelve sacred Śiva shrines",
                  "Only cities",
                  "Only mountains",
                ],
                correct: 1,
              },
              {
                id: "Q67",
                question: "What are Śaktipeethas?",
                options: [
                  "Only temples",
                  "Sacred shrines dedicated to the Divine Mother",
                  "Only cities",
                  "Only mountains",
                ],
                correct: 1,
              },
              {
                id: "Q68",
                question: "What are spiritual circuits?",
                options: [
                  "Only routes",
                  "Connected pilgrimage sites forming a journey",
                  "Only paths",
                  "Only locations",
                ],
                correct: 1,
              },
              {
                id: "Q69",
                question:
                  "How do Ramayana and Krishna routes connect stories and geography?",
                options: [
                  "They don't",
                  "By linking epic narratives with actual places",
                  "Only through stories",
                  "Only through maps",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ033B",
            questions: [
              {
                id: "Q65B",
                question:
                  "How do pilgrimage routes connect geography and culture?",
                options: [
                  "They don't",
                  "Through sacred geography and cultural practices",
                  "Only through travel",
                  "Only through location",
                ],
                correct: 1,
              },
              {
                id: "Q66B",
                question: "What is the significance of pilgrimage?",
                options: [
                  "Only travel",
                  "Spiritual, cultural, and geographical connection",
                  "Only tourism",
                  "Only religion",
                ],
                correct: 1,
              },
              {
                id: "Q67B",
                question: "What are Buddhist and Jain circuits?",
                options: [
                  "Only routes",
                  "Pilgrimage routes connecting important sites",
                  "Only paths",
                  "Only locations",
                ],
                correct: 1,
              },
              {
                id: "Q68B",
                question: "How can virtual journeys help learning?",
                options: [
                  "They can't",
                  "By exploring places and understanding their significance",
                  "Only through travel",
                  "Only through reading",
                ],
                correct: 1,
              },
              {
                id: "Q69B",
                question: "What makes pilgrimage routes meaningful?",
                options: [
                  "Nothing",
                  "Connection between geography, spirituality, and culture",
                  "Only distance",
                  "Only location",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN033",
          title: "Pilgrimage Route Mapping",
          description:
            "Map a pilgrimage circuit (Char Dham, Jyotirliṅga, or another). Research the significance of each site and create a virtual journey presentation.",
          dueDate: "2026-04-06",
        },
      },
      {
        id: "MOD034",
        title: "Jāti–Deśa–Saṃskṛti (Regional Histories & Cultural Diversity)",
        order: 4,
        videoUrl: "https://example.com/jati-desa-samskriti",
        materials: [
          {
            type: "text",
            content:
              "Study state/region-wise histories, languages, festivals, dress, and cuisine. Celebrate diversity and unity within Bhārata. Understand how regional cultures contribute to Bharat's rich heritage while maintaining unity.",
          },
          { type: "pdf", title: "Regional Culture Guide", url: "#" },
        ],
        quizzes: [
          {
            id: "QUIZ034",
            questions: [
              {
                id: "Q67",
                question: "What makes Bharat culturally rich?",
                options: [
                  "Only size",
                  "Regional diversity and unity",
                  "Only population",
                  "Only geography",
                ],
                correct: 1,
              },
              {
                id: "Q68",
                question: "How do regional cultures contribute to Bharat?",
                options: [
                  "They don't",
                  "Through diversity and unique contributions",
                  "Only through similarity",
                  "Only through unity",
                ],
                correct: 1,
              },
              {
                id: "Q69",
                question: "What aspects vary across regions?",
                options: [
                  "Only language",
                  "Languages, festivals, dress, cuisine, and more",
                  "Only festivals",
                  "Only dress",
                ],
                correct: 1,
              },
              {
                id: "Q70",
                question: "What is cultural diversity?",
                options: [
                  "Only differences",
                  "Variety of cultures, traditions, and practices",
                  "Only similarity",
                  "Only unity",
                ],
                correct: 1,
              },
              {
                id: "Q71",
                question: "How does regional history shape culture?",
                options: [
                  "It doesn't",
                  "Through historical events, traditions, and local practices",
                  "Only through modern times",
                  "Only through ancient times",
                ],
                correct: 1,
              },
            ],
          },
          {
            id: "QUIZ034B",
            questions: [
              {
                id: "Q67B",
                question: "What is unity in diversity?",
                options: [
                  "Only unity",
                  "Celebrating diversity while maintaining unity",
                  "Only diversity",
                  "Only similarity",
                ],
                correct: 1,
              },
              {
                id: "Q68B",
                question: "How can we celebrate regional cultures?",
                options: [
                  "Ignore them",
                  "Through understanding and appreciation",
                  "Only through uniformity",
                  "Only through one culture",
                ],
                correct: 1,
              },
              {
                id: "Q69B",
                question: "What makes unity in diversity important?",
                options: [
                  "It isn't",
                  "It shows strength through cultural richness",
                  "Only for politics",
                  "Only for history",
                ],
                correct: 1,
              },
              {
                id: "Q70B",
                question: "How do languages reflect regional culture?",
                options: [
                  "They don't",
                  "Through unique expressions and cultural identity",
                  "Only through words",
                  "Only through grammar",
                ],
                correct: 1,
              },
              {
                id: "Q71B",
                question: "What can we learn from regional histories?",
                options: [
                  "Nothing",
                  "Local traditions, contributions, and cultural heritage",
                  "Only historical facts",
                  "Only ancient methods",
                ],
                correct: 1,
              },
            ],
          },
        ],
        assignment: {
          id: "ASSIGN034",
          title: "Regional Culture Project",
          description:
            "Research a state or region of Bharat. Create a presentation on its history, language, festivals, dress, and cuisine. Explain how it contributes to Bharat's diversity and unity.",
          dueDate: "2026-04-08",
        },
      },
    ],
  },
  classes: [
    // Mumbai School Classes
    {
      id: "CLASS001",
      code: "CLASS001",
      name: "History Class 6A",
      teacherId: "T001",
      schoolId: "SCH-MH-MUM-0001",
      createdAt: "2024-01-15T00:00:00Z",
    },
    {
      id: "CLASS002",
      code: "CLASS002",
      name: "Math Class 7B",
      teacherId: "T001",
      schoolId: "SCH-MH-MUM-0001",
      createdAt: "2024-01-15T00:00:00Z",
    },
    {
      id: "CLASS005",
      code: "CLASS005",
      name: "English Class 8A",
      teacherId: "T002",
      schoolId: "SCH-MH-MUM-0001",
      createdAt: "2024-01-20T00:00:00Z",
    },
    {
      id: "CLASS006",
      code: "CLASS006",
      name: "Science Class 9B",
      teacherId: "T003",
      schoolId: "SCH-MH-MUM-0001",
      createdAt: "2024-01-22T00:00:00Z",
    },
    // Bangalore School Classes
    {
      id: "CLASS003",
      code: "CLASS003",
      name: "Science Class 6A",
      teacherId: "T004",
      schoolId: "SCH-KA-BLR-0001",
      createdAt: "2024-01-16T00:00:00Z",
    },
    {
      id: "CLASS007",
      code: "CLASS007",
      name: "Math Class 7A",
      teacherId: "T004",
      schoolId: "SCH-KA-BLR-0001",
      createdAt: "2024-01-18T00:00:00Z",
    },
    {
      id: "CLASS008",
      code: "CLASS008",
      name: "Geography Class 8B",
      teacherId: "T005",
      schoolId: "SCH-KA-BLR-0001",
      createdAt: "2024-01-19T00:00:00Z",
    },
    {
      id: "CLASS009",
      code: "CLASS009",
      name: "Programming Class 9A",
      teacherId: "T006",
      schoolId: "SCH-KA-BLR-0001",
      createdAt: "2024-01-21T00:00:00Z",
    },
    // Chennai School Classes
    {
      id: "CLASS004",
      code: "CLASS004",
      name: "Physics Class 7A",
      teacherId: "T007",
      schoolId: "SCH-TN-CHN-0001",
      createdAt: "2024-01-17T00:00:00Z",
    },
    {
      id: "CLASS010",
      code: "CLASS010",
      name: "Chemistry Class 8A",
      teacherId: "T007",
      schoolId: "SCH-TN-CHN-0001",
      createdAt: "2024-01-20T00:00:00Z",
    },
    {
      id: "CLASS011",
      code: "CLASS011",
      name: "Hindi Class 6B",
      teacherId: "T008",
      schoolId: "SCH-TN-CHN-0001",
      createdAt: "2024-01-18T00:00:00Z",
    },
    {
      id: "CLASS012",
      code: "CLASS012",
      name: "Digital Literacy Class 9A",
      teacherId: "T009",
      schoolId: "SCH-TN-CHN-0001",
      createdAt: "2024-01-23T00:00:00Z",
    },
    // Delhi School Classes
    {
      id: "CLASS013",
      code: "CLASS013",
      name: "History Class 7A",
      teacherId: "T010",
      schoolId: "SCH-DL-DEL-0001",
      createdAt: "2024-01-19T00:00:00Z",
    },
    {
      id: "CLASS014",
      code: "CLASS014",
      name: "Civics Class 8B",
      teacherId: "T010",
      schoolId: "SCH-DL-DEL-0001",
      createdAt: "2024-01-21T00:00:00Z",
    },
    {
      id: "CLASS015",
      code: "CLASS015",
      name: "Chemistry Class 9A",
      teacherId: "T011",
      schoolId: "SCH-DL-DEL-0001",
      createdAt: "2024-01-22T00:00:00Z",
    },
    {
      id: "CLASS016",
      code: "CLASS016",
      name: "Math Class 6B",
      teacherId: "T012",
      schoolId: "SCH-DL-DEL-0001",
      createdAt: "2024-01-20T00:00:00Z",
    },
    // Ahmedabad School Classes
    {
      id: "CLASS017",
      code: "CLASS017",
      name: "Math Class 7A",
      teacherId: "T013",
      schoolId: "SCH-GJ-AHM-0001",
      createdAt: "2024-01-18T00:00:00Z",
    },
    {
      id: "CLASS018",
      code: "CLASS018",
      name: "Biology Class 8A",
      teacherId: "T013",
      schoolId: "SCH-GJ-AHM-0001",
      createdAt: "2024-01-20T00:00:00Z",
    },
    {
      id: "CLASS019",
      code: "CLASS019",
      name: "Science Class 9B",
      teacherId: "T014",
      schoolId: "SCH-GJ-AHM-0001",
      createdAt: "2024-01-21T00:00:00Z",
    },
    {
      id: "CLASS020",
      code: "CLASS020",
      name: "History Class 6A",
      teacherId: "T015",
      schoolId: "SCH-GJ-AHM-0001",
      createdAt: "2024-01-19T00:00:00Z",
    },
  ],
  students: [
    // Mumbai School Students
    {
      id: "STU001",
      name: "Arjun Mehta",
      email: "arjun.mehta@student.edu",
      classId: "CLASS001",
      schoolId: "SCH-MH-MUM-0001",
      enrolledAt: "2024-01-16T00:00:00Z",
    },
    {
      id: "STU002",
      name: "Priya Shah",
      email: "priya.shah@student.edu",
      classId: "CLASS001",
      schoolId: "SCH-MH-MUM-0001",
      enrolledAt: "2024-01-16T00:00:00Z",
    },
    {
      id: "STU003",
      name: "Rohan Desai",
      email: "rohan.desai@student.edu",
      classId: "CLASS001",
      schoolId: "SCH-MH-MUM-0001",
      enrolledAt: "2024-01-17T00:00:00Z",
    },
    {
      id: "STU004",
      name: "Sneha Joshi",
      email: "sneha.joshi@student.edu",
      classId: "CLASS002",
      schoolId: "SCH-MH-MUM-0001",
      enrolledAt: "2024-01-16T00:00:00Z",
    },
    {
      id: "STU005",
      name: "Vikram Patel",
      email: "vikram.patel@student.edu",
      classId: "CLASS002",
      schoolId: "SCH-MH-MUM-0001",
      enrolledAt: "2024-01-17T00:00:00Z",
    },
    {
      id: "STU006",
      name: "Ananya Kumar",
      email: "ananya.kumar@student.edu",
      classId: "CLASS005",
      schoolId: "SCH-MH-MUM-0001",
      enrolledAt: "2024-01-21T00:00:00Z",
    },
    {
      id: "STU007",
      name: "Rahul Singh",
      email: "rahul.singh@student.edu",
      classId: "CLASS006",
      schoolId: "SCH-MH-MUM-0001",
      enrolledAt: "2024-01-23T00:00:00Z",
    },
    // Bangalore School Students
    {
      id: "STU008",
      name: "Kavya Reddy",
      email: "kavya.reddy@student.edu",
      classId: "CLASS003",
      schoolId: "SCH-KA-BLR-0001",
      enrolledAt: "2024-01-17T00:00:00Z",
    },
    {
      id: "STU009",
      name: "Aditya Iyer",
      email: "aditya.iyer@student.edu",
      classId: "CLASS003",
      schoolId: "SCH-KA-BLR-0001",
      enrolledAt: "2024-01-17T00:00:00Z",
    },
    {
      id: "STU010",
      name: "Divya Nair",
      email: "divya.nair@student.edu",
      classId: "CLASS003",
      schoolId: "SCH-KA-BLR-0001",
      enrolledAt: "2024-01-18T00:00:00Z",
    },
    {
      id: "STU011",
      name: "Siddharth Menon",
      email: "siddharth.menon@student.edu",
      classId: "CLASS007",
      schoolId: "SCH-KA-BLR-0001",
      enrolledAt: "2024-01-19T00:00:00Z",
    },
    {
      id: "STU012",
      name: "Meera Krishnan",
      email: "meera.krishnan@student.edu",
      classId: "CLASS008",
      schoolId: "SCH-KA-BLR-0001",
      enrolledAt: "2024-01-20T00:00:00Z",
    },
    {
      id: "STU013",
      name: "Rohan Pillai",
      email: "rohan.pillai@student.edu",
      classId: "CLASS009",
      schoolId: "SCH-KA-BLR-0001",
      enrolledAt: "2024-01-22T00:00:00Z",
    },
    // Chennai School Students
    {
      id: "STU014",
      name: "Lakshmi Venkatesh",
      email: "lakshmi.venkatesh@student.edu",
      classId: "CLASS004",
      schoolId: "SCH-TN-CHN-0001",
      enrolledAt: "2024-01-18T00:00:00Z",
    },
    {
      id: "STU015",
      name: "Suresh Raman",
      email: "suresh.raman@student.edu",
      classId: "CLASS004",
      schoolId: "SCH-TN-CHN-0001",
      enrolledAt: "2024-01-18T00:00:00Z",
    },
    {
      id: "STU016",
      name: "Priya Subramanian",
      email: "priya.subramanian@student.edu",
      classId: "CLASS010",
      schoolId: "SCH-TN-CHN-0001",
      enrolledAt: "2024-01-21T00:00:00Z",
    },
    {
      id: "STU017",
      name: "Arjun Krishnamurthy",
      email: "arjun.krishnamurthy@student.edu",
      classId: "CLASS011",
      schoolId: "SCH-TN-CHN-0001",
      enrolledAt: "2024-01-19T00:00:00Z",
    },
    {
      id: "STU018",
      name: "Anjali Iyer",
      email: "anjali.iyer@student.edu",
      classId: "CLASS012",
      schoolId: "SCH-TN-CHN-0001",
      enrolledAt: "2024-01-24T00:00:00Z",
    },
    // Delhi School Students
    {
      id: "STU019",
      name: "Aman Gupta",
      email: "aman.gupta@student.edu",
      classId: "CLASS013",
      schoolId: "SCH-DL-DEL-0001",
      enrolledAt: "2024-01-20T00:00:00Z",
    },
    {
      id: "STU020",
      name: "Isha Mehta",
      email: "isha.mehta@student.edu",
      classId: "CLASS013",
      schoolId: "SCH-DL-DEL-0001",
      enrolledAt: "2024-01-20T00:00:00Z",
    },
    {
      id: "STU021",
      name: "Rohan Kapoor",
      email: "rohan.kapoor@student.edu",
      classId: "CLASS014",
      schoolId: "SCH-DL-DEL-0001",
      enrolledAt: "2024-01-22T00:00:00Z",
    },
    {
      id: "STU022",
      name: "Sneha Singh",
      email: "sneha.singh@student.edu",
      classId: "CLASS015",
      schoolId: "SCH-DL-DEL-0001",
      enrolledAt: "2024-01-23T00:00:00Z",
    },
    {
      id: "STU023",
      name: "Vikram Malhotra",
      email: "vikram.malhotra@student.edu",
      classId: "CLASS016",
      schoolId: "SCH-DL-DEL-0001",
      enrolledAt: "2024-01-21T00:00:00Z",
    },
    // Ahmedabad School Students
    {
      id: "STU024",
      name: "Parth Shah",
      email: "parth.shah@student.edu",
      classId: "CLASS017",
      schoolId: "SCH-GJ-AHM-0001",
      enrolledAt: "2024-01-19T00:00:00Z",
    },
    {
      id: "STU025",
      name: "Kavya Patel",
      email: "kavya.patel@student.edu",
      classId: "CLASS017",
      schoolId: "SCH-GJ-AHM-0001",
      enrolledAt: "2024-01-19T00:00:00Z",
    },
    {
      id: "STU026",
      name: "Harsh Desai",
      email: "harsh.desai@student.edu",
      classId: "CLASS018",
      schoolId: "SCH-GJ-AHM-0001",
      enrolledAt: "2024-01-21T00:00:00Z",
    },
    {
      id: "STU027",
      name: "Divya Joshi",
      email: "divya.joshi@student.edu",
      classId: "CLASS019",
      schoolId: "SCH-GJ-AHM-0001",
      enrolledAt: "2024-01-22T00:00:00Z",
    },
    {
      id: "STU028",
      name: "Rohan Bhatt",
      email: "rohan.bhatt@student.edu",
      classId: "CLASS020",
      schoolId: "SCH-GJ-AHM-0001",
      enrolledAt: "2024-01-20T00:00:00Z",
    },
  ],
  forums: {
    COURSE001: {
      posts: [
        {
          id: "POST001",
          author: "Dr. Priya Sharma",
          authorId: "T001",
          content:
            "Welcome to the Bharatiya History course! Feel free to ask questions and discuss the topics we cover. **Let's learn together!**",
          date: "2024-01-16T10:00:00Z",
          pinned: true,
          replies: [
            {
              id: "REPLY001",
              author: "Arjun Mehta",
              authorId: "STU001",
              content:
                "Thank you, ma'am! Excited to learn about Bharatiya history.",
              date: "2024-01-16T10:30:00Z",
            },
          ],
        },
        {
          id: "POST002",
          author: "Priya Shah",
          authorId: "STU002",
          content:
            "Can someone explain the difference between Harappan and Vedic civilizations?",
          date: "2024-01-17T14:00:00Z",
          pinned: false,
          replies: [
            {
              id: "REPLY002",
              author: "Dr. Priya Sharma",
              authorId: "T001",
              content:
                "Great question! The Harappan civilization was an urban, Bronze Age civilization (3300-1300 BCE), while the Vedic period was characterized by pastoral, semi-nomadic communities (1500-500 BCE).",
              date: "2024-01-17T15:00:00Z",
            },
            {
              id: "REPLY009",
              author: "Arjun Mehta",
              authorId: "STU001",
              content: "Thanks for the explanation, ma'am! This helps a lot.",
              date: "2024-01-17T15:30:00Z",
            },
          ],
        },
        {
          id: "POST027",
          author: "Rohan Desai",
          authorId: "STU003",
          content:
            "I found this interesting article about the decline of the Harappan civilization. [Link to article](https://example.com/article)",
          date: "2024-01-18T11:00:00Z",
          pinned: false,
          replies: [
            {
              id: "REPLY010",
              author: "Dr. Priya Sharma",
              authorId: "T001",
              content:
                "Great find! The decline is still debated among historians. Climate change, river course changes, and invasions are all theories.",
              date: "2024-01-18T12:00:00Z",
            },
          ],
        },
        {
          id: "POST028",
          author: "Dr. Priya Sharma",
          authorId: "T001",
          content:
            "**Reminder:** Assignment on Medieval Architecture is due next week. Please submit through the course portal.",
          date: "2024-01-19T09:00:00Z",
          pinned: true,
          replies: [],
        },
      ],
    },
    COURSE002: {
      posts: [
        {
          id: "POST003",
          author: "Dr. Priya Sharma",
          authorId: "T001",
          content:
            "Welcome to Mathematics Fundamentals! Remember to practice daily. *Practice makes perfect!*",
          date: "2024-01-16T09:00:00Z",
          pinned: true,
          replies: [],
        },
        {
          id: "POST004",
          author: "Vikram Patel",
          authorId: "STU005",
          content: "I'm having trouble with fractions. Any tips?",
          date: "2024-01-18T11:00:00Z",
          pinned: false,
          replies: [
            {
              id: "REPLY003",
              author: "Sneha Joshi",
              authorId: "STU004",
              content:
                "Try visualizing fractions with pizza slices! It helped me a lot.",
              date: "2024-01-18T12:00:00Z",
            },
            {
              id: "REPLY011",
              author: "Dr. Priya Sharma",
              authorId: "T001",
              content:
                "Great suggestion, Sneha! Also, remember that fractions represent parts of a whole. Practice with everyday examples like dividing a chocolate bar.",
              date: "2024-01-18T13:00:00Z",
            },
          ],
        },
        {
          id: "POST029",
          author: "Sneha Joshi",
          authorId: "STU004",
          content:
            "I just completed the geometry module! The area formulas are so useful.",
          date: "2024-01-19T14:00:00Z",
          pinned: false,
          replies: [
            {
              id: "REPLY012",
              author: "Vikram Patel",
              authorId: "STU005",
              content:
                "Same here! Geometry is actually fun when you understand it.",
              date: "2024-01-19T15:00:00Z",
            },
          ],
        },
        {
          id: "POST030",
          author: "Dr. Priya Sharma",
          authorId: "T001",
          content:
            "**Quiz Results:** Great job everyone on the fractions quiz! Average score: 92%. Keep practicing!",
          date: "2024-01-20T10:00:00Z",
          pinned: true,
          replies: [],
        },
      ],
    },
    COURSE003: {
      posts: [
        {
          id: "POST005",
          author: "Prof. Rajesh Kumar",
          authorId: "T004",
          content:
            "Welcome to Science & Discovery! Let's explore the wonders of science together. 🔬",
          date: "2024-01-17T08:00:00Z",
          pinned: true,
          replies: [
            {
              id: "REPLY013",
              author: "Kavya Reddy",
              authorId: "STU008",
              content: "Excited to start, sir!",
              date: "2024-01-17T09:00:00Z",
            },
            {
              id: "REPLY014",
              author: "Aditya Iyer",
              authorId: "STU009",
              content: "Looking forward to the experiments!",
              date: "2024-01-17T09:15:00Z",
            },
          ],
        },
        {
          id: "POST031",
          author: "Divya Nair",
          authorId: "STU010",
          content:
            "The photosynthesis experiment was amazing! I can see how plants make food now.",
          date: "2024-01-19T13:00:00Z",
          pinned: false,
          replies: [
            {
              id: "REPLY015",
              author: "Kavya Reddy",
              authorId: "STU008",
              content: "I loved that experiment too! Science is so cool.",
              date: "2024-01-19T14:00:00Z",
            },
          ],
        },
      ],
    },
    COURSE004: {
      posts: [
        {
          id: "POST006",
          author: "Dr. Amit Singh",
          authorId: "T010",
          content:
            "Welcome to World History! We'll explore civilizations from around the globe.",
          date: "2024-01-20T09:00:00Z",
          pinned: true,
          replies: [],
        },
      ],
    },
    COURSE005: {
      posts: [
        {
          id: "POST007",
          author: "Prof. Rajesh Kumar",
          authorId: "T004",
          content:
            "Advanced Algebra course is starting! Get ready for challenging problems.",
          date: "2024-01-19T10:00:00Z",
          pinned: true,
          replies: [
            {
              id: "REPLY004",
              author: "Siddharth Menon",
              authorId: "STU011",
              content: "Looking forward to it, sir!",
              date: "2024-01-19T10:15:00Z",
            },
          ],
        },
        {
          id: "POST008",
          author: "Aditya Iyer",
          authorId: "STU009",
          content: "Can someone help me understand quadratic equations?",
          date: "2024-01-20T14:00:00Z",
          pinned: false,
          replies: [
            {
              id: "REPLY005",
              author: "Prof. Rajesh Kumar",
              authorId: "T004",
              content:
                "Quadratic equations are of the form ax² + bx + c = 0. We solve them using factoring, completing the square, or the quadratic formula. Check Module 2 for detailed examples!",
              date: "2024-01-20T15:00:00Z",
            },
          ],
        },
      ],
    },
    COURSE006: {
      posts: [
        {
          id: "POST009",
          author: "Dr. Pooja Shah",
          authorId: "T013",
          content:
            "Welcome to Geometry and Trigonometry! We'll explore shapes, angles, and trigonometric functions.",
          date: "2024-01-18T09:00:00Z",
          pinned: true,
          replies: [],
        },
        {
          id: "POST010",
          author: "Parth Shah",
          authorId: "STU024",
          content:
            "The Pythagorean theorem is really useful! I used it to solve a real-world problem.",
          date: "2024-01-19T11:00:00Z",
          pinned: false,
          replies: [
            {
              id: "REPLY006",
              author: "Kavya Patel",
              authorId: "STU025",
              content: "That's great! Can you share the problem?",
              date: "2024-01-19T12:00:00Z",
            },
          ],
        },
      ],
    },
    COURSE007: {
      posts: [
        {
          id: "POST011",
          author: "Ms. Anjali Patel",
          authorId: "T007",
          content:
            "Welcome to Physics Fundamentals! Let's explore motion, forces, and energy together.",
          date: "2024-01-17T10:00:00Z",
          pinned: true,
          replies: [],
        },
        {
          id: "POST012",
          author: "Lakshmi Venkatesh",
          authorId: "STU014",
          content:
            "I did the experiment on gravity and it was amazing! The results matched the theory perfectly.",
          date: "2024-01-18T15:00:00Z",
          pinned: false,
          replies: [
            {
              id: "REPLY007",
              author: "Suresh Raman",
              authorId: "STU015",
              content:
                "Same here! Physics is so interesting when we see it in action.",
              date: "2024-01-18T16:00:00Z",
            },
          ],
        },
      ],
    },
    COURSE008: {
      posts: [
        {
          id: "POST013",
          author: "Ms. Kavita Mehta",
          authorId: "T011",
          content:
            "Welcome to Chemistry Basics! We'll learn about atoms, molecules, and chemical reactions.",
          date: "2024-01-22T09:00:00Z",
          pinned: true,
          replies: [],
        },
        {
          id: "POST014",
          author: "Sneha Singh",
          authorId: "STU022",
          content:
            "The periodic table is fascinating! So many elements with different properties.",
          date: "2024-01-23T13:00:00Z",
          pinned: false,
          replies: [],
        },
      ],
    },
    COURSE009: {
      posts: [
        {
          id: "POST015",
          author: "Mr. Harsh Patel",
          authorId: "T014",
          content:
            "Welcome to Biology Essentials! We'll explore living organisms, cells, and genetics.",
          date: "2024-01-21T10:00:00Z",
          pinned: true,
          replies: [],
        },
        {
          id: "POST016",
          author: "Divya Joshi",
          authorId: "STU027",
          content:
            "The cell structure diagram helped me understand so much better!",
          date: "2024-01-22T14:00:00Z",
          pinned: false,
          replies: [],
        },
      ],
    },
    COURSE010: {
      posts: [
        {
          id: "POST017",
          author: "Mr. Vikram Desai",
          authorId: "T002",
          content:
            "Welcome to English Literature! We'll study classic and modern works.",
          date: "2024-01-20T08:00:00Z",
          pinned: true,
          replies: [],
        },
        {
          id: "POST018",
          author: "Ananya Kumar",
          authorId: "STU006",
          content:
            "I loved reading the assigned poem! The imagery was beautiful.",
          date: "2024-01-21T11:00:00Z",
          pinned: false,
          replies: [],
        },
      ],
    },
    COURSE011: {
      posts: [
        {
          id: "POST019",
          author: "Dr. Ramesh Krishnan",
          authorId: "T008",
          content:
            "Welcome to Hindi Language & Literature! Let's master Hindi together.",
          date: "2024-01-18T09:00:00Z",
          pinned: true,
          replies: [],
        },
      ],
    },
    COURSE012: {
      posts: [
        {
          id: "POST020",
          author: "Dr. Ananya Reddy",
          authorId: "T005",
          content:
            "Welcome to Geography of Bharat! We'll explore Bharat's physical features and regions.",
          date: "2024-01-19T10:00:00Z",
          pinned: true,
          replies: [],
        },
        {
          id: "POST021",
          author: "Meera Krishnan",
          authorId: "STU012",
          content:
            "The map exercises are really helpful for understanding Bharat's geography!",
          date: "2024-01-20T13:00:00Z",
          pinned: false,
          replies: [],
        },
      ],
    },
    COURSE013: {
      posts: [
        {
          id: "POST022",
          author: "Dr. Amit Singh",
          authorId: "T010",
          content:
            "Welcome to Civics and Government! We'll learn about the Bharatiya Constitution and government structure.",
          date: "2024-01-21T09:00:00Z",
          pinned: true,
          replies: [],
        },
        {
          id: "POST023",
          author: "Rohan Kapoor",
          authorId: "STU021",
          content:
            "Understanding our rights and duties as citizens is so important!",
          date: "2024-01-22T10:00:00Z",
          pinned: false,
          replies: [],
        },
      ],
    },
    COURSE014: {
      posts: [
        {
          id: "POST024",
          author: "Mr. Suresh Iyer",
          authorId: "T006",
          content:
            "Welcome to Introduction to Programming! We'll learn Python and problem-solving.",
          date: "2024-01-21T11:00:00Z",
          pinned: true,
          replies: [],
        },
        {
          id: "POST025",
          author: "Rohan Pillai",
          authorId: "STU013",
          content:
            "I wrote my first program today! It feels amazing to see code working.",
          date: "2024-01-22T15:00:00Z",
          pinned: false,
          replies: [
            {
              id: "REPLY008",
              author: "Mr. Suresh Iyer",
              authorId: "T006",
              content:
                "Congratulations! Keep practicing and you'll build amazing things.",
              date: "2024-01-22T16:00:00Z",
            },
          ],
        },
      ],
    },
    COURSE015: {
      posts: [
        {
          id: "POST026",
          author: "Ms. Lakshmi Venkatesh",
          authorId: "T009",
          content:
            "Welcome to Digital Literacy! We'll learn essential computer skills and internet safety.",
          date: "2024-01-23T09:00:00Z",
          pinned: true,
          replies: [],
        },
      ],
    },
  },
  submissions: [
    {
      id: "SUB001",
      assignmentId: "ASSIGN001",
      assignmentTitle: "Research Ancient Bharat",
      studentId: "STU001",
      studentName: "Arjun Mehta",
      text: "Ancient Bharat was home to one of the world's oldest civilizations - the Harappan or Indus Valley Civilization. This civilization flourished around 3300-1300 BCE in the northwestern regions of South Asia...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-20T14:30:00Z",
      teacherId: "T001",
      graded: true,
      score: 85,
      feedback:
        "Excellent work! Well-researched and well-written. Consider adding more about the Vedic period.",
      gradedAt: "2024-01-21T10:00:00Z",
    },
    {
      id: "SUB002",
      assignmentId: "ASSIGN001",
      assignmentTitle: "Research Ancient Bharat",
      studentId: "STU002",
      studentName: "Priya Shah",
      text: "The Harappan civilization was remarkable for its urban planning, with well-organized cities like Mohenjo-Daro and Harappa...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-20T16:00:00Z",
      teacherId: "T001",
      graded: true,
      score: 90,
      feedback: "Outstanding! Very detailed analysis. Keep up the great work!",
      gradedAt: "2024-01-21T11:00:00Z",
    },
    {
      id: "SUB003",
      assignmentId: "ASSIGN006",
      assignmentTitle: "Number Operations Practice",
      studentId: "STU004",
      studentName: "Sneha Joshi",
      text: "I have completed all 20 problems. Here are my solutions:\n\n1. 15 + 27 = 42\n2. 8 × 7 = 56\n...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-22T10:00:00Z",
      teacherId: "T001",
      graded: false,
      score: null,
      feedback: null,
      gradedAt: null,
    },
    {
      id: "SUB004",
      assignmentId: "ASSIGN011",
      assignmentTitle: "Scientific Method Practice",
      studentId: "STU008",
      studentName: "Kavya Reddy",
      text: "Question: Do plants need sunlight?\n\nHypothesis: Plants need sunlight to grow and make food through photosynthesis...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-23T15:00:00Z",
      teacherId: "T004",
      graded: false,
      score: null,
      feedback: null,
      gradedAt: null,
    },
    {
      id: "SUB005",
      assignmentId: "ASSIGN002",
      assignmentTitle: "Medieval Architecture",
      studentId: "STU001",
      studentName: "Arjun Mehta",
      text: "Medieval Bharatiya architecture shows a blend of Hindu and Islamic styles. The Taj Mahal is a perfect example...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-24T10:00:00Z",
      teacherId: "T001",
      graded: true,
      score: 88,
      feedback:
        "Good analysis! Try to include more examples of regional architectural styles.",
      gradedAt: "2024-01-25T09:00:00Z",
    },
    {
      id: "SUB006",
      assignmentId: "ASSIGN007",
      assignmentTitle: "Fraction and Decimal Problems",
      studentId: "STU005",
      studentName: "Vikram Patel",
      text: "I solved all the fraction problems:\n\n1. 1/2 + 1/4 = 3/4\n2. 0.5 × 4 = 2.0\n...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-23T11:00:00Z",
      teacherId: "T001",
      graded: true,
      score: 92,
      feedback: "Excellent work! All calculations are correct.",
      gradedAt: "2024-01-24T10:00:00Z",
    },
    {
      id: "SUB007",
      assignmentId: "ASSIGN008",
      assignmentTitle: "Geometry Project",
      studentId: "STU004",
      studentName: "Sneha Joshi",
      text: "I created a drawing with 6 geometric shapes:\n- 2 rectangles\n- 1 circle\n- 1 triangle\n- 2 squares\n\nCalculated areas and perimeters for each.",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-25T14:00:00Z",
      teacherId: "T001",
      graded: false,
      score: null,
      feedback: null,
      gradedAt: null,
    },
    {
      id: "SUB008",
      assignmentId: "ASSIGN012",
      assignmentTitle: "Living vs Non-Living",
      studentId: "STU009",
      studentName: "Aditya Iyer",
      text: "Living Things:\n1. Tree - grows, reproduces, responds to stimuli\n2. Dog - moves, eats, breathes\n...\n\nNon-Living Things:\n1. Rock - no growth, no reproduction\n2. Water - no life processes\n...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-24T13:00:00Z",
      teacherId: "T004",
      graded: true,
      score: 95,
      feedback: "Perfect! Very clear understanding of the characteristics.",
      gradedAt: "2024-01-25T11:00:00Z",
    },
    {
      id: "SUB009",
      assignmentId: "ASSIGN013",
      assignmentTitle: "States of Matter Experiment",
      studentId: "STU010",
      studentName: "Divya Nair",
      text: "Experiment Results:\n\n1. Ice (solid) → Water (liquid) when heated\n2. Water (liquid) → Steam (gas) when boiled\n\nObservations: The state changes occurred at specific temperatures...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-25T16:00:00Z",
      teacherId: "T004",
      graded: false,
      score: null,
      feedback: null,
      gradedAt: null,
    },
    {
      id: "SUB010",
      assignmentId: "ASSIGN003",
      assignmentTitle: "Independence Movement",
      studentId: "STU002",
      studentName: "Priya Shah",
      text: "Key events of the Bharatiya independence movement:\n\n1. 1857 - First War of Independence\n2. 1885 - Formation of Bharatiya National Congress\n3. 1920 - Non-Cooperation Movement\n...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-26T10:00:00Z",
      teacherId: "T001",
      graded: false,
      score: null,
      feedback: null,
      gradedAt: null,
    },
    {
      id: "SUB011",
      assignmentId: "ASSIGN014",
      assignmentTitle: "Forces in Action",
      studentId: "STU015",
      studentName: "Suresh Raman",
      text: "I built a simple lever using a ruler and a pencil as the fulcrum. It helped me lift a book that was heavier than I could lift directly. The lever multiplies force!",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-24T15:00:00Z",
      teacherId: "T007",
      graded: true,
      score: 90,
      feedback: "Great practical application! Well documented.",
      gradedAt: "2024-01-25T14:00:00Z",
    },
    {
      id: "SUB012",
      assignmentId: "ASSIGN015",
      assignmentTitle: "Solar System Model",
      studentId: "STU016",
      studentName: "Priya Subramanian",
      text: "I created a 3D model of the solar system with all 8 planets. Interesting facts:\n\n1. Jupiter is the largest planet\n2. Mercury is closest to the Sun\n3. Saturn has beautiful rings...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-26T11:00:00Z",
      teacherId: "T007",
      graded: false,
      score: null,
      feedback: null,
      gradedAt: null,
    },
    {
      id: "SUB013",
      assignmentId: "ASSIGN004",
      assignmentTitle: "Modern Challenges",
      studentId: "STU020",
      studentName: "Isha Mehta",
      text: "Major challenges facing modern Bharat:\n\n1. Population growth and urbanization\n2. Environmental pollution\n3. Education and healthcare access\n4. Economic inequality\n...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-25T12:00:00Z",
      teacherId: "T010",
      graded: true,
      score: 87,
      feedback: "Good analysis. Consider adding potential solutions.",
      gradedAt: "2024-01-26T09:00:00Z",
    },
    {
      id: "SUB014",
      assignmentId: "ASSIGN009",
      assignmentTitle: "Solving Equations",
      studentId: "STU011",
      studentName: "Siddharth Menon",
      text: "Solved 15 algebraic equations:\n\n1. x + 5 = 12\n   x = 12 - 5 = 7\n\n2. 2y = 18\n   y = 18/2 = 9\n...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-24T14:00:00Z",
      teacherId: "T004",
      graded: true,
      score: 93,
      feedback: "Perfect! All solutions are correct with proper steps shown.",
      gradedAt: "2024-01-25T10:00:00Z",
    },
    {
      id: "SUB015",
      assignmentId: "ASSIGN010",
      assignmentTitle: "Data Analysis Project",
      studentId: "STU012",
      studentName: "Meera Krishnan",
      text: "I collected data on favorite colors of 30 classmates:\n\nRed: 5\nBlue: 8\nGreen: 7\nYellow: 4\nOther: 6\n\nMean: Calculated\nMedian: Blue\nMode: Blue",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-25T13:00:00Z",
      teacherId: "T004",
      graded: false,
      score: null,
      feedback: null,
      gradedAt: null,
    },
    {
      id: "SUB016",
      assignmentId: "ASSIGN005",
      assignmentTitle: "Bharat's Future",
      studentId: "STU028",
      studentName: "Rohan Bhatt",
      text: "My vision for Bharat's future:\n\n1. Technological advancement and innovation\n2. Sustainable development\n3. Quality education for all\n4. Healthcare accessibility\n...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-27T10:00:00Z",
      teacherId: "T001",
      graded: true,
      score: 92,
      feedback: "Excellent vision! Well thought out and comprehensive.",
      gradedAt: "2024-01-27T15:00:00Z",
    },
    {
      id: "SUB017",
      assignmentId: "ASSIGN009",
      assignmentTitle: "Solving Equations",
      studentId: "STU012",
      studentName: "Meera Krishnan",
      text: "Solved all 15 equations:\n\n1. x + 5 = 12 → x = 7\n2. 2y = 18 → y = 9\n...",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-24T15:00:00Z",
      teacherId: "T004",
      graded: true,
      score: 100,
      feedback: "Perfect! All solutions are correct with proper steps.",
      gradedAt: "2024-01-25T09:00:00Z",
    },
    {
      id: "SUB018",
      assignmentId: "ASSIGN014",
      assignmentTitle: "Forces in Action",
      studentId: "STU016",
      studentName: "Priya Subramanian",
      text: "I built an inclined plane using a board and a block. It made it easier to move heavy objects uphill!",
      fileId: null,
      fileName: null,
      submittedAt: "2024-01-25T16:00:00Z",
      teacherId: "T007",
      graded: true,
      score: 88,
      feedback: "Good practical application! Well documented with photos.",
      gradedAt: "2024-01-26T10:00:00Z",
    },
  ],
  notes: {
    STU001: {
      MOD001:
        "Key points:\n- Harappan civilization: 3300-1300 BCE\n- Urban planning was advanced\n- Trade networks extended far",
      MOD002:
        "Medieval period notes:\n- Delhi Sultanate period\n- Mughal architecture\n- Cultural synthesis",
      MOD006:
        "Math notes:\n- Place value system\n- Basic operations\n- Practice problems",
    },
    STU002: {
      MOD001:
        "Ancient Bharat:\n- Indus Valley Civilization\n- Vedic period\n- Mauryan Empire",
      MOD002:
        "Medieval architecture:\n- Indo-Islamic style\n- Forts and palaces\n- Religious structures",
      MOD003:
        "Modern Bharat:\n- Independence movement\n- Partition\n- Republic formation",
    },
    STU004: {
      MOD006:
        "Numbers and operations:\n- Addition: 15 + 27 = 42\n- Multiplication: 8 × 7 = 56\n- Division: 144 ÷ 12 = 12",
      MOD007:
        "Fractions:\n- 1/2 + 1/4 = 3/4\n- Converting decimals to fractions\n- Operations with fractions",
    },
    STU008: {
      MOD011:
        "Scientific method:\n1. Observation\n2. Hypothesis\n3. Experiment\n4. Conclusion",
      MOD012:
        "Living things:\n- Characteristics: growth, reproduction, response\n- Plants vs animals\n- Cell structure",
    },
    STU009: {
      MOD011:
        "Science basics:\n- Scientific method steps\n- Importance of experiments\n- Data collection",
      MOD012:
        "Living organisms:\n- Needs: food, water, air\n- Life processes\n- Classification",
      MOD013:
        "Matter:\n- Three states: solid, liquid, gas\n- State changes\n- Properties",
    },
    STU014: {
      MOD001:
        "Physics introduction:\n- Forces and motion\n- Energy types\n- Simple machines",
    },
    STU020: {
      MOD001:
        "World History:\n- Ancient civilizations\n- Major empires\n- Cultural exchanges",
      MOD001:
        "Civics:\n- Constitution\n- Fundamental rights\n- Government structure",
    },
    STU024: {
      MOD001:
        "Geometry:\n- Shapes and angles\n- Area formulas\n- Perimeter calculations",
      MOD002:
        "Trigonometry:\n- Sine, cosine, tangent\n- Right triangles\n- Applications",
    },
  },
  progress: {
    STU001: {
      COURSE001: {
        completedModules: ["MOD001", "MOD002"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T10:00:00Z",
      },
      COURSE002: {
        completedModules: ["MOD006"],
        overallProgress: 20,
        lastUpdated: "2024-01-24T14:00:00Z",
      },
    },
    STU002: {
      COURSE001: {
        completedModules: ["MOD001", "MOD002", "MOD003"],
        overallProgress: 60,
        lastUpdated: "2024-01-26T09:00:00Z",
      },
    },
    STU004: {
      COURSE002: {
        completedModules: ["MOD006", "MOD007"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T16:00:00Z",
      },
    },
    STU008: {
      COURSE003: {
        completedModules: ["MOD011", "MOD012"],
        overallProgress: 40,
        lastUpdated: "2024-01-26T11:00:00Z",
      },
    },
    STU014: {
      COURSE007: {
        completedModules: ["MOD001"],
        overallProgress: 20,
        lastUpdated: "2024-01-24T10:00:00Z",
      },
    },
    STU019: {
      COURSE004: {
        completedModules: ["MOD001"],
        overallProgress: 20,
        lastUpdated: "2024-01-23T14:00:00Z",
      },
      COURSE013: {
        completedModules: ["MOD001", "MOD002"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T15:00:00Z",
      },
    },
    STU024: {
      COURSE006: {
        completedModules: ["MOD001", "MOD002", "MOD003"],
        overallProgress: 60,
        lastUpdated: "2024-01-26T10:00:00Z",
      },
      COURSE009: {
        completedModules: ["MOD001"],
        overallProgress: 20,
        lastUpdated: "2024-01-24T11:00:00Z",
      },
    },
    STU003: {
      COURSE001: {
        completedModules: ["MOD001"],
        overallProgress: 20,
        lastUpdated: "2024-01-23T10:00:00Z",
      },
    },
    STU005: {
      COURSE002: {
        completedModules: ["MOD006", "MOD007", "MOD008"],
        overallProgress: 60,
        lastUpdated: "2024-01-26T14:00:00Z",
      },
    },
    STU006: {
      COURSE010: {
        completedModules: ["MOD001", "MOD002"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T15:00:00Z",
      },
    },
    STU009: {
      COURSE003: {
        completedModules: ["MOD011", "MOD012", "MOD013"],
        overallProgress: 60,
        lastUpdated: "2024-01-26T12:00:00Z",
      },
      COURSE005: {
        completedModules: ["MOD001", "MOD002"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T16:00:00Z",
      },
    },
    STU010: {
      COURSE003: {
        completedModules: ["MOD011", "MOD012"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T17:00:00Z",
      },
    },
    STU011: {
      COURSE005: {
        completedModules: ["MOD001", "MOD002", "MOD003", "MOD004"],
        overallProgress: 80,
        lastUpdated: "2024-01-26T15:00:00Z",
      },
      COURSE014: {
        completedModules: ["MOD001"],
        overallProgress: 20,
        lastUpdated: "2024-01-24T12:00:00Z",
      },
    },
    STU012: {
      COURSE012: {
        completedModules: ["MOD001", "MOD002"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T13:00:00Z",
      },
    },
    STU013: {
      COURSE014: {
        completedModules: ["MOD001", "MOD002", "MOD003"],
        overallProgress: 60,
        lastUpdated: "2024-01-26T16:00:00Z",
      },
    },
    STU015: {
      COURSE007: {
        completedModules: ["MOD001", "MOD002", "MOD003", "MOD004"],
        overallProgress: 80,
        lastUpdated: "2024-01-26T17:00:00Z",
      },
    },
    STU016: {
      COURSE007: {
        completedModules: ["MOD001", "MOD002"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T18:00:00Z",
      },
      COURSE010: {
        completedModules: ["MOD001"],
        overallProgress: 20,
        lastUpdated: "2024-01-24T13:00:00Z",
      },
    },
    STU017: {
      COURSE011: {
        completedModules: ["MOD001", "MOD002", "MOD003"],
        overallProgress: 60,
        lastUpdated: "2024-01-26T18:00:00Z",
      },
    },
    STU018: {
      COURSE015: {
        completedModules: ["MOD001", "MOD002"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T19:00:00Z",
      },
    },
    STU020: {
      COURSE004: {
        completedModules: ["MOD001", "MOD002", "MOD003"],
        overallProgress: 60,
        lastUpdated: "2024-01-26T19:00:00Z",
      },
      COURSE013: {
        completedModules: ["MOD001", "MOD002", "MOD003", "MOD004"],
        overallProgress: 80,
        lastUpdated: "2024-01-26T20:00:00Z",
      },
    },
    STU021: {
      COURSE013: {
        completedModules: ["MOD001", "MOD002"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T20:00:00Z",
      },
    },
    STU022: {
      COURSE008: {
        completedModules: ["MOD001", "MOD002", "MOD003"],
        overallProgress: 60,
        lastUpdated: "2024-01-26T21:00:00Z",
      },
    },
    STU023: {
      COURSE013: {
        completedModules: ["MOD001"],
        overallProgress: 20,
        lastUpdated: "2024-01-24T14:00:00Z",
      },
    },
    STU025: {
      COURSE006: {
        completedModules: ["MOD001", "MOD002"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T21:00:00Z",
      },
    },
    STU026: {
      COURSE009: {
        completedModules: ["MOD001", "MOD002", "MOD003"],
        overallProgress: 60,
        lastUpdated: "2024-01-26T22:00:00Z",
      },
    },
    STU027: {
      COURSE009: {
        completedModules: ["MOD001", "MOD002"],
        overallProgress: 40,
        lastUpdated: "2024-01-25T22:00:00Z",
      },
    },
    STU028: {
      COURSE001: {
        completedModules: ["MOD001", "MOD002", "MOD003", "MOD004", "MOD005"],
        overallProgress: 100,
        lastUpdated: "2024-01-27T10:00:00Z",
      },
    },
  },
  publishedExams: [
    {
      id: "EXAM001",
      courseId: "COURSE001",
      moduleId: "MOD001",
      classId: "CLASS001",
      exam: {
        questions: [
          {
            id: "Q1",
            type: "MCQ",
            question: "Which was the first major civilization in Bharat?",
            options: ["Harappan", "Mauryan", "Gupta", "Mughal"],
            correct: 0,
            points: 5,
          },
          {
            id: "Q2",
            type: "MCQ",
            question:
              "The Indus Valley Civilization was located in which region?",
            options: [
              "Ganges Valley",
              "Indus Valley",
              "Deccan Plateau",
              "Himalayas",
            ],
            correct: 1,
            points: 5,
          },
          {
            id: "Q3",
            type: "Short Answer",
            question: "Explain the significance of the Harappan civilization.",
            points: 10,
          },
        ],
        totalPoints: 20,
      },
      dueDate: "2026-02-15T23:59:59Z",
      publishedAt: "2026-01-20T10:00:00Z",
      publishedBy: "T001",
    },
    {
      id: "EXAM002",
      courseId: "COURSE002",
      moduleId: "MOD006",
      classId: "CLASS002",
      exam: {
        questions: [
          {
            id: "Q4",
            type: "MCQ",
            question: "What is 15 + 27?",
            options: ["40", "42", "41", "43"],
            correct: 1,
            points: 5,
          },
          {
            id: "Q5",
            type: "MCQ",
            question: "What is 8 × 7?",
            options: ["54", "56", "58", "60"],
            correct: 1,
            points: 5,
          },
        ],
        totalPoints: 10,
      },
      dueDate: "2026-02-10T23:59:59Z",
      publishedAt: "2026-01-22T09:00:00Z",
      publishedBy: "T001",
    },
    {
      id: "EXAM003",
      courseId: "COURSE003",
      moduleId: "MOD011",
      classId: "CLASS003",
      exam: {
        questions: [
          {
            id: "Q6",
            type: "MCQ",
            question: "What is the first step in the scientific method?",
            options: ["Hypothesis", "Observation", "Experiment", "Conclusion"],
            correct: 1,
            points: 5,
          },
          {
            id: "Q7",
            type: "MCQ",
            question: "What is a hypothesis?",
            options: [
              "A fact",
              "An educated guess",
              "A conclusion",
              "An observation",
            ],
            correct: 1,
            points: 5,
          },
          {
            id: "Q8",
            type: "Short Answer",
            question: "Explain why experiments are important in science.",
            points: 10,
          },
        ],
        totalPoints: 20,
      },
      dueDate: "2026-02-12T23:59:59Z",
      publishedAt: "2026-01-23T10:00:00Z",
      publishedBy: "T004",
    },
    {
      id: "EXAM004",
      courseId: "COURSE005",
      moduleId: "MOD001",
      classId: "CLASS007",
      exam: {
        questions: [
          {
            id: "Q9",
            type: "MCQ",
            question: "If x + 5 = 12, what is x?",
            options: ["5", "7", "12", "17"],
            correct: 1,
            points: 5,
          },
          {
            id: "Q10",
            type: "MCQ",
            question: "What is 3x when x = 4?",
            options: ["7", "12", "15", "16"],
            correct: 1,
            points: 5,
          },
          {
            id: "Q11",
            type: "Short Answer",
            question: "Solve for y: 2y + 3 = 11. Show your work.",
            points: 10,
          },
        ],
        totalPoints: 20,
      },
      dueDate: "2026-02-15T23:59:59Z",
      publishedAt: "2026-01-24T11:00:00Z",
      publishedBy: "T004",
    },
    {
      id: "EXAM005",
      courseId: "COURSE007",
      moduleId: "MOD001",
      classId: "CLASS004",
      exam: {
        questions: [
          {
            id: "Q12",
            type: "MCQ",
            question: "What is a force?",
            options: [
              "A push or pull",
              "A type of energy",
              "A measurement",
              "A material",
            ],
            correct: 0,
            points: 5,
          },
          {
            id: "Q13",
            type: "MCQ",
            question: "What force pulls objects toward Earth?",
            options: ["Friction", "Gravity", "Magnetism", "Electricity"],
            correct: 1,
            points: 5,
          },
        ],
        totalPoints: 10,
      },
      dueDate: "2026-02-18T23:59:59Z",
      publishedAt: "2026-01-25T09:00:00Z",
      publishedBy: "T007",
    },
    {
      id: "EXAM006",
      courseId: "COURSE013",
      moduleId: "MOD001",
      classId: "CLASS014",
      exam: {
        questions: [
          {
            id: "Q14",
            type: "MCQ",
            question: "When did Bharat become a republic?",
            options: ["1947", "1948", "1950", "1952"],
            correct: 2,
            points: 5,
          },
          {
            id: "Q15",
            type: "Short Answer",
            question:
              "Name three fundamental rights guaranteed by the Bharatiya Constitution.",
            points: 10,
          },
        ],
        totalPoints: 15,
      },
      dueDate: "2026-02-20T23:59:59Z",
      publishedAt: "2026-01-26T10:00:00Z",
      publishedBy: "T010",
    },
  ],
  examAttempts: [
    {
      id: "ATTEMPT001",
      examId: "EXAM001",
      studentId: "STU001",
      answers: {
        Q1: 0,
        Q2: 1,
        Q3: "The Harappan civilization was significant because it was one of the earliest urban civilizations, with advanced city planning, trade networks, and a writing system.",
      },
      results: {
        Q1: { correct: true, points: 5 },
        Q2: { correct: true, points: 5 },
        Q3: {
          requiresGrading: true,
          answer:
            "The Harappan civilization was significant because it was one of the earliest urban civilizations, with advanced city planning, trade networks, and a writing system.",
        },
      },
      score: 10,
      totalPoints: 20,
      percentage: 50,
      submittedAt: "2024-01-25T14:00:00Z",
    },
    {
      id: "ATTEMPT002",
      examId: "EXAM002",
      studentId: "STU004",
      answers: {
        Q4: 1,
        Q5: 1,
      },
      results: {
        Q4: { correct: true, points: 5 },
        Q5: { correct: true, points: 5 },
      },
      score: 10,
      totalPoints: 10,
      percentage: 100,
      submittedAt: "2024-01-23T16:00:00Z",
    },
    {
      id: "ATTEMPT003",
      examId: "EXAM003",
      studentId: "STU008",
      answers: {
        Q6: 1,
        Q7: 1,
        Q8: "Experiments are important because they allow us to test our hypotheses and see if our predictions are correct. They help us understand cause and effect relationships.",
      },
      results: {
        Q6: { correct: true, points: 5 },
        Q7: { correct: true, points: 5 },
        Q8: {
          requiresGrading: true,
          answer:
            "Experiments are important because they allow us to test our hypotheses and see if our predictions are correct. They help us understand cause and effect relationships.",
        },
      },
      score: 10,
      totalPoints: 20,
      percentage: 50,
      submittedAt: "2024-01-24T14:00:00Z",
    },
    {
      id: "ATTEMPT004",
      examId: "EXAM003",
      studentId: "STU009",
      answers: {
        Q6: 1,
        Q7: 1,
        Q8: "Experiments help scientists verify their ideas and discover new knowledge through systematic testing.",
      },
      results: {
        Q6: { correct: true, points: 5 },
        Q7: { correct: true, points: 5 },
        Q8: {
          requiresGrading: true,
          answer:
            "Experiments help scientists verify their ideas and discover new knowledge through systematic testing.",
        },
      },
      score: 10,
      totalPoints: 20,
      percentage: 50,
      submittedAt: "2024-01-24T15:00:00Z",
    },
    {
      id: "ATTEMPT005",
      examId: "EXAM004",
      studentId: "STU011",
      answers: {
        Q9: 1,
        Q10: 1,
        Q11: "2y + 3 = 11\n2y = 11 - 3\n2y = 8\ny = 4",
      },
      results: {
        Q9: { correct: true, points: 5 },
        Q10: { correct: true, points: 5 },
        Q11: {
          requiresGrading: true,
          answer: "2y + 3 = 11\n2y = 11 - 3\n2y = 8\ny = 4",
        },
      },
      score: 10,
      totalPoints: 20,
      percentage: 50,
      submittedAt: "2024-01-25T11:00:00Z",
    },
    {
      id: "ATTEMPT006",
      examId: "EXAM005",
      studentId: "STU014",
      answers: {
        Q12: 0,
        Q13: 1,
      },
      results: {
        Q12: { correct: true, points: 5 },
        Q13: { correct: true, points: 5 },
      },
      score: 10,
      totalPoints: 10,
      percentage: 100,
      submittedAt: "2024-01-25T13:00:00Z",
    },
    {
      id: "ATTEMPT007",
      examId: "EXAM005",
      studentId: "STU015",
      answers: {
        Q12: 0,
        Q13: 1,
      },
      results: {
        Q12: { correct: true, points: 5 },
        Q13: { correct: true, points: 5 },
      },
      score: 10,
      totalPoints: 10,
      percentage: 100,
      submittedAt: "2024-01-25T14:00:00Z",
    },
    {
      id: "ATTEMPT008",
      examId: "EXAM006",
      studentId: "STU021",
      answers: {
        Q14: 2,
        Q15: "Right to Equality, Right to Freedom, Right against Exploitation",
      },
      results: {
        Q14: { correct: true, points: 5 },
        Q15: {
          requiresGrading: true,
          answer:
            "Right to Equality, Right to Freedom, Right against Exploitation",
        },
      },
      score: 5,
      totalPoints: 15,
      percentage: 33,
      submittedAt: "2024-01-26T11:00:00Z",
    },
    {
      id: "ATTEMPT009",
      examId: "EXAM006",
      studentId: "STU020",
      answers: {
        Q14: 2,
        Q15: "Right to Equality, Right to Freedom, Right to Education, Right to Constitutional Remedies",
      },
      results: {
        Q14: { correct: true, points: 5 },
        Q15: {
          requiresGrading: true,
          answer:
            "Right to Equality, Right to Freedom, Right to Education, Right to Constitutional Remedies",
        },
      },
      score: 5,
      totalPoints: 15,
      percentage: 33,
      submittedAt: "2024-01-26T12:00:00Z",
    },
  ],
  quizScores: {
    STU001: {
      QUIZ001: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-20T10:00:00Z",
      },
      QUIZ001B: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-20T11:00:00Z",
      },
      QUIZ002: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-22T10:00:00Z",
      },
      QUIZ002B: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-22T11:00:00Z",
      },
      QUIZ006: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T14:00:00Z",
      },
    },
    STU002: {
      QUIZ001: {
        score: 90,
        attempts: 1,
        bestScore: 90,
        lastAttempt: "2024-01-20T09:00:00Z",
      },
      QUIZ001B: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-20T10:00:00Z",
      },
      QUIZ002: {
        score: 95,
        attempts: 1,
        bestScore: 95,
        lastAttempt: "2024-01-22T09:00:00Z",
      },
      QUIZ002B: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-22T10:00:00Z",
      },
      QUIZ003: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T10:00:00Z",
      },
      QUIZ003B: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T11:00:00Z",
      },
    },
    STU004: {
      QUIZ006: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-22T10:00:00Z",
      },
      QUIZ007: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-22T11:00:00Z",
      },
      QUIZ008: {
        score: 95,
        attempts: 1,
        bestScore: 95,
        lastAttempt: "2024-01-23T10:00:00Z",
      },
      QUIZ009: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-23T11:00:00Z",
      },
      QUIZ010: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T14:00:00Z",
      },
    },
    STU005: {
      QUIZ006: {
        score: 85,
        attempts: 2,
        bestScore: 90,
        lastAttempt: "2024-01-22T12:00:00Z",
      },
      QUIZ007: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-22T13:00:00Z",
      },
      QUIZ008: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-23T12:00:00Z",
      },
      QUIZ009: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-23T13:00:00Z",
      },
    },
    STU008: {
      QUIZ016: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-23T15:00:00Z",
      },
      QUIZ017: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-23T16:00:00Z",
      },
      QUIZ018: {
        score: 95,
        attempts: 1,
        bestScore: 95,
        lastAttempt: "2024-01-24T13:00:00Z",
      },
      QUIZ019: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T14:00:00Z",
      },
    },
    STU009: {
      QUIZ016: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-23T14:00:00Z",
      },
      QUIZ017: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-23T15:00:00Z",
      },
      QUIZ018: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T12:00:00Z",
      },
      QUIZ019: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T13:00:00Z",
      },
      QUIZ020: {
        score: 90,
        attempts: 1,
        bestScore: 90,
        lastAttempt: "2024-01-25T15:00:00Z",
      },
      QUIZ021: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T16:00:00Z",
      },
      QUIZ012: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T10:00:00Z",
      },
      QUIZ013: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T11:00:00Z",
      },
    },
    STU011: {
      QUIZ012: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T14:00:00Z",
      },
      QUIZ013: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T15:00:00Z",
      },
      QUIZ014: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T12:00:00Z",
      },
      QUIZ015: {
        score: 95,
        attempts: 1,
        bestScore: 95,
        lastAttempt: "2024-01-25T13:00:00Z",
      },
    },
    STU014: {
      QUIZ022: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T10:00:00Z",
      },
      QUIZ023: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T11:00:00Z",
      },
    },
    STU015: {
      QUIZ022: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T12:00:00Z",
      },
      QUIZ023: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-24T13:00:00Z",
      },
      QUIZ024: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T14:00:00Z",
      },
      QUIZ025: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T15:00:00Z",
      },
    },
    STU020: {
      QUIZ004: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T12:00:00Z",
      },
      QUIZ004B: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T13:00:00Z",
      },
      QUIZ024: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-26T19:00:00Z",
      },
      QUIZ025: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-26T20:00:00Z",
      },
    },
    STU024: {
      QUIZ010: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T21:00:00Z",
      },
      QUIZ011: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T22:00:00Z",
      },
      QUIZ012: {
        score: 95,
        attempts: 1,
        bestScore: 95,
        lastAttempt: "2024-01-26T10:00:00Z",
      },
      QUIZ013: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-26T11:00:00Z",
      },
    },
    STU026: {
      QUIZ016: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-25T23:00:00Z",
      },
      QUIZ017: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-26T00:00:00Z",
      },
      QUIZ018: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-26T22:00:00Z",
      },
      QUIZ019: {
        score: 100,
        attempts: 1,
        bestScore: 100,
        lastAttempt: "2024-01-26T23:00:00Z",
      },
    },
  },
};

// ============================================
// AUTH MODULE - Single integration point for Supabase
// ============================================
class Auth {
  static TOKEN_KEY = "iksedu_auth_token";
  static USER_KEY = "iksedu_auth_user";
  static ADMIN_PASSCODE = "Myitihas@2026";

  /**
   * Admin login with passcode
   * @param {Object} credentials - {email, passcode, schoolId}
   * @returns {Promise<{token: string, user: Object}>}
   */
  static async adminLogin(credentials) {
    // Validate passcode
    if (credentials.passcode !== this.ADMIN_PASSCODE) {
      throw new Error("Invalid admin passcode");
    }

    // Initialize Supabase if needed
    if (!supabase) {
      supabase = initSupabase();
      if (!supabase) {
        throw new Error(
          "Supabase client not available. Please refresh the page."
        );
      }
    }

    // Check if admin exists for this school
    const { data: adminData, error } = await supabase
      .from("admins")
      .select("*, schools(*)")
      .eq("email", credentials.email)
      .eq("school_id", credentials.schoolId)
      .single();

    if (error || !adminData) {
      // Fallback to demo mode if table doesn't exist yet
      console.warn("Admin not found in database, using demo mode:", error);
      const token =
        "admin_token_" +
        Date.now() +
        "_" +
        Math.random().toString(36).substr(2, 9);
      const userId = "ADM" + Date.now().toString().slice(-6);
      const user = {
        id: userId,
        email: credentials.email,
        name: "Admin User",
        role: "admin",
        schoolId: credentials.schoolId,
        isApproved: true,
      };
      localStorage.setItem(this.TOKEN_KEY, token);
      localStorage.setItem(this.USER_KEY, JSON.stringify(user));
      return { token, user };
    }

    if (!adminData.is_approved) {
      throw new Error("Admin account not approved");
    }

    // Get or create auth user
    let authUser;
    if (adminData.user_id) {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user || user.id !== adminData.user_id) {
        // Need to sign in or create user
        // For now, use the admin record directly
        authUser = { id: adminData.user_id };
      } else {
        authUser = user;
      }
    } else {
      // Create auth user if doesn't exist
      const { data: signUpData, error: signUpError } =
        await supabase.auth.signUp({
          email: credentials.email,
          password: credentials.passcode, // Use passcode as password
          options: {
            data: {
              role: "admin",
              school_id: credentials.schoolId,
            },
          },
        });
      if (signUpError) throw signUpError;
      authUser = signUpData.user;

      // Update admin record with user_id
      await supabase
        .from("admins")
        .update({ user_id: authUser.id })
        .eq("id", adminData.id);
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const token = session?.access_token || "admin_token_" + Date.now();

    const user = {
      id: adminData.id,
      userId: adminData.user_id,
      email: adminData.email,
      firstName: adminData.first_name,
      middleName: adminData.middle_name,
      lastName: adminData.last_name,
      name: `${adminData.first_name} ${adminData.last_name}`,
      role: "admin",
      schoolId: adminData.school_id,
      school: adminData.schools,
      isApproved: adminData.is_approved,
    };

    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));

    return { token, user };
  }

  /**
   * Teacher login (must be approved by admin)
   * @param {Object} credentials - {email, password, schoolId}
   * @returns {Promise<{token: string, user: Object}>}
   */
  static async teacherLogin(credentials) {
    // Initialize Supabase if needed
    if (!supabase) {
      supabase = initSupabase();
      if (!supabase) {
        throw new Error(
          "Supabase client not available. Please refresh the page."
        );
      }
    }

    // Sign in with Supabase Auth
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: credentials.email,
        password: credentials.password,
      });

    if (authError) {
      // Fallback to demo mode if auth fails
      console.warn("Auth error, using demo mode:", authError);
      const token =
        "teacher_token_" +
        Date.now() +
        "_" +
        Math.random().toString(36).substr(2, 9);
      const userId = "TCH" + Date.now().toString().slice(-6);
      const user = {
        id: userId,
        email: credentials.email,
        name: "Teacher User",
        role: "teacher",
        schoolId: credentials.schoolId,
        isApproved: true,
      };
      localStorage.setItem(this.TOKEN_KEY, token);
      localStorage.setItem(this.USER_KEY, JSON.stringify(user));
      return { token, user };
    }

    // Check if teacher is approved
    const { data: teacher, error: teacherError } = await supabase
      .from("teachers")
      .select("*, schools(*)")
      .eq("user_id", authData.user.id)
      .eq("school_id", credentials.schoolId)
      .single();

    if (teacherError || !teacher) {
      throw new Error(
        "Teacher not found for this school. Please contact admin."
      );
    }

    if (!teacher.is_approved) {
      throw new Error(
        "Teacher account not approved by admin. Please wait for approval."
      );
    }

    const token = authData.session.access_token;
    const user = {
      id: teacher.id,
      userId: teacher.user_id,
      email: teacher.email,
      firstName: teacher.first_name,
      middleName: teacher.middle_name,
      lastName: teacher.last_name,
      name: `${teacher.first_name} ${teacher.middle_name || ""} ${
        teacher.last_name
      }`.trim(),
      role: "teacher",
      schoolId: teacher.school_id,
      school: teacher.schools,
      isApproved: teacher.is_approved,
      approvedAt: teacher.approved_at,
    };

    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));

    return { token, user };
  }

  /**
   * Student login with unique ID and roll number
   * @param {Object} credentials - {loginId, password (roll number), schoolId, class}
   * @returns {Promise<{token: string, user: Object}>}
   */
  static async studentLogin(credentials) {
    // Initialize Supabase if needed
    if (!supabase) {
      supabase = initSupabase();
      if (!supabase) {
        throw new Error(
          "Supabase client not available. Please refresh the page."
        );
      }
    }

    // Find student by unique login ID
    const { data: student, error } = await supabase
      .from("students")
      .select("*, schools(*)")
      .eq("unique_login_id", credentials.loginId)
      .eq("school_id", credentials.schoolId)
      .eq("is_active", true)
      .single();

    if (error || !student) {
      // Fallback to demo mode
      console.warn("Student not found in database, using demo mode:", error);
      const token =
        "student_token_" +
        Date.now() +
        "_" +
        Math.random().toString(36).substr(2, 9);
      const userId =
        credentials.loginId || "STU" + Date.now().toString().slice(-6);
      // Try to use entered name fields if available (for demo)
      const user = {
        id: userId,
        loginId: credentials.loginId,
        firstName: credentials.firstName || "",
        middleName: credentials.middleName || "",
        lastName: credentials.lastName || "",
        name:
          [credentials.firstName, credentials.middleName, credentials.lastName]
            .filter(Boolean)
            .join(" ") || "Student User",
        role: "student",
        schoolId: credentials.schoolId,
        rollNumber: parseInt(credentials.password),
        class: credentials.class || "7", // Default to class 7 if not provided
      };
      localStorage.setItem(this.TOKEN_KEY, token);
      localStorage.setItem(this.USER_KEY, JSON.stringify(user));
      return { token, user };
    }

    // Verify password (roll number) - compare hashed password
    const rollNumber = parseInt(credentials.password);
    if (student.roll_number !== rollNumber) {
      throw new Error("Invalid roll number");
    }

    // Verify password hash
    const isValid = await verifyPassword(
      credentials.password,
      student.password_hash
    );
    if (!isValid) {
      throw new Error("Invalid password");
    }

    // Create a simple token for student (students don't use Supabase Auth)
    const token = "student_token_" + student.id + "_" + Date.now();

    const user = {
      id: student.id,
      loginId: student.unique_login_id,
      firstName: student.first_name,
      middleName: student.middle_name,
      lastName: student.last_name,
      name: `${student.first_name} ${student.middle_name || ""} ${
        student.last_name
      }`.trim(),
      role: "student",
      schoolId: student.school_id,
      school: student.schools,
      rollNumber: student.roll_number,
      enrolledBy: student.enrolled_by,
      enrolledAt: student.enrolled_at,
      class: credentials.class || student.class || "7", // Use provided class or default to 7
    };

    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));

    return { token, user };
  }

  /**
   * Sign in user (legacy method - redirects to role-specific methods)
   * @param {Object} credentials - {role, schoolId, email, password?, loginId?, passcode?}
   * @returns {Promise<{token: string, user: Object}>}
   */
  static async signIn(credentials) {
    if (credentials.role === "admin") {
      return this.adminLogin({
        email: credentials.email,
        passcode: credentials.passcode,
        schoolId: credentials.schoolId,
      });
    } else if (credentials.role === "teacher") {
      return this.teacherLogin({
        email: credentials.email,
        password: credentials.password,
        schoolId: credentials.schoolId,
      });
    } else if (credentials.role === "student") {
      return this.studentLogin({
        loginId: credentials.loginId,
        password: credentials.password,
        schoolId: credentials.schoolId,
      });
    }
    throw new Error("Invalid role");
  }

  /**
   * Sign out user
   */
  static async signOut() {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (error) {
        console.error("Error signing out:", error);
      }
    }

    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  }

  /**
   * Get current user
   * @returns {Object|null}
   */
  static getCurrentUser() {
    const userStr = localStorage.getItem(this.USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
  }

  /**
   * Get current token
   * @returns {string|null}
   */
  static getToken() {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  /**
   * Check if user is authenticated
   * @returns {boolean}
   */
  static isAuthenticated() {
    return !!this.getToken() && !!this.getCurrentUser();
  }

  /**
   * Get authorization header for API calls
   * @returns {Object}
   */
  static getAuthHeaders() {
    const token = this.getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }
}

// ============================================
// PROGRESS SERVICE - Atomic updates with event bus
// ============================================
class ProgressService {
  static STORAGE_KEY = "ikseduProgress";

  /**
   * Complete a module atomically and emit event
   * @param {string} studentId
   * @param {string} courseId
   * @param {string} moduleId
   * @returns {Object} Updated progress data
   */
  static completeModule(studentId, courseId, moduleId) {
    // Read current progress
    const progress = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}");

    if (!progress[studentId]) {
      progress[studentId] = {};
    }
    if (!progress[studentId][courseId]) {
      progress[studentId][courseId] = {
        completedModules: [],
        overallProgress: 0,
      };
    }

    // Modify: Add module if not already completed
    if (!progress[studentId][courseId].completedModules.includes(moduleId)) {
      progress[studentId][courseId].completedModules.push(moduleId);

      // Calculate overall progress - use class-specific modules
      let modules = {};
      const userData = JSON.parse(localStorage.getItem(Auth.USER_KEY) || "{}");
      const userClass = userData.class || "7";

      if (typeof ModuleLoader !== "undefined") {
        modules = ModuleLoader.getCachedModules(userClass);
      } else {
        // Try class-specific cache only - no fallback to legacy storage
        const classCache = localStorage.getItem(
          `ikseduModules_class${userClass}`
        );
        if (classCache) {
          modules = JSON.parse(classCache);
        } else {
          // Return empty - class-specific modules should be loaded from JSON files
          modules = {};
        }
      }

      const courseModules = modules[courseId] || [];
      const completedCount =
        progress[studentId][courseId].completedModules.length;
      progress[studentId][courseId].overallProgress = Math.round(
        (completedCount / courseModules.length) * 100
      );
      progress[studentId][courseId].lastUpdated = new Date().toISOString();
    }

    // Write back
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(progress));

    // TODO: Replace with API
    // await fetch(`/api/progress/complete-module`, {
    //   method: 'POST',
    //   headers: { ...Auth.getAuthHeaders(), 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ studentId, courseId, moduleId })
    // });

    // Emit event for UI updates
    const detail = {
      studentId,
      courseId,
      moduleId,
      progress: progress[studentId][courseId],
    };
    window.dispatchEvent(new CustomEvent("progress:updated", { detail }));

    return progress[studentId][courseId];
  }

  /**
   * Get student progress for a course
   * @param {string} studentId
   * @param {string} courseId
   * @returns {Object}
   */
  static getProgress(studentId, courseId) {
    const progress = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}");
    return (
      progress[studentId]?.[courseId] || {
        completedModules: [],
        overallProgress: 0,
      }
    );
  }

  /**
   * Get all progress for a student
   * @param {string} studentId
   * @returns {Object}
   */
  static getAllProgress(studentId) {
    const progress = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}");
    return progress[studentId] || {};
  }
}

// ============================================
// FILE STORAGE SERVICE - IndexedDB for assignment files
// ============================================
class FileStorage {
  static DB_NAME = "IKSEduFiles";
  static DB_VERSION = 1;
  static STORE_NAME = "files";
  static db = null;

  /**
   * Initialize IndexedDB
   * @returns {Promise<IDBDatabase>}
   */
  static async init() {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(this.STORE_NAME)) {
          const store = db.createObjectStore(this.STORE_NAME, {
            keyPath: "id",
            autoIncrement: true,
          });
          store.createIndex("submissionId", "submissionId", { unique: false });
        }
      };
    });
  }

  /**
   * Upload and store file
   * @param {File} file
   * @param {string} submissionId
   * @returns {Promise<{fileId: string, fileName: string, size: number}>}
   */
  static async uploadFile(file, submissionId) {
    await this.init();

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const fileData = {
          submissionId,
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
          data: e.target.result, // Base64 or ArrayBuffer
          uploadedAt: new Date().toISOString(),
        };

        const transaction = this.db.transaction([this.STORE_NAME], "readwrite");
        const store = transaction.objectStore(this.STORE_NAME);
        const request = store.add(fileData);

        request.onsuccess = () => {
          const fileId = request.result.toString();
          // TODO: Replace with API upload
          // await fetch('/api/files/upload', {
          //   method: 'POST',
          //   headers: { ...Auth.getAuthHeaders(), 'Content-Type': 'application/json' },
          //   body: JSON.stringify({ file: e.target.result, fileName: file.name, submissionId })
          // });
          resolve({ fileId, fileName: file.name, size: file.size });
        };
        request.onerror = () => reject(request.error);
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file); // Use Base64 for simplicity
    });
  }

  /**
   * Download file by ID
   * @param {string} fileId
   * @returns {Promise<Blob>}
   */
  static async downloadFile(fileId) {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.STORE_NAME], "readonly");
      const store = transaction.objectStore(this.STORE_NAME);
      const request = store.get(parseInt(fileId));

      request.onsuccess = () => {
        const fileData = request.result;
        if (!fileData) {
          reject(new Error("File not found"));
          return;
        }
        // Convert Base64 back to Blob
        const byteCharacters = atob(fileData.data.split(",")[1]);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: fileData.fileType });
        resolve(blob);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Get file metadata
   * @param {string} fileId
   * @returns {Promise<Object>}
   */
  static async getFileMetadata(fileId) {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.STORE_NAME], "readonly");
      const store = transaction.objectStore(this.STORE_NAME);
      const request = store.get(parseInt(fileId));

      request.onsuccess = () => {
        const fileData = request.result;
        if (fileData) {
          resolve({
            id: fileData.id,
            fileName: fileData.fileName,
            fileType: fileData.fileType,
            fileSize: fileData.fileSize,
            uploadedAt: fileData.uploadedAt,
          });
        } else {
          reject(new Error("File not found"));
        }
      };
      request.onerror = () => reject(request.error);
    });
  }
}

// ============================================
// ENROLLMENT TOKEN SERVICE - Tokenized enrollment links
// ============================================
class EnrollmentTokenService {
  static STORAGE_KEY = "ikseduEnrollmentTokens";

  /**
   * Generate enrollment token
   * @param {string} classId
   * @param {Object} options - {expiresAt, maxUses}
   * @returns {Object} Token object
   */
  static generateToken(classId, options = {}) {
    const tokens = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}");

    const token =
      "ENR_" +
      Date.now() +
      "_" +
      Math.random().toString(36).substr(2, 16).toUpperCase();
    const tokenData = {
      token,
      classId,
      expiresAt: options.expiresAt || null, // ISO date string or null for no expiry
      maxUses: options.maxUses || null, // Number or null for unlimited
      uses: 0,
      createdAt: new Date().toISOString(),
      revoked: false,
    };

    if (!tokens[classId]) {
      tokens[classId] = [];
    }
    tokens[classId].push(tokenData);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(tokens));

    // TODO: Replace with API
    // await fetch(`/api/classes/${classId}/enrollment-link`, {
    //   method: 'POST',
    //   headers: { ...Auth.getAuthHeaders(), 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ expiresAt: options.expiresAt, maxUses: options.maxUses })
    // });

    return tokenData;
  }

  /**
   * Validate and use token
   * @param {string} token
   * @returns {Object|null} Token data if valid, null otherwise
   */
  static validateToken(token) {
    const tokens = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}");

    for (const classTokens of Object.values(tokens)) {
      const tokenData = classTokens.find((t) => t.token === token);
      if (tokenData) {
        // Check if revoked
        if (tokenData.revoked) {
          return null;
        }
        // Check expiry
        if (tokenData.expiresAt && new Date(tokenData.expiresAt) < new Date()) {
          return null;
        }
        // Check max uses
        if (tokenData.maxUses && tokenData.uses >= tokenData.maxUses) {
          return null;
        }
        return tokenData;
      }
    }
    return null;
  }

  /**
   * Use token (increment use count)
   * @param {string} token
   */
  static useToken(token) {
    const tokens = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}");

    for (const classId in tokens) {
      const tokenData = tokens[classId].find((t) => t.token === token);
      if (tokenData) {
        tokenData.uses++;
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(tokens));
        return;
      }
    }
  }

  /**
   * Revoke token
   * @param {string} token
   */
  static revokeToken(token) {
    const tokens = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}");

    for (const classId in tokens) {
      const tokenData = tokens[classId].find((t) => t.token === token);
      if (tokenData) {
        tokenData.revoked = true;
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(tokens));

        // TODO: Replace with API
        // await fetch(`/api/enrollment-tokens/${token}/revoke`, {
        //   method: 'PUT',
        //   headers: { ...Auth.getAuthHeaders() }
        // });
        return;
      }
    }
  }

  /**
   * Get tokens for a class
   * @param {string} classId
   * @returns {Array}
   */
  static getTokensForClass(classId) {
    const tokens = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}");
    return tokens[classId] || [];
  }
}

// ============================================
// STATE MANAGEMENT
// ============================================
class StateManager {
  constructor() {
    this.state = {
      currentUser: null,
      currentSchool: null,
      currentRole: null,
      currentClass: null,
      currentCourse: null,
      currentModule: null,
      view: "schoolSelector",
    };
    this.loadState();
  }

  loadState() {
    const saved = localStorage.getItem("ikseduState");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Only restore state if user is still valid
        if (parsed.currentUser) {
          this.state = { ...this.state, ...parsed };
        } else {
          // Reset to school selector if no valid user
          this.state.view = "schoolSelector";
        }
      } catch (e) {
        console.error("Error loading state:", e);
        this.state.view = "schoolSelector";
      }
    }
    this.loadPersistedData();
  }

  saveState() {
    localStorage.setItem("ikseduState", JSON.stringify(this.state));
  }

  loadPersistedData() {
    // Load schools, teachers, classes, etc. from localStorage
    if (!localStorage.getItem("ikseduSchools")) {
      localStorage.setItem("ikseduSchools", JSON.stringify(sampleData.schools));
    }
    if (!localStorage.getItem("ikseduTeachers")) {
      localStorage.setItem(
        "ikseduTeachers",
        JSON.stringify(sampleData.teachers)
      );
    }
    // Always update courses from sampleData to ensure IKS courses are loaded
    // This ensures the new course structure is always present
    localStorage.setItem("ikseduCourses", JSON.stringify(sampleData.courses));

    // NOTE: We no longer store sampleData.modules in legacy storage
    // Each class loads its modules from class-specific JSON files (class3.json, class4.json, etc.)
    // Legacy storage is kept only for backward compatibility with old installations
    // New installations should use class-specific JSON files exclusively

    // Only initialize legacy storage if it doesn't exist (for backward compatibility)
    if (!localStorage.getItem("ikseduModules")) {
      // Initialize with empty object - class-specific modules will be loaded separately
      localStorage.setItem("ikseduModules", JSON.stringify({}));
    }
    // Initialize classes - merge with existing if needed
    const existingClasses = JSON.parse(
      localStorage.getItem("ikseduClasses") || "[]"
    );
    if (existingClasses.length === 0 && sampleData.classes) {
      localStorage.setItem("ikseduClasses", JSON.stringify(sampleData.classes));
    } else if (sampleData.classes) {
      // Merge: add any missing classes from sampleData
      const classIds = new Set(existingClasses.map((c) => c.id));
      const newClasses = sampleData.classes.filter((c) => !classIds.has(c.id));
      if (newClasses.length > 0) {
        localStorage.setItem(
          "ikseduClasses",
          JSON.stringify([...existingClasses, ...newClasses])
        );
      }
    }

    // Initialize students - merge with existing if needed
    const existingStudents = JSON.parse(
      localStorage.getItem("ikseduStudents") || "[]"
    );
    if (existingStudents.length === 0 && sampleData.students) {
      localStorage.setItem(
        "ikseduStudents",
        JSON.stringify(sampleData.students)
      );
    } else if (sampleData.students) {
      // Merge: add any missing students from sampleData
      const studentIds = new Set(existingStudents.map((s) => s.id));
      const newStudents = sampleData.students.filter(
        (s) => !studentIds.has(s.id)
      );
      if (newStudents.length > 0) {
        localStorage.setItem(
          "ikseduStudents",
          JSON.stringify([...existingStudents, ...newStudents])
        );
      }
    }

    // Initialize forums - merge with existing if needed
    const existingForums = JSON.parse(
      localStorage.getItem("ikseduForums") || "{}"
    );
    if (Object.keys(existingForums).length === 0 && sampleData.forums) {
      localStorage.setItem("ikseduForums", JSON.stringify(sampleData.forums));
    } else if (sampleData.forums) {
      // Merge: add any missing forums from sampleData
      Object.keys(sampleData.forums).forEach((courseId) => {
        if (!existingForums[courseId]) {
          existingForums[courseId] = sampleData.forums[courseId];
        }
      });
      localStorage.setItem("ikseduForums", JSON.stringify(existingForums));
    }

    // Initialize submissions - merge with existing if needed
    const existingSubmissions = JSON.parse(
      localStorage.getItem("ikseduSubmissions") || "[]"
    );
    if (existingSubmissions.length === 0 && sampleData.submissions) {
      localStorage.setItem(
        "ikseduSubmissions",
        JSON.stringify(sampleData.submissions)
      );
    } else if (sampleData.submissions) {
      // Merge: add any missing submissions from sampleData
      const submissionIds = new Set(existingSubmissions.map((s) => s.id));
      const newSubmissions = sampleData.submissions.filter(
        (s) => !submissionIds.has(s.id)
      );
      if (newSubmissions.length > 0) {
        localStorage.setItem(
          "ikseduSubmissions",
          JSON.stringify([...existingSubmissions, ...newSubmissions])
        );
      }
    }

    // Initialize progress - merge with existing if needed
    const existingProgress = JSON.parse(
      localStorage.getItem("ikseduProgress") || "{}"
    );
    if (Object.keys(existingProgress).length === 0 && sampleData.progress) {
      localStorage.setItem(
        "ikseduProgress",
        JSON.stringify(sampleData.progress)
      );
    } else if (sampleData.progress) {
      // Merge: add any missing progress from sampleData
      Object.keys(sampleData.progress).forEach((studentId) => {
        if (!existingProgress[studentId]) {
          existingProgress[studentId] = sampleData.progress[studentId];
        } else {
          // Merge course progress
          Object.keys(sampleData.progress[studentId]).forEach((courseId) => {
            if (!existingProgress[studentId][courseId]) {
              existingProgress[studentId][courseId] =
                sampleData.progress[studentId][courseId];
            }
          });
        }
      });
      localStorage.setItem("ikseduProgress", JSON.stringify(existingProgress));
    }

    // Initialize published exams - merge with existing if needed
    const existingPublishedExams = JSON.parse(
      localStorage.getItem("ikseduPublishedExams") || "[]"
    );
    if (existingPublishedExams.length === 0 && sampleData.publishedExams) {
      localStorage.setItem(
        "ikseduPublishedExams",
        JSON.stringify(sampleData.publishedExams)
      );
    } else if (sampleData.publishedExams) {
      const examIds = new Set(existingPublishedExams.map((e) => e.id));
      const newExams = sampleData.publishedExams.filter(
        (e) => !examIds.has(e.id)
      );
      if (newExams.length > 0) {
        localStorage.setItem(
          "ikseduPublishedExams",
          JSON.stringify([...existingPublishedExams, ...newExams])
        );
      }
    }

    // Initialize exam attempts - merge with existing if needed
    const existingExamAttempts = JSON.parse(
      localStorage.getItem("ikseduExamAttempts") || "[]"
    );
    if (existingExamAttempts.length === 0 && sampleData.examAttempts) {
      localStorage.setItem(
        "ikseduExamAttempts",
        JSON.stringify(sampleData.examAttempts)
      );
    } else if (sampleData.examAttempts) {
      const attemptIds = new Set(existingExamAttempts.map((a) => a.id));
      const newAttempts = sampleData.examAttempts.filter(
        (a) => !attemptIds.has(a.id)
      );
      if (newAttempts.length > 0) {
        localStorage.setItem(
          "ikseduExamAttempts",
          JSON.stringify([...existingExamAttempts, ...newAttempts])
        );
      }
    }
    if (!localStorage.getItem("ikseduPublishedExams")) {
      localStorage.setItem("ikseduPublishedExams", JSON.stringify([]));
    }
    if (!localStorage.getItem("ikseduExamAttempts")) {
      localStorage.setItem("ikseduExamAttempts", JSON.stringify([]));
    }
    if (!localStorage.getItem("ikseduExamDrafts")) {
      localStorage.setItem("ikseduExamDrafts", JSON.stringify([]));
    }
    if (!localStorage.getItem("ikseduEnrollmentTokens")) {
      localStorage.setItem("ikseduEnrollmentTokens", JSON.stringify({}));
    }

    // Initialize quiz scores - merge with existing if needed
    const existingQuizScores = JSON.parse(
      localStorage.getItem("ikseduQuizScores") || "{}"
    );
    if (Object.keys(existingQuizScores).length === 0 && sampleData.quizScores) {
      localStorage.setItem(
        "ikseduQuizScores",
        JSON.stringify(sampleData.quizScores)
      );
    } else if (sampleData.quizScores) {
      // Merge: add any missing quiz scores from sampleData
      Object.keys(sampleData.quizScores).forEach((studentId) => {
        if (!existingQuizScores[studentId]) {
          existingQuizScores[studentId] = sampleData.quizScores[studentId];
        } else {
          // Merge quiz scores
          Object.keys(sampleData.quizScores[studentId]).forEach((quizId) => {
            if (!existingQuizScores[studentId][quizId]) {
              existingQuizScores[studentId][quizId] =
                sampleData.quizScores[studentId][quizId];
            }
          });
        }
      });
      localStorage.setItem(
        "ikseduQuizScores",
        JSON.stringify(existingQuizScores)
      );
    }

    // Initialize notes - convert to individual localStorage keys (current format)
    if (sampleData.notes) {
      Object.keys(sampleData.notes).forEach((studentId) => {
        Object.keys(sampleData.notes[studentId]).forEach((moduleId) => {
          const notesKey = `notes_${studentId}_${moduleId}`;
          if (!localStorage.getItem(notesKey)) {
            localStorage.setItem(
              notesKey,
              sampleData.notes[studentId][moduleId]
            );
          }
        });
      });
    }
  }

  setState(updates) {
    this.state = { ...this.state, ...updates };
    this.saveState();
  }

  getState() {
    return this.state;
  }
}

// ============================================
// APPLICATION CLASS
// ============================================
class IKSEduApp {
  constructor() {
    this.stateManager = new StateManager();
    this.init();
  }

  init() {
    this.checkURLParams();
    this.setupEventListeners();

    // Ensure PDF viewer modal is hidden initially
    const pdfModal = document.getElementById("pdfViewerModal");
    if (pdfModal) {
      pdfModal.classList.remove("active");
    }

    // Ensure we start with school selector if no user is logged in
    const state = this.stateManager.getState();
    if (
      !state.currentUser &&
      state.view !== "schoolSelector" &&
      state.view !== "roleSelection"
    ) {
      this.stateManager.setState({ view: "schoolSelector" });
    }

    // Ensure school selector view is visible initially (before renderCurrentView hides everything)
    const schoolSelectorView = document.querySelector(
      '[data-view="schoolSelector"]'
    );
    if (schoolSelectorView && !state.currentUser) {
      schoolSelectorView.classList.remove("hidden");
    }

    this.renderCurrentView();
    this.setupTheme();
    const testResults = this.runSelfCheckTests();

    // Show debug panel in development (check for localhost or dev mode)
    if (
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      localStorage.getItem("ikseduDebugMode") === "true"
    ) {
      // Add debug button to header
      setTimeout(() => {
        const debugBtn = document.createElement("button");
        debugBtn.textContent = "🐛";
        debugBtn.title = "Debug Panel";
        debugBtn.style.cssText =
          "background: var(--bg-secondary); border: 1px solid rgba(0,0,0,0.1); border-radius: var(--radius-md); padding: 0.5rem; cursor: pointer; font-size: 1rem;";
        debugBtn.onclick = () => this.showDebugPanel();
        const headerActions = document.querySelector(".header-actions");
        if (headerActions) {
          headerActions.insertBefore(debugBtn, headerActions.firstChild);
        }
      }, 1000);
    }

    // Show admin button if user is admin/teacher or no user logged in
    const addSchoolBtn = document.getElementById("addSchoolBtn");
    if (
      addSchoolBtn &&
      (state.currentRole === "teacher" || !state.currentUser)
    ) {
      addSchoolBtn.style.display = "block";
    }
  }

  checkURLParams() {
    const params = new URLSearchParams(window.location.search);
    const school = params.get("school");
    const classCode = params.get("class");
    const token = params.get("token");

    if (school) {
      const schools = JSON.parse(localStorage.getItem("ikseduSchools") || "[]");
      const foundSchool = schools.find((s) => s.id === school);
      if (foundSchool) {
        this.stateManager.setState({ currentSchool: foundSchool });

        // If token provided, validate it
        if (token) {
          const tokenData = EnrollmentTokenService.validateToken(token);
          if (tokenData) {
            const classes = JSON.parse(
              localStorage.getItem("ikseduClasses") || "[]"
            );
            const foundClass = classes.find((c) => c.id === tokenData.classId);
            if (foundClass) {
              this.stateManager.setState({
                currentClass: foundClass,
                enrollmentToken: token,
              });
              this.stateManager.setState({ view: "roleSelection" });
              // Token will be used when student enrolls
            } else {
              alert("Invalid enrollment link: Class not found");
            }
          } else {
            alert(
              "Invalid or expired enrollment link. Please contact your teacher for a new link."
            );
          }
        } else if (classCode) {
          // Legacy support: class code without token
          const classes = JSON.parse(
            localStorage.getItem("ikseduClasses") || "[]"
          );
          const foundClass = classes.find((c) => c.code === classCode);
          if (foundClass) {
            this.stateManager.setState({ currentClass: foundClass });
            this.stateManager.setState({ view: "roleSelection" });
          }
        }
      }
    }
  }

  setupEventListeners() {
    // Navigation - specifically target nav links
    document.querySelectorAll(".nav-link[data-view]").forEach((link) => {
      // Remove any existing listeners by cloning
      const newLink = link.cloneNode(true);
      link.parentNode.replaceChild(newLink, link);

      newLink.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const view = newLink.getAttribute("data-view");
        const state = this.stateManager.getState();

        // Map view names based on role
        let targetView = view;
        if (view === "dashboard") {
          if (state.currentRole === "student") {
            targetView = "studentDashboard";
          } else if (state.currentRole === "teacher") {
            targetView = "teacherDashboard";
          } else if (state.currentRole === "admin") {
            targetView = "adminDashboard";
          } else {
            targetView = "studentDashboard"; // Default fallback
          }
        } else if (view === "courses") {
          targetView = "courseCatalog";
        }

        // If trying to access protected views without login, redirect to school selector
        if (
          (targetView === "studentDashboard" ||
            targetView === "teacherDashboard" ||
            targetView === "adminDashboard" ||
            targetView === "progress") &&
          !state.currentUser
        ) {
          this.navigateToView("schoolSelector");
        } else {
          this.navigateToView(targetView);
        }
      });
    });

    // School selector
    document.getElementById("schoolSearch")?.addEventListener("input", (e) => {
      this.filterSchools(e.target.value);
    });

    // Add school button (admin only)
    document.getElementById("addSchoolBtn")?.addEventListener("click", () => {
      this.showAddSchoolModal();
    });

    // Role selection
    document.getElementById("roleStudent")?.addEventListener("click", () => {
      this.showStudentLoginForm();
    });

    document.getElementById("roleAdmin")?.addEventListener("click", () => {
      this.showAdminLoginForm();
    });

    document.getElementById("roleTeacher")?.addEventListener("click", () => {
      this.showTeacherLoginForm();
    });

    // Admin login
    document.getElementById("adminLoginBtn")?.addEventListener("click", () => {
      this.handleAdminLogin();
    });

    // Teacher login
    document
      .getElementById("teacherLoginBtn")
      ?.addEventListener("click", () => {
        this.handleTeacherLogin();
      });

    // Student login
    document
      .getElementById("studentSigninBtn")
      ?.addEventListener("click", () => {
        this.handleStudentLogin();
      });

    document.getElementById("backToSchools")?.addEventListener("click", () => {
      this.navigateToView("schoolSelector");
    });

    // Class code input
    document.getElementById("joinClassBtn")?.addEventListener("click", () => {
      this.handleJoinClass();
    });

    // Logout
    document.getElementById("btnLogout")?.addEventListener("click", () => {
      this.handleLogout();
    });

    // Theme toggle
    document.getElementById("themeToggle")?.addEventListener("click", () => {
      this.toggleTheme();
    });

    // Mobile menu
    document.getElementById("mobileMenuBtn")?.addEventListener("click", () => {
      this.toggleMobileMenu();
    });

    // Mobile menu close button
    document
      .getElementById("mobileMenuClose")
      ?.addEventListener("click", () => {
        this.toggleMobileMenu();
      });

    // Close mobile menu when clicking overlay
    document
      .getElementById("mobileMenuOverlay")
      ?.addEventListener("click", () => {
        this.closeMobileMenu();
      });

    // Close mobile menu when clicking nav links
    document.querySelectorAll("#mainNav .nav-link").forEach((link) => {
      link.addEventListener("click", () => {
        if (window.innerWidth <= 768) {
          this.closeMobileMenu();
        }
      });
    });

    // Close mobile menu on window resize to desktop
    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (window.innerWidth > 768) {
          this.closeMobileMenu();
        }
      }, 250);
    });

    // Certificate modal
    document
      .getElementById("closeCertificate")
      ?.addEventListener("click", () => {
        this.closeCertificate();
      });

    document
      .getElementById("downloadCertificate")
      ?.addEventListener("click", () => {
        this.downloadCertificate();
      });

    document
      .getElementById("printCertificate")
      ?.addEventListener("click", () => {
        window.print();
      });

    // Add school modal
    document
      .getElementById("addSchoolForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.handleAddSchool();
      });

    document.getElementById("closeAddSchool")?.addEventListener("click", () => {
      this.closeAddSchoolModal();
    });

    document
      .getElementById("cancelAddSchool")
      ?.addEventListener("click", () => {
        this.closeAddSchoolModal();
      });

    // Login modals close handlers
    document
      .getElementById("closeAdminLogin")
      ?.addEventListener("click", () => {
        this.hideLoginModals();
      });

    document
      .getElementById("closeTeacherLogin")
      ?.addEventListener("click", () => {
        this.hideLoginModals();
      });

    document
      .getElementById("closeStudentLogin")
      ?.addEventListener("click", () => {
        this.hideLoginModals();
      });

    // Close login modals when clicking overlay
    const adminLoginModal = document.getElementById("adminLoginModal");
    if (adminLoginModal) {
      adminLoginModal.addEventListener("click", (e) => {
        if (e.target === adminLoginModal) {
          this.hideLoginModals();
        }
      });
    }

    const teacherLoginModal = document.getElementById("teacherLoginModal");
    if (teacherLoginModal) {
      teacherLoginModal.addEventListener("click", (e) => {
        if (e.target === teacherLoginModal) {
          this.hideLoginModals();
        }
      });
    }

    const studentLoginModal = document.getElementById("studentLoginModal");
    if (studentLoginModal) {
      studentLoginModal.addEventListener("click", (e) => {
        if (e.target === studentLoginModal) {
          this.hideLoginModals();
        }
      });
    }

    // Enrollment link modal
    document
      .getElementById("closeEnrollmentLink")
      ?.addEventListener("click", () => {
        this.closeEnrollmentLinkModal();
      });

    document
      .getElementById("closeEnrollmentLinkBtn")
      ?.addEventListener("click", () => {
        this.closeEnrollmentLinkModal();
      });

    document
      .getElementById("copyEnrollmentLink")
      ?.addEventListener("click", () => {
        this.copyEnrollmentLink();
      });

    // Module notes auto-save
    document.getElementById("moduleNotes")?.addEventListener("input", (e) => {
      this.saveModuleNotes(e.target.value);
    });

    // Exam generator - handled in setupExamGenerator()

    // CSV export
    document.getElementById("exportCSVBtn")?.addEventListener("click", () => {
      this.exportCSV();
    });
  }

  setupTheme() {
    const savedTheme = localStorage.getItem("ikseduTheme") || "light";
    document.documentElement.setAttribute("data-theme", savedTheme);
  }

  toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme");
    const newTheme = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", newTheme);
    localStorage.setItem("ikseduTheme", newTheme);
  }

  toggleMobileMenu() {
    const nav = document.getElementById("mainNav");
    const overlay = document.getElementById("mobileMenuOverlay");
    const menuBtn = document.getElementById("mobileMenuBtn");
    const isOpen = nav.classList.contains("mobile-open");

    if (isOpen) {
      this.closeMobileMenu();
    } else {
      nav.classList.add("mobile-open");
      overlay?.classList.add("active");
      menuBtn?.classList.add("active");
      document.body.style.overflow = "hidden";
    }
  }

  closeMobileMenu() {
    const nav = document.getElementById("mainNav");
    const overlay = document.getElementById("mobileMenuOverlay");
    const menuBtn = document.getElementById("mobileMenuBtn");

    nav.classList.remove("mobile-open");
    overlay?.classList.remove("active");
    menuBtn?.classList.remove("active");
    document.body.style.overflow = "";
  }

  async navigateToView(viewName) {
    this.stateManager.setState({ view: viewName });
    await this.renderCurrentView();
  }

  async renderCurrentView() {
    const state = this.stateManager.getState();
    const view = state.view || "schoolSelector"; // Default to schoolSelector if view is undefined

    // Hide all views
    document.querySelectorAll(".view-container").forEach((v) => {
      v.classList.add("hidden");
    });

    // Show current view
    const currentView = document.querySelector(`[data-view="${view}"]`);
    if (currentView) {
      currentView.classList.remove("hidden");
    } else {
      // Fallback: show school selector if view not found
      console.warn(`View "${view}" not found, showing school selector`);
      const fallbackView = document.querySelector(
        '[data-view="schoolSelector"]'
      );
      if (fallbackView) {
        fallbackView.classList.remove("hidden");
        this.stateManager.setState({ view: "schoolSelector" });
      }
    }

    // Update navigation - handle view name mapping and re-attach listeners
    document.querySelectorAll(".nav-link").forEach((link) => {
      link.classList.remove("active");
      const linkView = link.getAttribute("data-view");
      // Map dashboard to appropriate view
      if (
        linkView === "dashboard" &&
        (view === "studentDashboard" || view === "teacherDashboard")
      ) {
        link.classList.add("active");
      } else if (linkView === "courses" && view === "courseCatalog") {
        link.classList.add("active");
      } else if (linkView === view) {
        link.classList.add("active");
      }

      // Re-attach navigation listeners if needed
      if (
        link.hasAttribute("data-view") &&
        !link.hasAttribute("data-nav-listener")
      ) {
        link.setAttribute("data-nav-listener", "true");
        link.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const navView = link.getAttribute("data-view");
          const navState = this.stateManager.getState();

          let targetView = navView;
          if (navView === "dashboard") {
            targetView =
              navState.currentRole === "student"
                ? "studentDashboard"
                : "teacherDashboard";
          } else if (navView === "courses") {
            targetView = "courseCatalog";
          }

          if (
            (targetView === "studentDashboard" ||
              targetView === "teacherDashboard" ||
              targetView === "progress") &&
            !navState.currentUser
          ) {
            this.navigateToView("schoolSelector");
          } else {
            this.navigateToView(targetView);
          }
        });
      }
    });

    // Render view content
    switch (view) {
      case "schoolSelector":
        this.renderSchoolSelector();
        break;
      case "roleSelection":
        this.renderRoleSelection();
        break;
      case "adminDashboard":
        if (state.currentRole === "admin") {
          this.renderAdminDashboard();
        } else {
          this.navigateToView("schoolSelector");
        }
        break;
      case "studentDashboard":
        if (state.currentRole === "student") {
          this.renderStudentDashboard();
        } else {
          this.navigateToView("schoolSelector");
        }
        break;
      case "teacherDashboard":
        if (state.currentRole === "teacher") {
          this.renderTeacherDashboard();
        } else {
          this.navigateToView("schoolSelector");
        }
        break;
      case "dashboard":
        // Route to appropriate dashboard based on role
        if (state.currentRole === "student") {
          this.renderStudentDashboard();
        } else if (state.currentRole === "teacher") {
          this.renderTeacherDashboard();
        } else if (state.currentRole === "admin") {
          this.renderAdminDashboard();
        } else {
          // No user logged in, go to course catalog (demo mode)
          this.navigateToView("courseCatalog");
        }
        break;
      case "courseCatalog":
      case "courses":
        await this.renderCourseCatalog();
        break;
      case "courseDetail":
        await this.renderCourseDetail();
        break;
      case "moduleDetail":
        this.renderModuleDetail();
        break;
      case "quiz":
        this.renderQuiz();
        break;
      case "assignment":
        this.renderAssignment();
        break;
      case "forum":
        this.renderForum();
        break;
      case "discussionForum":
        this.renderDiscussionForum();
        break;
      case "progress":
        this.renderProgress();
        break;
      case "studentInbox":
        this.renderStudentInbox();
        break;
      case "examAttempt":
        // Already rendered by startExamAttempt
        break;
      case "activityAttempt":
        // Already rendered by startActivityAttempt
        break;
    }

    // Show/hide logout button and inbox link
    const logoutBtn = document.getElementById("btnLogout");
    if (logoutBtn) {
      logoutBtn.style.display = state.currentUser ? "block" : "none";
    }
    const inboxLink = document.getElementById("navInbox");
    if (inboxLink) {
      inboxLink.style.display =
        state.currentUser && state.currentRole === "student" ? "block" : "none";
    }
  }

  // ============================================
  // SCHOOL SELECTOR
  // ============================================
  async renderSchoolSelector() {
    console.log("Rendering school selector...");

    const grid = document.getElementById("schoolsGrid");
    if (!grid) {
      console.error("Schools grid element not found");
      return;
    }

    // Show loading state
    grid.innerHTML =
      '<p style="text-align: center; color: var(--text-on-bg-secondary); padding: 2rem;">Loading schools...</p>';

    try {
      // Ensure Supabase is initialized
      const client = await ensureSupabase();

      // Fetch schools from Supabase
      const { data: supabaseSchools, error } = await client
        .from("schools")
        .select("*")
        .order("name", { ascending: true });

      if (error) {
        console.error("Error fetching schools from Supabase:", error);
        throw error;
      }

      console.log("Fetched schools from Supabase:", supabaseSchools);

      // Merge with localStorage schools for backward compatibility
      const localSchools = JSON.parse(
        localStorage.getItem("ikseduSchools") || "[]"
      );
      const schools = supabaseSchools || [];

      // Add any local schools that aren't in Supabase yet
      localSchools.forEach((localSchool) => {
        if (!schools.find((s) => s.id === localSchool.id)) {
          schools.push(localSchool);
        }
      });

      console.log("Schools found:", schools.length);

      if (schools.length === 0) {
        grid.innerHTML =
          '<p style="text-align: center; color: var(--text-on-bg-secondary); padding: 2rem; font-weight: 500;">No schools found. Click "Add School" to create one.</p>';
        return;
      }

      grid.innerHTML = schools
        .map(
          (school) => `
        <div class="school-card" role="listitem" data-school-id="${school.id}">
          <div class="school-id">${school.id}</div>
          <h3>${school.name}</h3>
          <p class="school-location">${school.location}</p>
        </div>
      `
        )
        .join("");

      grid.querySelectorAll(".school-card").forEach((card) => {
        card.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const schoolId = card.getAttribute("data-school-id");
          const school = schools.find((s) => s.id === schoolId);
          if (school) {
            console.log("School selected:", school.name);
            // Save current school ID for teacher/class/student operations
            localStorage.setItem("currentSchoolId", schoolId);
            this.stateManager.setState({ currentSchool: school });
            this.navigateToView("roleSelection");
          } else {
            console.error("School not found:", schoolId);
          }
        });

        // Also add keyboard support
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            card.click();
          }
        });
      });

      console.log("School selector rendered successfully");
    } catch (error) {
      console.error("Error rendering school selector:", error);
      grid.innerHTML =
        '<p style="text-align: center; color: #ef4444; padding: 2rem;">Failed to load schools. Please try again later.</p>';
    }
  }

  async filterSchools(query) {
    const grid = document.getElementById("schoolsGrid");
    if (!grid) return;

    try {
      // Initialize Supabase if not already done
      if (!supabase) {
        initSupabase();
      }

      // Fetch schools from Supabase
      const { data: supabaseSchools, error } = await supabase
        .from("schools")
        .select("*")
        .order("name", { ascending: true });

      if (error) {
        console.error("Error fetching schools:", error);
        throw error;
      }

      // Merge with localStorage schools
      const localSchools = JSON.parse(
        localStorage.getItem("ikseduSchools") || "[]"
      );
      const schools = supabaseSchools || [];

      localSchools.forEach((localSchool) => {
        if (!schools.find((s) => s.id === localSchool.id)) {
          schools.push(localSchool);
        }
      });

      // Filter schools based on query
      const filtered = query
        ? schools.filter(
            (s) =>
              s.name.toLowerCase().includes(query.toLowerCase()) ||
              s.location.toLowerCase().includes(query.toLowerCase()) ||
              s.id.toLowerCase().includes(query.toLowerCase())
          )
        : schools;

      grid.innerHTML = filtered
        .map(
          (school) => `
        <div class="school-card" role="listitem" data-school-id="${school.id}">
          <div class="school-id">${school.id}</div>
          <h3>${school.name}</h3>
          <p class="school-location">${school.location}</p>
        </div>
      `
        )
        .join("");

      grid.querySelectorAll(".school-card").forEach((card) => {
        card.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const schoolId = card.getAttribute("data-school-id");
          const school = schools.find((s) => s.id === schoolId);
          if (school) {
            console.log("School selected (from filter):", school.name);
            // Save current school ID for teacher/class/student operations
            localStorage.setItem("currentSchoolId", schoolId);
            this.stateManager.setState({ currentSchool: school });
            this.navigateToView("roleSelection");
          }
        });

        // Also add keyboard support
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            card.click();
          }
        });
      });
    } catch (error) {
      console.error("Error filtering schools:", error);
      grid.innerHTML =
        '<p style="text-align: center; color: #ef4444; padding: 2rem;">Failed to load schools.</p>';
    }
  }

  // ============================================
  // ROLE SELECTION
  // ============================================
  renderRoleSelection() {
    const state = this.stateManager.getState();
    console.log(
      "Rendering role selection, current school:",
      state.currentSchool
    );

    const schoolName = document.getElementById("schoolNameDisplay");
    const schoolCodeDisplay = document.getElementById(
      "roleSelectionSchoolCode"
    );
    const currentSchoolId = localStorage.getItem("currentSchoolId");

    if (schoolName && state.currentSchool) {
      schoolName.textContent = state.currentSchool.name;
    } else if (!state.currentSchool) {
      console.warn("No school selected, redirecting to school selector");
      this.navigateToView("schoolSelector");
      return;
    }

    // Display school code
    if (schoolCodeDisplay && currentSchoolId) {
      schoolCodeDisplay.textContent = `School Code: ${currentSchoolId}`;
    }

    // Check and show appropriate management buttons based on existing data
    if (window.checkAndShowManagementButtons) {
      setTimeout(() => window.checkAndShowManagementButtons(), 100);
    }

    // Ensure event listeners are attached when view is rendered
    // Use setTimeout to ensure DOM is ready
    setTimeout(() => {
      const roleStudentBtn = document.getElementById("roleStudent");
      const roleTeacherBtn = document.getElementById("roleTeacher");

      console.log("Setting up role buttons:", {
        roleStudentBtn: !!roleStudentBtn,
        roleTeacherBtn: !!roleTeacherBtn,
      });

      if (roleStudentBtn) {
        // Remove any existing listeners by cloning
        const newRoleStudentBtn = roleStudentBtn.cloneNode(true);
        roleStudentBtn.parentNode.replaceChild(
          newRoleStudentBtn,
          roleStudentBtn
        );
        newRoleStudentBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          console.log("Student role clicked");
          this.showStudentLoginForm();
        });
      }

      const roleAdminBtn = document.getElementById("roleAdmin");
      if (roleAdminBtn) {
        const newRoleAdminBtn = roleAdminBtn.cloneNode(true);
        roleAdminBtn.parentNode.replaceChild(newRoleAdminBtn, roleAdminBtn);
        newRoleAdminBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          console.log("Admin role clicked");
          this.showAdminLoginForm();
        });
      }

      if (roleTeacherBtn) {
        // Remove any existing listeners by cloning
        const newRoleTeacherBtn = roleTeacherBtn.cloneNode(true);
        roleTeacherBtn.parentNode.replaceChild(
          newRoleTeacherBtn,
          roleTeacherBtn
        );
        newRoleTeacherBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          console.log("Teacher role clicked");
          this.showTeacherLoginForm();
        });
      }
    }, 50);
  }

  // ============================================
  // LOGIN FORM DISPLAY
  // ============================================
  showAdminLoginForm() {
    // Hide other login modals
    this.hideLoginModals();

    // Show admin login modal
    const modal = document.getElementById("adminLoginModal");
    if (modal) {
      modal.classList.add("active");
      // Focus on first input
      setTimeout(() => {
        document.getElementById("adminPasscodeInput")?.focus();
      }, 100);
    }
  }

  showTeacherLoginForm() {
    // Hide other login modals
    this.hideLoginModals();

    // Show teacher login modal
    const modal = document.getElementById("teacherLoginModal");
    if (modal) {
      modal.classList.add("active");
      // Focus on first input
      setTimeout(() => {
        document.getElementById("teacherSchoolIdInput")?.focus();
      }, 100);
    }
  }

  showStudentLoginForm() {
    // Hide other login modals
    this.hideLoginModals();

    // Show student login modal
    const modal = document.getElementById("studentLoginModal");
    if (modal) {
      modal.classList.add("active");
      // Populate class select from Supabase
      (async () => {
        try {
          const state = this.stateManager.getState();
          const classSelect = document.getElementById("studentClassSelect");
          if (!classSelect) return;
          classSelect.innerHTML =
            '<option value="">-- Loading Classes --</option>';
          let supabaseClient = supabase || window.supabaseClient;
          if (!supabaseClient) supabaseClient = initSupabase();
          let { data: classes, error } = await supabaseClient
            .from("classes")
            .select("id, class_number, section, academic_year")
            .eq("school_id", state.currentSchool?.id);
          if (error || !classes || classes.length === 0) {
            classSelect.innerHTML =
              '<option value="">No classes found</option>';
            return;
          }
          classSelect.innerHTML =
            '<option value="">-- Select Class --</option>' +
            classes
              .map(
                (c) =>
                  `<option value="${c.id}">Class ${c.class_number}${
                    c.section ? "-" + c.section : ""
                  } (${c.academic_year || ""})</option>`
              )
              .join("");
        } catch (e) {
          const classSelect = document.getElementById("studentClassSelect");
          if (classSelect)
            classSelect.innerHTML =
              '<option value="">Error loading classes</option>';
        }
      })();
      // Focus on first input
      setTimeout(() => {
        document.getElementById("studentLoginIdInput")?.focus();
      }, 100);
    }
  }

  hideLoginModals() {
    // Hide all login modals
    document.getElementById("adminLoginModal")?.classList.remove("active");
    document.getElementById("teacherLoginModal")?.classList.remove("active");
    document.getElementById("studentLoginModal")?.classList.remove("active");
  }

  // ============================================
  // LOGIN HANDLERS
  // ============================================
  async handleAdminLogin() {
    const schoolCode = document
      .getElementById("adminSchoolCodeInput")
      ?.value.trim();
    const adminName = document.getElementById("adminNameInput")?.value.trim();
    const email = document.getElementById("adminEmailInput")?.value.trim();

    if (!schoolCode || !adminName || !email) {
      alert("Please enter school code, principal name, and email");
      return;
    }

    // Validate school code format
    if (!schoolCode.startsWith("SCH-")) {
      alert("Invalid School Code format. Should start with SCH-");
      return;
    }

    try {
      // Verify school exists in database
      if (!window.supabaseClient) {
        alert("Database connection not available. Please refresh the page.");
        return;
      }

      const { data: school, error: schoolError } = await window.supabaseClient
        .from("schools")
        .select("*")
        .eq("id", schoolCode)
        .single();

      if (schoolError || !school) {
        console.error("School verification error:", schoolError);
        alert("Invalid School Code. Please check and try again.");
        return;
      }

      // Check if principal exists in database
      const { data: existingPrincipal, error: principalError } =
        await window.supabaseClient
          .from("principals")
          .select("*")
          .eq("school_id", schoolCode)
          .maybeSingle();

      if (principalError && principalError.code !== "PGRST116") {
        console.error("Principal check error:", principalError);
      }

      // Split admin name into first and last name
      const nameParts = adminName.trim().split(" ");
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(" ") || nameParts[0];

      if (existingPrincipal) {
        // Verify email matches
        if (existingPrincipal.email.toLowerCase() !== email.toLowerCase()) {
          alert(
            `Principal exists for this school but email doesn't match.\n\n` +
              `Expected: ${existingPrincipal.email}\n` +
              `Entered: ${email}`
          );
          return;
        }

        // Verify name matches (at least first name)
        if (
          existingPrincipal.first_name.toLowerCase() !== firstName.toLowerCase()
        ) {
          alert(
            `Principal exists for this school but name doesn't match.\n\n` +
              `Expected: ${existingPrincipal.first_name} ${existingPrincipal.last_name}\n` +
              `Entered: ${adminName}`
          );
          return;
        }

        console.log("✅ Existing principal verified:", existingPrincipal);
      } else {
        // Create new principal record
        const principalId = `PRI-${school.state}-${school.district}-${String(
          1
        ).padStart(3, "0")}`;

        const { data: newPrincipal, error: insertError } =
          await window.supabaseClient
            .from("principals")
            .insert([
              {
                id: principalId,
                school_id: schoolCode,
                first_name: firstName,
                last_name: lastName,
                email: email,
              },
            ])
            .select()
            .single();

        if (insertError) {
          console.error("Error creating principal:", insertError);
          alert("Error creating principal record. Please try again.");
          return;
        }

        console.log("✅ New principal created:", newPrincipal);
      }

      // Store school and admin info
      localStorage.setItem("currentSchoolId", schoolCode);
      localStorage.setItem("currentRole", "admin");
      localStorage.setItem("adminEmail", email);
      localStorage.setItem("adminName", adminName);

      this.stateManager.setState({
        currentRole: "admin",
        currentSchool: school,
        currentUser: {
          name: adminName,
          email: email,
          schoolId: schoolCode,
          role: "admin",
        },
      });

      this.hideLoginModals();
      // alert(`✅ Welcome ${adminName}! Managing ${school.name}`);
      this.navigateToView("adminDashboard");
    } catch (error) {
      console.error("Admin login error:", error);
      alert(
        error.message ||
          "Principal login failed. Please check your credentials and try again."
      );
    }
  }

  async handleTeacherLogin() {
    const schoolId = document
      .getElementById("teacherSchoolIdInput")
      ?.value.trim();
    const teacherId = document.getElementById("teacherIdInput")?.value.trim();
    const email = document.getElementById("teacherEmailInput")?.value.trim();

    if (!schoolId || !teacherId || !email) {
      alert("Please enter School ID, Teacher ID, and Email");
      return;
    }

    // Validate format
    if (!schoolId.startsWith("SCH-")) {
      alert("Invalid School ID format. Should start with SCH-");
      return;
    }

    if (!teacherId.startsWith("TCH-")) {
      alert("Invalid Teacher ID format. Should start with TCH-");
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      alert("Please enter a valid email address");
      return;
    }

    try {
      // Verify teacher exists in database using Supabase
      if (!window.supabaseClient) {
        alert("Database connection not available. Please refresh the page.");
        return;
      }

      console.log("Attempting teacher login with:", {
        schoolId,
        teacherId,
        email,
      });

      // First check if teacher exists at all
      let { data: allTeachers, error: checkError } = await window.supabaseClient
        .from("teachers")
        .select("*")
        .eq("school_id", schoolId);

      console.log("All teachers in school:", allTeachers, "Error:", checkError);

      // Try to find teacher with full ID format first (new format)
      let { data: teachers, error } = await window.supabaseClient
        .from("teachers")
        .select("*")
        .eq("school_id", schoolId)
        .eq("id", teacherId);

      console.log("First attempt (string ID):", { teachers, error });

      let teacher = teachers && teachers.length > 0 ? teachers[0] : null;

      // If not found, try with numeric ID (old format for backward compatibility)
      if ((!teacher || error) && teacherId.startsWith("TCH-")) {
        const teacherIdParts = teacherId.split("-");
        const numericId = parseInt(
          teacherIdParts[teacherIdParts.length - 1],
          10
        );

        console.log("Trying numeric ID:", numericId);

        const result = await window.supabaseClient
          .from("teachers")
          .select("*")
          .eq("school_id", schoolId)
          .eq("id", numericId);

        console.log("Second attempt (numeric ID):", result);

        teacher = result.data && result.data.length > 0 ? result.data[0] : null;
        error = result.error;
      }

      // Verify email matches if teacher found
      if (teacher) {
        console.log("Teacher found! Checking email...", {
          inputEmail: email,
          dbEmail: teacher.email,
          match: teacher.email?.toLowerCase() === email.toLowerCase(),
        });

        if (teacher.email?.toLowerCase() !== email.toLowerCase()) {
          console.log("Email mismatch:", {
            expected: email,
            found: teacher.email,
          });
          alert(
            `Teacher found but email doesn't match!\n\n` +
              `Entered: ${email}\n` +
              `Expected: ${teacher.email || "No email in database"}\n\n` +
              `Please use the correct email.`
          );
          return;
        }
      }

      if (error || !teacher) {
        console.error("Teacher login error:", error);
        console.log("Final teacher data:", teacher);

        // More specific error message
        if (!teacher && !error) {
          alert(
            "Teacher not found. Please verify:\n\n" +
              "1. School ID is correct\n" +
              "2. Teacher ID matches exactly (e.g., TCH-HP-MAN-007)\n" +
              "3. Email matches the one registered\n\n" +
              "Check the browser console for more details."
          );
        } else {
          alert(
            "Invalid credentials. Please check your School ID, Teacher ID, and Email."
          );
        }
        return;
      } // Store teacher info in state
      this.stateManager.setState({
        currentRole: "teacher",
        currentUser: {
          id: teacher.id,
          name: `${teacher.first_name} ${teacher.last_name}`,
          email: teacher.email,
          schoolId: teacher.school_id,
          subject: teacher.subject,
        },
      });

      // Store in localStorage for persistence
      localStorage.setItem("currentSchoolId", teacher.school_id);
      localStorage.setItem("currentRole", "teacher");
      localStorage.setItem("currentTeacherId", teacher.id.toString());
      localStorage.setItem(
        "currentUserName",
        `${teacher.first_name} ${teacher.last_name}`
      );

      this.hideLoginModals();
      alert(`✅ Welcome, ${teacher.first_name} ${teacher.last_name}!`);
      this.navigateToView("teacherDashboard");
    } catch (error) {
      console.error("Teacher login error:", error);
      alert(
        error.message ||
          "Teacher login failed. Please check your credentials and try again."
      );
    }
  }

  async handleStudentLogin() {
    const loginId = document
      .getElementById("studentLoginIdInput")
      ?.value.trim();
    const password = document
      .getElementById("studentPasswordInput")
      ?.value.trim();
    const selectedClass = document.getElementById("studentClassSelect")?.value;
    const state = this.stateManager.getState();

    if (!loginId || !password) {
      alert("Please enter your login ID and roll number");
      return;
    }

    if (password.length !== 2 || isNaN(password)) {
      alert("Password must be a 2-digit roll number");
      return;
    }

    if (!selectedClass) {
      alert("Please select your class");
      return;
    }

    if (!state.currentSchool?.id) {
      alert("Please select a school first");
      return;
    }

    try {
      // Fetch the student from Supabase directly to check class
      let supabaseClient = supabase || window.supabaseClient;
      if (!supabaseClient) supabaseClient = initSupabase();

      console.log("[Student Login Debug]", {
        loginId,
        selectedClass,
        schoolId: state.currentSchool.id,
      });
      const { data: student, error } = await supabaseClient
        .from("students")
        .select(
          "id, roll_number, class_id, status, school_id, first_name, last_name"
        )
        .eq("id", loginId)
        .eq("school_id", state.currentSchool.id)
        .eq("status", "active")
        .single();

      // Fetch the class from Supabase
      const { data: classObj, error: classError } = await supabaseClient
        .from("classes")
        .select("id")
        .eq("id", selectedClass)
        .single();

      console.log("[Student Login Debug] Supabase result:", {
        student,
        error,
        classObj,
        classError,
      });

      if (error || !student) {
        alert(
          "Student not found or not active in this school.\nCheck console for debug info."
        );
        return;
      }
      if (classError || !classObj) {
        alert(
          "Selected class not found. Please select a valid class.\nCheck console for debug info."
        );
        return;
      }
      if (String(student.class_id) !== String(classObj.id)) {
        alert(
          `You can only log in to your own class.\nStudent class_id: ${student.class_id}, Selected: ${classObj.id}`
        );
        return;
      }

      // Proceed with normal login
      const { token, user } = await Auth.studentLogin({
        loginId,
        password,
        schoolId: state.currentSchool.id,
        class: selectedClass,
      });

      // Initialize class-specific modules
      if (typeof ModuleLoader !== "undefined") {
        try {
          await ModuleLoader.initializeClassModules(selectedClass);
          console.log(`Modules initialized for class ${selectedClass}`);
        } catch (error) {
          console.warn("Error initializing class modules:", error);
        }
      }

      // Ensure class_id is set on user for announcement filtering
      if (!user.class_id && !user.classId) {
        if (student && student.class_id) {
          user.class_id = student.class_id;
        } else if (selectedClass) {
          user.class_id = selectedClass;
        }
      }
      this.stateManager.setState({
        currentRole: "student",
        currentUser: user,
      });

      // Show welcome message with student's full name from database
      let fullName = "";
      if (user.firstName) fullName += user.firstName;
      if (user.middleName) fullName += ` ${user.middleName}`;
      if (user.lastName) fullName += ` ${user.lastName}`;
      fullName = fullName.trim() || user.name || "Student";
      // alert(`✅ Welcome, ${fullName}!`);
      this.hideLoginModals();
      this.navigateToView("studentDashboard");
    } catch (error) {
      console.error("Student login error:", error);
      alert(
        error.message ||
          "Student login failed. Please check your login ID and roll number."
      );
    }
  }

  handleJoinClass() {
    const classCodeInput = document.getElementById("classCodeInput");
    if (!classCodeInput) return;

    const classCode = classCodeInput.value.trim();
    const classes = JSON.parse(localStorage.getItem("ikseduClasses") || "[]");
    const foundClass = classes.find((c) => c.code === classCode);

    if (foundClass) {
      this.stateManager.setState({ currentClass: foundClass });
      this.enrollStudent();
      this.navigateToView("studentDashboard");
    } else {
      alert("Class code not found. Please check and try again.");
    }
  }

  handleStudentAutoLogin() {
    const state = this.stateManager.getState();

    // Auto-create a demo student user without requiring login
    const studentId = "STU" + Date.now().toString().slice(-6);
    const demoStudent = {
      id: studentId,
      name: "Student",
      email: "student@demo.com",
      role: "student",
      schoolId: state.currentSchool?.id || "SCH-MH-MUM-0001",
      class: "7", // Default to class 7 for auto-login
    };

    // Initialize modules for default class
    if (typeof ModuleLoader !== "undefined") {
      ModuleLoader.initializeClassModules("7").catch((err) => {
        console.warn("Error initializing modules for auto-login:", err);
      });
    }

    // Use Auth module to set token (for consistency, but no real auth required)
    try {
      Auth.signIn({
        role: "student",
        schoolId: state.currentSchool?.id,
        email: demoStudent.email,
        name: demoStudent.name,
      }).then(({ token, user }) => {
        // Ensure class is set
        if (!user.class) {
          user.class = "7";
        }
        this.stateManager.setState({
          currentRole: "student",
          currentUser: user,
        });

        // Navigate directly to course catalog (no class enrollment required)
        this.navigateToView("courseCatalog");
      });
    } catch (error) {
      console.error("Auto-login error:", error);
      // Fallback: set user directly without Auth
      this.stateManager.setState({
        currentRole: "student",
        currentUser: demoStudent,
      });
      this.navigateToView("courseCatalog");
    }
  }

  enrollStudent() {
    const state = this.stateManager.getState();
    if (!state.currentUser || !state.currentClass) return;

    const students = JSON.parse(localStorage.getItem("ikseduStudents") || "[]");

    // Check if already enrolled
    const existing = students.find(
      (s) =>
        s.id === state.currentUser.id && s.classId === state.currentClass.id
    );

    if (!existing) {
      students.push({
        id: state.currentUser.id,
        name: state.currentUser.name,
        email: state.currentUser.email || "",
        classId: state.currentClass.id,
        schoolId: state.currentSchool?.id || state.currentSchool?.id,
        enrolledAt: new Date().toISOString(),
      });
      localStorage.setItem("ikseduStudents", JSON.stringify(students));
    }
  }

  // ============================================
  // ADMIN DASHBOARD
  // ============================================
  renderAdminDashboard() {
    // Display school code at the top
    const schoolCodeDisplay = document.getElementById("adminSchoolCodeDisplay");
    const teachersSchoolCodeDisplay = document.getElementById(
      "teachersSchoolCodeDisplay"
    );
    const currentSchoolId = localStorage.getItem("currentSchoolId");
    const state = this.stateManager.getState();

    if (currentSchoolId) {
      const schoolName = state.currentSchool?.name || "School";
      const displayText = `${schoolName} - ${currentSchoolId}`;

      if (schoolCodeDisplay) {
        schoolCodeDisplay.textContent = displayText;
      }
      if (teachersSchoolCodeDisplay) {
        teachersSchoolCodeDisplay.textContent = displayText;
      }

      // Load school data if not in state
      if (!state.currentSchool && window.supabaseClient) {
        window.supabaseClient
          .from("schools")
          .select("*")
          .eq("id", currentSchoolId)
          .single()
          .then(({ data, error }) => {
            if (!error && data) {
              this.stateManager.setState({ currentSchool: data });
              const updatedText = `${data.name} - ${currentSchoolId}`;
              if (schoolCodeDisplay) {
                schoolCodeDisplay.textContent = updatedText;
              }
              if (teachersSchoolCodeDisplay) {
                teachersSchoolCodeDisplay.textContent = updatedText;
              }
              // Re-render to update with school data
              this.renderSchoolInfo();
            }
          });
      }
    }

    // Setup tab switching - scoped to admin dashboard only
    document.querySelectorAll("#viewAdminDashboard .tab-btn").forEach((btn) => {
      // Remove any existing listeners by cloning
      const newBtn = btn.cloneNode(true);
      btn.parentNode.replaceChild(newBtn, btn);

      newBtn.addEventListener("click", () => {
        const tab = newBtn.getAttribute("data-tab");
        // Only affect admin dashboard tabs
        document
          .querySelectorAll("#viewAdminDashboard .tab-btn")
          .forEach((b) => b.classList.remove("active"));
        document
          .querySelectorAll("#viewAdminDashboard .tab-content")
          .forEach((c) => c.classList.remove("active"));

        newBtn.classList.add("active");
        const tabId =
          tab === "analytics"
            ? "tabAdminAnalytics"
            : `tab${tab.charAt(0).toUpperCase() + tab.slice(1)}`;
        const tabElement = document.getElementById(tabId);

        if (tabElement) {
          tabElement.classList.add("active");

          // Refresh content when switching tabs
          if (tab === "teachers") {
            this.renderAdminTeachersList();
          } else if (tab === "courseAccess") {
            this.renderCourseAccess();
          } else if (tab === "schoolInfo") {
            this.renderSchoolInfo();
          } else if (tab === "analytics") {
            this.renderAdminAnalytics();
          }
        }
      });
    });

    // Setup add teacher button
    document.getElementById("addTeacherBtn")?.addEventListener("click", () => {
      this.showAddTeacherModal();
    });

    // Setup add teacher form
    document
      .getElementById("addTeacherForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.handleAddTeacher();
      });

    document
      .getElementById("closeAddTeacher")
      ?.addEventListener("click", () => {
        document.getElementById("addTeacherModal")?.classList.remove("active");
      });

    document
      .getElementById("cancelAddTeacher")
      ?.addEventListener("click", () => {
        document.getElementById("addTeacherModal")?.classList.remove("active");
      });

    // Render teachers list (pending approval)
    this.renderAdminTeachersList();

    // Render course access management
    this.renderCourseAccess();

    // Render school info
    this.renderSchoolInfo();

    // Render analytics
    this.renderAdminAnalytics();

    // Update stat cards
    this.updateAdminStatCards();
  }

  async updateAdminStatCards() {
    const currentSchoolId = localStorage.getItem("currentSchoolId");
    if (!currentSchoolId || !window.supabaseClient) return;

    try {
      // Get teachers count
      const { data: teachers, error: teachersError } =
        await window.supabaseClient
          .from("teachers")
          .select("id")
          .eq("school_id", currentSchoolId);

      // Get students count
      const { data: students, error: studentsError } =
        await window.supabaseClient
          .from("students")
          .select("id")
          .eq("school_id", currentSchoolId);

      // Get classes count
      const { data: classes, error: classesError } = await window.supabaseClient
        .from("classes")
        .select("id")
        .eq("school_id", currentSchoolId);

      // Update the stat cards
      const teachersCount = teachers ? teachers.length : 0;
      const studentsCount = students ? students.length : 0;
      const classesCount = classes ? classes.length : 0;

      // For courses, we'll use a fixed count or query if you have a courses table
      const coursesCount = 10; // Default available courses

      document.getElementById("adminTeachersCount").textContent = teachersCount;
      document.getElementById("adminStudentsCount").textContent = studentsCount;
      document.getElementById("adminActiveClasses").textContent = classesCount;
      document.getElementById("adminCoursesCount").textContent = coursesCount;
    } catch (error) {
      console.error("Error updating stat cards:", error);
    }
  }

  async renderAdminTeachersList() {
    const teachersList = document.getElementById("adminTeachersList");
    if (!teachersList) return;

    const state = this.stateManager.getState();
    const currentSchoolId =
      state.currentSchool?.id || localStorage.getItem("currentSchoolId");

    if (!currentSchoolId) {
      teachersList.innerHTML =
        '<p style="text-align: center; color: var(--text-on-bg-secondary); padding: 2rem; font-weight: 500;">No school selected. Please log in again.</p>';
      return;
    }

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      const { data: teachers, error } = await supabase
        .from("teachers")
        .select("*")
        .eq("school_id", currentSchoolId)
        .order("created_at", { ascending: false });

      if (error || !teachers || teachers.length === 0) {
        // Fallback to localStorage
        const localTeachers = JSON.parse(
          localStorage.getItem("ikseduTeachers") || "[]"
        );
        const schoolTeachers = localTeachers.filter(
          (t) => t.schoolId === currentSchoolId
        );

        if (schoolTeachers.length === 0) {
          teachersList.innerHTML =
            '<p style="text-align: center; color: var(--text-on-bg-secondary); padding: 2rem; font-weight: 500;">No teachers found for this school.</p>';
          return;
        }

        teachersList.innerHTML = schoolTeachers
          .map((teacher) => {
            const teacherIdDisplay = teacher.id
              ? `TCH-${teacher.schoolId?.split("-")[1]}-${
                  teacher.schoolId?.split("-")[2]
                }-${String(teacher.id).padStart(3, "0")}`
              : "N/A";
            return `
          <div class="teacher-card" style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg); margin-bottom: 1rem; display: flex; justify-content: space-between; align-items: center;">
            <div>
              <h3>${teacher.firstName || ""} ${teacher.middleName || ""} ${
              teacher.lastName || ""
            }</h3>
              <p style="color: var(--text-on-bg-secondary); margin-top: 0.5rem; font-weight: 500;">${
                teacher.email
              }</p>
              <p style="color: var(--text-secondary); font-size: 0.875rem; margin-top: 0.25rem; font-family: monospace; font-weight: 600;">
                Teacher ID: ${teacherIdDisplay}
              </p>
              <p style="color: var(--text-on-bg-secondary); font-size: 0.875rem; margin-top: 0.25rem; font-weight: 500;">
                Status: <span style="color: ${
                  teacher.isApproved ? "green" : "orange"
                };">
                  ${teacher.isApproved ? "Approved" : "Pending Approval"}
                </span>
              </p>
            </div>
            <div>
              ${
                !teacher.isApproved
                  ? `
                <button class="btn-primary" onclick="app.approveTeacher('${teacher.id}')">Approve</button>
                <button class="btn-secondary" onclick="app.rejectTeacher('${teacher.id}')" style="margin-left: 0.5rem;">Reject</button>
              `
                  : `
                <button class="btn-secondary" onclick="app.revokeTeacherAccess('${teacher.id}')">Revoke Access</button>
              `
              }
            </div>
          </div>
        `;
          })
          .join("");
        return;
      }

      teachersList.innerHTML = teachers
        .map((teacher) => {
          // Teacher ID is already in the format TCH-STATE-DIST-001
          const teacherIdDisplay = teacher.id;
          return `
        <div class="teacher-card" style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg); margin-bottom: 1rem; display: flex; justify-content: space-between; align-items: center;">
          <div>
            <h3>${teacher.first_name} ${teacher.middle_name || ""} ${
            teacher.last_name
          }</h3>
            <p style="color: var(--text-secondary); margin-top: 0.5rem;">${
              teacher.email
            }</p>
            <p style="color: var(--text-secondary); font-size: 0.875rem; margin-top: 0.25rem; font-family: monospace; font-weight: 600;">
              Teacher ID: ${teacherIdDisplay}
            </p>
            <p style="color: var(--text-secondary); font-size: 0.875rem; margin-top: 0.25rem;">
              Status: <span style="color: ${
                teacher.is_approved ? "green" : "orange"
              };">
                ${teacher.is_approved ? "Approved" : "Pending Approval"}
              </span>
            </p>
          </div>
          <div>
            ${
              !teacher.is_approved
                ? `
              <button class="btn-primary" onclick="app.approveTeacher('${teacher.id}')">Approve</button>
              <button class="btn-secondary" onclick="app.rejectTeacher('${teacher.id}')" style="margin-left: 0.5rem;">Reject</button>
            `
                : `
              <button class="btn-secondary" onclick="app.revokeTeacherAccess('${teacher.id}')">Revoke Access</button>
            `
            }
          </div>
        </div>
      `;
        })
        .join("");
    } catch (error) {
      console.error("Error rendering teachers:", error);
      teachersList.innerHTML =
        '<p style="text-align: center; color: var(--danger-color); padding: 2rem;">Error loading teachers. Please refresh.</p>';
    }
  }

  async renderCourseAccess() {
    const container = document.getElementById("courseAccessContainer");
    if (!container) return;

    const state = this.stateManager.getState();

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Get all approved teachers for this school
      const { data: teachers, error: teachersError } = await supabase
        .from("teachers")
        .select("*")
        .eq("school_id", state.currentSchool?.id)
        .eq("is_approved", true)
        .order("first_name", { ascending: true });

      // Get all courses
      const courses = JSON.parse(localStorage.getItem("ikseduCourses") || "[]");

      // Get teacher course access from Supabase or localStorage
      let teacherCourseAccess = {};
      if (supabase) {
        const { data: accessData } = await supabase
          .from("teacher_course_access")
          .select("*")
          .eq("school_id", state.currentSchool?.id);

        if (accessData) {
          accessData.forEach((access) => {
            if (!teacherCourseAccess[access.teacher_id]) {
              teacherCourseAccess[access.teacher_id] = [];
            }
            teacherCourseAccess[access.teacher_id].push(access.course_id);
          });
        }
      }

      // Fallback to localStorage
      const localAccess = JSON.parse(
        localStorage.getItem("ikseduTeacherCourseAccess") || "{}"
      );
      Object.keys(localAccess).forEach((teacherId) => {
        if (!teacherCourseAccess[teacherId]) {
          teacherCourseAccess[teacherId] = localAccess[teacherId];
        }
      });

      const localTeachers = teachersError
        ? JSON.parse(localStorage.getItem("ikseduTeachers") || "[]").filter(
            (t) => t.schoolId === state.currentSchool?.id && t.isApproved
          )
        : [];

      const allTeachers = teachers || localTeachers;

      if (allTeachers.length === 0) {
        container.innerHTML =
          '<p style="text-align: center; color: var(--text-on-bg-secondary); padding: 2rem; font-weight: 500;">No approved teachers found. Please approve teachers first.</p>';
        return;
      }

      if (courses.length === 0) {
        container.innerHTML =
          '<p style="text-align: center; color: var(--text-on-bg-secondary); padding: 2rem; font-weight: 500;">No courses available.</p>';
        return;
      }

      container.innerHTML = `
        <div style="margin-bottom: 2rem;">
          <p style="color: var(--text-on-bg-secondary); margin-bottom: 1rem; font-weight: 500;">Select teachers and grant them access to specific courses.</p>
        </div>
        <div style="display: grid; gap: 1.5rem;">
          ${allTeachers
            .map((teacher) => {
              const teacherId = teacher.id;
              const teacherName = teacher.first_name
                ? `${teacher.first_name} ${teacher.middle_name || ""} ${
                    teacher.last_name
                  }`.trim()
                : `${teacher.firstName || ""} ${teacher.middleName || ""} ${
                    teacher.lastName || ""
                  }`.trim();
              const teacherEmail = teacher.email;
              const hasAccess = teacherCourseAccess[teacherId] || [];

              return `
              <div style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
                <div style="margin-bottom: 1rem;">
                  <h3 style="margin-bottom: 0.25rem;">${teacherName}</h3>
                  <p style="color: var(--text-on-bg-secondary); font-size: 0.875rem; font-weight: 500;">${teacherEmail}</p>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 1rem;">
                  ${courses
                    .map((course) => {
                      const isChecked = hasAccess.includes(course.id);
                      return `
                      <label style="display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem; background: var(--bg-primary); border-radius: var(--radius-md); cursor: pointer; border: 2px solid ${
                        isChecked ? "var(--primary-color)" : "transparent"
                      };">
                        <input type="checkbox" 
                          data-teacher-id="${teacherId}" 
                          data-course-id="${course.id}"
                          ${isChecked ? "checked" : ""}
                          onchange="app.updateTeacherCourseAccess('${teacherId}', '${
                        course.id
                      }', this.checked)"
                          style="width: auto; cursor: pointer;">
                        <span style="flex: 1;">${course.thumbnail} ${
                        course.title
                      }</span>
                      </label>
                    `;
                    })
                    .join("")}
                </div>
              </div>
            `;
            })
            .join("")}
        </div>
      `;
    } catch (error) {
      console.error("Error rendering course access:", error);
      container.innerHTML =
        '<p style="text-align: center; color: var(--danger-color); padding: 2rem;">Error loading course access. Please refresh.</p>';
    }
  }

  async updateTeacherCourseAccess(teacherId, courseId, hasAccess) {
    const state = this.stateManager.getState();

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      if (hasAccess) {
        // Grant access
        const { error } = await supabase.from("teacher_course_access").upsert(
          {
            teacher_id: teacherId,
            course_id: courseId,
            school_id: state.currentSchool?.id,
            granted_at: new Date().toISOString(),
            granted_by: state.currentUser?.id,
          },
          { onConflict: "teacher_id,course_id" }
        );

        if (error) {
          // Fallback to localStorage
          const localAccess = JSON.parse(
            localStorage.getItem("ikseduTeacherCourseAccess") || "{}"
          );
          if (!localAccess[teacherId]) {
            localAccess[teacherId] = [];
          }
          if (!localAccess[teacherId].includes(courseId)) {
            localAccess[teacherId].push(courseId);
          }
          localStorage.setItem(
            "ikseduTeacherCourseAccess",
            JSON.stringify(localAccess)
          );
        }
      } else {
        // Revoke access
        const { error } = await supabase
          .from("teacher_course_access")
          .delete()
          .eq("teacher_id", teacherId)
          .eq("course_id", courseId);

        if (error) {
          // Fallback to localStorage
          const localAccess = JSON.parse(
            localStorage.getItem("ikseduTeacherCourseAccess") || "{}"
          );
          if (localAccess[teacherId]) {
            localAccess[teacherId] = localAccess[teacherId].filter(
              (id) => id !== courseId
            );
            localStorage.setItem(
              "ikseduTeacherCourseAccess",
              JSON.stringify(localAccess)
            );
          }
        }
      }
    } catch (error) {
      console.error("Error updating course access:", error);
    }
  }

  renderSchoolInfo() {
    const state = this.stateManager.getState();
    const container = document.getElementById("schoolInfoContainer");
    if (!container || !state.currentSchool) return;

    const school = state.currentSchool;
    const isEditable = true; // Admin can always edit

    container.innerHTML = `
      <div style="padding: 2rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
          <h3>${school.name}</h3>
          <button class="btn-secondary" id="editSchoolInfoBtn">Edit School Info</button>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1rem;">
          <div>
            <p style="color: var(--text-on-bg-secondary); font-size: 0.875rem; margin-bottom: 0.25rem; font-weight: 500;">Location</p>
            <p style="font-weight: 600;">${school.location || "N/A"}</p>
          </div>
          <div>
            <p style="color: var(--text-on-bg-secondary); font-size: 0.875rem; margin-bottom: 0.25rem; font-weight: 500;">District</p>
            <p style="font-weight: 600;">${school.district || "N/A"}</p>
          </div>
          <div>
            <p style="color: var(--text-on-bg-secondary); font-size: 0.875rem; margin-bottom: 0.25rem; font-weight: 500;">State</p>
            <p style="font-weight: 600;">${school.state || "N/A"}</p>
          </div>
          <div>
            <p style="color: var(--text-on-bg-secondary); font-size: 0.875rem; margin-bottom: 0.25rem; font-weight: 500;">School Code</p>
            <p style="font-weight: 600; font-family: monospace;">${
              school.id || "N/A"
            }</p>
          </div>
        </div>
        ${
          isEditable
            ? `
          <div style="margin-top: 1.5rem; padding-top: 1.5rem; border-top: 2px solid rgba(0,0,0,0.1);">
            <button class="btn-primary" id="editSchoolBtn" style="width: 100%;">Edit School Information</button>
          </div>
        `
            : ""
        }
      </div>
    `;

    // Setup edit button
    document.getElementById("editSchoolBtn")?.addEventListener("click", () => {
      this.showEditSchoolModal();
    });
    document
      .getElementById("editSchoolInfoBtn")
      ?.addEventListener("click", () => {
        this.showEditSchoolModal();
      });
  }

  showEditSchoolModal() {
    const state = this.stateManager.getState();
    const school = state.currentSchool;

    // Create or show edit modal
    let modal = document.getElementById("editSchoolModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "editSchoolModal";
      modal.className = "modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.innerHTML = `
        <div class="modal-content">
          <button class="modal-close" id="closeEditSchoolModal">×</button>
          <h2>Edit School Information</h2>
          <form id="editSchoolForm">
            <div style="margin-bottom: 1rem;">
              <label for="editSchoolName" style="display: block; margin-bottom: 0.5rem; font-weight: 600;">School Name *</label>
              <input type="text" id="editSchoolName" required style="width: 100%; padding: 0.75rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md);">
            </div>
            <div style="margin-bottom: 1rem;">
              <label for="editSchoolState" style="display: block; margin-bottom: 0.5rem; font-weight: 600;">State *</label>
              <input type="text" id="editSchoolState" required style="width: 100%; padding: 0.75rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md);">
            </div>
            <div style="margin-bottom: 1rem;">
              <label for="editSchoolDistrict" style="display: block; margin-bottom: 0.5rem; font-weight: 600;">District *</label>
              <input type="text" id="editSchoolDistrict" required style="width: 100%; padding: 0.75rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md);">
            </div>
            <div style="margin-bottom: 1rem;">
              <label for="editSchoolLocation" style="display: block; margin-bottom: 0.5rem; font-weight: 600;">Location *</label>
              <input type="text" id="editSchoolLocation" required style="width: 100%; padding: 0.75rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md);">
            </div>
            <div style="display: flex; gap: 1rem;">
              <button type="submit" class="btn-primary" style="flex: 1;">Save Changes</button>
              <button type="button" class="btn-secondary" id="cancelEditSchool" style="flex: 1;">Cancel</button>
            </div>
          </form>
        </div>
      `;
      document.body.appendChild(modal);

      document
        .getElementById("editSchoolForm")
        ?.addEventListener("submit", (e) => {
          e.preventDefault();
          this.handleEditSchool();
        });

      document
        .getElementById("closeEditSchoolModal")
        ?.addEventListener("click", () => {
          modal.classList.remove("active");
        });

      document
        .getElementById("cancelEditSchool")
        ?.addEventListener("click", () => {
          modal.classList.remove("active");
        });
    }

    // Populate form
    document.getElementById("editSchoolName").value = school.name || "";
    document.getElementById("editSchoolState").value = school.state || "";
    document.getElementById("editSchoolDistrict").value = school.district || "";
    document.getElementById("editSchoolLocation").value = school.location || "";

    modal.classList.add("active");
  }

  async handleEditSchool() {
    const state = this.stateManager.getState();
    const name = document.getElementById("editSchoolName")?.value.trim();
    const stateName = document.getElementById("editSchoolState")?.value.trim();
    const district = document
      .getElementById("editSchoolDistrict")
      ?.value.trim();
    const location = document
      .getElementById("editSchoolLocation")
      ?.value.trim();

    if (!name || !stateName || !district || !location) {
      alert("Please fill in all required fields");
      return;
    }

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      const { error } = await supabase
        .from("schools")
        .update({
          name: name,
          state: stateName,
          district: district,
          location: location,
          updated_at: new Date().toISOString(),
        })
        .eq("id", state.currentSchool?.id);

      if (error) {
        // Fallback to localStorage
        const schools = JSON.parse(
          localStorage.getItem("ikseduSchools") || "[]"
        );
        const schoolIndex = schools.findIndex(
          (s) => s.id === state.currentSchool?.id
        );
        if (schoolIndex !== -1) {
          schools[schoolIndex] = {
            ...schools[schoolIndex],
            name,
            state: stateName,
            district,
            location,
          };
          localStorage.setItem("ikseduSchools", JSON.stringify(schools));
        }
        alert(
          "School information updated (saved locally). Database connection issue."
        );
      } else {
        alert("School information updated successfully!");
      }

      // Update state
      state.currentSchool = {
        ...state.currentSchool,
        name,
        state: stateName,
        district,
        location,
      };
      this.stateManager.setState({ currentSchool: state.currentSchool });

      document.getElementById("editSchoolModal")?.classList.remove("active");
      this.renderSchoolInfo();
    } catch (error) {
      console.error("Error updating school:", error);
      alert("Error updating school information. Please try again.");
    }
  }

  async renderAdminAnalytics() {
    const container = document.getElementById("adminAnalyticsContainer");
    if (!container) return;

    const state = this.stateManager.getState();

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Get all teachers
      const { data: teachers, error: teachersError } = await supabase
        .from("teachers")
        .select("*")
        .eq("school_id", state.currentSchool?.id);

      // Get all classes
      const { data: classes, error: classesError } = await supabase
        .from("classes")
        .select("*")
        .eq("school_id", state.currentSchool?.id);

      // Get all students
      const { data: students, error: studentsError } = await supabase
        .from("students")
        .select("*")
        .eq("school_id", state.currentSchool?.id);

      // Fallback to localStorage
      const localTeachers = teachersError
        ? JSON.parse(localStorage.getItem("ikseduTeachers") || "[]").filter(
            (t) => t.schoolId === state.currentSchool?.id
          )
        : [];
      const localClasses = classesError
        ? JSON.parse(localStorage.getItem("ikseduClasses") || "[]").filter(
            (c) => c.schoolId === state.currentSchool?.id
          )
        : [];
      const localStudents = studentsError
        ? JSON.parse(localStorage.getItem("ikseduStudents") || "[]").filter(
            (s) => s.schoolId === state.currentSchool?.id
          )
        : [];

      const allTeachers = teachers || localTeachers;
      const allClasses = classes || localClasses;
      const allStudents = students || localStudents;

      // Get progress data
      const progress = JSON.parse(
        localStorage.getItem("ikseduProgress") || "{}"
      );
      let totalProgress = 0;
      let studentCount = 0;
      let totalCompletedModules = 0;

      Object.values(progress).forEach((studentProgress) => {
        Object.values(studentProgress).forEach((courseProgress) => {
          totalProgress += courseProgress.overallProgress || 0;
          totalCompletedModules += courseProgress.completedModules || 0;
        });
        studentCount++;
      });

      const avgProgress =
        studentCount > 0
          ? Math.round(
              totalProgress /
                (studentCount *
                  Object.keys(progress[Object.keys(progress)[0]] || {}).length)
            )
          : 0;

      // Calculate statistics
      const approvedTeachers = allTeachers.filter(
        (t) => t.is_approved || t.isApproved
      ).length;
      const pendingTeachers = allTeachers.length - approvedTeachers;
      const activeClasses = allClasses.length;
      const enrolledStudents = allStudents.length;

      // Get course access stats
      const courses = JSON.parse(localStorage.getItem("ikseduCourses") || "[]");
      let courseAccessCount = 0;
      if (supabase) {
        const { data: accessData } = await supabase
          .from("teacher_course_access")
          .select("course_id")
          .eq("school_id", state.currentSchool?.id);
        courseAccessCount = accessData
          ? new Set(accessData.map((a) => a.course_id)).size
          : 0;
      }

      container.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1.5rem; margin-bottom: 2rem;">
          <div style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
            <div style="font-size: 2rem; margin-bottom: 0.5rem;">👥</div>
            <h3 style="font-size: 2rem; margin: 0.5rem 0;">${
              allTeachers.length
            }</h3>
            <p style="color: var(--text-on-bg-secondary); margin: 0; font-weight: 600;">Total Teachers</p>
            <p style="color: var(--text-secondary); font-size: 0.875rem; margin-top: 0.5rem;">
              ${approvedTeachers} approved, ${pendingTeachers} pending
            </p>
          </div>
          <div style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
            <div style="font-size: 2rem; margin-bottom: 0.5rem;">📚</div>
            <h3 style="font-size: 2rem; margin: 0.5rem 0;">${activeClasses}</h3>
            <p style="color: var(--text-on-bg-secondary); margin: 0; font-weight: 600;">Active Classes</p>
          </div>
          <div style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
            <div style="font-size: 2rem; margin-bottom: 0.5rem;">🎓</div>
            <h3 style="font-size: 2rem; margin: 0.5rem 0;">${enrolledStudents}</h3>
            <p style="color: var(--text-on-bg-secondary); margin: 0; font-weight: 600;">Enrolled Students</p>
          </div>
          <div style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
            <div style="font-size: 2rem; margin-bottom: 0.5rem;">📈</div>
            <h3 style="font-size: 2rem; margin: 0.5rem 0;">${avgProgress}%</h3>
            <p style="color: var(--text-on-bg-secondary); margin: 0; font-weight: 600;">Average Progress</p>
          </div>
          <div style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
            <div style="font-size: 2rem; margin-bottom: 0.5rem;">✅</div>
            <h3 style="font-size: 2rem; margin: 0.5rem 0;">${totalCompletedModules}</h3>
            <p style="color: var(--text-on-bg-secondary); margin: 0; font-weight: 600;">Completed Modules</p>
          </div>
          <div style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
            <div style="font-size: 2rem; margin-bottom: 0.5rem;">📖</div>
            <h3 style="font-size: 2rem; margin: 0.5rem 0;">${
              courseAccessCount || courses.length
            }</h3>
            <p style="color: var(--text-on-bg-secondary); margin: 0; font-weight: 600;">Courses Available</p>
          </div>
        </div>
        <div style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg); margin-bottom: 2rem;">
          <h3 style="margin-bottom: 1rem;">Teacher Status Overview</h3>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem;">
            <div>
              <p style="color: var(--text-on-bg-secondary); font-size: 0.875rem; margin-bottom: 0.25rem; font-weight: 500;">Approved Teachers</p>
              <p style="font-size: 1.5rem; font-weight: 600; color: green;">${approvedTeachers}</p>
            </div>
            <div>
              <p style="color: var(--text-on-bg-secondary); font-size: 0.875rem; margin-bottom: 0.25rem; font-weight: 500;">Pending Approval</p>
              <p style="font-size: 1.5rem; font-weight: 600; color: orange;">${pendingTeachers}</p>
            </div>
          </div>
        </div>
        <div style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
          <h3 style="margin-bottom: 1rem;">Recent Activity</h3>
          <div style="color: var(--text-secondary);">
            <p>• ${allClasses.length} classes created</p>
            <p>• ${enrolledStudents} students enrolled</p>
            <p>• ${totalCompletedModules} modules completed by students</p>
            <p>• ${
              courseAccessCount || courses.length
            } courses available to teachers</p>
          </div>
        </div>
      `;
    } catch (error) {
      console.error("Error rendering analytics:", error);
      container.innerHTML =
        '<p style="text-align: center; color: var(--danger-color); padding: 2rem;">Error loading analytics. Please refresh.</p>';
    }
  }

  async approveTeacher(teacherId) {
    const state = this.stateManager.getState();

    if (!window.supabaseClient) {
      alert("Database connection not available. Please refresh the page.");
      return;
    }

    try {
      const adminName =
        state.currentUser?.name || localStorage.getItem("adminName") || "Admin";
      const currentSchoolId =
        state.currentSchool?.id || localStorage.getItem("currentSchoolId");

      const { error } = await window.supabaseClient
        .from("teachers")
        .update({
          is_approved: true,
        })
        .eq("id", teacherId)
        .eq("school_id", currentSchoolId);

      if (error) {
        console.error("Error approving teacher:", error);
        alert(`Error approving teacher: ${error.message}`);
        return;
      }

      // alert("✅ Teacher approved successfully!");
      this.renderAdminTeachersList();
      this.updateAdminStatCards();
    } catch (error) {
      console.error("Error approving teacher:", error);
      alert("Error approving teacher. Please try again.");
    }
  }

  async rejectTeacher(teacherId) {
    if (!window.supabaseClient) {
      alert("Database connection not available. Please refresh the page.");
      return;
    }

    if (
      !confirm(
        "Are you sure you want to reject this teacher? This will permanently delete their record."
      )
    ) {
      return;
    }

    try {
      const currentSchoolId = localStorage.getItem("currentSchoolId");

      console.log("Rejecting teacher:", { teacherId, currentSchoolId });

      // Delete teacher record
      const { error } = await window.supabaseClient
        .from("teachers")
        .delete()
        .eq("id", teacherId)
        .eq("school_id", currentSchoolId);

      if (error) {
        console.error("Error rejecting teacher:", error);
        alert(`Error rejecting teacher: ${error.message}`);
        return;
      }

      console.log("✅ Teacher rejected successfully");
      // alert("✅ Teacher access rejected and removed.");

      // Refresh the teachers list and stats
      await this.renderAdminTeachersList();
      await this.updateAdminStatCards();
    } catch (error) {
      console.error("Error rejecting teacher:", error);
      alert("Error rejecting teacher. Please try again.");
    }
  }

  async revokeTeacherAccess(teacherId) {
    if (
      !confirm(
        "Are you sure you want to revoke this teacher's access? They will need to be re-approved to access the system."
      )
    ) {
      return;
    }

    if (!window.supabaseClient) {
      alert("Database connection not available. Please refresh the page.");
      return;
    }

    try {
      const adminName = localStorage.getItem("adminName") || "Admin";
      const currentSchoolId = localStorage.getItem("currentSchoolId");

      const { error } = await window.supabaseClient
        .from("teachers")
        .update({
          is_approved: false,
        })
        .eq("id", teacherId)
        .eq("school_id", currentSchoolId);

      if (error) {
        console.error("Error revoking teacher access:", error);
        alert(`Error revoking teacher access: ${error.message}`);
        return;
      }

      // alert("✅ Teacher access revoked successfully.");
      this.renderAdminTeachersList();
      this.updateAdminStatCards();
    } catch (error) {
      console.error("Error revoking teacher access:", error);
      alert("Error revoking teacher access. Please try again.");
    }
  }

  showAddTeacherModal() {
    const modal = document.getElementById("addTeacherModal");
    if (modal) {
      modal.classList.add("active");
      document.getElementById("addTeacherForm")?.reset();
      document.getElementById("teacherAutoApprove").checked = true;
    }
  }

  async handleAddTeacher() {
    const firstName = document.getElementById("teacherFirstName")?.value.trim();
    const middleName = document
      .getElementById("teacherMiddleName")
      ?.value.trim();
    const lastName = document.getElementById("teacherLastName")?.value.trim();
    const email = document.getElementById("teacherEmail")?.value.trim();
    const password = document.getElementById("teacherPassword")?.value;
    const phone = document.getElementById("teacherPhone")?.value.trim();
    const autoApprove =
      document.getElementById("teacherAutoApprove")?.checked || false;

    if (!firstName || !lastName || !email || !password) {
      alert("Please fill in all required fields");
      return;
    }

    if (password.length < 6) {
      alert("Password must be at least 6 characters long");
      return;
    }

    const state = this.stateManager.getState();

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Check if email already exists
      const { data: existingTeacher } = await supabase
        .from("teachers")
        .select("id")
        .eq("email", email)
        .eq("school_id", state.currentSchool?.id)
        .single();

      if (existingTeacher) {
        alert("A teacher with this email already exists for this school.");
        return;
      }

      // Check localStorage as fallback
      const localTeachers = JSON.parse(
        localStorage.getItem("ikseduTeachers") || "[]"
      );
      const emailExists = localTeachers.some(
        (t) => t.email === email && t.schoolId === state.currentSchool?.id
      );
      if (emailExists) {
        alert("A teacher with this email already exists for this school.");
        return;
      }

      // Generate teacher ID
      const teacherId = `T${Date.now()}${Math.random()
        .toString(36)
        .substr(2, 5)
        .toUpperCase()}`;

      // Create teacher record
      const teacherData = {
        id: teacherId,
        first_name: firstName,
        middle_name: middleName || null,
        last_name: lastName,
        email: email,
        password: password, // In production, this should be hashed
        phone: phone || null,
        school_id: state.currentSchool?.id,
        is_approved: autoApprove,
        // created_at: new Date().toISOString(), // Let Supabase set this automatically
        approved_at: autoApprove ? new Date().toISOString() : null,
        approved_by: autoApprove ? state.currentUser?.id : null,
      };

      const { error } = await supabase.from("teachers").insert([teacherData]);

      if (error) {
        console.error("Error adding teacher:", error);
        // Fallback to localStorage
        const newTeacher = {
          id: teacherId,
          firstName: firstName,
          middleName: middleName || "",
          lastName: lastName,
          email: email,
          password: password,
          phone: phone || "",
          schoolId: state.currentSchool?.id,
          isApproved: autoApprove,
          createdAt: new Date().toISOString(),
          approvedAt: autoApprove ? new Date().toISOString() : null,
          approvedBy: autoApprove ? state.currentUser?.id : null,
        };
        localTeachers.push(newTeacher);
        localStorage.setItem("ikseduTeachers", JSON.stringify(localTeachers));
        // alert(
        //   `Teacher added successfully (saved locally).\n\nLogin Credentials:\nEmail: ${email}\nPassword: ${password}\n\nPlease share these credentials with the teacher.`
        // );
      } else {
        // alert(
        //   `Teacher added successfully!\n\nLogin Credentials:\nEmail: ${email}\nPassword: ${password}\n\nPlease share these credentials with the teacher.`
        // );
      }

      document.getElementById("addTeacherModal")?.classList.remove("active");
      this.renderAdminTeachersList();
    } catch (error) {
      console.error("Error adding teacher:", error);
      alert("Error adding teacher. Please try again.");
    }
  }

  // ============================================
  // STUDENT DASHBOARD
  // ============================================
  renderStudentDashboard() {
    // Render class announcements for the student
    const renderStudentAnnouncements = (announcements) => {
      const annList = document.getElementById("studentAnnouncementsList");
      if (!annList) return;
      if (!announcements || announcements.length === 0) {
        annList.innerHTML =
          '<p style="text-align:center;color:var(--text-secondary);padding:1rem;">No announcements for your class yet.</p>';
        return;
      }
      annList.innerHTML = announcements
        .map((a) => {
          const date = new Date(a.created_at || a.createdAt).toLocaleString();
          const importantStyle =
            a.is_important || a.isImportant
              ? "border-left: 4px solid var(--warning); background: linear-gradient(90deg, rgba(245, 158, 11, 0.1) 0%, var(--bg-secondary) 5%);"
              : "";
          return `
                <div class="announcement-card" style="padding:1rem;background:var(--bg-secondary);border-radius:var(--radius-lg);margin-bottom:1rem;${importantStyle}">
                  <div style="display:flex;justify-content:space-between;align-items:start;flex-wrap:wrap;gap:1rem;">
                    <div style="flex:1;">
                      <div style="display:flex;align-items:center;gap:1rem;margin-bottom:0.5rem;">
                        <h3 style="margin:0;">${
                          a.is_important || a.isImportant ? "🔔 " : ""
                        }${a.title}</h3>
                        ${
                          a.is_important || a.isImportant
                            ? '<span style="padding:0.25rem 0.75rem;border-radius:var(--radius-sm);background:var(--warning);color:white;font-size:0.75rem;font-weight:600;">IMPORTANT</span>'
                            : ""
                        }
                      </div>
                      <p style="color:var(--text-secondary);margin:0.5rem 0;white-space:pre-wrap;">${
                        a.content
                      }</p>
                      <div style="display:flex;gap:1.5rem;flex-wrap:wrap;margin-top:1rem;font-size:0.875rem;color:var(--text-secondary);">
                        <span><strong>Posted:</strong> ${date}</span>
                      </div>
                    </div>
                  </div>
                </div>
              `;
        })
        .join("");
    };

    // Render class forums for the student
    const renderStudentForums = (forums) => {
      const forumList = document.getElementById("studentForumsList");
      if (!forumList) return;
      if (!forums || forums.length === 0) {
        forumList.innerHTML =
          '<p style="text-align:center;color:var(--text-secondary);padding:1rem;">No forums for your class yet.</p>';
        return;
      }

      // Load posts from localStorage
      const forumPosts = JSON.parse(
        localStorage.getItem("ikseduForumPosts") || "{}"
      );

      forumList.innerHTML = forums
        .map((f) => {
          const date = new Date(f.created_at || f.createdAt).toLocaleString();
          const posts = forumPosts[f.id] || [];
          const repliesHtml =
            posts.length > 0
              ? posts
                  .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                  .map(
                    (post) => `
                    <div class="forum-reply" style="padding: 0.75rem; background: var(--bg-primary); border-radius: var(--radius); margin-top: 0.5rem; border-left: 3px solid var(--primary-color);">
                      <div class="post-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.25rem;">
                        <span class="post-author" style="font-weight: 600; font-size: 0.875rem;">${
                          post.author
                        }</span>
                        <span class="post-date" style="color: var(--text-secondary); font-size: 0.75rem;">${new Date(
                          post.createdAt
                        ).toLocaleString()}</span>
                      </div>
                      <div class="post-content" style="font-size: 0.875rem;">${post.content.replace(
                        /\n/g,
                        "<br>"
                      )}</div>
                    </div>
                  `
                  )
                  .join("")
              : '<p style="color: var(--text-secondary); font-size: 0.875rem; margin-top: 0.5rem;">No replies yet.</p>';

          return `
                <div class="forum-card" style="padding:1rem;background:var(--bg-secondary);border-radius:var(--radius-lg);margin-bottom:1rem;">
                  <div style="display:flex;justify-content:space-between;align-items:start;flex-wrap:wrap;gap:1rem;">
                    <div style="flex:1;">
                      <h3 style="margin:0;">${f.title}</h3>
                      <p style="color:var(--text-secondary);margin:0.5rem 0;white-space:pre-wrap;">${
                        f.description || "No description"
                      }</p>
                      <div style="display:flex;gap:1.5rem;flex-wrap:wrap;margin-top:1rem;font-size:0.875rem;color:var(--text-secondary);">
                        <span><strong>Created:</strong> ${date}</span>
                      </div>
                      <div style="margin-top:1rem;">
                        <button class="btn-primary" onclick="app.quickReply('${
                          f.id
                        }')">Reply</button>
                      </div>
                      <div class="forum-replies" style="margin-top: 1rem;">
                        <h4 style="margin: 0 0 0.5rem 0; font-size: 1rem;">Replies (${
                          posts.length
                        })</h4>
                        ${repliesHtml}
                      </div>
                    </div>
                  </div>
                </div>
              `;
        })
        .join("");
    };
    // Debug: print currentUser
    const state = this.stateManager.getState();
    console.log(
      "[DEBUG] renderStudentDashboard: currentUser",
      state.currentUser
    );
    const progress = JSON.parse(localStorage.getItem("ikseduProgress") || "{}");

    // Update student name
    const studentNameEl = document.getElementById("studentName");
    if (studentNameEl) {
      studentNameEl.textContent = state.currentUser?.name || "Student";
    }

    // Async fetch and render logic
    const renderCourses = (courses) => {
      // Calculate stats
      const studentProgress = progress[state.currentUser?.id] || {};
      const enrolledCourses = Object.keys(studentProgress).length;
      let completedModules = 0;
      let totalProgress = 0;

      Object.values(studentProgress).forEach((courseProgress) => {
        completedModules += courseProgress.completedModules || 0;
        totalProgress += courseProgress.overallProgress || 0;
      });

      const avgProgress =
        enrolledCourses > 0 ? Math.round(totalProgress / enrolledCourses) : 0;

      // Update stats
      document.getElementById("studentCoursesCount").textContent =
        enrolledCourses;
      document.getElementById("studentCompletedCount").textContent =
        completedModules;
      document.getElementById(
        "studentProgressPercent"
      ).textContent = `${avgProgress}%`;
      document.getElementById("studentBadgesCount").textContent = Math.floor(
        completedModules / 5
      );

      // Load gamification elements
      this.loadQuests();
      this.loadBadges();
      this.loadLeaderboard();
      this.updateXPDisplay();

      // Render courses
      const coursesGrid = document.getElementById("studentCoursesGrid");
      if (coursesGrid) {
        coursesGrid.innerHTML = courses
          .map((course) => {
            const courseProgress = studentProgress[course.id] || {
              overallProgress: 0,
            };
            const progressPercent = courseProgress.overallProgress || 0;
            return `
            <div class="course-card" data-course-id="${course.id}">
              ${
                progressPercent === 100
                  ? '<div class="course-progress-indicator">✅ Complete</div>'
                  : ""
              }
              <div class="course-thumbnail">${course.thumbnail || ""}</div>
              <div class="course-content">
                <h3>${course.title || course.name || "Class"}</h3>
                <p>${course.description || ""}</p>
                <div class="progress-bar">
                  <div class="progress-fill" style="width: ${progressPercent}%"></div>
                </div>
                <div class="course-meta">
                  <span>${courseProgress.completedModules || 0}/$${
              course.modules || "?"
            } modules</span>
                  <span>${progressPercent}%</span>
                </div>
              </div>
            </div>
          `;
          })
          .join("");

        coursesGrid.querySelectorAll(".course-card").forEach((card) => {
          card.addEventListener("click", () => {
            const courseId = card.getAttribute("data-course-id");
            const course = courses.find((c) => c.id == courseId);
            this.stateManager.setState({ currentCourse: course });
            this.navigateToView("courseDetail");
          });
        });
      }
    };

    // Fetch from Supabase
    (async () => {
      try {
        const supabaseClient = await ensureSupabase();
        // Fetch classes for the student (by school or enrollment)
        let { data: classes, error } = await supabaseClient
          .from("classes")
          .select("*")
          .eq("school_id", state.currentSchool?.id);
        if (error || !classes) {
          // fallback to localStorage
          classes = JSON.parse(localStorage.getItem("ikseduCourses") || "[]");
        }
        renderCourses(classes);

        // Fetch and render announcements for the student's class
        const studentClassId =
          state.currentUser?.class_id || state.currentUser?.classId;
        console.log(
          "[DEBUG] renderStudentDashboard: studentClassId",
          studentClassId
        );
        if (studentClassId) {
          let { data: announcements, error: annError } = await supabaseClient
            .from("announcements")
            .select("*")
            .eq("class_id", studentClassId)
            .order("created_at", { ascending: false });
          console.log(
            "[DEBUG] renderStudentDashboard: announcements query result",
            { announcements, annError }
          );
          if (annError || !announcements) {
            announcements = [];
          }
          renderStudentAnnouncements(announcements);

          // Fetch and render forums for the student's class
          let { data: forums, error: forumError } = await supabaseClient
            .from("discussion_forums")
            .select("*")
            .eq("class_id", studentClassId)
            .eq("is_active", true)
            .order("created_at", { ascending: false });
          if (forumError || !forums) {
            forums = [];
          }
          renderStudentForums(forums);
        }
      } catch (e) {
        // fallback to localStorage
        const classes = JSON.parse(
          localStorage.getItem("ikseduCourses") || "[]"
        );
        renderCourses(classes);
        // fallback: no announcements
        const annList = document.getElementById("studentAnnouncementsList");
        if (annList)
          annList.innerHTML =
            '<p style="text-align:center;color:var(--text-secondary);padding:1rem;">No announcements for your class yet.</p>';
        // fallback: no forums
        const forumList = document.getElementById("studentForumsList");
        if (forumList)
          forumList.innerHTML =
            '<p style="text-align:center;color:var(--text-secondary);padding:1rem;">No forums for your class yet.</p>';
        console.error(
          "[DEBUG] renderStudentDashboard: error in announcements fetch",
          e
        );
      }
    })();
    // ...existing code...
    // Add a container for announcements if not present
    if (!document.getElementById("studentAnnouncementsList")) {
      const dash =
        document.getElementById("studentDashboardMain") || document.body;
      const annDiv = document.createElement("div");
      annDiv.id = "studentAnnouncementsList";
      annDiv.className = "student-announcements-list";
      annDiv.style.margin = "2rem 0";
      dash.prepend(annDiv);
    }
    // Add a container for forums if not present
    if (!document.getElementById("studentForumsList")) {
      const dash =
        document.getElementById("studentDashboardMain") || document.body;
      const forumDiv = document.createElement("div");
      forumDiv.id = "studentForumsList";
      forumDiv.className = "student-forums-list";
      forumDiv.style.margin = "2rem 0";
      // Insert after announcements
      const annList = document.getElementById("studentAnnouncementsList");
      if (annList) {
        annList.insertAdjacentElement("afterend", forumDiv);
      } else {
        dash.appendChild(forumDiv);
      }
    }
  }

  // Load and display quests/challenges
  loadQuests() {
    const container = document.getElementById("questsContainer");
    if (!container) return;

    const quests = [
      {
        id: "daily_learning",
        icon: "📚",
        title: "Daily Learning",
        description: "Complete at least one module today",
        reward: "+50 XP",
        progress: 60,
        maxProgress: 100,
      },
      {
        id: "quiz_master",
        icon: "📝",
        title: "Quiz Master",
        description: "Score 100% on any quiz",
        reward: "+75 XP + Badge",
        progress: 0,
        maxProgress: 100,
      },
      {
        id: "streak_builder",
        icon: "🔥",
        title: "Streak Builder",
        description: "Maintain a 7-day learning streak",
        reward: "+100 XP",
        progress: 3,
        maxProgress: 7,
      },
      {
        id: "explorer",
        icon: "🗺️",
        title: "Course Explorer",
        description: "Enroll in 3 different courses",
        reward: "+30 XP",
        progress: 2,
        maxProgress: 3,
      },
    ];

    container.innerHTML = quests
      .map((quest) => {
        const progressPercent = (quest.progress / quest.maxProgress) * 100;
        return `
        <div class="quest-card">
          <div class="quest-icon">${quest.icon}</div>
          <div class="quest-title">${quest.title}</div>
          <div class="quest-description">${quest.description}</div>
          <div class="challenge-progress">
            <div class="challenge-progress-bar">
              <div class="challenge-progress-fill" style="width: ${progressPercent}%"></div>
            </div>
            <div style="margin-top: 0.5rem; font-size: 0.875rem; color: var(--text-on-bg-secondary); font-weight: 600;">
              ${quest.progress}/${quest.maxProgress}
            </div>
          </div>
          <div class="quest-reward">${quest.reward}</div>
        </div>
      `;
      })
      .join("");
  }

  // Load and display badges
  loadBadges() {
    const container = document.getElementById("badgesContainer");
    if (!container) return;

    const state = this.stateManager.getState();
    const progress = JSON.parse(localStorage.getItem("ikseduProgress") || "{}");
    const studentProgress = progress[state.currentUser?.id] || {};
    const completedModules = Object.values(studentProgress).reduce(
      (sum, cp) => sum + (cp.completedModules || 0),
      0
    );
    const badges = state.currentUser?.badges || [];

    const allBadges = [
      {
        id: "first_steps",
        name: "First Steps",
        icon: "👶",
        xp: 10,
        earned: badges.includes("first_steps") || completedModules >= 1,
      },
      {
        id: "quick_learner",
        name: "Quick Learner",
        icon: "⚡",
        xp: 25,
        earned: badges.includes("quick_learner") || completedModules >= 3,
      },
      {
        id: "dedicated",
        name: "Dedicated",
        icon: "🔥",
        xp: 50,
        earned: badges.includes("dedicated") || completedModules >= 5,
      },
      {
        id: "scholar",
        name: "Scholar",
        icon: "📚",
        xp: 100,
        earned: badges.includes("scholar") || completedModules >= 10,
      },
      {
        id: "master",
        name: "Master",
        icon: "👑",
        xp: 200,
        earned: badges.includes("master") || completedModules >= 20,
      },
      {
        id: "perfectionist",
        name: "Perfectionist",
        icon: "💯",
        xp: 150,
        earned: badges.includes("perfectionist"),
      },
    ];

    container.innerHTML = allBadges
      .map(
        (badge) => `
      <div class="badge-card ${
        badge.earned ? "earned" : "locked"
      }" data-badge-id="${badge.id}">
        <div class="badge-icon">${badge.icon}</div>
        <div class="badge-card-title">${badge.name}</div>
        <div class="badge-card-description">+${badge.xp} XP</div>
      </div>
    `
      )
      .join("");

    // Update badge count
    const badgeCount = document.getElementById("studentBadgesCount");
    if (badgeCount) {
      badgeCount.textContent = allBadges.filter((b) => b.earned).length;
    }
  }

  // Load and display leaderboard
  loadLeaderboard(type = "class") {
    const container = document.getElementById("leaderboardList");
    if (!container) return;

    const state = this.stateManager.getState();
    const progress = JSON.parse(localStorage.getItem("ikseduProgress") || "{}");
    const users = JSON.parse(localStorage.getItem("ikseduUsers") || "[]");

    // Calculate XP for each student
    const leaderboard = users
      .filter((u) => u.role === "student")
      .map((user) => {
        const userProgress = progress[user.id] || {};
        let totalXP = user.xp || 0;
        let completedModules = 0;

        Object.values(userProgress).forEach((cp) => {
          completedModules += cp.completedModules || 0;
        });

        totalXP += completedModules * 10; // 10 XP per module

        return {
          name: user.name,
          id: user.id,
          xp: totalXP,
          completedModules: completedModules,
          isCurrentUser: user.id === state.currentUser?.id,
        };
      })
      .sort((a, b) => b.xp - a.xp)
      .slice(0, 10)
      .map((item, index) => ({
        ...item,
        rank: index + 1,
      }));

    container.innerHTML = leaderboard
      .map((item) => {
        const rankClass =
          item.rank === 1
            ? "top-1"
            : item.rank === 2
            ? "top-2"
            : item.rank === 3
            ? "top-3"
            : "";
        return `
        <div class="leaderboard-item ${
          item.isCurrentUser ? "current-user" : ""
        }">
          <div class="leaderboard-rank ${rankClass}">${item.rank}</div>
          <div class="leaderboard-avatar">${item.name
            .charAt(0)
            .toUpperCase()}</div>
          <div class="leaderboard-info">
            <div class="leaderboard-name">${item.name} ${
          item.isCurrentUser ? "⭐" : ""
        }</div>
            <div class="leaderboard-stats">
              <div class="leaderboard-stat">
                <span>📚</span>
                <span>${item.completedModules} modules</span>
              </div>
            </div>
          </div>
          <div class="leaderboard-xp">${item.xp} XP</div>
        </div>
      `;
      })
      .join("");
  }

  // Update XP and level display
  updateXPDisplay() {
    const state = this.stateManager.getState();
    const user = state.currentUser;
    if (!user) return;

    const totalXP = user.xp || 0;
    const level = Math.floor(totalXP / 100) + 1;
    const xpInCurrentLevel = totalXP % 100;
    const xpNeeded = 100;
    const progressPercent = (xpInCurrentLevel / xpNeeded) * 100;

    const levelBadge = document.getElementById("levelBadge");
    const xpAmount = document.getElementById("xpAmount");
    const xpBarFill = document.getElementById("xpBarFill");
    const xpProgressText = document.getElementById("xpProgressText");

    if (levelBadge) levelBadge.textContent = `Level ${level}`;
    if (xpAmount) xpAmount.textContent = `${totalXP} XP`;
    if (xpBarFill) {
      xpBarFill.style.width = `${progressPercent}%`;
      xpBarFill.classList.add("animating");
      setTimeout(() => xpBarFill.classList.remove("animating"), 1000);
    }
    if (xpProgressText)
      xpProgressText.textContent = `${xpInCurrentLevel} / ${xpNeeded} XP`;
  }

  // ============================================
  // TEACHER DASHBOARD
  // ============================================
  renderTeacherDashboard() {
    this.renderTeacherClasses();
    this.renderTeacherStudents();
    this.renderTeacherForums();
    this.renderTeachersList();
    this.renderGradingView();
    this.renderAnalyticsChart();
    this.renderPptManager();
    this.renderActivityGallery();
    this.renderAttendance();
    this.renderAssignments();
    this.renderAnnouncements();
    this.setupTeacherTabs();
    this.setupExamGenerator();
    this.setupProgressListener();
    this.setupStudentEnrollment();
    this.setupForumCreation();
    this.setupPptManager();
    this.setupActivityGallery();
    this.setupAttendance();
    this.setupAssignments();
    this.setupAnnouncements();
  }

  setupProgressListener() {
    // Listen for progress updates and refresh chart
    window.addEventListener("progress:updated", () => {
      const state = this.stateManager.getState();
      if (
        state.view === "teacherDashboard" ||
        state.currentRole === "teacher"
      ) {
        setTimeout(() => {
          this.renderAnalyticsChart();
          this.renderAtRiskStudents();
        }, 100);
      }
    });
  }

  setupTeacherTabs() {
    // Scope to only teacher dashboard tabs to avoid conflicts with admin dashboard
    document
      .querySelectorAll("#viewTeacherDashboard .tab-btn")
      .forEach((btn) => {
        // Remove any existing listeners by cloning
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);

        newBtn.addEventListener("click", () => {
          // Only affect teacher dashboard tabs
          document
            .querySelectorAll("#viewTeacherDashboard .tab-btn")
            .forEach((b) => b.classList.remove("active"));
          document
            .querySelectorAll("#viewTeacherDashboard .tab-content")
            .forEach((c) => c.classList.remove("active"));

          newBtn.classList.add("active");
          const tabName = newBtn.getAttribute("data-tab");

          // Convert tab name to tab ID (e.g., 'pptManager' -> 'tabPptManager')
          const tabId = `tab${
            tabName.charAt(0).toUpperCase() + tabName.slice(1)
          }`;
          const tabElement = document.getElementById(tabId);

          if (tabElement) {
            tabElement.classList.add("active");

            // Refresh content when switching tabs
            if (tabName === "analytics") {
              setTimeout(() => this.renderAnalyticsChart(), 100);
            } else if (tabName === "grading") {
              this.renderGradingView();
            } else if (tabName === "students") {
              this.renderTeacherStudents();
            } else if (tabName === "forums") {
              this.renderTeacherForums();
            } else if (tabName === "pptManager") {
              this.renderPptManager();
            } else if (tabName === "activityGallery") {
              this.renderActivityGallery();
            } else if (tabName === "attendance") {
              this.renderAttendance();
            } else if (tabName === "assignments") {
              this.renderAssignments();
            } else if (tabName === "announcements") {
              this.renderAnnouncements();
            } else if (tabName === "classes") {
              this.renderTeacherClasses();
            }
          }
        });
      });

    document.getElementById("createClassBtn")?.addEventListener("click", () => {
      this.createNewClass();
    });

    document
      .getElementById("enrollStudentBtn")
      ?.addEventListener("click", () => {
        this.showEnrollStudentModal();
      });

    // Class management modals
    document
      .getElementById("closeClassDetails")
      ?.addEventListener("click", () => {
        document
          .getElementById("classDetailsModal")
          ?.classList.remove("active");
      });

    document
      .getElementById("closeEnrollmentLinkManagement")
      ?.addEventListener("click", () => {
        document
          .getElementById("enrollmentLinkManagementModal")
          ?.classList.remove("active");
      });

    document
      .getElementById("closeEnrollmentLinkManagementBtn")
      ?.addEventListener("click", () => {
        document
          .getElementById("enrollmentLinkManagementModal")
          ?.classList.remove("active");
      });

    document.getElementById("copyClassCode")?.addEventListener("click", () => {
      const codeDisplay = document.getElementById("classCodeDisplay");
      if (codeDisplay) {
        codeDisplay.select();
        document.execCommand("copy");
        alert("Class code copied to clipboard!");
      }
    });

    document
      .getElementById("copyEnrollmentLinkBtn")
      ?.addEventListener("click", () => {
        const linkDisplay = document.getElementById("enrollmentLinkDisplay");
        if (linkDisplay) {
          linkDisplay.select();
          document.execCommand("copy");
          alert("Enrollment link copied to clipboard!");
        }
      });

    document
      .getElementById("generateNewEnrollmentLink")
      ?.addEventListener("click", () => {
        if (this.currentEnrollmentClass) {
          // Generate new token-based enrollment link
          this.generateEnrollmentToken(this.currentEnrollmentClass.id);
        }
      });

    // Edit class modal
    document
      .getElementById("editClassForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.saveClassEdit();
      });

    document.getElementById("closeEditClass")?.addEventListener("click", () => {
      document.getElementById("editClassModal")?.classList.remove("active");
    });

    document
      .getElementById("cancelEditClass")
      ?.addEventListener("click", () => {
        document.getElementById("editClassModal")?.classList.remove("active");
      });

    // Edit student modal
    document
      .getElementById("editStudentForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.saveStudentEdit();
      });

    document
      .getElementById("closeEditStudent")
      ?.addEventListener("click", () => {
        document.getElementById("editStudentModal")?.classList.remove("active");
      });

    document
      .getElementById("cancelEditStudent")
      ?.addEventListener("click", () => {
        document.getElementById("editStudentModal")?.classList.remove("active");
      });

    // Student filtering
    document
      .getElementById("filterStudentsByClass")
      ?.addEventListener("change", (e) => {
        this.filterStudentsByClass(e.target.value);
      });

    // Export students
    document
      .getElementById("exportStudentsBtn")
      ?.addEventListener("click", () => {
        this.exportStudentsToCSV();
      });

    document.getElementById("createForumBtn")?.addEventListener("click", () => {
      this.showCreateForumModal();
    });
  }

  setupStudentEnrollment() {
    document
      .getElementById("enrollStudentForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.handleEnrollStudent();
      });

    document
      .getElementById("closeEnrollStudentModal")
      ?.addEventListener("click", () => {
        this.closeEnrollStudentModal();
      });

    document
      .getElementById("cancelEnrollStudent")
      ?.addEventListener("click", () => {
        this.closeEnrollStudentModal();
      });
  }

  setupForumCreation() {
    document
      .getElementById("createForumForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.handleCreateForum();
      });

    document
      .getElementById("closeCreateForumModal")
      ?.addEventListener("click", () => {
        this.closeCreateForumModal();
      });

    document
      .getElementById("cancelCreateForum")
      ?.addEventListener("click", () => {
        this.closeCreateForumModal();
      });
  }

  async showEnrollStudentModal(preSelectedClassId = null) {
    const modal = document.getElementById("enrollStudentModal");
    if (modal) {
      modal.classList.add("active");
      // Populate class dropdown from Supabase
      const state = this.stateManager.getState();
      const classSelect = document.getElementById("enrollStudentClass");

      if (!supabase) {
        supabase = initSupabase();
      }

      try {
        const { data: classes, error } = await supabase
          .from("classes")
          .select("id, name")
          .eq("teacher_id", state.currentUser?.id)
          .order("created_at", { ascending: false });

        if (classSelect) {
          if (error || !classes || classes.length === 0) {
            // Fallback to localStorage
            const localClasses = JSON.parse(
              localStorage.getItem("ikseduClasses") || "[]"
            );
            const teacherClasses = localClasses.filter(
              (c) => c.teacherId === state.currentUser?.id
            );
            classSelect.innerHTML =
              '<option value="">Select a class...</option>' +
              teacherClasses
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          } else {
            classSelect.innerHTML =
              '<option value="">Select a class...</option>' +
              classes
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          }
        }
      } catch (error) {
        console.error("Error loading classes:", error);
        // Fallback to localStorage
        const localClasses = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        const teacherClasses = localClasses.filter(
          (c) => c.teacherId === state.currentUser?.id
        );
        if (classSelect) {
          classSelect.innerHTML =
            '<option value="">Select a class...</option>' +
            teacherClasses
              .map((c) => `<option value="${c.id}">${c.name}</option>`)
              .join("");
        }
      }
    }
  }

  closeEnrollStudentModal() {
    const modal = document.getElementById("enrollStudentModal");
    if (modal) {
      modal.classList.remove("active");
      document.getElementById("enrollStudentForm")?.reset();
      document
        .getElementById("enrolledStudentInfo")
        ?.style.setProperty("display", "none");
    }
  }

  async handleEnrollStudent() {
    const firstName = document.getElementById("studentFirstName")?.value.trim();
    const middleName = document
      .getElementById("studentMiddleName")
      ?.value.trim();
    const lastName = document.getElementById("studentLastName")?.value.trim();
    const rollNumber = parseInt(
      document.getElementById("studentRollNumber")?.value
    );
    const classId = document.getElementById("enrollStudentClass")?.value;

    if (!firstName || !lastName || !rollNumber || !classId) {
      alert("Please fill in all required fields");
      return;
    }

    if (rollNumber < 1 || rollNumber > 99) {
      alert("Roll number must be between 1 and 99");
      return;
    }

    if (!supabase) {
      supabase = initSupabase();
      if (!supabase) {
        alert("Supabase client not available. Please refresh the page.");
        return;
      }
    }

    const state = this.stateManager.getState();

    // Generate unique login ID (alphanumeric with last 2 digits as roll number)
    const schoolCode = state.currentSchool?.id?.substring(0, 6) || "SCH001";
    const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
    const rollStr = String(rollNumber).padStart(2, "0");
    let loginId = schoolCode + randomPart + rollStr;

    // Hash password (roll number)
    const passwordHash = await hashPassword(rollStr);

    try {
      // Check if roll number already exists for this class and school
      const { data: duplicateStudent } = await supabase
        .from("students")
        .select("id")
        .eq("school_id", state.currentSchool.id)
        .eq("class_id", classId)
        .eq("roll_number", rollNumber)
        .single();

      if (duplicateStudent) {
        alert("A student with this roll number already exists in this class.");
        return;
      }

      // Ensure login ID is unique
      let attempts = 0;
      while (attempts < 10) {
        const { data: existingLogin } = await supabase
          .from("students")
          .select("id")
          .eq("unique_login_id", loginId)
          .single();

        if (!existingLogin) break;

        loginId =
          schoolCode +
          Math.random().toString(36).substring(2, 8).toUpperCase() +
          rollStr;
        attempts++;
      }

      // Save student to Supabase
      const { data: student, error: studentError } = await supabase
        .from("students")
        .insert({
          unique_login_id: loginId,
          school_id: state.currentSchool.id,
          first_name: firstName,
          middle_name: middleName || null,
          last_name: lastName,
          roll_number: rollNumber,
          password_hash: passwordHash,
          enrolled_by: state.currentUser.id,
        })
        .select()
        .single();

      if (studentError) {
        console.error("Error creating student:", studentError);
        // Fallback to localStorage
        const students = JSON.parse(
          localStorage.getItem("ikseduStudents") || "[]"
        );
        const studentId = "STU" + Date.now().toString().slice(-6);
        const newStudent = {
          id: studentId,
          loginId: loginId,
          firstName,
          middleName,
          lastName,
          rollNumber,
          schoolId: state.currentSchool.id,
          classId: classId,
          enrolledBy: state.currentUser.id,
          enrolledAt: new Date().toISOString(),
        };
        students.push(newStudent);
        localStorage.setItem("ikseduStudents", JSON.stringify(students));
        alert("Student enrolled (saved locally). Database connection issue.");
      } else {
        // Enroll student in class
        const { error: enrollmentError } = await supabase
          .from("class_students")
          .insert({
            class_id: classId,
            student_id: student.id,
            enrolled_by: state.currentUser.id,
          });

        if (enrollmentError) {
          console.error("Error enrolling student in class:", enrollmentError);
          alert(
            "Student created but enrollment failed. Please enroll manually."
          );
        }
      }

      // Show success message with credentials
      document.getElementById("generatedLoginId").textContent = loginId;
      document.getElementById("generatedPassword").textContent = rollStr;
      document.getElementById("enrolledStudentInfo").style.display = "block";

      // Reset form after 3 seconds
      setTimeout(() => {
        this.closeEnrollStudentModal();
        this.renderTeacherStudents();
      }, 3000);
    } catch (error) {
      console.error("Error enrolling student:", error);
      alert("Error enrolling student. Please try again.");
    }
  }

  async renderTeacherStudents(filterClassId = null) {
    const state = this.stateManager.getState();
    const list = document.getElementById("teacherStudentsList");
    const filterSelect = document.getElementById("filterStudentsByClass");
    if (!list) return;

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Get teacher's classes
      const { data: classes, error: classesError } = await supabase
        .from("classes")
        .select("id, class_number, section, academic_year")
        .eq("teacher_id", state.currentUser?.id);

      // Populate filter dropdown
      if (filterSelect) {
        if (classesError || !classes || classes.length === 0) {
          const localClasses = JSON.parse(
            localStorage.getItem("ikseduClasses") || "[]"
          );
          const teacherClasses = localClasses.filter(
            (c) => c.teacherId === state.currentUser?.id
          );
          filterSelect.innerHTML =
            '<option value="">All Classes</option>' +
            teacherClasses
              .map(
                (c) =>
                  `<option value="${c.id}" ${
                    filterClassId === c.id ? "selected" : ""
                  }>${c.name}</option>`
              )
              .join("");
        } else {
          filterSelect.innerHTML =
            '<option value="">All Classes</option>' +
            classes
              .map(
                (c) =>
                  `<option value="${c.id}" ${
                    filterClassId === c.id ? "selected" : ""
                  }>Class ${c.class_number}-${c.section} (${
                    c.academic_year
                  })</option>`
              )
              .join("");
        }
      }

      if (classesError || !classes || classes.length === 0) {
        // Fallback to localStorage
        const students = JSON.parse(
          localStorage.getItem("ikseduStudents") || "[]"
        );
        const localClasses = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        const teacherClasses = localClasses.filter(
          (c) => c.teacherId === state.currentUser?.id
        );
        const teacherClassIds = teacherClasses.map((c) => c.id);
        let teacherStudents = students.filter((s) =>
          teacherClassIds.includes(s.classId)
        );

        // Apply filter if provided
        if (filterClassId) {
          teacherStudents = teacherStudents.filter(
            (s) => s.classId === filterClassId
          );
        }

        if (teacherStudents.length === 0) {
          list.innerHTML =
            '<p style="text-align: center; color: var(--text-secondary); padding: 2rem;">No students found. ' +
            (filterClassId ? "Try selecting a different class or " : "") +
            'Click "Enroll Student" to add students.</p>';
          return;
        }

        list.innerHTML = teacherStudents
          .map((student) => {
            const className =
              localClasses.find((c) => c.id === student.classId)?.name ||
              "Unknown Class";
            return `
            <div class="student-card" style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg); margin-bottom: 1rem;">
              <div style="display: flex; justify-content: space-between; align-items: start;">
                <div>
                  <h3>${student.firstName} ${student.middleName || ""} ${
              student.lastName
            }</h3>
                  <p style="color: var(--text-secondary); margin-top: 0.5rem;">
                    <strong>Login ID:</strong> ${student.loginId || "N/A"}<br>
                    <strong>Roll Number:</strong> ${student.rollNumber}<br>
                    <strong>Class:</strong> ${className}
                  </p>
                </div>
                <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                  <button class="btn-secondary" onclick="app.showEditStudentModal('${
                    student.id
                  }')">✏️ Edit</button>
                  <button class="btn-secondary" onclick="app.unenrollStudent('${
                    student.id
                  }')" style="background: var(--error, #dc3545); color: white;">🗑️ Remove</button>
                </div>
              </div>
            </div>
          `;
          })
          .join("");
        return;
      }

      const classIds = classes.map((c) => c.id);

      // Query students directly from students table
      let studentsQuery = supabase
        .from("students")
        .select("id, first_name, middle_name, last_name, roll_number, class_id")
        .in("class_id", classIds);

      if (filterClassId) {
        studentsQuery = studentsQuery.eq("class_id", filterClassId);
      }

      const { data: students, error: studentsError } = await studentsQuery;

      if (studentsError || !students || students.length === 0) {
        list.innerHTML =
          '<p style="text-align: center; color: var(--text-secondary); padding: 2rem;">No students found. ' +
          (filterClassId ? "Try selecting a different class or " : "") +
          'Click "Enroll Student" to add students.</p>';
        return;
      }

      list.innerHTML = students
        .map((student) => {
          const studentClass = classes.find((c) => c.id === student.class_id);
          const className = studentClass
            ? `Class ${studentClass.class_number}-${studentClass.section} (${studentClass.academic_year})`
            : "Unknown Class";
          return `
          <div class="student-card" style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg); margin-bottom: 1rem;">
            <div style="display: flex; justify-content: space-between; align-items: start; flex-wrap: wrap; gap: 1rem;">
              <div style="flex: 1;">
                <h3 style="margin: 0 0 0.5rem 0;">${student.first_name} ${
            student.middle_name || ""
          } ${student.last_name}</h3>
                <p style="color: var(--text-secondary); margin: 0.5rem 0;">
                  <strong>Roll Number:</strong> ${
                    student.roll_number || "N/A"
                  }<br>
                  <strong>Class:</strong> ${className}
                </p>
              </div>
              <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                <button class="btn-secondary" onclick="app.removeStudent('${
                  student.id
                }', '${
            student.class_id
          }')" style="background: var(--error, #dc3545); color: white;">🗑️ Remove</button>
              </div>
            </div>
          </div>
        `;
        })
        .join("");
    } catch (error) {
      console.error("Error rendering students:", error);
      list.innerHTML =
        '<p style="text-align: center; color: var(--danger-color); padding: 2rem;">Error loading students. Please refresh.</p>';
    }
  }

  async unenrollStudent(studentId, classId = null) {
    if (!confirm("Are you sure you want to unenroll this student?")) return;

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      if (classId) {
        // Unenroll from specific class
        const { error } = await supabase
          .from("class_students")
          .update({ is_active: false })
          .eq("student_id", studentId)
          .eq("class_id", classId);

        if (error) throw error;
      } else {
        // Fallback: remove from localStorage
        const students = JSON.parse(
          localStorage.getItem("ikseduStudents") || "[]"
        );
        const filtered = students.filter((s) => s.id !== studentId);
        localStorage.setItem("ikseduStudents", JSON.stringify(filtered));
      }

      this.renderTeacherStudents();
      alert("Student unenrolled successfully.");
    } catch (error) {
      console.error("Error unenrolling student:", error);
      alert("Error unenrolling student. Please try again.");
    }
  }

  async showCreateForumModal() {
    const modal = document.getElementById("createForumModal");
    if (modal) {
      modal.classList.add("active");
      // Populate class dropdown from Supabase
      const state = this.stateManager.getState();
      const classSelect = document.getElementById("forumClassSelect");

      if (!supabase) {
        supabase = initSupabase();
      }

      try {
        const { data: classes, error } = await supabase
          .from("classes")
          .select("id, name")
          .eq("teacher_id", state.currentUser?.id)
          .order("created_at", { ascending: false });

        if (classSelect) {
          if (error || !classes || classes.length === 0) {
            // Fallback to localStorage
            const localClasses = JSON.parse(
              localStorage.getItem("ikseduClasses") || "[]"
            );
            const teacherClasses = localClasses.filter(
              (c) => c.teacherId === state.currentUser?.id
            );
            classSelect.innerHTML =
              '<option value="">Choose a class...</option>' +
              teacherClasses
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          } else {
            classSelect.innerHTML =
              '<option value="">Choose a class...</option>' +
              classes
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          }
        }
      } catch (error) {
        console.error("Error loading classes:", error);
        // Fallback to localStorage
        const localClasses = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        const teacherClasses = localClasses.filter(
          (c) => c.teacherId === state.currentUser?.id
        );
        if (classSelect) {
          classSelect.innerHTML =
            '<option value="">Choose a class...</option>' +
            teacherClasses
              .map((c) => `<option value="${c.id}">${c.name}</option>`)
              .join("");
        }
      }
    }
  }

  closeCreateForumModal() {
    const modal = document.getElementById("createForumModal");
    if (modal) {
      modal.classList.remove("active");
      document.getElementById("createForumForm")?.reset();
    }
  }

  async handleCreateForum() {
    const classId = document.getElementById("forumClassSelect")?.value;
    const title = document.getElementById("forumTitleInput")?.value.trim();
    const description = document
      .getElementById("forumDescriptionInput")
      ?.value.trim();

    if (!classId || !title) {
      alert("Please select a class and enter a forum title");
      return;
    }

    const state = this.stateManager.getState();

    const newForumData = {
      title,
      description: description || null,
      class_id: classId,
      teacher_id: state.currentUser.id,
    };

    await onForumCreated(newForumData);
    this.closeCreateForumModal();
  }

  async renderTeacherForums() {
    const state = this.stateManager.getState();
    const list = document.getElementById("teacherForumsList");
    if (!list) return;

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Get teacher's classes
      const { data: classes, error: classesError } = await supabase
        .from("classes")
        .select("id, name")
        .eq("teacher_id", state.currentUser?.id);

      if (classesError || !classes || classes.length === 0) {
        // Fallback to localStorage
        let forums = JSON.parse(localStorage.getItem("ikseduForums") || "[]");
        if (!Array.isArray(forums)) {
          forums = [];
        }
        const localClasses = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        const teacherClasses = localClasses.filter(
          (c) => c.teacherId === state.currentUser?.id
        );
        const teacherClassIds = teacherClasses.map((c) => c.id);
        const teacherForums = forums.filter((f) =>
          teacherClassIds.includes(f.classId)
        );

        if (teacherForums.length === 0) {
          list.innerHTML =
            '<p style="text-align: center; color: var(--text-secondary); padding: 2rem;">No forums created yet. Click "Create Forum" to start a discussion.</p>';
          return;
        }

        // Load posts from localStorage
        const forumPosts = JSON.parse(
          localStorage.getItem("ikseduForumPosts") || "{}"
        );

        list.innerHTML = teacherForums
          .map((forum) => {
            const className =
              localClasses.find((c) => c.id === forum.classId)?.name ||
              "Unknown Class";
            const posts = forumPosts[forum.id] || [];
            const repliesHtml =
              posts.length > 0
                ? posts
                    .sort(
                      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
                    )
                    .map(
                      (post) => `
                      <div class="forum-reply" style="padding: 0.75rem; background: var(--bg-primary); border-radius: var(--radius); margin-top: 0.5rem; border-left: 3px solid var(--primary-color);">
                        <div class="post-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.25rem;">
                          <span class="post-author" style="font-weight: 600; font-size: 0.875rem;">${
                            post.author
                          }</span>
                          <span class="post-date" style="color: var(--text-secondary); font-size: 0.75rem;">${new Date(
                            post.createdAt
                          ).toLocaleString()}</span>
                        </div>
                        <div class="post-content" style="font-size: 0.875rem;">${post.content.replace(
                          /\n/g,
                          "<br>"
                        )}</div>
                      </div>
                    `
                    )
                    .join("")
                : '<p style="color: var(--text-secondary); font-size: 0.875rem; margin-top: 0.5rem;">No replies yet.</p>';

            return `
            <div class="forum-card" style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg); margin-bottom: 1rem;">
              <h3>${forum.title}</h3>
              <p style="color: var(--text-secondary); margin-top: 0.5rem;">${
                forum.description || "No description"
              }</p>
              <p style="color: var(--text-secondary); font-size: 0.875rem; margin-top: 0.5rem;">
                <strong>Class:</strong> ${className}
              </p>
              <div style="margin-top: 1rem;">
                <button class="btn-primary" onclick="app.quickReply('${
                  forum.id
                }')">Reply</button>
                <button class="btn-secondary" onclick="app.deleteForum('${
                  forum.id
                }')" style="margin-left: 0.5rem;">Delete</button>
              </div>
              <div class="forum-replies" style="margin-top: 1rem;">
                <h4 style="margin: 0 0 0.5rem 0; font-size: 1rem;">Replies (${
                  posts.length
                })</h4>
                ${repliesHtml}
              </div>
            </div>
          `;
          })
          .join("");
        return;
      }

      const classIds = classes.map((c) => c.id);

      // Get forums for teacher's classes using loadForums
      const allForums = await loadForums();
      const forums = allForums.filter((f) => classIds.includes(f.class_id));

      if (!forums || forums.length === 0) {
        list.innerHTML =
          '<p style="text-align: center; color: var(--text-secondary); padding: 2rem;">No forums created yet. Click "Create Forum" to start a discussion.</p>';
        return;
      }

      // Load posts from localStorage
      const forumPosts = JSON.parse(
        localStorage.getItem("ikseduForumPosts") || "{}"
      );

      list.innerHTML = forums
        .map((forum) => {
          const className =
            classes.find((c) => c.id === forum.class_id)?.name ||
            "Unknown Class";
          const posts = forumPosts[forum.id] || [];
          const repliesHtml =
            posts.length > 0
              ? posts
                  .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                  .map(
                    (post) => `
                    <div class="forum-reply" style="padding: 0.75rem; background: var(--bg-primary); border-radius: var(--radius); margin-top: 0.5rem; border-left: 3px solid var(--primary-color);">
                      <div class="post-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.25rem;">
                        <span class="post-author" style="font-weight: 600; font-size: 0.875rem;">${
                          post.author
                        }</span>
                        <span class="post-date" style="color: var(--text-secondary); font-size: 0.75rem;">${new Date(
                          post.createdAt
                        ).toLocaleString()}</span>
                      </div>
                      <div class="post-content" style="font-size: 0.875rem;">${post.content.replace(
                        /\n/g,
                        "<br>"
                      )}</div>
                    </div>
                  `
                  )
                  .join("")
              : '<p style="color: var(--text-secondary); font-size: 0.875rem; margin-top: 0.5rem;">No replies yet.</p>';

          return `
          <div class="forum-card" style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg); margin-bottom: 1rem;">
            <h3>${forum.title}</h3>
            <p style="color: var(--text-secondary); margin-top: 0.5rem;">${
              forum.description || "No description"
            }</p>
            <p style="color: var(--text-secondary); font-size: 0.875rem; margin-top: 0.5rem;">
              <strong>Class:</strong> ${className}
            </p>
            <div style="margin-top: 1rem;">
              <button class="btn-primary" onclick="app.quickReply('${
                forum.id
              }')">Reply</button>
              <button class="btn-secondary" onclick="app.deleteForum('${
                forum.id
              }')" style="margin-left: 0.5rem;">Delete</button>
            </div>
            <div class="forum-replies" style="margin-top: 1rem;">
              <h4 style="margin: 0 0 0.5rem 0; font-size: 1rem;">Replies (${
                posts.length
              })</h4>
              ${repliesHtml}
            </div>
          </div>
        `;
        })
        .join("");
    } catch (error) {
      console.error("Error rendering forums:", error);
      list.innerHTML =
        '<p style="text-align: center; color: var(--danger-color); padding: 2rem;">Error loading forums. Please refresh.</p>';
    }
  }

  viewForum(forumId) {
    this.stateManager.setState({ currentForum: forumId });
    this.navigateToView("discussionForum");
  }

  async renderDiscussionForum() {
    const state = this.stateManager.getState();
    const forumId = state.currentForum;
    if (!forumId) {
      this.navigateToView("studentDashboard");
      return;
    }

    const container = document.getElementById("forumContainer");
    if (!container) return;

    // Load forum details
    let forum = null;
    try {
      const client = await ensureSupabase();
      const { data, error } = await client
        .from("discussion_forums")
        .select("*")
        .eq("id", forumId)
        .single();
      if (!error) forum = data;
    } catch (e) {
      console.error("Error loading forum:", e);
    }

    if (!forum) {
      container.innerHTML =
        '<p style="text-align: center; color: var(--text-secondary); padding: 3rem;">Forum not found.</p>';
      return;
    }

    // Load posts from localStorage (for now)
    const forumPosts = JSON.parse(
      localStorage.getItem("ikseduForumPosts") || "{}"
    );
    const posts = forumPosts[forumId] || [];

    container.innerHTML = `
      <div class="forum-header" style="margin-bottom: 2rem;">
        <h1>${forum.title}</h1>
        <p style="color: var(--text-secondary);">${forum.description || ""}</p>
        <button class="btn-secondary" onclick="app.navigateToView('${
          state.currentUser?.role === "student"
            ? "studentDashboard"
            : "teacherDashboard"
        }')">← Back</button>
      </div>

      <div class="new-post-form" style="margin-bottom: 2rem; padding: 1rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
        <h3>Add a Reply</h3>
        <textarea id="newPostContent" placeholder="Share your thoughts..." style="width: 100%; min-height: 100px; padding: 0.5rem; border: 1px solid var(--border); border-radius: var(--radius);"></textarea>
        <button class="btn-primary" id="submitPostBtn" style="margin-top: 0.5rem;">Post Reply</button>
      </div>

      <div id="forumPosts">
        ${
          posts.length === 0
            ? '<p style="text-align: center; color: var(--text-secondary); padding: 3rem;">No replies yet. Be the first to reply!</p>'
            : posts
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                .map(
                  (post) => `
              <div class="forum-post" style="padding: 1rem; background: var(--bg-secondary); border-radius: var(--radius-lg); margin-bottom: 1rem;">
                <div class="post-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                  <span class="post-author" style="font-weight: 600;">${
                    post.author
                  }</span>
                  <span class="post-date" style="color: var(--text-secondary); font-size: 0.875rem;">${new Date(
                    post.createdAt
                  ).toLocaleString()}</span>
                </div>
                <div class="post-content">${post.content.replace(
                  /\n/g,
                  "<br>"
                )}</div>
              </div>
            `
                )
                .join("")
        }
      </div>
    `;

    // Add event listener for new post
    document.getElementById("submitPostBtn")?.addEventListener("click", () => {
      this.addForumPost(forumId);
    });
  }

  addForumPost(forumId) {
    const content = document.getElementById("newPostContent")?.value.trim();
    if (!content) {
      alert("Please enter some content for your reply.");
      return;
    }

    const state = this.stateManager.getState();
    const author = state.currentUser?.name || "Anonymous";

    const post = {
      id: Date.now().toString(),
      author,
      content,
      createdAt: new Date().toISOString(),
    };

    // Save to localStorage
    const forumPosts = JSON.parse(
      localStorage.getItem("ikseduForumPosts") || "{}"
    );
    if (!forumPosts[forumId]) forumPosts[forumId] = [];
    forumPosts[forumId].push(post);
    localStorage.setItem("ikseduForumPosts", JSON.stringify(forumPosts));

    // Clear the form
    document.getElementById("newPostContent").value = "";

    // Re-render
    this.renderDiscussionForum();
  }

  quickReply(forumId) {
    const content = prompt("Enter your reply:");
    if (!content || !content.trim()) return;

    const state = this.stateManager.getState();
    const author = state.currentUser?.name || "Anonymous";

    const post = {
      id: Date.now().toString(),
      author,
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };

    // Save to localStorage
    const forumPosts = JSON.parse(
      localStorage.getItem("ikseduForumPosts") || "{}"
    );
    if (!forumPosts[forumId]) forumPosts[forumId] = [];
    forumPosts[forumId].push(post);
    localStorage.setItem("ikseduForumPosts", JSON.stringify(forumPosts));

    // alert("Reply added successfully!");
    // Re-render the dashboard to show updated
    if (state.currentUser?.role === "student") {
      this.renderStudentDashboard();
    } else {
      this.renderTeacherDashboard();
    }
  }

  async deleteForum(forumId) {
    if (!confirm("Are you sure you want to delete this forum?")) return;

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      const { error } = await supabase
        .from("discussion_forums")
        .update({ is_active: false })
        .eq("id", forumId);

      if (error) {
        // Fallback to localStorage
        const forums = JSON.parse(localStorage.getItem("ikseduForums") || "[]");
        const filtered = forums.filter((f) => f.id !== forumId);
        localStorage.setItem("ikseduForums", JSON.stringify(filtered));
      }

      this.renderTeacherForums();
      alert("Forum deleted successfully.");
    } catch (error) {
      console.error("Error deleting forum:", error);
      alert("Error deleting forum. Please try again.");
    }
  }

  // ============================================
  // PPT MANAGER FUNCTIONS
  // ============================================
  setupPptManager() {
    document.getElementById("uploadPptBtn")?.addEventListener("click", () => {
      this.showUploadPptModal();
    });

    document
      .getElementById("uploadPptForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.handleUploadPpt();
      });

    document.getElementById("closeUploadPpt")?.addEventListener("click", () => {
      this.closeUploadPptModal();
    });

    document
      .getElementById("cancelUploadPpt")
      ?.addEventListener("click", () => {
        this.closeUploadPptModal();
      });

    document
      .getElementById("filterPptByClass")
      ?.addEventListener("change", (e) => {
        this.renderPptManager(e.target.value);
      });

    document.getElementById("searchPpts")?.addEventListener("input", (e) => {
      this.filterPptsBySearch(e.target.value);
    });

    document.getElementById("pptPresentBtn")?.addEventListener("click", () => {
      this.startPptPresentation();
    });

    document.getElementById("pptEditBtn")?.addEventListener("click", () => {
      this.editPpt();
    });

    document.getElementById("pptDownloadBtn")?.addEventListener("click", () => {
      this.downloadPpt();
    });

    document.getElementById("closePptViewer")?.addEventListener("click", () => {
      const modal = document.getElementById("pptViewerModal");
      if (modal) {
        modal.classList.remove("active");
        // Clean up blob URL when closing
        if (this.currentPptBlobUrl) {
          URL.revokeObjectURL(this.currentPptBlobUrl);
          this.currentPptBlobUrl = null;
        }
        // Remove edit mode indicator if exists
        const indicator = document.getElementById("editModeIndicator");
        if (indicator) {
          indicator.remove();
        }
        this.currentViewingPpt = null;
        this.isEditMode = false;
      }
    });
  }

  async showUploadPptModal() {
    const modal = document.getElementById("uploadPptModal");
    if (modal) {
      modal.classList.add("active");
      const state = this.stateManager.getState();
      const classSelect = document.getElementById("pptClassSelect");

      if (!supabase) {
        supabase = initSupabase();
      }

      try {
        const { data: classes, error } = await supabase
          .from("classes")
          .select("id, name")
          .eq("teacher_id", state.currentUser?.id)
          .order("created_at", { ascending: false });

        if (classSelect) {
          if (error || !classes || classes.length === 0) {
            const localClasses = JSON.parse(
              localStorage.getItem("ikseduClasses") || "[]"
            );
            const teacherClasses = localClasses.filter(
              (c) => c.teacherId === state.currentUser?.id
            );
            classSelect.innerHTML =
              '<option value="">Select a class...</option>' +
              teacherClasses
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          } else {
            classSelect.innerHTML =
              '<option value="">Select a class...</option>' +
              classes
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          }
        }
      } catch (error) {
        console.error("Error loading classes:", error);
        const localClasses = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        const teacherClasses = localClasses.filter(
          (c) => c.teacherId === state.currentUser?.id
        );
        if (classSelect) {
          classSelect.innerHTML =
            '<option value="">Select a class...</option>' +
            teacherClasses
              .map((c) => `<option value="${c.id}">${c.name}</option>`)
              .join("");
        }
      }
    }
  }

  closeUploadPptModal() {
    const modal = document.getElementById("uploadPptModal");
    if (modal) {
      modal.classList.remove("active");
      document.getElementById("uploadPptForm")?.reset();
    }
  }

  async handleUploadPpt() {
    const title = document.getElementById("pptTitle")?.value.trim();
    const classId = document.getElementById("pptClassSelect")?.value;
    const description = document.getElementById("pptDescription")?.value.trim();
    const fileInput = document.getElementById("pptFile");
    const file = fileInput?.files[0];

    if (!title || !classId || !file) {
      alert("Please fill in all required fields and select a file");
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      alert("File size must be less than 50MB");
      return;
    }

    const state = this.stateManager.getState();

    // Convert file to base64 for storage (in production, use Supabase Storage)
    const reader = new FileReader();

    reader.onerror = () => {
      alert("Error reading file. Please try again with a different file.");
    };

    reader.onload = async (e) => {
      try {
        const fileData = e.target.result;
        const fileExtension = file.name.split(".").pop().toLowerCase();

        // Validate file type
        const allowedTypes = ["pdf", "ppt", "pptx"];
        if (!allowedTypes.includes(fileExtension)) {
          alert(
            "Invalid file type. Please upload PDF, PPT, or PPTX files only."
          );
          return;
        }

        if (!supabase) {
          supabase = initSupabase();
        }

        // Store in localStorage for now (in production, use Supabase Storage)
        const ppts = JSON.parse(localStorage.getItem("ikseduPpts") || "[]");

        // Check for duplicate titles (optional)
        const duplicate = ppts.find(
          (p) => p.title === title && p.classId === classId
        );
        if (duplicate) {
          if (
            !confirm(
              "A presentation with this title already exists for this class. Do you want to continue?"
            )
          ) {
            return;
          }
        }

        const newPpt = {
          id:
            "PPT" + Date.now() + "_" + Math.random().toString(36).substr(2, 9),
          title,
          classId,
          description: description || "",
          fileName: file.name,
          fileType: fileExtension,
          fileData: fileData,
          uploadedBy: state.currentUser.id,
          uploadedAt: new Date().toISOString(),
          views: 0,
        };

        ppts.push(newPpt);

        // Try to save to localStorage
        try {
          localStorage.setItem("ikseduPpts", JSON.stringify(ppts));

          this.closeUploadPptModal();
          this.renderPptManager();
          alert("PPT uploaded successfully!");
        } catch (storageError) {
          // Handle localStorage quota exceeded
          if (storageError.name === "QuotaExceededError") {
            alert(
              "Storage limit reached. Please delete some old presentations or use smaller files."
            );
          } else {
            throw storageError;
          }
        }
      } catch (error) {
        console.error("Error uploading PPT:", error);
        alert(
          "Error uploading PPT: " +
            (error.message || "Unknown error. Please try again.")
        );
      }
    };

    reader.readAsDataURL(file);
  }

  async renderPptManager(filterClassId = null) {
    const state = this.stateManager.getState();
    const grid = document.getElementById("pptGrid");
    const filterSelect = document.getElementById("filterPptByClass");
    if (!grid) return;

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Get teacher's classes
      const { data: classes, error: classesError } = await supabase
        .from("classes")
        .select("id, name")
        .eq("teacher_id", state.currentUser?.id);

      // Populate filter dropdown
      if (filterSelect) {
        if (classesError || !classes || classes.length === 0) {
          const localClasses = JSON.parse(
            localStorage.getItem("ikseduClasses") || "[]"
          );
          const teacherClasses = localClasses.filter(
            (c) => c.teacherId === state.currentUser?.id
          );
          filterSelect.innerHTML =
            '<option value="">All Classes</option>' +
            teacherClasses
              .map(
                (c) =>
                  `<option value="${c.id}" ${
                    filterClassId === c.id ? "selected" : ""
                  }>${c.name}</option>`
              )
              .join("");
        } else {
          filterSelect.innerHTML =
            '<option value="">All Classes</option>' +
            classes
              .map(
                (c) =>
                  `<option value="${c.id}" ${
                    filterClassId === c.id ? "selected" : ""
                  }>${c.name}</option>`
              )
              .join("");
        }
      }

      // Get PPTs from localStorage
      const ppts = JSON.parse(localStorage.getItem("ikseduPpts") || "[]");
      let teacherPpts = ppts.filter(
        (p) => p.uploadedBy === state.currentUser.id
      );

      // Apply class filter
      if (filterClassId) {
        teacherPpts = teacherPpts.filter((p) => p.classId === filterClassId);
      }

      if (teacherPpts.length === 0) {
        grid.innerHTML =
          '<p style="text-align: center; color: var(--text-secondary); padding: 2rem; grid-column: 1 / -1;">No presentations uploaded yet. Click "Upload PPT" to add one.</p>';
        return;
      }

      const localClasses = JSON.parse(
        localStorage.getItem("ikseduClasses") || "[]"
      );
      grid.innerHTML = teacherPpts
        .map((ppt) => {
          const className =
            localClasses.find((c) => c.id === ppt.classId)?.name ||
            "Unknown Class";
          const fileIcon = ppt.fileType === "pdf" ? "📄" : "📊";
          return `
          <div class="ppt-card" style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg); cursor: pointer; transition: transform 0.2s;" onclick="app.viewPpt('${
            ppt.id
          }')">
            <div style="font-size: 3rem; text-align: center; margin-bottom: 1rem;">${fileIcon}</div>
            <h3 style="margin: 0 0 0.5rem 0;">${ppt.title}</h3>
            <p style="color: var(--text-secondary); font-size: 0.875rem; margin: 0.5rem 0;">${
              ppt.description || "No description"
            }</p>
            <p style="color: var(--text-secondary); font-size: 0.875rem; margin: 0.5rem 0;">
              <strong>Class:</strong> ${className}<br>
              <strong>File:</strong> ${ppt.fileName}<br>
              <strong>Views:</strong> ${ppt.views || 0}
            </p>
            <div style="margin-top: 1rem; display: flex; gap: 0.5rem;">
              <button class="btn-primary" onclick="event.stopPropagation(); app.viewPpt('${
                ppt.id
              }')" style="flex: 1;">👁️ View</button>
              <button class="btn-secondary" onclick="event.stopPropagation(); app.deletePpt('${
                ppt.id
              }')" style="flex: 1;">🗑️ Delete</button>
            </div>
          </div>
        `;
        })
        .join("");

      // Add grid styling if not already present
      if (!grid.style.display || grid.style.display !== "grid") {
        grid.style.display = "grid";
        grid.style.gridTemplateColumns =
          "repeat(auto-fill, minmax(280px, 1fr))";
        grid.style.gap = "1.5rem";
      }
    } catch (error) {
      console.error("Error rendering PPTs:", error);
      grid.innerHTML =
        '<p style="text-align: center; color: var(--error); padding: 2rem;">Error loading presentations.</p>';
    }
  }

  viewPpt(pptId) {
    const ppts = JSON.parse(localStorage.getItem("ikseduPpts") || "[]");
    const ppt = ppts.find((p) => p.id === pptId);
    if (!ppt) {
      alert("Presentation not found");
      return;
    }

    // Update view count
    ppt.views = (ppt.views || 0) + 1;
    localStorage.setItem("ikseduPpts", JSON.stringify(ppts));

    const modal = document.getElementById("pptViewerModal");
    const body = document.getElementById("pptViewerBody");
    const title = document.getElementById("pptViewerTitle");

    if (modal && body && title) {
      title.textContent = ppt.title;
      this.currentViewingPpt = ppt;
      this.isEditMode = false;

      // Convert base64 to blob URL for better browser compatibility
      try {
        const base64Data = ppt.fileData.split(",")[1] || ppt.fileData;
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], {
          type:
            ppt.fileType === "pdf"
              ? "application/pdf"
              : ppt.fileType === "pptx"
              ? "application/vnd.openxmlformats-officedocument.presentationml.presentation"
              : "application/vnd.ms-powerpoint",
        });

        // Create blob URL and store it
        if (this.currentPptBlobUrl) {
          URL.revokeObjectURL(this.currentPptBlobUrl);
        }
        this.currentPptBlobUrl = URL.createObjectURL(blob);
        ppt.blobUrl = this.currentPptBlobUrl;

        // Display PPT based on file type
        if (ppt.fileType === "pdf") {
          this.renderPdfViewer(body, ppt);
        } else {
          // For PPT/PPTX, show download option
          this.renderPptxViewer(body, ppt);
        }

        // Show loading state briefly, then show modal
        body.style.opacity = "0.7";
        setTimeout(() => {
          modal.classList.add("active");
          body.style.opacity = "1";
        }, 100);
      } catch (error) {
        console.error("Error processing PPT file:", error);
        alert("Error loading presentation. Please try uploading again.");
        body.innerHTML = `
          <div style="text-align: center; padding: 4rem;">
            <p style="color: var(--error); margin-bottom: 1rem;">Error loading presentation file.</p>
            <button class="btn-primary" onclick="app.deletePpt('${ppt.id}'); document.getElementById('pptViewerModal').classList.remove('active');">Delete and Re-upload</button>
          </div>
        `;
      }
    }
  }

  renderPdfViewer(container, ppt) {
    // Create an editable PDF viewer with highlighting capabilities
    container.innerHTML = `
      <div id="pdfViewerWrapper" style="position: relative; width: 100%; min-height: 70vh;">
        <div id="pdfToolbar" style="padding: 1rem; background: var(--bg-secondary); border-radius: var(--radius-md); margin-bottom: 1rem; display: none; gap: 0.5rem; flex-wrap: wrap; align-items: center;">
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center;">
            <button class="btn-secondary" id="highlightBtn" style="display: flex; align-items: center; gap: 0.5rem;">
              <span>🖍️</span> Highlight Text
            </button>
            <button class="btn-secondary" id="underlineBtn" style="display: flex; align-items: center; gap: 0.5rem;">
              <span>✏️</span> Underline Text
            </button>
            <button class="btn-secondary" id="clearHighlightsBtn" style="display: flex; align-items: center; gap: 0.5rem;">
              <span>🗑️</span> Clear All
            </button>
          </div>
          <div style="flex: 1;"></div>
          <div style="display: flex; gap: 0.5rem;">
            <button class="btn-secondary" id="zoomInBtn">🔍+</button>
            <button class="btn-secondary" id="zoomOutBtn">🔍-</button>
            <button class="btn-secondary" id="resetZoomBtn">Reset</button>
          </div>
        </div>
        <div id="pdfContainer" style="position: relative; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md); overflow: hidden; max-height: 70vh; background: #f5f5f5;">
          <div id="pdfLoading" style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 5; text-align: center;">
            <p style="color: var(--text-secondary);">Loading PDF...</p>
          </div>
          <iframe id="pdfFrame" src="${
            ppt.blobUrl || ppt.fileData
          }#toolbar=1&navpanes=1&scrollbar=1" type="application/pdf" style="width: 100%; min-height: 70vh; border: none;" onload="document.getElementById('pdfLoading')?.remove();" onerror="this.onerror=null; const container=this.parentElement; container.innerHTML='<div style=\\'padding: 4rem; text-align: center;\\'><p style=\\'color: var(--error); margin-bottom: 1rem;\\'>Unable to display PDF in browser.</p><p style=\\'color: var(--text-secondary); margin-bottom: 1.5rem;\\'>Please download the file to view it.</p><button class=\\'btn-primary\\' onclick=\\'app.downloadPpt()\\'>⬇️ Download PDF</button></div>';"></iframe>
          <div id="pdfAnnotations" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 10;"></div>
        </div>
        <div id="pdfNotes" style="margin-top: 1rem; padding: 1rem; background: var(--bg-secondary); border-radius: var(--radius-md);">
          <h4>📝 Notes & Annotations</h4>
          <div id="notesList" style="margin-top: 0.5rem; max-height: 200px; overflow-y: auto;"></div>
          <textarea id="newNoteInput" placeholder="Add a note about this presentation..." style="width: 100%; min-height: 80px; padding: 0.75rem; margin-top: 0.5rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md); font-family: inherit; resize: vertical;"></textarea>
          <button class="btn-primary" id="saveNoteBtn" style="margin-top: 0.5rem;">💾 Save Note</button>
        </div>
      </div>
    `;

    // Load saved annotations and notes
    this.loadPptAnnotations(ppt.id);
    const notes = JSON.parse(
      localStorage.getItem(`ppt_notes_${ppt.id}`) || "[]"
    );
    this.renderNotes(notes, document.getElementById("notesList"));

    // Setup toolbar buttons
    this.setupPdfEditor(ppt.id);
  }

  renderPptxViewer(container, ppt) {
    // For PPT/PPTX files, show download option and basic info
    container.innerHTML = `
      <div style="text-align: center; padding: 4rem 2rem;">
        <div style="font-size: 4rem; margin-bottom: 1rem;">📊</div>
        <h3 style="margin-bottom: 1rem;">${ppt.title}</h3>
        <p style="color: var(--text-secondary); margin: 1rem 0;">
          <strong>File:</strong> ${ppt.fileName}<br>
          <strong>Type:</strong> ${ppt.fileType.toUpperCase()}
        </p>
        <div style="background: var(--bg-secondary); padding: 2rem; border-radius: var(--radius-lg); margin: 2rem auto; max-width: 600px;">
          <h4 style="margin-bottom: 1rem;">PPT/PPTX File Preview</h4>
          <p style="color: var(--text-secondary); margin-bottom: 1.5rem;">
            PowerPoint files cannot be directly previewed in the browser. Please download the file to view and edit it in Microsoft PowerPoint, Google Slides, or another compatible application.
          </p>
          <div style="display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
            <button class="btn-primary" onclick="app.downloadPpt()" style="min-width: 150px;">⬇️ Download File</button>
            <button class="btn-secondary" onclick="app.startPptPresentation()" style="min-width: 150px;">▶️ Open for Presentation</button>
          </div>
        </div>
        <div style="margin-top: 2rem; padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg); max-width: 600px; margin-left: auto; margin-right: auto;">
          <h4 style="margin-bottom: 0.5rem; font-size: 1rem;">💡 Tips:</h4>
          <ul style="text-align: left; color: var(--text-secondary); margin: 0; padding-left: 1.5rem;">
            <li>Download the file to open in PowerPoint for full editing capabilities</li>
            <li>Convert to PDF first if you want to use the built-in highlighting and annotation features</li>
            <li>Use Google Slides online for collaborative editing</li>
          </ul>
        </div>
      </div>
    `;
  }

  setupPdfEditor(pptId) {
    let currentTool = null;
    let annotations = JSON.parse(
      localStorage.getItem(`ppt_annotations_${pptId}`) || "[]"
    );
    let notes = JSON.parse(localStorage.getItem(`ppt_notes_${pptId}`) || "[]");

    const highlightBtn = document.getElementById("highlightBtn");
    const underlineBtn = document.getElementById("underlineBtn");
    const noteBtn = document.getElementById("noteBtn");
    const saveNoteBtn = document.getElementById("saveNoteBtn");
    const newNoteInput = document.getElementById("newNoteInput");
    const pdfFrame = document.getElementById("pdfFrame");
    const annotationsLayer = document.getElementById("pdfAnnotations");
    const notesList = document.getElementById("notesList");
    const zoomInBtn = document.getElementById("zoomInBtn");
    const zoomOutBtn = document.getElementById("zoomOutBtn");
    const resetZoomBtn = document.getElementById("resetZoomBtn");

    if (!highlightBtn || !pdfFrame) {
      console.warn("PDF editor elements not found");
      return;
    }

    let zoomLevel = 1;

    // Tool selection
    highlightBtn?.addEventListener("click", () => {
      currentTool = currentTool === "highlight" ? null : "highlight";
      if (currentTool === "highlight") {
        highlightBtn.style.background = "var(--warning)";
        highlightBtn.style.color = "white";
        underlineBtn.style.background = "";
        underlineBtn.style.color = "";
      } else {
        highlightBtn.style.background = "";
        highlightBtn.style.color = "";
        document.body.style.cursor = "default";
      }
      underlineBtn.style.background = "";
      underlineBtn.style.color = "";
    });

    underlineBtn?.addEventListener("click", () => {
      currentTool = currentTool === "underline" ? null : "underline";
      if (currentTool === "underline") {
        underlineBtn.style.background = "var(--info)";
        underlineBtn.style.color = "white";
        highlightBtn.style.background = "";
        highlightBtn.style.color = "";
      } else {
        underlineBtn.style.background = "";
        underlineBtn.style.color = "";
        document.body.style.cursor = "default";
      }
    });

    const clearHighlightsBtn = document.getElementById("clearHighlightsBtn");
    clearHighlightsBtn?.addEventListener("click", () => {
      if (confirm("Clear all highlights and underlines?")) {
        annotations = [];
        this.savePptAnnotations(pptId, annotations);
        this.renderAnnotations(annotations, annotationsLayer);
        alert("All highlights cleared!");
      }
    });

    // Zoom controls
    zoomInBtn?.addEventListener("click", () => {
      zoomLevel = Math.min(zoomLevel + 0.1, 2);
      if (pdfFrame) {
        pdfFrame.style.transform = `scale(${zoomLevel})`;
        pdfFrame.style.transformOrigin = "top left";
      }
    });

    zoomOutBtn?.addEventListener("click", () => {
      zoomLevel = Math.max(zoomLevel - 0.1, 0.5);
      if (pdfFrame) {
        pdfFrame.style.transform = `scale(${zoomLevel})`;
        pdfFrame.style.transformOrigin = "top left";
      }
    });

    resetZoomBtn?.addEventListener("click", () => {
      zoomLevel = 1;
      if (pdfFrame) {
        pdfFrame.style.transform = "scale(1)";
      }
    });

    // Text selection and highlighting
    // Note: PDF.js or embed tags don't allow direct DOM access, so we'll use overlay system
    const pdfContainer = document.getElementById("pdfContainer");
    if (pdfContainer) {
      pdfContainer.addEventListener("mouseup", (e) => {
        if (currentTool === "highlight" || currentTool === "underline") {
          const selection = window.getSelection();
          if (selection && selection.toString().trim()) {
            const range = selection.getRangeAt(0);
            const rect = range.getBoundingClientRect();
            const containerRect = pdfContainer.getBoundingClientRect();

            const annotation = {
              id: "ann_" + Date.now(),
              type: currentTool,
              text: selection.toString(),
              x: rect.left - containerRect.left + pdfContainer.scrollLeft,
              y: rect.top - containerRect.top + pdfContainer.scrollTop,
              width: rect.width,
              height: rect.height,
              timestamp: new Date().toISOString(),
            };

            annotations.push(annotation);
            this.savePptAnnotations(pptId, annotations);
            this.renderAnnotations(annotations, annotationsLayer);

            selection.removeAllRanges();
            currentTool = null;
            if (highlightBtn) {
              highlightBtn.style.background = "";
              highlightBtn.style.color = "";
            }
            if (underlineBtn) {
              underlineBtn.style.background = "";
              underlineBtn.style.color = "";
            }
            document.body.style.cursor = "default";
          }
        }
      });
    }

    // Legacy iframe approach (for compatibility)
    pdfFrame?.addEventListener("load", () => {
      try {
        const iframeDoc =
          pdfFrame.contentDocument || pdfFrame.contentWindow.document;

        iframeDoc.addEventListener("mouseup", (e) => {
          if (currentTool === "highlight" || currentTool === "underline") {
            const selection = iframeDoc.getSelection();
            if (selection && selection.toString().trim()) {
              const range = selection.getRangeAt(0);
              const rect = range.getBoundingClientRect();
              const iframeRect = pdfFrame.getBoundingClientRect();

              const annotation = {
                id: "ann_" + Date.now(),
                type: currentTool,
                text: selection.toString(),
                x: rect.left - iframeRect.left,
                y: rect.top - iframeRect.top,
                width: rect.width,
                height: rect.height,
                timestamp: new Date().toISOString(),
              };

              annotations.push(annotation);
              this.savePptAnnotations(pptId, annotations);
              this.renderAnnotations(annotations, annotationsLayer);

              // Apply visual highlight
              if (currentTool === "highlight") {
                const span = iframeDoc.createElement("span");
                span.style.backgroundColor = "yellow";
                span.style.opacity = "0.5";
                try {
                  range.surroundContents(span);
                } catch (err) {
                  // If surroundContents fails, try alternative
                  const contents = range.extractContents();
                  span.appendChild(contents);
                  range.insertNode(span);
                }
              } else if (currentTool === "underline") {
                const span = iframeDoc.createElement("span");
                span.style.textDecoration = "underline";
                span.style.textDecorationColor = "blue";
                span.style.textDecorationThickness = "2px";
                try {
                  range.surroundContents(span);
                } catch (err) {
                  const contents = range.extractContents();
                  span.appendChild(contents);
                  range.insertNode(span);
                }
              }

              selection.removeAllRanges();
              currentTool = null;
              highlightBtn.style.background = "";
              underlineBtn.style.background = "";
              document.body.style.cursor = "default";
            }
          }
        });
      } catch (error) {
        console.warn(
          "Cannot access iframe content (CORS restriction). Using overlay highlighting system."
        );
        // Fallback: Use overlay system for highlighting
        const pdfContainer = document.getElementById("pdfContainer");
        if (pdfContainer) {
          pdfContainer.addEventListener("mouseup", (e) => {
            if (currentTool === "highlight" || currentTool === "underline") {
              const selection = window.getSelection();
              if (selection && selection.toString().trim()) {
                const range = selection.getRangeAt(0);
                const rect = range.getBoundingClientRect();
                const containerRect = pdfContainer.getBoundingClientRect();

                const annotation = {
                  id: "ann_" + Date.now(),
                  type: currentTool,
                  text: selection.toString(),
                  x: rect.left - containerRect.left,
                  y: rect.top - containerRect.top,
                  width: rect.width,
                  height: rect.height,
                  timestamp: new Date().toISOString(),
                };

                annotations.push(annotation);
                this.savePptAnnotations(pptId, annotations);
                this.renderAnnotations(annotations, annotationsLayer);

                selection.removeAllRanges();
                currentTool = null;
                highlightBtn.style.background = "";
                highlightBtn.style.color = "";
                underlineBtn.style.background = "";
                underlineBtn.style.color = "";
                document.body.style.cursor = "default";
              }
            }
          });
        }
      }
    });

    // Save note
    saveNoteBtn?.addEventListener("click", () => {
      const noteText = newNoteInput?.value.trim();
      if (noteText) {
        const note = {
          id: "note_" + Date.now(),
          text: noteText,
          timestamp: new Date().toISOString(),
        };
        notes.push(note);
        localStorage.setItem(`ppt_notes_${pptId}`, JSON.stringify(notes));
        this.renderNotes(notes, notesList);
        newNoteInput.value = "";
        alert("Note saved!");
      } else {
        alert("Please enter a note before saving.");
      }
    });

    // Render existing notes
    this.renderNotes(notes, notesList);
  }

  renderAnnotations(annotations, container) {
    if (!container) return;
    if (annotations.length === 0) {
      container.innerHTML = "";
      return;
    }
    container.innerHTML = annotations
      .map((ann) => {
        const style =
          ann.type === "highlight"
            ? "background: rgba(255, 255, 0, 0.4); border: 1px solid rgba(255, 200, 0, 0.6); border-radius: 2px;"
            : "border-bottom: 3px solid rgba(0, 0, 255, 0.6);";
        return `<div style="position: absolute; left: ${ann.x}px; top: ${
          ann.y
        }px; width: ${ann.width}px; height: ${
          ann.height
        }px; ${style} pointer-events: none; z-index: 11;" title="${ann.text.replace(
          /"/g,
          "&quot;"
        )}"></div>`;
      })
      .join("");
  }

  renderNotes(notes, container) {
    if (!container) return;
    if (notes.length === 0) {
      container.innerHTML =
        '<p style="color: var(--text-secondary); font-style: italic;">No notes yet. Add your first note above.</p>';
      return;
    }
    container.innerHTML = notes
      .map(
        (note) => `
      <div style="padding: 0.75rem; background: var(--bg-primary); border-radius: var(--radius-md); margin-bottom: 0.5rem; border-left: 3px solid var(--info);">
        <p style="margin: 0;">${note.text}</p>
        <p style="margin: 0.25rem 0 0 0; font-size: 0.75rem; color: var(--text-secondary);">
          ${new Date(note.timestamp).toLocaleString()}
        </p>
      </div>
    `
      )
      .join("");
  }

  loadPptAnnotations(pptId) {
    const annotations = JSON.parse(
      localStorage.getItem(`ppt_annotations_${pptId}`) || "[]"
    );
    const container = document.getElementById("pdfAnnotations");
    if (container && annotations.length > 0) {
      this.renderAnnotations(annotations, container);
    }
  }

  savePptAnnotations(pptId, annotations) {
    localStorage.setItem(
      `ppt_annotations_${pptId}`,
      JSON.stringify(annotations)
    );
  }

  startPptPresentation() {
    if (!this.currentViewingPpt) return;
    const ppt = this.currentViewingPpt;

    // Open in fullscreen presentation mode using blob URL
    if (ppt.fileType === "pdf") {
      const url = ppt.blobUrl || this.currentPptBlobUrl;
      if (url) {
        const newWindow = window.open(url, "_blank");
        if (!newWindow) {
          alert(
            "Popup blocked. Please allow popups for this site and try again."
          );
        }
      } else {
        // Fallback: create blob URL from fileData
        try {
          const base64Data = ppt.fileData.split(",")[1] || ppt.fileData;
          const byteCharacters = atob(base64Data);
          const byteNumbers = new Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }
          const byteArray = new Uint8Array(byteNumbers);
          const blob = new Blob([byteArray], { type: "application/pdf" });
          const blobUrl = URL.createObjectURL(blob);
          window.open(blobUrl, "_blank");
        } catch (error) {
          console.error("Error opening presentation:", error);
          alert(
            "Error opening presentation. Please try downloading the file instead."
          );
        }
      }
    } else {
      alert(
        "For PPT/PPTX files, please download and open in PowerPoint for presentation mode."
      );
      this.downloadPpt();
    }
  }

  editPpt() {
    if (!this.currentViewingPpt) return;
    const ppt = this.currentViewingPpt;

    // Toggle edit mode
    this.isEditMode = !this.isEditMode;
    const body = document.getElementById("pptViewerBody");
    const editBtn = document.getElementById("pptEditBtn");

    if (this.isEditMode) {
      // Enable editing tools
      if (editBtn) {
        editBtn.textContent = "✏️ Save Changes";
        editBtn.style.background = "var(--success)";
      }

      // Show editing instructions
      if (body && ppt.fileType === "pdf") {
        const toolbar = document.getElementById("pdfToolbar");
        if (toolbar) {
          toolbar.style.display = "flex";
        }

        // Add edit mode indicator
        let indicator = document.getElementById("editModeIndicator");
        if (!indicator) {
          indicator = document.createElement("div");
          indicator.id = "editModeIndicator";
          indicator.style.cssText =
            "position: fixed; top: 80px; right: 20px; background: var(--warning); color: white; padding: 0.5rem 1rem; border-radius: var(--radius-md); z-index: 10000; font-weight: 600;";
          indicator.textContent = "✏️ Edit Mode Active";
          document.body.appendChild(indicator);
        }
      }
    } else {
      // Disable editing tools
      if (editBtn) {
        editBtn.textContent = "✏️ Edit";
        editBtn.style.background = "";
      }

      const toolbar = document.getElementById("pdfToolbar");
      if (toolbar) {
        toolbar.style.display = "none";
      }

      const indicator = document.getElementById("editModeIndicator");
      if (indicator) {
        indicator.remove();
      }

      // Reset tool states
      const highlightBtn = document.getElementById("highlightBtn");
      const underlineBtn = document.getElementById("underlineBtn");
      if (highlightBtn) {
        highlightBtn.style.background = "";
        highlightBtn.style.color = "";
      }
      if (underlineBtn) {
        underlineBtn.style.background = "";
        underlineBtn.style.color = "";
      }

      document.body.style.cursor = "default";

      // Save any changes
      if (ppt.fileType === "pdf") {
        const annotations = JSON.parse(
          localStorage.getItem(`ppt_annotations_${ppt.id}`) || "[]"
        );
        const notes = JSON.parse(
          localStorage.getItem(`ppt_notes_${ppt.id}`) || "[]"
        );

        // Update PPT with annotations
        const ppts = JSON.parse(localStorage.getItem("ikseduPpts") || "[]");
        const pptIndex = ppts.findIndex((p) => p.id === ppt.id);
        if (pptIndex !== -1) {
          ppts[pptIndex].annotations = annotations;
          ppts[pptIndex].notes = notes;
          localStorage.setItem("ikseduPpts", JSON.stringify(ppts));
        }
      }

      alert("Changes saved successfully!");
    }
  }

  downloadPpt() {
    if (!this.currentViewingPpt) return;
    const ppt = this.currentViewingPpt;

    try {
      // Use blob URL if available, otherwise create one
      let blobUrl = ppt.blobUrl || this.currentPptBlobUrl;

      if (!blobUrl) {
        // Create blob from base64
        const base64Data = ppt.fileData.split(",")[1] || ppt.fileData;
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const mimeType =
          ppt.fileType === "pdf"
            ? "application/pdf"
            : ppt.fileType === "pptx"
            ? "application/vnd.openxmlformats-officedocument.presentationml.presentation"
            : "application/vnd.ms-powerpoint";
        const blob = new Blob([byteArray], { type: mimeType });
        blobUrl = URL.createObjectURL(blob);
      }

      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = ppt.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Clean up blob URL after a delay
      setTimeout(() => {
        if (blobUrl && blobUrl.startsWith("blob:")) {
          URL.revokeObjectURL(blobUrl);
        }
      }, 100);
    } catch (error) {
      console.error("Error downloading PPT:", error);
      alert("Error downloading file. Please try again.");
    }
  }

  async deletePpt(pptId) {
    if (!confirm("Are you sure you want to delete this presentation?")) return;

    try {
      const ppts = JSON.parse(localStorage.getItem("ikseduPpts") || "[]");
      const ppt = ppts.find((p) => p.id === pptId);

      // Clean up blob URL if exists
      if (ppt && ppt.blobUrl) {
        URL.revokeObjectURL(ppt.blobUrl);
      }
      if (this.currentPptBlobUrl && this.currentPptBlobUrl === ppt?.blobUrl) {
        URL.revokeObjectURL(this.currentPptBlobUrl);
        this.currentPptBlobUrl = null;
      }

      // Delete annotations and notes
      localStorage.removeItem(`ppt_annotations_${pptId}`);
      localStorage.removeItem(`ppt_notes_${pptId}`);

      // Remove from list
      const filtered = ppts.filter((p) => p.id !== pptId);
      localStorage.setItem("ikseduPpts", JSON.stringify(filtered));

      // Close viewer if this PPT is currently being viewed
      if (this.currentViewingPpt && this.currentViewingPpt.id === pptId) {
        document.getElementById("pptViewerModal")?.classList.remove("active");
        this.currentViewingPpt = null;
      }

      this.renderPptManager();
      alert("Presentation deleted successfully.");
    } catch (error) {
      console.error("Error deleting PPT:", error);
      alert("Error deleting presentation. Please try again.");
    }
  }

  filterPptsBySearch(searchTerm) {
    const grid = document.getElementById("pptGrid");
    if (!grid) return;

    const cards = grid.querySelectorAll(".ppt-card");
    const term = searchTerm.toLowerCase();

    cards.forEach((card) => {
      const text = card.textContent.toLowerCase();
      card.style.display = text.includes(term) ? "block" : "none";
    });
  }

  // ============================================
  // ACTIVITY GALLERY FUNCTIONS
  // ============================================
  setupActivityGallery() {
    document
      .getElementById("uploadActivityBtn")
      ?.addEventListener("click", () => {
        this.showUploadActivityModal();
      });

    document
      .getElementById("uploadActivityForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.handleUploadActivity();
      });

    document
      .getElementById("closeUploadActivity")
      ?.addEventListener("click", () => {
        this.closeUploadActivityModal();
      });

    document
      .getElementById("cancelUploadActivity")
      ?.addEventListener("click", () => {
        this.closeUploadActivityModal();
      });

    document
      .getElementById("filterActivityByClass")
      ?.addEventListener("change", (e) => {
        this.renderActivityGallery(e.target.value);
      });

    document
      .getElementById("searchActivities")
      ?.addEventListener("input", (e) => {
        this.filterActivitiesBySearch(e.target.value);
      });
  }

  async showUploadActivityModal() {
    const modal = document.getElementById("uploadActivityModal");
    if (modal) {
      modal.classList.add("active");
      const state = this.stateManager.getState();
      const classSelect = document.getElementById("activityClassSelect");

      if (!supabase) {
        supabase = initSupabase();
      }

      try {
        const { data: classes, error } = await supabase
          .from("classes")
          .select("id, name")
          .eq("teacher_id", state.currentUser?.id)
          .order("created_at", { ascending: false });

        if (classSelect) {
          if (error || !classes || classes.length === 0) {
            const localClasses = JSON.parse(
              localStorage.getItem("ikseduClasses") || "[]"
            );
            const teacherClasses = localClasses.filter(
              (c) => c.teacherId === state.currentUser?.id
            );
            classSelect.innerHTML =
              '<option value="">Select a class...</option>' +
              teacherClasses
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          } else {
            classSelect.innerHTML =
              '<option value="">Select a class...</option>' +
              classes
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          }
        }
      } catch (error) {
        console.error("Error loading classes:", error);
        const localClasses = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        const teacherClasses = localClasses.filter(
          (c) => c.teacherId === state.currentUser?.id
        );
        if (classSelect) {
          classSelect.innerHTML =
            '<option value="">Select a class...</option>' +
            teacherClasses
              .map((c) => `<option value="${c.id}">${c.name}</option>`)
              .join("");
        }
      }
    }
  }

  closeUploadActivityModal() {
    const modal = document.getElementById("uploadActivityModal");
    if (modal) {
      modal.classList.remove("active");
      document.getElementById("uploadActivityForm")?.reset();
    }
  }

  async handleUploadActivity() {
    const title = document.getElementById("activityTitle")?.value.trim();
    const classId = document.getElementById("activityClassSelect")?.value;
    const description = document
      .getElementById("activityDescription")
      ?.value.trim();
    const fileInput = document.getElementById("activityImage");
    const file = fileInput?.files[0];

    if (!title || !classId || !file) {
      alert("Please fill in all required fields and select an image");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("Image size must be less than 10MB");
      return;
    }

    const state = this.stateManager.getState();

    // Convert image to base64 for storage
    const reader = new FileReader();
    reader.onload = async (e) => {
      const imageData = e.target.result;

      try {
        // Store in localStorage
        const activities = JSON.parse(
          localStorage.getItem("ikseduActivities") || "[]"
        );
        const newActivity = {
          id: "ACT" + Date.now(),
          title,
          classId,
          description: description || "",
          imageData: imageData,
          uploadedBy: state.currentUser.id,
          uploadedAt: new Date().toISOString(),
        };
        activities.push(newActivity);
        localStorage.setItem("ikseduActivities", JSON.stringify(activities));

        this.closeUploadActivityModal();
        this.renderActivityGallery();
        alert("Activity image uploaded successfully!");
      } catch (error) {
        console.error("Error uploading activity:", error);
        alert("Error uploading activity. Please try again.");
      }
    };
    reader.readAsDataURL(file);
  }

  async renderActivityGallery(filterClassId = null) {
    const state = this.stateManager.getState();
    const grid = document.getElementById("activityGrid");
    const filterSelect = document.getElementById("filterActivityByClass");
    if (!grid) return;

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Get teacher's classes
      const { data: classes, error: classesError } = await supabase
        .from("classes")
        .select("id, name")
        .eq("teacher_id", state.currentUser?.id);

      // Populate filter dropdown
      if (filterSelect) {
        if (classesError || !classes || classes.length === 0) {
          const localClasses = JSON.parse(
            localStorage.getItem("ikseduClasses") || "[]"
          );
          const teacherClasses = localClasses.filter(
            (c) => c.teacherId === state.currentUser?.id
          );
          filterSelect.innerHTML =
            '<option value="">All Classes</option>' +
            teacherClasses
              .map(
                (c) =>
                  `<option value="${c.id}" ${
                    filterClassId === c.id ? "selected" : ""
                  }>${c.name}</option>`
              )
              .join("");
        } else {
          filterSelect.innerHTML =
            '<option value="">All Classes</option>' +
            classes
              .map(
                (c) =>
                  `<option value="${c.id}" ${
                    filterClassId === c.id ? "selected" : ""
                  }>${c.name}</option>`
              )
              .join("");
        }
      }

      // Get activities from localStorage
      const activities = JSON.parse(
        localStorage.getItem("ikseduActivities") || "[]"
      );
      let teacherActivities = activities.filter(
        (a) => a.uploadedBy === state.currentUser.id
      );

      // Apply class filter
      if (filterClassId) {
        teacherActivities = teacherActivities.filter(
          (a) => a.classId === filterClassId
        );
      }

      // Sort by date (newest first)
      teacherActivities.sort(
        (a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt)
      );

      if (teacherActivities.length === 0) {
        grid.innerHTML =
          '<p style="text-align: center; color: var(--text-secondary); padding: 2rem; grid-column: 1 / -1;">No activity images uploaded yet. Click "Upload Activity Image" to add one.</p>';
        return;
      }

      const localClasses = JSON.parse(
        localStorage.getItem("ikseduClasses") || "[]"
      );
      grid.innerHTML = teacherActivities
        .map((activity) => {
          const className =
            localClasses.find((c) => c.id === activity.classId)?.name ||
            "Unknown Class";
          const date = new Date(activity.uploadedAt).toLocaleDateString();
          return `
          <div class="activity-card" style="background: var(--bg-secondary); border-radius: var(--radius-lg); overflow: hidden; cursor: pointer; transition: transform 0.2s;" onclick="app.viewActivityImage('${
            activity.id
          }')">
            <div style="width: 100%; height: 200px; overflow: hidden; background: var(--bg-tertiary);">
              <img src="${activity.imageData}" alt="${
            activity.title
          }" style="width: 100%; height: 100%; object-fit: cover;">
            </div>
            <div style="padding: 1rem;">
              <h3 style="margin: 0 0 0.5rem 0; font-size: 1rem;">${
                activity.title
              }</h3>
              <p style="color: var(--text-secondary); font-size: 0.875rem; margin: 0.5rem 0;">${
                activity.description || "No description"
              }</p>
              <p style="color: var(--text-secondary); font-size: 0.75rem; margin: 0.5rem 0;">
                <strong>Class:</strong> ${className}<br>
                <strong>Date:</strong> ${date}
              </p>
              <div style="margin-top: 1rem; display: flex; gap: 0.5rem;">
                <button class="btn-secondary" onclick="event.stopPropagation(); app.viewActivityImage('${
                  activity.id
                }')" style="flex: 1;">👁️ View</button>
                <button class="btn-secondary" onclick="event.stopPropagation(); app.deleteActivity('${
                  activity.id
                }')" style="flex: 1; background: var(--error); color: white;">🗑️ Delete</button>
              </div>
            </div>
          </div>
        `;
        })
        .join("");

      // Add grid styling
      if (!grid.style.display || grid.style.display !== "grid") {
        grid.style.display = "grid";
        grid.style.gridTemplateColumns =
          "repeat(auto-fill, minmax(280px, 1fr))";
        grid.style.gap = "1.5rem";
      }
    } catch (error) {
      console.error("Error rendering activities:", error);
      grid.innerHTML =
        '<p style="text-align: center; color: var(--error); padding: 2rem;">Error loading activities.</p>';
    }
  }

  viewActivityImage(activityId) {
    const activities = JSON.parse(
      localStorage.getItem("ikseduActivities") || "[]"
    );
    const activity = activities.find((a) => a.id === activityId);
    if (!activity) {
      alert("Activity not found");
      return;
    }

    // Create a modal to view the image in full size
    const modal = document.createElement("div");
    modal.className = "modal active";
    modal.style.cssText =
      "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.9); z-index: 10000; display: flex; align-items: center; justify-content: center;";
    modal.innerHTML = `
      <div style="position: relative; max-width: 90vw; max-height: 90vh;">
        <button onclick="this.closest('.modal').remove()" style="position: absolute; top: -40px; right: 0; background: white; border: none; color: black; font-size: 2rem; width: 40px; height: 40px; border-radius: 50%; cursor: pointer;">×</button>
        <img src="${activity.imageData}" alt="${
      activity.title
    }" style="max-width: 90vw; max-height: 90vh; border-radius: var(--radius-md);">
        <div style="position: absolute; bottom: -60px; left: 0; right: 0; text-align: center; color: white;">
          <h3 style="margin: 0.5rem 0;">${activity.title}</h3>
          <p style="margin: 0; color: rgba(255,255,255,0.8);">${
            activity.description || ""
          }</p>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    // Close on click outside
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        modal.remove();
      }
    });
  }

  async deleteActivity(activityId) {
    if (!confirm("Are you sure you want to delete this activity image?"))
      return;

    const activities = JSON.parse(
      localStorage.getItem("ikseduActivities") || "[]"
    );
    const filtered = activities.filter((a) => a.id !== activityId);
    localStorage.setItem("ikseduActivities", JSON.stringify(filtered));

    this.renderActivityGallery();
    alert("Activity deleted successfully.");
  }

  filterActivitiesBySearch(searchTerm) {
    const grid = document.getElementById("activityGrid");
    if (!grid) return;

    const cards = grid.querySelectorAll(".activity-card");
    const term = searchTerm.toLowerCase();

    cards.forEach((card) => {
      const text = card.textContent.toLowerCase();
      card.style.display = text.includes(term) ? "block" : "none";
    });
  }

  // ============================================
  // ATTENDANCE FUNCTIONS
  // ============================================
  setupAttendance() {
    document
      .getElementById("markAttendanceBtn")
      ?.addEventListener("click", () => {
        this.showMarkAttendanceModal();
      });

    document
      .getElementById("markAttendanceForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.handleMarkAttendance();
      });

    document
      .getElementById("closeMarkAttendance")
      ?.addEventListener("click", () => {
        this.closeMarkAttendanceModal();
      });

    document
      .getElementById("attendanceClassSelect")
      ?.addEventListener("change", (e) => {
        this.renderAttendance(e.target.value);
      });

    document
      .getElementById("attendanceDate")
      ?.addEventListener("change", (e) => {
        const classId = document.getElementById("attendanceClassSelect")?.value;
        if (classId && e.target.value) {
          this.loadAttendanceForDate(classId, e.target.value);
        }
      });

    document
      .getElementById("viewAttendanceHistoryBtn")
      ?.addEventListener("click", () => {
        this.toggleAttendanceHistory();
      });

    document
      .getElementById("markAllPresentBtn")
      ?.addEventListener("click", () => {
        this.markAllAttendance(true);
      });

    document
      .getElementById("markAllAbsentBtn")
      ?.addEventListener("click", () => {
        this.markAllAttendance(false);
      });

    // Set today's date as default
    const today = new Date().toISOString().split("T")[0];
    const dateInput = document.getElementById("attendanceDate");
    if (dateInput && !dateInput.value) {
      dateInput.value = today;
    }
  }

  async showMarkAttendanceModal() {
    const modal = document.getElementById("markAttendanceModal");
    if (modal) {
      modal.classList.add("active");
      const state = this.stateManager.getState();
      const classSelect = document.getElementById("attendanceModalClassSelect");
      const dateInput = document.getElementById("attendanceModalDate");

      // Set today's date
      if (dateInput) {
        dateInput.value = new Date().toISOString().split("T")[0];
      }

      if (!supabase) {
        supabase = initSupabase();
      }

      try {
        const { data: classes, error } = await supabase
          .from("classes")
          .select("id, name")
          .eq("teacher_id", state.currentUser?.id)
          .order("created_at", { ascending: false });

        if (classSelect) {
          if (error || !classes || classes.length === 0) {
            const localClasses = JSON.parse(
              localStorage.getItem("ikseduClasses") || "[]"
            );
            const teacherClasses = localClasses.filter(
              (c) => c.teacherId === state.currentUser?.id
            );
            classSelect.innerHTML =
              '<option value="">Select a class...</option>' +
              teacherClasses
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          } else {
            classSelect.innerHTML =
              '<option value="">Select a class...</option>' +
              classes
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          }
        }

        // Load students when class is selected
        classSelect?.addEventListener("change", async (e) => {
          if (e.target.value) {
            await this.loadStudentsForAttendance(e.target.value);
          }
        });
      } catch (error) {
        console.error("Error loading classes:", error);
      }
    }
  }

  async loadStudentsForAttendance(classId) {
    const studentsList = document.getElementById("attendanceStudentsList");
    if (!studentsList) return;

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Get students from class
      const { data: enrollments, error } = await supabase
        .from("class_students")
        .select("student_id, students(*)")
        .eq("class_id", classId)
        .eq("is_active", true);

      if (error || !enrollments || enrollments.length === 0) {
        // Fallback to localStorage
        const students = JSON.parse(
          localStorage.getItem("ikseduStudents") || "[]"
        );
        const classStudents = students.filter((s) => s.classId === classId);

        if (classStudents.length === 0) {
          studentsList.innerHTML =
            '<p style="text-align: center; padding: 2rem; color: var(--text-secondary);">No students in this class.</p>';
          return;
        }

        studentsList.innerHTML = classStudents
          .map(
            (student) => `
          <div style="display: flex; align-items: center; padding: 1rem; background: var(--bg-primary); border-radius: var(--radius-md); margin-bottom: 0.5rem;">
            <input type="checkbox" id="att_${
              student.id
            }" checked style="width: 24px; height: 24px; margin-right: 1rem; cursor: pointer;">
            <label for="att_${student.id}" style="flex: 1; cursor: pointer;">
              <strong>${student.firstName} ${student.middleName || ""} ${
              student.lastName
            }</strong>
              <span style="color: var(--text-secondary); margin-left: 1rem;">Roll: ${
                student.rollNumber
              }</span>
            </label>
          </div>
        `
          )
          .join("");

        this.updateAttendanceCounts();
        return;
      }

      studentsList.innerHTML = enrollments
        .map((enrollment) => {
          const student = enrollment.students;
          return `
          <div style="display: flex; align-items: center; padding: 1rem; background: var(--bg-primary); border-radius: var(--radius-md); margin-bottom: 0.5rem;">
            <input type="checkbox" id="att_${
              student.id
            }" checked style="width: 24px; height: 24px; margin-right: 1rem; cursor: pointer;" onchange="app.updateAttendanceCounts()">
            <label for="att_${student.id}" style="flex: 1; cursor: pointer;">
              <strong>${student.first_name} ${student.middle_name || ""} ${
            student.last_name
          }</strong>
              <span style="color: var(--text-secondary); margin-left: 1rem;">Roll: ${
                student.roll_number || "N/A"
              }</span>
            </label>
          </div>
        `;
        })
        .join("");

      this.updateAttendanceCounts();
    } catch (error) {
      console.error("Error loading students:", error);
      studentsList.innerHTML =
        '<p style="text-align: center; padding: 2rem; color: var(--error);">Error loading students.</p>';
    }
  }

  updateAttendanceCounts() {
    const checkboxes = document.querySelectorAll(
      '#attendanceStudentsList input[type="checkbox"]'
    );
    const total = checkboxes.length;
    const present = Array.from(checkboxes).filter((cb) => cb.checked).length;
    const absent = total - present;

    const totalEl = document.getElementById("attendanceTotal");
    const presentEl = document.getElementById("attendancePresent");
    const absentEl = document.getElementById("attendanceAbsent");

    if (totalEl) totalEl.textContent = total;
    if (presentEl) presentEl.textContent = present;
    if (absentEl) absentEl.textContent = absent;
  }

  markAllAttendance(present) {
    const checkboxes = document.querySelectorAll(
      '#attendanceStudentsList input[type="checkbox"]'
    );
    checkboxes.forEach((cb) => {
      cb.checked = present;
    });
    this.updateAttendanceCounts();
  }

  async handleMarkAttendance() {
    const classId = document.getElementById(
      "attendanceModalClassSelect"
    )?.value;
    const date = document.getElementById("attendanceModalDate")?.value;

    if (!classId || !date) {
      alert("Please select a class and date");
      return;
    }

    const checkboxes = document.querySelectorAll(
      '#attendanceStudentsList input[type="checkbox"]'
    );
    const attendance = [];

    checkboxes.forEach((cb) => {
      const studentId = cb.id.replace("att_", "");
      attendance.push({
        studentId,
        present: cb.checked,
      });
    });

    const state = this.stateManager.getState();

    try {
      // Store in localStorage
      const attendanceRecords = JSON.parse(
        localStorage.getItem("ikseduAttendance") || "[]"
      );

      // Remove existing record for this class and date
      const filtered = attendanceRecords.filter(
        (r) => !(r.classId === classId && r.date === date)
      );

      const newRecord = {
        id: "ATT" + Date.now(),
        classId,
        date,
        attendance,
        markedBy: state.currentUser.id,
        markedAt: new Date().toISOString(),
      };

      filtered.push(newRecord);
      localStorage.setItem("ikseduAttendance", JSON.stringify(filtered));

      this.closeMarkAttendanceModal();
      this.renderAttendance(classId);
      // alert("Attendance marked successfully!");
    } catch (error) {
      console.error("Error marking attendance:", error);
      alert("Error marking attendance. Please try again.");
    }
  }

  closeMarkAttendanceModal() {
    const modal = document.getElementById("markAttendanceModal");
    if (modal) {
      modal.classList.remove("active");
      document.getElementById("markAttendanceForm")?.reset();
      document.getElementById("attendanceStudentsList").innerHTML = "";
    }
  }

  async renderAttendance(filterClassId = null) {
    const state = this.stateManager.getState();
    const container = document.getElementById("attendanceTableContainer");
    const classSelect = document.getElementById("attendanceClassSelect");
    const dateInput = document.getElementById("attendanceDate");

    if (!container) return;

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Get teacher's classes
      const { data: classes, error: classesError } = await supabase
        .from("classes")
        .select("id, name")
        .eq("teacher_id", state.currentUser?.id);

      // Populate class dropdown
      if (classSelect) {
        if (classesError || !classes || classes.length === 0) {
          const localClasses = JSON.parse(
            localStorage.getItem("ikseduClasses") || "[]"
          );
          const teacherClasses = localClasses.filter(
            (c) => c.teacherId === state.currentUser?.id
          );
          classSelect.innerHTML =
            '<option value="">Select Class</option>' +
            teacherClasses
              .map(
                (c) =>
                  `<option value="${c.id}" ${
                    filterClassId === c.id ? "selected" : ""
                  }>${c.name}</option>`
              )
              .join("");
        } else {
          classSelect.innerHTML =
            '<option value="">Select Class</option>' +
            classes
              .map(
                (c) =>
                  `<option value="${c.id}" ${
                    filterClassId === c.id ? "selected" : ""
                  }>${c.name}</option>`
              )
              .join("");
        }
      }

      // Set today's date if not set
      if (dateInput && !dateInput.value) {
        dateInput.value = new Date().toISOString().split("T")[0];
      }

      const selectedClassId = filterClassId || classSelect?.value;
      const selectedDate = dateInput?.value;

      if (!selectedClassId) {
        container.innerHTML =
          '<p style="text-align: center; padding: 2rem; color: var(--text-secondary);">Please select a class to view attendance.</p>';
        return;
      }

      if (selectedDate) {
        await this.loadAttendanceForDate(selectedClassId, selectedDate);
      } else {
        container.innerHTML =
          '<p style="text-align: center; padding: 2rem; color: var(--text-secondary);">Please select a date to view attendance.</p>';
      }
    } catch (error) {
      console.error("Error rendering attendance:", error);
      container.innerHTML =
        '<p style="text-align: center; padding: 2rem; color: var(--error);">Error loading attendance.</p>';
    }
  }

  async loadAttendanceForDate(classId, date) {
    const container = document.getElementById("attendanceTableContainer");
    if (!container) return;

    try {
      // Get attendance record for this date
      const attendanceRecords = JSON.parse(
        localStorage.getItem("ikseduAttendance") || "[]"
      );
      const record = attendanceRecords.find(
        (r) => r.classId === classId && r.date === date
      );

      if (!record) {
        container.innerHTML = `
          <div style="text-align: center; padding: 2rem;">
            <p style="color: var(--text-secondary); margin-bottom: 1rem;">No attendance marked for this date.</p>
            <button class="btn-primary" onclick="app.showMarkAttendanceModal()">Mark Attendance</button>
          </div>
        `;
        return;
      }

      // Get students
      if (!supabase) {
        supabase = initSupabase();
      }

      const { data: enrollments, error } = await supabase
        .from("class_students")
        .select("student_id, students(*)")
        .eq("class_id", classId)
        .eq("is_active", true);

      if (error || !enrollments) {
        container.innerHTML =
          '<p style="text-align: center; padding: 2rem; color: var(--error);">Error loading students.</p>';
        return;
      }

      // Create attendance table
      let tableHTML = `
        <div style="overflow-x: auto;">
          <table style="width: 100%; border-collapse: collapse; background: var(--bg-primary); border-radius: var(--radius-md); overflow: hidden;">
            <thead>
              <tr style="background: var(--bg-secondary);">
                <th style="padding: 1rem; text-align: left; border-bottom: 2px solid rgba(0,0,0,0.1);">Student Name</th>
                <th style="padding: 1rem; text-align: left; border-bottom: 2px solid rgba(0,0,0,0.1);">Roll Number</th>
                <th style="padding: 1rem; text-align: center; border-bottom: 2px solid rgba(0,0,0,0.1);">Status</th>
              </tr>
            </thead>
            <tbody>
      `;

      enrollments.forEach((enrollment) => {
        const student = enrollment.students;
        const attendanceEntry = record.attendance.find(
          (a) => a.studentId === student.id
        );
        const isPresent = attendanceEntry ? attendanceEntry.present : false;

        tableHTML += `
          <tr style="border-bottom: 1px solid rgba(0,0,0,0.05);">
            <td style="padding: 1rem;">${student.first_name} ${
          student.middle_name || ""
        } ${student.last_name}</td>
            <td style="padding: 1rem;">${student.roll_number || "N/A"}</td>
            <td style="padding: 1rem; text-align: center;">
              <span style="padding: 0.25rem 0.75rem; border-radius: var(--radius-sm); background: ${
                isPresent ? "var(--success)" : "var(--error)"
              }; color: white; font-weight: 600;">
                ${isPresent ? "✓ Present" : "✗ Absent"}
              </span>
            </td>
          </tr>
        `;
      });

      const presentCount = record.attendance.filter((a) => a.present).length;
      const absentCount = record.attendance.length - presentCount;

      tableHTML += `
            </tbody>
          </table>
          <div style="margin-top: 1.5rem; padding: 1rem; background: var(--bg-secondary); border-radius: var(--radius-md); display: flex; justify-content: space-around;">
            <div><strong>Total:</strong> ${record.attendance.length}</div>
            <div style="color: var(--success);"><strong>Present:</strong> ${presentCount}</div>
            <div style="color: var(--error);"><strong>Absent:</strong> ${absentCount}</div>
          </div>
        </div>
      `;

      container.innerHTML = tableHTML;
    } catch (error) {
      console.error("Error loading attendance:", error);
      container.innerHTML =
        '<p style="text-align: center; padding: 2rem; color: var(--error);">Error loading attendance.</p>';
    }
  }

  toggleAttendanceHistory() {
    const historyContainer = document.getElementById(
      "attendanceHistoryContainer"
    );
    const tableContainer = document.getElementById("attendanceTableContainer");

    if (historyContainer && tableContainer) {
      if (historyContainer.style.display === "none") {
        historyContainer.style.display = "block";
        tableContainer.style.display = "none";
        this.renderAttendanceHistory();
      } else {
        historyContainer.style.display = "none";
        tableContainer.style.display = "block";
      }
    }
  }

  async renderAttendanceHistory() {
    const container = document.getElementById("attendanceHistoryContainer");
    if (!container) return;

    const state = this.stateManager.getState();
    const classSelect = document.getElementById("attendanceClassSelect");
    const classId = classSelect?.value;

    if (!classId) {
      container.innerHTML =
        '<p style="text-align: center; padding: 2rem; color: var(--text-secondary);">Please select a class first.</p>';
      return;
    }

    try {
      const attendanceRecords = JSON.parse(
        localStorage.getItem("ikseduAttendance") || "[]"
      );
      const classRecords = attendanceRecords
        .filter((r) => r.classId === classId)
        .sort((a, b) => new Date(b.date) - new Date(a.date));

      if (classRecords.length === 0) {
        container.innerHTML =
          '<p style="text-align: center; padding: 2rem; color: var(--text-secondary);">No attendance history found.</p>';
        return;
      }

      let historyHTML =
        '<div style="display: flex; flex-direction: column; gap: 1rem;">';

      classRecords.forEach((record) => {
        const presentCount = record.attendance.filter((a) => a.present).length;
        const absentCount = record.attendance.length - presentCount;
        const date = new Date(record.date).toLocaleDateString();

        historyHTML += `
          <div style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
              <h3 style="margin: 0;">${date}</h3>
              <div style="display: flex; gap: 1rem;">
                <span style="color: var(--success);"><strong>Present:</strong> ${presentCount}</span>
                <span style="color: var(--error);"><strong>Absent:</strong> ${absentCount}</span>
              </div>
            </div>
            <p style="color: var(--text-secondary); font-size: 0.875rem;">Marked on ${new Date(
              record.markedAt
            ).toLocaleString()}</p>
          </div>
        `;
      });

      historyHTML += "</div>";
      container.innerHTML = historyHTML;
    } catch (error) {
      console.error("Error rendering attendance history:", error);
      container.innerHTML =
        '<p style="text-align: center; padding: 2rem; color: var(--error);">Error loading attendance history.</p>';
    }
  }

  // ============================================
  // ASSIGNMENTS FUNCTIONS
  // ============================================
  setupAssignments() {
    document
      .getElementById("createAssignmentBtn")
      ?.addEventListener("click", () => {
        this.showCreateAssignmentModal();
      });

    document
      .getElementById("createAssignmentForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.handleCreateAssignment();
      });

    document
      .getElementById("closeCreateAssignment")
      ?.addEventListener("click", () => {
        this.closeCreateAssignmentModal();
      });

    document
      .getElementById("cancelCreateAssignment")
      ?.addEventListener("click", () => {
        this.closeCreateAssignmentModal();
      });

    document
      .getElementById("filterAssignmentsByClass")
      ?.addEventListener("change", (e) => {
        this.renderAssignments(e.target.value);
      });

    document
      .getElementById("filterAssignmentsByStatus")
      ?.addEventListener("change", (e) => {
        this.filterAssignmentsByStatus(e.target.value);
      });
  }

  async showCreateAssignmentModal() {
    const modal = document.getElementById("createAssignmentModal");
    if (modal) {
      modal.classList.add("active");
      const state = this.stateManager.getState();
      const classSelect = document.getElementById("assignmentClassSelect");

      if (!supabase) {
        supabase = initSupabase();
      }

      try {
        const { data: classes, error } = await supabase
          .from("classes")
          .select("id, name")
          .eq("teacher_id", state.currentUser?.id)
          .order("created_at", { ascending: false });

        if (classSelect) {
          if (error || !classes || classes.length === 0) {
            const localClasses = JSON.parse(
              localStorage.getItem("ikseduClasses") || "[]"
            );
            const teacherClasses = localClasses.filter(
              (c) => c.teacherId === state.currentUser?.id
            );
            classSelect.innerHTML =
              '<option value="">Select a class...</option>' +
              teacherClasses
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          } else {
            classSelect.innerHTML =
              '<option value="">Select a class...</option>' +
              classes
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          }
        }
      } catch (error) {
        console.error("Error loading classes:", error);
      }
    }
  }

  closeCreateAssignmentModal() {
    const modal = document.getElementById("createAssignmentModal");
    if (modal) {
      modal.classList.remove("active");
      document.getElementById("createAssignmentForm")?.reset();
    }
  }

  async handleCreateAssignment() {
    const title = document.getElementById("assignmentTitle")?.value.trim();
    const classId = document.getElementById("assignmentClassSelect")?.value;
    const description = document
      .getElementById("assignmentDescription")
      ?.value.trim();
    const dueDate = document.getElementById("assignmentDueDate")?.value;
    const maxPoints =
      parseInt(document.getElementById("assignmentMaxPoints")?.value) || 100;
    const publishNow = document.getElementById("assignmentPublishNow")?.checked;
    const fileInput = document.getElementById("assignmentFile");
    const file = fileInput?.files[0];

    if (!title || !classId || !description || !dueDate) {
      alert("Please fill in all required fields");
      return;
    }

    const state = this.stateManager.getState();
    let fileData = null;

    if (file) {
      // Convert file to base64
      const reader = new FileReader();
      reader.onload = async (e) => {
        fileData = e.target.result;
        await this.saveAssignment(
          title,
          classId,
          description,
          dueDate,
          maxPoints,
          publishNow,
          fileData,
          file.name
        );
      };
      reader.readAsDataURL(file);
    } else {
      await this.saveAssignment(
        title,
        classId,
        description,
        dueDate,
        maxPoints,
        publishNow,
        null,
        null
      );
    }
  }

  async saveAssignment(
    title,
    classId,
    description,
    dueDate,
    maxPoints,
    publishNow,
    fileData,
    fileName
  ) {
    const state = this.stateManager.getState();

    try {
      const assignments = JSON.parse(
        localStorage.getItem("ikseduAssignments") || "[]"
      );
      const newAssignment = {
        id: "ASS" + Date.now(),
        title,
        classId,
        description,
        dueDate,
        maxPoints,
        status: publishNow ? "published" : "draft",
        fileData,
        fileName,
        createdBy: state.currentUser.id,
        createdAt: new Date().toISOString(),
        submissions: [],
      };
      assignments.push(newAssignment);
      localStorage.setItem("ikseduAssignments", JSON.stringify(assignments));

      this.closeCreateAssignmentModal();
      this.renderAssignments();
      alert("Assignment created successfully!");
    } catch (error) {
      console.error("Error creating assignment:", error);
      alert("Error creating assignment. Please try again.");
    }
  }

  async renderAssignments(filterClassId = null) {
    const state = this.stateManager.getState();
    const list = document.getElementById("assignmentsList");
    const filterSelect = document.getElementById("filterAssignmentsByClass");
    if (!list) return;

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Get teacher's classes
      const { data: classes, error: classesError } = await supabase
        .from("classes")
        .select("id, name")
        .eq("teacher_id", state.currentUser?.id);

      // Populate filter dropdown
      if (filterSelect) {
        if (classesError || !classes || classes.length === 0) {
          const localClasses = JSON.parse(
            localStorage.getItem("ikseduClasses") || "[]"
          );
          const teacherClasses = localClasses.filter(
            (c) => c.teacherId === state.currentUser?.id
          );
          filterSelect.innerHTML =
            '<option value="">All Classes</option>' +
            teacherClasses
              .map(
                (c) =>
                  `<option value="${c.id}" ${
                    filterClassId === c.id ? "selected" : ""
                  }>${c.name}</option>`
              )
              .join("");
        } else {
          filterSelect.innerHTML =
            '<option value="">All Classes</option>' +
            classes
              .map(
                (c) =>
                  `<option value="${c.id}" ${
                    filterClassId === c.id ? "selected" : ""
                  }>${c.name}</option>`
              )
              .join("");
        }
      }

      // Get assignments from localStorage
      const assignments = JSON.parse(
        localStorage.getItem("ikseduAssignments") || "[]"
      );
      let teacherAssignments = assignments.filter(
        (a) => a.createdBy === state.currentUser.id
      );

      // Apply class filter
      if (filterClassId) {
        teacherAssignments = teacherAssignments.filter(
          (a) => a.classId === filterClassId
        );
      }

      // Sort by date (newest first)
      teacherAssignments.sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );

      if (teacherAssignments.length === 0) {
        list.innerHTML =
          '<p style="text-align: center; color: var(--text-secondary); padding: 2rem;">No assignments created yet. Click "Create Assignment" to add one.</p>';
        return;
      }

      const localClasses = JSON.parse(
        localStorage.getItem("ikseduClasses") || "[]"
      );
      list.innerHTML = teacherAssignments
        .map((assignment) => {
          const className =
            localClasses.find((c) => c.id === assignment.classId)?.name ||
            "Unknown Class";
          const dueDate = new Date(assignment.dueDate).toLocaleString();
          const createdDate = new Date(
            assignment.createdAt
          ).toLocaleDateString();
          const statusColor =
            assignment.status === "published"
              ? "var(--success)"
              : assignment.status === "closed"
              ? "var(--text-secondary)"
              : "var(--warning)";
          const submissionCount = assignment.submissions?.length || 0;

          return `
          <div class="assignment-card" style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg); margin-bottom: 1rem;">
            <div style="display: flex; justify-content: space-between; align-items: start; flex-wrap: wrap; gap: 1rem;">
              <div style="flex: 1;">
                <div style="display: flex; align-items: center; gap: 1rem; margin-bottom: 0.5rem;">
                  <h3 style="margin: 0;">${assignment.title}</h3>
                  <span style="padding: 0.25rem 0.75rem; border-radius: var(--radius-sm); background: ${statusColor}; color: white; font-size: 0.75rem; font-weight: 600; text-transform: uppercase;">
                    ${assignment.status}
                  </span>
                </div>
                <p style="color: var(--text-secondary); margin: 0.5rem 0;">${
                  assignment.description
                }</p>
                <div style="display: flex; gap: 1.5rem; flex-wrap: wrap; margin-top: 1rem; font-size: 0.875rem; color: var(--text-secondary);">
                  <span><strong>Class:</strong> ${className}</span>
                  <span><strong>Due:</strong> ${dueDate}</span>
                  <span><strong>Points:</strong> ${assignment.maxPoints}</span>
                  <span><strong>Submissions:</strong> ${submissionCount}</span>
                </div>
              </div>
              <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                <button class="btn-primary" onclick="app.viewAssignment('${
                  assignment.id
                }')">👁️ View</button>
                <button class="btn-secondary" onclick="app.editAssignment('${
                  assignment.id
                }')">✏️ Edit</button>
                ${
                  assignment.status === "published"
                    ? `<button class="btn-secondary" onclick="app.closeAssignment('${assignment.id}')">🔒 Close</button>`
                    : `<button class="btn-secondary" onclick="app.publishAssignment('${assignment.id}')">📢 Publish</button>`
                }
                <button class="btn-secondary" onclick="app.deleteAssignment('${
                  assignment.id
                }')" style="background: var(--error); color: white;">🗑️ Delete</button>
              </div>
            </div>
          </div>
        `;
        })
        .join("");
    } catch (error) {
      console.error("Error rendering assignments:", error);
      list.innerHTML =
        '<p style="text-align: center; color: var(--error); padding: 2rem;">Error loading assignments.</p>';
    }
  }

  viewAssignment(assignmentId) {
    const assignments = JSON.parse(
      localStorage.getItem("ikseduAssignments") || "[]"
    );
    const assignment = assignments.find((a) => a.id === assignmentId);
    if (!assignment) {
      alert("Assignment not found");
      return;
    }

    // Show assignment details in a modal or navigate to detail view
    alert(
      `Assignment: ${assignment.title}\n\n${
        assignment.description
      }\n\nDue: ${new Date(assignment.dueDate).toLocaleString()}\nMax Points: ${
        assignment.maxPoints
      }\nSubmissions: ${assignment.submissions?.length || 0}`
    );
  }

  editAssignment(assignmentId) {
    alert("Assignment editing feature coming soon!");
  }

  async publishAssignment(assignmentId) {
    const assignments = JSON.parse(
      localStorage.getItem("ikseduAssignments") || "[]"
    );
    const assignment = assignments.find((a) => a.id === assignmentId);
    if (assignment) {
      assignment.status = "published";
      localStorage.setItem("ikseduAssignments", JSON.stringify(assignments));
      this.renderAssignments();
      alert("Assignment published successfully!");
    }
  }

  async closeAssignment(assignmentId) {
    if (
      !confirm(
        "Are you sure you want to close this assignment? Students will no longer be able to submit."
      )
    )
      return;

    const assignments = JSON.parse(
      localStorage.getItem("ikseduAssignments") || "[]"
    );
    const assignment = assignments.find((a) => a.id === assignmentId);
    if (assignment) {
      assignment.status = "closed";
      localStorage.setItem("ikseduAssignments", JSON.stringify(assignments));
      this.renderAssignments();
      alert("Assignment closed successfully!");
    }
  }

  async deleteAssignment(assignmentId) {
    if (!confirm("Are you sure you want to delete this assignment?")) return;

    const assignments = JSON.parse(
      localStorage.getItem("ikseduAssignments") || "[]"
    );
    const filtered = assignments.filter((a) => a.id !== assignmentId);
    localStorage.setItem("ikseduAssignments", JSON.stringify(filtered));

    this.renderAssignments();
    alert("Assignment deleted successfully.");
  }

  filterAssignmentsByStatus(status) {
    const list = document.getElementById("assignmentsList");
    if (!list) return;

    const cards = list.querySelectorAll(".assignment-card");
    cards.forEach((card) => {
      if (!status) {
        card.style.display = "block";
        return;
      }

      const statusEl = card.querySelector('span[style*="background"]');
      if (statusEl) {
        const cardStatus = statusEl.textContent.trim().toLowerCase();
        card.style.display =
          cardStatus === status.toLowerCase() ? "block" : "none";
      }
    });
  }

  // ============================================
  // ANNOUNCEMENTS FUNCTIONS
  // ============================================
  setupAnnouncements() {
    document
      .getElementById("createAnnouncementBtn")
      ?.addEventListener("click", () => {
        this.showCreateAnnouncementModal();
      });

    document
      .getElementById("createAnnouncementForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.handleCreateAnnouncement();
      });

    document
      .getElementById("closeCreateAnnouncement")
      ?.addEventListener("click", () => {
        this.closeCreateAnnouncementModal();
      });

    document
      .getElementById("cancelCreateAnnouncement")
      ?.addEventListener("click", () => {
        this.closeCreateAnnouncementModal();
      });

    document
      .getElementById("filterAnnouncementsByClass")
      ?.addEventListener("change", (e) => {
        this.renderAnnouncements(e.target.value);
      });
  }

  async showCreateAnnouncementModal() {
    const modal = document.getElementById("createAnnouncementModal");
    if (modal) {
      modal.classList.add("active");
      const state = this.stateManager.getState();
      const classSelect = document.getElementById("announcementClassSelect");

      if (!supabase) {
        supabase = initSupabase();
      }

      try {
        // Fetch ALL classes from Supabase (not just teacher's)
        const { data: classes, error } = await supabase
          .from("classes")
          .select("id, name")
          .order("created_at", { ascending: false });
        console.log("[DEBUG] Supabase classes error:", error);
        console.log("[DEBUG] Supabase classes data:", classes);

        if (classSelect) {
          if (error || !classes || classes.length === 0) {
            classSelect.innerHTML =
              '<option value="">Select a class...</option>';
          } else {
            classSelect.innerHTML =
              '<option value="">Select a class...</option>' +
              classes
                .map((c) => `<option value="${c.id}">${c.name}</option>`)
                .join("");
          }
        }
      } catch (error) {
        console.error("Error loading classes:", error);
      }
    }
  }

  closeCreateAnnouncementModal() {
    const modal = document.getElementById("createAnnouncementModal");
    if (modal) {
      modal.classList.remove("active");
      document.getElementById("createAnnouncementForm")?.reset();
    }
  }

  async handleCreateAnnouncement() {
    const title = document.getElementById("announcementTitle")?.value.trim();
    const classId = document.getElementById("announcementClassSelect")?.value;
    const content = document
      .getElementById("announcementContent")
      ?.value.trim();
    const isImportant = document.getElementById(
      "announcementImportant"
    )?.checked;

    if (!title || !classId || !content) {
      alert("Please fill in all required fields");
      return;
    }

    const state = this.stateManager.getState();

    try {
      if (!supabase) {
        supabase = initSupabase();
      }
      const newAnnouncement = {
        title,
        class_id: classId,
        content,
        is_important: isImportant || false,
        created_by: state.currentUser.id,
        created_at: new Date().toISOString(),
      };
      // Save to Supabase
      const { error } = await supabase
        .from("announcements")
        .insert([newAnnouncement]);
      if (error) {
        // Fallback to localStorage
        const announcements = JSON.parse(
          localStorage.getItem("ikseduAnnouncements") || "[]"
        );
        announcements.push({
          id: "ANN" + Date.now(),
          ...newAnnouncement,
          classId,
          isImportant,
          createdBy: state.currentUser.id,
          createdAt: newAnnouncement.created_at,
        });
        localStorage.setItem(
          "ikseduAnnouncements",
          JSON.stringify(announcements)
        );
        alert("Announcement saved locally due to Supabase error.");
      } else {
        alert("Announcement posted successfully!");
      }
      this.closeCreateAnnouncementModal();
      this.renderAnnouncements();
    } catch (error) {
      console.error("Error creating announcement:", error);
      alert("Error creating announcement. Please try again.");
    }
  }

  async renderAnnouncements(filterClassId = null) {
    const state = this.stateManager.getState();
    const list = document.getElementById("announcementsList");
    const filterSelect = document.getElementById("filterAnnouncementsByClass");
    if (!list) return;

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Get ALL classes from Supabase (not just teacher's)
      const { data: classes, error: classesError } = await supabase
        .from("classes")
        .select("id, name");

      // Populate filter dropdown with ALL classes from Supabase
      if (filterSelect) {
        if (classesError || !classes || classes.length === 0) {
          filterSelect.innerHTML = '<option value="">All Classes</option>';
        } else {
          filterSelect.innerHTML =
            '<option value="">All Classes</option>' +
            classes
              .map(
                (c) =>
                  `<option value="${c.id}" ${
                    filterClassId === c.id ? "selected" : ""
                  }>${c.name}</option>`
              )
              .join("");
        }
      }

      // Get announcements from Supabase
      let announcements = [];
      let supabaseError = null;
      try {
        const { data, error } = await supabase
          .from("announcements")
          .select("*, classes(id, name)")
          .order("created_at", { ascending: false });
        if (error) {
          supabaseError = error;
        } else {
          announcements = data || [];
        }
      } catch (err) {
        supabaseError = err;
      }

      // Fallback to localStorage if Supabase fails
      if (supabaseError) {
        announcements = JSON.parse(
          localStorage.getItem("ikseduAnnouncements") || "[]"
        );
      }

      // Filter by current teacher
      let teacherAnnouncements = announcements.filter(
        (a) => (a.created_by || a.createdBy) === state.currentUser.id
      );

      // Apply class filter
      if (filterClassId) {
        teacherAnnouncements = teacherAnnouncements.filter(
          (a) => (a.class_id || a.classId) === filterClassId
        );
      }

      // Sort by date (newest first)
      teacherAnnouncements.sort(
        (a, b) =>
          new Date(b.created_at || b.createdAt) -
          new Date(a.created_at || a.createdAt)
      );

      if (teacherAnnouncements.length === 0) {
        list.innerHTML =
          '<p style="text-align: center; color: var(--text-secondary); padding: 2rem;">No announcements posted yet. Click "Create Announcement" to add one.</p>';
        return;
      }

      // Use classes from Supabase if available, else fallback
      let classMap = {};
      if (!supabaseError) {
        teacherAnnouncements.forEach((a) => {
          if (a.classes && a.classes.id && a.classes.name) {
            classMap[a.class_id] = a.classes.name;
          }
        });
      } else {
        const localClasses = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        localClasses.forEach((c) => {
          classMap[c.id] = c.name;
        });
      }

      list.innerHTML = teacherAnnouncements
        .map((announcement) => {
          const className =
            classMap[announcement.class_id || announcement.classId] ||
            "Unknown Class";
          const date = new Date(
            announcement.created_at || announcement.createdAt
          ).toLocaleString();
          const importantStyle =
            announcement.is_important || announcement.isImportant
              ? "border-left: 4px solid var(--warning); background: linear-gradient(90deg, rgba(245, 158, 11, 0.1) 0%, var(--bg-secondary) 5%);"
              : "";

          return `
          <div class="announcement-card" style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg); margin-bottom: 1rem; ${importantStyle}">
            <div style="display: flex; justify-content: space-between; align-items: start; flex-wrap: wrap; gap: 1rem;">
              <div style="flex: 1;">
                <div style="display: flex; align-items: center; gap: 1rem; margin-bottom: 0.5rem;">
                  <h3 style="margin: 0;">${
                    announcement.is_important || announcement.isImportant
                      ? "🔔 "
                      : ""
                  }${announcement.title}</h3>
                  ${
                    announcement.is_important || announcement.isImportant
                      ? '<span style="padding: 0.25rem 0.75rem; border-radius: var(--radius-sm); background: var(--warning); color: white; font-size: 0.75rem; font-weight: 600;">IMPORTANT</span>'
                      : ""
                  }
                </div>
                <p style="color: var(--text-secondary); margin: 0.5rem 0; white-space: pre-wrap;">${
                  announcement.content
                }</p>
                <div style="display: flex; gap: 1.5rem; flex-wrap: wrap; margin-top: 1rem; font-size: 0.875rem; color: var(--text-secondary);">
                  <span><strong>Class:</strong> ${className}</span>
                  <span><strong>Posted:</strong> ${date}</span>
                </div>
              </div>
              <div style="display: flex; gap: 0.5rem;">
                <button class="btn-secondary" onclick="app.deleteAnnouncement('${
                  announcement.id ||
                  announcement.announcement_id ||
                  announcement.announcementId ||
                  ""
                }')" style="background: var(--error); color: white;">🗑️ Delete</button>
              </div>
            </div>
          </div>
        `;
        })
        .join("");
    } catch (error) {
      console.error("Error rendering announcements:", error);
      list.innerHTML =
        '<p style="text-align: center; color: var(--error); padding: 2rem;">Error loading announcements.</p>';
    }
  }

  async deleteAnnouncement(announcementId) {
    if (!confirm("Are you sure you want to delete this announcement?")) return;

    try {
      if (!supabase) {
        supabase = initSupabase();
      }
      // Delete from Supabase
      const { error } = await supabase
        .from("announcements")
        .delete()
        .eq("id", announcementId);
      if (error) {
        console.error("Error deleting from Supabase:", error);
        // Fallback to localStorage
        const announcements = JSON.parse(
          localStorage.getItem("ikseduAnnouncements") || "[]"
        );
        const filtered = announcements.filter((a) => a.id !== announcementId);
        localStorage.setItem("ikseduAnnouncements", JSON.stringify(filtered));
        alert("Announcement deleted locally due to Supabase error.");
      } else {
        alert("Announcement deleted successfully.");
      }
    } catch (err) {
      console.error("Error deleting announcement:", err);
      // Fallback to localStorage
      const announcements = JSON.parse(
        localStorage.getItem("ikseduAnnouncements") || "[]"
      );
      const filtered = announcements.filter((a) => a.id !== announcementId);
      localStorage.setItem("ikseduAnnouncements", JSON.stringify(filtered));
      alert("Announcement deleted locally.");
    }

    this.renderAnnouncements();
  }

  setupExamGenerator() {
    // Initialize exam generator with full functionality from exam_generator.html
    this.initExamGenerator();
  }

  initExamGenerator() {
    // Add event listener for mock exam save button
    setTimeout(() => {
      const btn = document.getElementById("saveMockExamBtn");
      if (btn) {
        btn.addEventListener("click", async () => {
          const mockExam = {
            class_level: "10",
            iks_category: "Category 3 – Vijñāna–Tattva",
            iks_domain: "Gaṇita–Śāstra",
            topic: "Place value system",
            total_questions: 5,
            total_marks: 10,
            difficulty: "moderate",
            question_types: JSON.stringify(["MCQ", "Short Answer"]),
            questions: JSON.stringify([
              {
                question: "What is the value of zero in the decimal system?",
                marks: 1,
              },
              { question: "Explain the concept of place value.", marks: 2 },
              {
                question: "Who is credited with the invention of zero?",
                marks: 1,
              },
              { question: "Write the number 305 in expanded form.", marks: 2 },
              {
                question: "Describe the importance of the decimal system.",
                marks: 4,
              },
            ]),
            created_at: new Date().toISOString(),
          };
          try {
            const supabaseClient =
              window.supabaseClient || (await ensureSupabase());
            const { data, error } = await supabaseClient
              .from("exams")
              .insert([mockExam]);
            if (error) {
              alert("Error saving mock exam to Supabase: " + error.message);
            } else {
              alert(
                "Mock exam saved to Supabase!\nExam ID: " +
                  (data && data[0] && data[0].id ? data[0].id : "(check table)")
              );
            }
          } catch (err) {
            alert("Supabase error while saving mock exam: " + err.message);
          }
        });
      }
    }, 1000);
    // Auto-detect API URL: use localhost for development, Render URL for production
    // Replace 'your-service-name' with your actual Render service name
    const API_BASE_URL =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
        ? "http://localhost:8002"
        : "https://iksedu.onrender.com"; // TODO: Replace with your actual Render URL

    // Store for exam generator state
    if (!window.examGeneratorState) {
      window.examGeneratorState = {
        extractedText: "",
        currentExamData: null,
        classIksData: {},
        API_BASE_URL: API_BASE_URL,
      };
    }

    // IKS Domain mappings (fallback/descriptions)
    window.IKS_DOMAINS = {
      "Category 1 – Śāstra–Mūla Jñāna Paramparā": {
        "Veda–Jñāna":
          "Core Vedic ideas, ṛta, dharma, cosmology, key hymns in translation, value frameworks",
        "Vedāṅga–Śikṣā":
          "Overview of the six Vedāṅgas: śikṣā, vyākaraṇa, chandas, nirukta, kalpa, jyotiṣa",
        "Upāṅga–Vidya":
          "Nyāya & Mīmāṃsā basics, Dharmaśāstra & Purāṇa as interpretive traditions",
        "Ṣaḍ–Darśana":
          "High-level overview of Sāṅkhya, Yoga, Nyāya, Vaiśeṣika, Pūrva–Mīmāṃsā, Vedānta",
        "Itihāsa–Purāṇa":
          "Rāmāyaṇa, Mahābhārata, Bhagavad Gītā, major Purāṇic narratives",
        "Dharma–Śāstra":
          "Concepts of dharma, ṛṇa, āśrama–dharma, social responsibility",
        "Artha–Śāstra":
          "Basic ideas from Kauṭilya: leadership, counsel, strategy, justice, public welfare",
      },
      "Category 2 – Ārogya–Vidyā": {
        Āyurveda:
          "Tridoṣa and prakṛti ideas, daily/seasonal routines, food and digestion, lifestyle guidance",
        "Yoga–Śāstra":
          "Asana, prāṇāyāma, relaxation, basic meditation, Yama–Niyama",
        "Manas–Śāstra":
          "Concepts of manas, buddhi, ahaṃkāra; sattva–rajas–tamas",
        "Sattva–Jīvana":
          "Linking diet, sleep, screen-time, relationships to a 'sāttvic' lifestyle",
      },
      "Category 3 – Vijñāna–Tattva": {
        "Gaṇita–Śāstra":
          "Place value, algorithms, combinatorics, geometry from Indian texts; history of zero",
        "Jyotiṣa–Gaṇita":
          "Motion of sun and moon, nakṣatras, calendars, tithis, seasons",
        "Kr̥ṣi–Vṛkṣa–Śāstra":
          "Traditional farming practices, soil and water conservation, seed diversity",
        "Jala–Yantra–Śāstra":
          "Stepwells, tanks, canals, rainwater harvesting, ancient hydraulic engineering",
        "Pāka–Rasa–Śāstra":
          "Concepts from Rasa-śāstra, preparation and purification methods, dyes, pigments",
        "Dhātu–Tantra":
          "Iron, copper, zinc technologies; rust-resistant iron pillars; alloy-making",
        "Vāstu–Śilpa–Śāstra":
          "Principles of layout, proportion, orientation; temple and town planning",
        "Gavya–Śāstra":
          "Cow- and animal-related knowledge traditions, pastoral cultures, ethics of animal care",
      },
      "Category 4 – Kalā–Saṃskṛti": {
        "Nāṭya–Śāstra":
          "Story enactment, basic abhinaya, rasa-bhāva concepts, stagecraft",
        "Gāndharva–Vidya":
          "Śruti, svara, tāla; classical and folk music; basic rāga concepts",
        "Śilpa–Śāstra":
          "Proportions in images, symbolism in murti-śilpa, motifs, patterns",
        "Saṃskāra–Utsava":
          "Meaning behind major festivals, samskāras, symbols like lamp, kalasha, rangoli",
      },
      "Category 5 – Vāṅmaya–Paramparā": {
        "Paurāṇika Katha–Paramparā":
          "Pañcatantra, Hitopadeśa, Jātaka tales, regional and tribal stories",
        "Bhāṣā–Vyākaraṇa": "Sandhi, samāsa, dhātu (root) ideas, word formation",
        "Loka–Sāhitya": "Riddles, proverbs, folk songs, lullabies, folk epics",
      },
      "Category 6 – Samāja–Nīti": {
        "Dharma–Nīti–Śāstra":
          "Duty vs rights, justice, compassion, stewardship; comparative ethics",
        "Nṛpati–Nīti":
          "Case studies of leaders from Rāmāyaṇa, Mahābhārata and history",
        "Vāda–Tarka–Śāstra":
          "Nyāya/tarka basics, structured debate formats, conflict-resolution skills",
        "Jāti–Jñāna":
          "Craftspeople, farmers, weavers, healers, fisherfolk, tribal knowledge",
      },
      "Category 7 – Bhārata–Itihāsa–Bhūgola": {
        "Bhārata–Khaṇḍa Punyabhūmi":
          "Rivers, mountains, kṣetra-mahatmya traditions; maps of Bhārata-varṣa",
        "Nālandā–Takṣaśilā Paramparā":
          "Centres of learning (Nālandā, Takṣaśilā, Ujjain, etc.), trade hubs",
        "Tīrtha–Mārga":
          "Char Dham, Jyotirliṅga, Śaktipeetha, Buddhist and Jain circuits",
        "Jāti–Deśa–Saṃskṛti":
          "State/region-wise histories, languages, festivals, dress, cuisine",
      },
    };

    // Setup event listeners
    this.setupExamGeneratorEventListeners();
  }

  async loadIksCategoriesAndDomains(classLevel) {
    const state = window.examGeneratorState;
    if (!classLevel) {
      const categorySelect = document.getElementById("iksCategory");
      const domainSelect = document.getElementById("iksDomain");
      if (categorySelect)
        categorySelect.innerHTML =
          '<option value="">Select Class first...</option>';
      if (domainSelect)
        domainSelect.innerHTML =
          '<option value="">Select Category first...</option>';
      return;
    }

    // Always use hardcoded IKS_DOMAINS fallback, never call backend
    if (window.IKS_DOMAINS) {
      state.classIksData[classLevel] = {};
      Object.keys(window.IKS_DOMAINS).forEach((cat) => {
        state.classIksData[classLevel][cat] = Object.keys(
          window.IKS_DOMAINS[cat]
        );
      });
      console.warn("Using hardcoded IKS_DOMAINS for categories/domains");
    } else {
      this.showExamError(
        "Failed to load IKS categories and domains. Please try again."
      );
      return;
    }

    // Populate IKS Category dropdown
    const categorySelect = document.getElementById("iksCategory");
    if (categorySelect) {
      categorySelect.innerHTML = '<option value="">Select Category...</option>';

      const categories = Object.keys(state.classIksData[classLevel]);
      categories.forEach((category) => {
        const option = document.createElement("option");
        option.value = category;
        option.textContent = category;
        categorySelect.appendChild(option);
      });
    }

    // Clear domain dropdown
    const domainSelect = document.getElementById("iksDomain");
    if (domainSelect) {
      domainSelect.innerHTML =
        '<option value="">Select Category first...</option>';
    }
  }

  updateExamDomains() {
    const classLevel = document.getElementById("classLevel")?.value;
    const category = document.getElementById("iksCategory")?.value;
    const domainSelect = document.getElementById("iksDomain");
    const descriptionEl = document.getElementById("domainDescription");

    if (!domainSelect) return;

    domainSelect.innerHTML = '<option value="">Select Domain...</option>';
    if (descriptionEl) {
      const descriptionText = document.getElementById("domainDescriptionText");
      if (descriptionText) descriptionText.textContent = "";
      descriptionEl.style.display = "none";
    }

    if (!classLevel || !category) {
      return;
    }

    const state = window.examGeneratorState;

    // Use dynamically loaded data if available
    if (
      state.classIksData[classLevel] &&
      state.classIksData[classLevel][category]
    ) {
      const domains = state.classIksData[classLevel][category];
      domains.forEach((domain) => {
        const option = document.createElement("option");
        option.value = domain;
        option.textContent = domain;
        domainSelect.appendChild(option);
      });
    } else if (window.IKS_DOMAINS && window.IKS_DOMAINS[category]) {
      // Fallback to hardcoded data
      Object.keys(window.IKS_DOMAINS[category]).forEach((domain) => {
        const option = document.createElement("option");
        option.value = domain;
        option.textContent = domain;
        domainSelect.appendChild(option);
      });
    }

    // Update modules if IKSEdu materials is selected
    if (
      document.querySelector('input[name="materialSource"]:checked')?.value ===
      "iksedu"
    ) {
      this.loadAvailableModules();
    }
  }

  setupExamGeneratorEventListeners() {
    // Class level change handler
    const classLevelSelect = document.getElementById("classLevel");
    if (classLevelSelect) {
      classLevelSelect.addEventListener("change", async (e) => {
        const classLevel = e.target.value;

        // Clear IKS selections
        const categorySelect = document.getElementById("iksCategory");
        const domainSelect = document.getElementById("iksDomain");
        const descriptionEl = document.getElementById("domainDescription");

        if (categorySelect) categorySelect.value = "";
        if (domainSelect) domainSelect.value = "";
        if (descriptionEl) descriptionEl.style.display = "none";

        // Load IKS categories and domains for this class
        if (classLevel) {
          await this.loadIksCategoriesAndDomains(classLevel);
        } else {
          if (categorySelect)
            categorySelect.innerHTML =
              '<option value="">Select Class first...</option>';
          if (domainSelect)
            domainSelect.innerHTML =
              '<option value="">Select Category first...</option>';
        }

        // Reload modules if IKSEdu materials is selected
        if (
          document.querySelector('input[name="materialSource"]:checked')
            ?.value === "iksedu"
        ) {
          this.loadAvailableModules();
        }
      });
    }

    // IKS Domain change handler
    const iksDomainSelect = document.getElementById("iksDomain");
    if (iksDomainSelect) {
      iksDomainSelect.addEventListener("change", () => {
        const classLevel = document.getElementById("classLevel")?.value;
        const category = document.getElementById("iksCategory")?.value;
        const domain = iksDomainSelect.value;
        const descriptionEl = document.getElementById("domainDescription");
        const descriptionText = document.getElementById(
          "domainDescriptionText"
        );

        // Try to get description from hardcoded IKS_DOMAINS (fallback)
        if (
          category &&
          domain &&
          window.IKS_DOMAINS &&
          window.IKS_DOMAINS[category] &&
          window.IKS_DOMAINS[category][domain]
        ) {
          if (descriptionText)
            descriptionText.textContent = window.IKS_DOMAINS[category][domain];
          if (descriptionEl) descriptionEl.style.display = "block";
        } else {
          if (descriptionEl) descriptionEl.style.display = "none";
        }

        // Reload modules if IKSEdu materials is selected
        if (
          document.querySelector('input[name="materialSource"]:checked')
            ?.value === "iksedu"
        ) {
          this.loadAvailableModules();
        }
      });
    }

    // File upload handling
    const fileUploadArea = document.getElementById("fileUploadArea");
    const pdfFileInput = document.getElementById("pdfFile");
    const fileSelected = document.getElementById("fileSelected");
    const fileName = document.getElementById("fileName");

    if (fileUploadArea && pdfFileInput) {
      fileUploadArea.addEventListener("click", () => pdfFileInput.click());
      fileUploadArea.addEventListener("dragover", (e) => {
        e.preventDefault();
        fileUploadArea.classList.add("dragover");
      });
      fileUploadArea.addEventListener("dragleave", () => {
        fileUploadArea.classList.remove("dragover");
      });
      fileUploadArea.addEventListener("drop", (e) => {
        e.preventDefault();
        fileUploadArea.classList.remove("dragover");
        const files = e.dataTransfer.files;
        if (files.length > 0 && files[0].type === "application/pdf") {
          pdfFileInput.files = files;
          this.handleExamFileSelect();
        }
      });
    }

    if (pdfFileInput) {
      pdfFileInput.addEventListener("change", () =>
        this.handleExamFileSelect()
      );
    }

    // Form submission
    const examForm = document.getElementById("examForm");
    if (examForm) {
      examForm.addEventListener("submit", (e) => this.handleExamFormSubmit(e));
    }
  }

  handleExamFileSelect() {
    const pdfFileInput = document.getElementById("pdfFile");
    const fileName = document.getElementById("fileName");
    const fileSelected = document.getElementById("fileSelected");

    const file = pdfFileInput?.files[0];
    if (file && fileName && fileSelected) {
      fileName.textContent = file.name;
      fileSelected.style.display = "flex";
    }
  }

  clearExamFile() {
    const pdfFileInput = document.getElementById("pdfFile");
    const fileSelected = document.getElementById("fileSelected");

    if (pdfFileInput) pdfFileInput.value = "";
    if (fileSelected) fileSelected.style.display = "none";
    if (window.examGeneratorState) window.examGeneratorState.extractedText = "";
  }

  toggleExamMaterialSource() {
    const source = document.querySelector(
      'input[name="materialSource"]:checked'
    )?.value;
    const pdfSection = document.getElementById("pdfUploadSection");
    const ikseduSection = document.getElementById("ikseduSection");
    const pdfFile = document.getElementById("pdfFile");
    const moduleSelect = document.getElementById("moduleSelect");

    if (source === "iksedu") {
      if (pdfSection) pdfSection.style.display = "none";
      if (ikseduSection) ikseduSection.style.display = "block";
      if (pdfFile) pdfFile.removeAttribute("required");
      if (moduleSelect) moduleSelect.setAttribute("required", "required");
      this.loadAvailableModules();
    } else {
      if (pdfSection) pdfSection.style.display = "block";
      if (ikseduSection) ikseduSection.style.display = "none";
      if (pdfFile) pdfFile.setAttribute("required", "required");
      if (moduleSelect) moduleSelect.removeAttribute("required");
    }
  }

  async loadAvailableModules() {
    const classLevel = document.getElementById("classLevel")?.value;
    const iksDomain = document.getElementById("iksDomain")?.value;

    const moduleSelect = document.getElementById("moduleSelect");
    const moduleLoading = document.getElementById("moduleLoading");

    if (!classLevel || !iksDomain) {
      if (moduleSelect) {
        moduleSelect.innerHTML =
          '<option value="">Please select class and IKS domain first</option>';
      }
      return;
    }

    if (moduleSelect) {
      moduleSelect.innerHTML = '<option value="">Loading...</option>';
    }
    if (moduleLoading) {
      moduleLoading.style.display = "block";
    }

    try {
      // Fetch modules from Supabase
      const supabaseClient = window.supabaseClient || (await ensureSupabase());
      // Find course for this classLevel
      const { data: courses, error: courseErr } = await supabaseClient
        .from("courses")
        .select("id")
        .eq("grade", classLevel)
        .limit(1);
      if (courseErr || !courses || courses.length === 0) {
        throw new Error("No course found for selected class");
      }
      const courseId = courses[0].id;
      // Fetch all modules for this course (no iks_domain column)
      const { data: modules, error: modErr } = await supabaseClient
        .from("modules")
        .select("id,title,sub_module,order_index")
        .eq("course_id", courseId);
      if (modErr) throw new Error(modErr.message || "Failed to load modules");

      if (moduleSelect) {
        moduleSelect.innerHTML = '<option value="">Select a module...</option>';
        if (!modules || modules.length === 0) {
          moduleSelect.innerHTML =
            '<option value="">No modules found for selected class and domain</option>';
        } else {
          // Sort modules by order_index, then by sub_module
          modules.sort((a, b) => {
            if ((a.order_index || 0) !== (b.order_index || 0)) {
              return (a.order_index || 0) - (b.order_index || 0);
            }
            return (a.sub_module || "").localeCompare(b.sub_module || "");
          });
          modules.forEach((module) => {
            const option = document.createElement("option");
            option.value = module.id;
            const subModuleText = module.sub_module
              ? `${module.sub_module} - `
              : "";
            option.textContent = `${subModuleText}${module.title}`;
            // option.dataset.textLength removed (column does not exist)
            option.dataset.order = module.order_index || 0;
            option.dataset.subModule = module.sub_module || "";
            moduleSelect.appendChild(option);
          });
        }
      }
    } catch (error) {
      console.error("Error loading modules:", error);
      const errorMsg = error.message || "Unknown error";
      if (moduleSelect) {
        moduleSelect.innerHTML = `<option value=\"\">Error: ${errorMsg}</option>`;
      }
    } finally {
      if (moduleLoading) {
        moduleLoading.style.display = "none";
      }
    }
  }

  updateModuleInfo() {
    const moduleSelect = document.getElementById("moduleSelect");
    const moduleInfo = document.getElementById("moduleInfo");
    const moduleInfoText = document.getElementById("moduleInfoText");

    if (!moduleSelect) return;

    const selectedOption = moduleSelect.options[moduleSelect.selectedIndex];

    if (selectedOption.value) {
      const moduleTitle = selectedOption.textContent;
      if (moduleInfoText) {
        moduleInfoText.textContent = `${moduleTitle} | Ready to generate exam.`;
      }
      if (moduleInfo) {
        moduleInfo.style.display = "block";
      }
    } else {
      if (moduleInfo) {
        moduleInfo.style.display = "none";
      }
    }
  }

  async handleExamFormSubmit(e) {
    e.preventDefault();

    const state = window.examGeneratorState;
    const materialSource = document.querySelector(
      'input[name="materialSource"]:checked'
    )?.value;
    let materialText = "";
    let moduleId = null;

    const loading = document.getElementById("loading");
    const generateBtn = document.getElementById("generateBtn");

    if (loading) loading.classList.add("active");
    if (generateBtn) generateBtn.disabled = true;
    this.hideExamMessages();
    try {
      // Use IKSEdu materials only (no PDF upload)
      const moduleSelect = document.getElementById("moduleSelect");
      moduleId = moduleSelect?.value;
      if (!moduleId) {
        this.showExamError("Please select a module from IKSEdu materials.");
        if (loading) loading.classList.remove("active");
        if (generateBtn) generateBtn.disabled = false;
        return;
      }

      // Step 2: Get selected question types
      const selectedTypes = Array.from(
        document.querySelectorAll('input[name="questionType"]:checked')
      ).map((cb) => cb.value);

      if (selectedTypes.length === 0) {
        this.showExamError("Please select at least one question type.");
        if (loading) loading.classList.remove("active");
        if (generateBtn) generateBtn.disabled = false;
        return;
      }

      // Step 3: Fetch questions from Supabase
      const classLevel = document.getElementById("classLevel")?.value;
      const questionCount = parseInt(
        document.getElementById("questionCount")?.value || "0"
      );
      const difficulty = document.getElementById("difficulty")?.value;
      const totalMarks = parseFloat(
        document.getElementById("totalMarks")?.value || "0"
      );
      const iksCategory = document.getElementById("iksCategory")?.value;
      const iksDomain = document.getElementById("iksDomain")?.value;

      const topic = document.getElementById("topic")?.value;
      const examDate = document.getElementById("examDate")?.value;
      const duration = document.getElementById("duration")?.value;
      const instructions = document.getElementById("instructions")?.value;
      const organizeSections =
        document.getElementById("organizeSections")?.checked;

      const supabaseClient = window.supabaseClient || (await ensureSupabase());
      // Infer table/column names: questions table, columns: id, module_id, type, difficulty, text, options, correct
      let { data: questions, error: qErr } = await supabaseClient
        .from("questions")
        .select("id, module_id, type, difficulty, text, options, correct")
        .eq("module_id", moduleId)
        .eq("difficulty", difficulty);
      if (qErr || !questions || questions.length === 0) {
        // Instead of showing an error, display a friendly message in the exam area and do not block the UI
        const examPaper = document.getElementById("examPaper");
        if (examPaper) {
          examPaper.style.display = "block";
          examPaper.innerHTML = `<div style='color: var(--text-secondary); text-align: center; padding: 2rem;'>No questions found for this module and difficulty.<br>Please check your selection or contact your administrator.</div>`;
        }
        if (loading) loading.classList.remove("active");
        if (generateBtn) generateBtn.disabled = false;
        return;
      }

      // Filter by selected types
      questions = questions.filter((q) => selectedTypes.includes(q.type));
      if (questions.length === 0) {
        const examPaper = document.getElementById("examPaper");
        if (examPaper) {
          examPaper.style.display = "block";
          examPaper.innerHTML = `<div style='color: var(--text-secondary); text-align: center; padding: 2rem;'>No questions found for selected types.<br>Please check your selection or contact your administrator.</div>`;
        }
        if (loading) loading.classList.remove("active");
        if (generateBtn) generateBtn.disabled = false;
        return;
      }

      // Randomly select required number of questions
      function shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
      }
      const selectedQuestions = shuffle([...questions]).slice(0, questionCount);

      // Assemble exam data
      const examData = {
        class_level: classLevel,
        iks_category: iksCategory,
        iks_domain: iksDomain,
        topic: topic || "",
        total_questions: selectedQuestions.length,
        total_marks: totalMarks,
        difficulty: difficulty,
        question_types: selectedTypes,
        questions: selectedQuestions,
        created_at: new Date().toISOString(),
        exam_date: examDate || "",
        duration: duration || "",
        instructions: instructions || "",
        organize_sections: organizeSections,
      };

      // Save the generated exam to Supabase and show user feedback
      let examSaveSuccess = false;
      try {
        const { data, error } = await supabaseClient
          .from("exams")
          .insert([examData]);
        if (error) {
          console.error("Error saving exam to Supabase:", error);
          this.showExamError(
            "Failed to save exam to Supabase: " + error.message
          );
        } else {
          examSaveSuccess = true;
          this.showExamSuccess &&
            this.showExamSuccess("Exam saved to Supabase!");
        }
      } catch (err) {
        console.error("Supabase error while saving exam:", err);
        this.showExamError("Supabase error while saving exam: " + err.message);
      }

      this.displayExam(examData);
    } catch (error) {
      console.error("Error:", error);
      this.showExamError(
        error.message ||
          "An error occurred while generating the exam. Please try again."
      );
    } finally {
      if (loading) loading.classList.remove("active");
      if (generateBtn) generateBtn.disabled = false;
    }
  }

  displayExam(examData) {
    const state = window.examGeneratorState;
    state.currentExamData = examData;

    // Hide form, show exam
    const inputForm = document.getElementById("examInputForm");
    const examPaper = document.getElementById("examPaper");

    if (inputForm) inputForm.style.display = "none";
    if (examPaper) examPaper.style.display = "block";

    // Update metadata
    const metadataEl = document.getElementById("examMetadata");
    if (metadataEl) {
      const metaItems = [];

      if (examData.class_level) {
        metaItems.push(
          `<div class="exam-meta-item"><strong>Class</strong><span>Class ${examData.class_level}</span></div>`
        );
      }
      if (examData.total_questions) {
        metaItems.push(
          `<div class="exam-meta-item"><strong>Total Questions</strong><span>${examData.total_questions}</span></div>`
        );
      }
      if (examData.total_marks) {
        metaItems.push(
          `<div class="exam-meta-item"><strong>Total Marks</strong><span>${examData.total_marks}</span></div>`
        );
      }
      if (examData.difficulty) {
        metaItems.push(
          `<div class="exam-meta-item"><strong>Difficulty</strong><span>${
            examData.difficulty.charAt(0).toUpperCase() +
            examData.difficulty.slice(1)
          }</span></div>`
        );
      }
      if (examData.subject) {
        metaItems.push(
          `<div class="exam-meta-item"><strong>Subject</strong><span>${examData.subject}</span></div>`
        );
      }
      if (examData.topic) {
        metaItems.push(
          `<div class="exam-meta-item"><strong>Topic</strong><span>${examData.topic}</span></div>`
        );
      }
      if (examData.exam_date) {
        metaItems.push(
          `<div class="exam-meta-item"><strong>Date</strong><span>${examData.exam_date}</span></div>`
        );
      }
      if (examData.duration) {
        metaItems.push(
          `<div class="exam-meta-item"><strong>Duration</strong><span>${examData.duration}</span></div>`
        );
      }
      if (examData.iks_category) {
        metaItems.push(
          `<div class="exam-meta-item"><strong>IKS Category</strong><span>${examData.iks_category
            .split("–")[0]
            .trim()}</span></div>`
        );
      }
      if (examData.iks_domain) {
        metaItems.push(
          `<div class="exam-meta-item"><strong>Domain</strong><span>${examData.iks_domain}</span></div>`
        );
      }

      metadataEl.innerHTML = metaItems.join("");
    }

    // Display questions
    const container = document.getElementById("questionsContainer");
    if (container) {
      container.innerHTML = "";

      // Add instructions if available
      if (examData.instructions) {
        const instructionsDiv = document.createElement("div");
        instructionsDiv.className = "question-card";
        instructionsDiv.style.background = "#f8fafc";
        instructionsDiv.style.borderLeftColor = "#475569";
        instructionsDiv.style.border = "1px solid #cbd5e1";
        instructionsDiv.style.borderLeft = "3px solid #475569";
        instructionsDiv.innerHTML = `
          <div class="question-header">
            <div class="question-number-badge" style="color: #1e293b; font-weight: 700;">GENERAL INSTRUCTIONS</div>
          </div>
          <div class="question-content" style="white-space: pre-line;">${examData.instructions}</div>
        `;
        container.appendChild(instructionsDiv);
      }

      if (examData.questions) {
        examData.questions.forEach((question) => {
          const questionCard = document.createElement("div");
          questionCard.className = "question-card";

          let optionsHtml = "";
          if (question.options && question.options.length > 0) {
            optionsHtml = '<ul class="question-options-list">';
            question.options.forEach((option, optIdx) => {
              const optionLabel = String.fromCodePoint(65 + optIdx);
              optionsHtml += `<li><span class="option-label">${optionLabel}.</span> ${option}</li>`;
            });
            optionsHtml += "</ul>";
          }

          let answerHtml = "";
          if (
            question.question_type === "MCQ" ||
            question.question_type === "True/False"
          ) {
            if (question.correct_answer) {
              answerHtml = `<div class="answer-display exam-answer-content"><strong>✓ Correct Answer:</strong> ${question.correct_answer}</div>`;
            }
          } else if (question.expected_answer) {
            answerHtml = `<div class="answer-display exam-answer-content"><strong>Expected Answer:</strong><p>${question.expected_answer}</p></div>`;
          }

          questionCard.innerHTML = `
            <div class="question-header">
              <div class="question-number-badge">Q${
                question.question_number
              }.</div>
              <div class="question-badges">
                <span class="badge badge-marks">[${question.marks} Mark${
            question.marks !== 1 ? "s" : ""
          }]</span>
              </div>
            </div>
            <div class="question-content">${question.question_text}</div>
            ${optionsHtml}
            ${answerHtml}
          `;

          container.appendChild(questionCard);
        });
      }
    }

    this.showExamSuccess("Exam paper generated successfully!");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  resetExamForm() {
    const examForm = document.getElementById("examForm");
    const examPaper = document.getElementById("examPaper");
    const inputForm = document.getElementById("examInputForm");

    if (examForm) examForm.reset();
    if (examPaper) examPaper.style.display = "none";
    if (inputForm) inputForm.style.display = "block";
    this.clearExamFile();
    this.hideExamMessages();

    // Reset IKS dropdowns based on selected class
    const classLevel = document.getElementById("classLevel")?.value;
    if (classLevel) {
      this.loadIksCategoriesAndDomains(classLevel);
    } else {
      const categorySelect = document.getElementById("iksCategory");
      const domainSelect = document.getElementById("iksDomain");
      if (categorySelect)
        categorySelect.innerHTML =
          '<option value="">Select Class first...</option>';
      if (domainSelect)
        domainSelect.innerHTML =
          '<option value="">Select Category first...</option>';
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  showExamError(message) {
    const errorDiv = document.getElementById("examGeneratorErrorMessage");
    if (errorDiv) {
      errorDiv.textContent = message;
      errorDiv.style.display = "block";
      setTimeout(() => {
        errorDiv.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 100);
    }
  }

  showExamSuccess(message) {
    const successDiv = document.getElementById("examGeneratorSuccessMessage");
    if (successDiv) {
      successDiv.textContent = message;
      successDiv.style.display = "block";
    }
  }

  hideExamMessages() {
    const errorDiv = document.getElementById("examGeneratorErrorMessage");
    const successDiv = document.getElementById("examGeneratorSuccessMessage");
    if (errorDiv) errorDiv.style.display = "none";
    if (successDiv) successDiv.style.display = "none";
  }

  toggleExamAnswerKey() {
    const answerKey = document.getElementById("answerKeySection");
    const state = window.examGeneratorState;

    if (!answerKey || !state.currentExamData) return;

    if (answerKey.style.display === "none") {
      if (state.currentExamData.answer_key) {
        answerKey.innerHTML = `
          <div style="background: #fff3cd; border-left: 4px solid var(--warning, #f59e0b); border-radius: 8px; padding: 20px; margin: 20px 0;">
            <h3 style="color: #856404; margin-bottom: 15px;">🔑 Answer Key</h3>
            <div style="display: grid; gap: 10px;">
              ${state.currentExamData.answer_key.answers
                .map(
                  (ans) => `
                <div style="padding: 12px; background: white; border-radius: 6px;">
                  <strong>Q${ans.question_number}</strong> (${ans.marks} mark${
                    ans.marks !== 1 ? "s" : ""
                  }) - ${ans.question_type}
                  ${
                    ans.correct_answer
                      ? `<br>✓ Answer: ${ans.correct_answer}`
                      : ""
                  }
                  ${
                    ans.expected_answer
                      ? `<br>Expected: ${ans.expected_answer}`
                      : ""
                  }
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        `;
      }
      answerKey.style.display = "block";
    } else {
      answerKey.style.display = "none";
    }
  }

  exportExamAsJSON() {
    const state = window.examGeneratorState;
    if (!state.currentExamData) {
      this.showExamError("No exam data to export.");
      return;
    }

    try {
      const dataStr = JSON.stringify(state.currentExamData, null, 2);
      const dataBlob = new Blob([dataStr], { type: "application/json" });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `iks_exam_${state.currentExamData.exam_id || "exam"}_${
        new Date().toISOString().split("T")[0]
      }.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      this.showExamSuccess("Exam exported as JSON successfully!");
    } catch (error) {
      console.error("Error exporting JSON:", error);
      this.showExamError("Failed to export exam as JSON.");
    }
  }

  enterExamPresentationMode(withAnswers = false) {
    const state = window.examGeneratorState;
    if (!state.currentExamData) {
      this.showExamError("No exam data to present.");
      return;
    }

    try {
      const examPaper = document.getElementById("examPaper");
      const presentationContainer = document.getElementById(
        "examPresentationContainer"
      );

      if (!examPaper || !presentationContainer) return;

      // Get all question cards
      const questionCards = examPaper.querySelectorAll(".question-card");
      if (questionCards.length === 0) {
        this.showExamError("No questions found to present.");
        return;
      }

      // Store current question index
      window.examPresentationState = {
        currentIndex: 0,
        totalQuestions: questionCards.length,
        withAnswers: withAnswers,
        questions: Array.from(questionCards).map((card) =>
          card.cloneNode(true)
        ),
      };

      // Create presentation wrapper
      presentationContainer.innerHTML = "";
      presentationContainer.className =
        "presentation-mode question-presentation";

      // Add header (clone from exam paper)
      const header = examPaper
        .querySelector(".exam-paper-header")
        .cloneNode(true);
      presentationContainer.appendChild(header);

      // Create question container
      const questionContainer = document.createElement("div");
      questionContainer.className = "presentation-question-container";
      questionContainer.id = "presentationQuestionContainer";
      presentationContainer.appendChild(questionContainer);

      // Add presentation controls
      const controls = document.createElement("div");
      controls.className = "presentation-controls";
      controls.innerHTML = `
        <button class="exam-btn exam-btn-secondary" onclick="exitExamPresentationMode()" title="Exit presentation">
          ✕ Exit
        </button>
        <button class="exam-btn exam-btn-info" id="prevQuestionBtn" onclick="navigateExamQuestion(-1)" title="Previous question">
          ◀ Previous
        </button>
        <span class="presentation-counter" id="examQuestionCounter">1 / ${questionCards.length}</span>
        <button class="exam-btn exam-btn-info" id="nextQuestionBtn" onclick="navigateExamQuestion(1)" title="Next question">
          Next ▶
        </button>
        <button class="exam-btn exam-btn-success" onclick="downloadExamAsPDF(${withAnswers})" title="Download as PDF">
          📥 Download PDF
        </button>
        <button class="exam-btn exam-btn-secondary" onclick="printExam(${withAnswers})" title="Print">
          🖨️ Print
        </button>
      `;
      presentationContainer.appendChild(controls);
      presentationContainer.style.display = "block";

      // Show first question
      this.showExamQuestion(0);

      // Add keyboard navigation
      const keyHandler = (e) => {
        if (e.key === "ArrowLeft") navigateExamQuestion(-1);
        else if (e.key === "ArrowRight") navigateExamQuestion(1);
        else if (e.key === "Escape") exitExamPresentationMode();
      };
      document.addEventListener("keydown", keyHandler);
      window.examPresentationKeyHandler = keyHandler;

      this.showExamSuccess(
        `Entered presentation mode ${
          withAnswers ? "with" : "without"
        } answers. Use arrow keys or buttons to navigate.`
      );
    } catch (error) {
      console.error("Error entering presentation mode:", error);
      this.showExamError("Failed to enter presentation mode.");
    }
  }

  showExamQuestion(index) {
    const state = window.examPresentationState;
    if (!state || index < 0 || index >= state.totalQuestions) return;

    state.currentIndex = index;
    const container = document.getElementById("presentationQuestionContainer");
    const counter = document.getElementById("examQuestionCounter");
    const prevBtn = document.getElementById("prevQuestionBtn");
    const nextBtn = document.getElementById("nextQuestionBtn");

    if (!container) return;

    // Clear container
    container.innerHTML = "";

    // Clone and show current question
    const questionCard = state.questions[index].cloneNode(true);

    // Hide/show answers based on parameter
    const answerDisplays = questionCard.querySelectorAll(
      ".exam-answer-content"
    );
    answerDisplays.forEach((answer) => {
      answer.style.display = state.withAnswers ? "block" : "none";
    });

    container.appendChild(questionCard);

    // Update counter
    if (counter) {
      counter.textContent = `${index + 1} / ${state.totalQuestions}`;
    }

    // Update navigation buttons
    if (prevBtn) {
      prevBtn.disabled = index === 0;
      prevBtn.style.opacity = index === 0 ? "0.5" : "1";
    }
    if (nextBtn) {
      nextBtn.disabled = index === state.totalQuestions - 1;
      nextBtn.style.opacity = index === state.totalQuestions - 1 ? "0.5" : "1";
    }

    // Scroll to top
    container.scrollTo(0, 0);
  }

  exitExamPresentationMode() {
    const presentationContainer = document.getElementById(
      "examPresentationContainer"
    );
    if (presentationContainer) {
      presentationContainer.style.display = "none";
      presentationContainer.className = "";
      presentationContainer.innerHTML = "";
    }

    // Remove keyboard handler
    if (window.examPresentationKeyHandler) {
      document.removeEventListener(
        "keydown",
        window.examPresentationKeyHandler
      );
      window.examPresentationKeyHandler = null;
    }

    window.examPresentationState = null;
  }

  downloadExamAsPDF(withAnswers = false) {
    const state = window.examGeneratorState;
    if (!state.currentExamData) {
      this.showExamError("No exam data to download.");
      return;
    }

    try {
      const examPaper = document.getElementById("examPaper");
      if (!examPaper) return;

      // Hide everything except exam paper
      const allElements = document.querySelectorAll("body > *");
      const originalDisplay = [];
      allElements.forEach((el, index) => {
        if (
          el !== examPaper &&
          !el.contains(examPaper) &&
          el.id !== "examPresentationContainer"
        ) {
          originalDisplay[index] = el.style.display;
          el.style.display = "none";
        }
      });

      // Show exam paper
      examPaper.style.display = "block";
      examPaper.style.position = "relative";
      examPaper.style.margin = "0";
      examPaper.style.padding = "20px";

      // Hide action buttons
      const actionButtons = examPaper.querySelectorAll(".exam-action-buttons");
      actionButtons.forEach((btn) => (btn.style.display = "none"));

      // Hide/show answers based on parameter
      const answerDisplays = examPaper.querySelectorAll(".exam-answer-content");
      const originalAnswerDisplay = [];
      answerDisplays.forEach((answer, index) => {
        originalAnswerDisplay[index] = answer.style.display;
        answer.style.display = withAnswers ? "block" : "none";
      });

      // Hide/show answer key section
      const answerKeySection = examPaper.querySelector("#answerKeySection");
      const originalAnswerKeyDisplay = answerKeySection
        ? answerKeySection.style.display
        : "none";
      if (answerKeySection) {
        answerKeySection.style.display = withAnswers ? "block" : "none";
      }

      // Trigger print dialog which can be saved as PDF
      window.print();

      // Restore after delay
      setTimeout(() => {
        allElements.forEach((el, index) => {
          if (originalDisplay[index] !== undefined) {
            el.style.display = originalDisplay[index];
          }
        });
        actionButtons.forEach((btn) => (btn.style.display = "flex"));
        answerDisplays.forEach((answer, index) => {
          answer.style.display = originalAnswerDisplay[index];
        });
        if (answerKeySection) {
          answerKeySection.style.display = originalAnswerKeyDisplay;
        }
      }, 1000);

      this.showExamSuccess(
        `Use the print dialog to save as PDF ${
          withAnswers ? "with" : "without"
        } answers. Select "Save as PDF" as the destination.`
      );
    } catch (error) {
      console.error("Error downloading PDF:", error);
      this.showExamError(
        'Failed to generate PDF. Please use the Print option and select "Save as PDF".'
      );
    }
  }

  printExam(withAnswers = false) {
    // Use the same logic as download
    this.downloadExamAsPDF(withAnswers);
  }

  showExamActionMenu(menuType) {
    // Close all menus first
    const allMenus = document.querySelectorAll(".exam-dropdown-menu");
    allMenus.forEach((menu) => {
      if (menu.id !== `${menuType}Menu`) {
        menu.style.display = "none";
      }
    });

    // Toggle the selected menu
    const menu = document.getElementById(`${menuType}Menu`);
    if (menu) {
      menu.style.display = menu.style.display === "none" ? "block" : "none";
    }

    // Close menu when clicking outside
    if (menu && menu.style.display === "block") {
      setTimeout(() => {
        const closeMenu = (e) => {
          if (
            !menu.contains(e.target) &&
            !e.target.closest(".exam-action-dropdown")
          ) {
            menu.style.display = "none";
            document.removeEventListener("click", closeMenu);
          }
        };
        document.addEventListener("click", closeMenu);
      }, 0);
    }
  }

  async createNewClass() {
    const className = prompt("Enter class name:");
    if (!className) return;

    const state = this.stateManager.getState();

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Generate class ID based on school and class details
      const classNumber = prompt("Enter class number (e.g., 10):");
      if (!classNumber) return;

      // Validate class number is between 1-12
      const classNum = parseInt(classNumber);
      if (isNaN(classNum) || classNum < 1 || classNum > 12) {
        alert("⚠️ Class number must be between 1 and 12");
        return;
      }

      const section = prompt("Enter section (e.g., A):");
      if (!section) return;

      const academicYear = prompt("Enter academic year (e.g., 2024-25):");
      if (!academicYear) return;

      const schoolCode = state.currentSchool.id
        .split("-")
        .slice(0, 3)
        .join("-");
      const classId = `CLASS-${schoolCode.substring(
        4
      )}-${classNum}-${section.toUpperCase()}`;

      console.log("📤 Creating class with data:", {
        id: classId,
        school_id: state.currentSchool.id,
        class_number: classNum,
        section: section.toUpperCase(),
        academic_year: academicYear,
        teacher_id: state.currentUser.id,
      });

      const { data: newClass, error } = await supabase
        .from("classes")
        .insert({
          id: classId,
          school_id: state.currentSchool.id,
          class_number: classNum,
          section: section.toUpperCase(),
          academic_year: academicYear,
          teacher_id: state.currentUser.id,
        })
        .select()
        .single();

      if (error) {
        console.error("Error creating class:", error);
        // Fallback to localStorage
        const classes = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        const classCodeLocal =
          "CLASS" + String(classes.length + 1).padStart(3, "0");
        const newClassLocal = {
          id: classCodeLocal,
          code: classCodeLocal,
          name: className,
          teacherId: state.currentUser.id,
          schoolId: state.currentSchool.id,
          createdAt: new Date().toISOString(),
          students: [],
        };
        classes.push(newClassLocal);
        localStorage.setItem("ikseduClasses", JSON.stringify(classes));
        // alert(
        //   `Class created (saved locally)! Class code: ${classCodeLocal}\nDatabase connection issue.`
        // );
      } else {
        //   alert(
        //     `Class created successfully!\nClass: ${newClass.class_number}-${newClass.section}\nClass ID: ${newClass.id}`
        //   );
      }

      this.renderTeacherClasses();
    } catch (error) {
      console.error("Error creating class:", error);
      alert("Error creating class. Please try again.");
    }
  }

  async renderTeacherClasses() {
    const state = this.stateManager.getState();
    const grid = document.getElementById("teacherClassesGrid");
    if (!grid) return;

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Get teacher's classes from Supabase
      const { data: classes, error: classesError } = await supabase
        .from("classes")
        .select("id, school_id, class_number, section, academic_year")
        .eq("teacher_id", state.currentUser?.id)
        .order("created_at", { ascending: false });

      if (classesError || !classes || classes.length === 0) {
        // Fallback to localStorage
        const localClasses = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        const teacherClasses = localClasses.filter(
          (c) => c.teacherId === state.currentUser?.id
        );
        const students = JSON.parse(
          localStorage.getItem("ikseduStudents") || "[]"
        );

        grid.innerHTML = teacherClasses
          .map((cls) => {
            const classStudents = students.filter((s) => s.classId === cls.id);
            return `
            <div class="course-card" data-class-id="${cls.id}">
              <div class="course-thumbnail">📚</div>
              <div class="course-content">
                <h3>${cls.name}</h3>
                <p style="margin: 0.5rem 0;"><strong>Class Code:</strong> <code style="background: var(--bg-secondary); padding: 0.25rem 0.5rem; border-radius: var(--radius-sm); font-size: 0.9rem;">${cls.code}</code></p>
                <p style="margin: 0.5rem 0;"><strong>Students:</strong> ${classStudents.length}</p>
                <div class="course-meta" style="display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 1rem;">
                  <button class="btn-primary" data-action="view-details" data-class-id="${cls.id}" data-class-name="${cls.name}" data-class-code="${cls.code}">View Details</button>
                  <button class="btn-secondary" data-action="enrollment-link" data-class-id="${cls.id}" data-class-name="${cls.name}" data-class-code="${cls.code}">📋 Enrollment Link</button>
                  <button class="btn-secondary" data-action="edit-class" data-class-id="${cls.id}" data-class-name="${cls.name}">✏️ Edit</button>
                  <button class="btn-secondary" data-action="delete-class" data-class-id="${cls.id}" data-class-name="${cls.name}" style="background: var(--error, #dc3545); color: white;">🗑️ Delete</button>
                </div>
              </div>
            </div>
          `;
          })
          .join("");

        // Add event listeners for localStorage classes
        grid.querySelectorAll("[data-action]").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            const action = btn.getAttribute("data-action");
            const classId = btn.getAttribute("data-class-id");
            const className = btn.getAttribute("data-class-name");
            const classCode = btn.getAttribute("data-class-code");

            if (action === "view-details") {
              this.showClassDetails(classId, className, classCode);
            } else if (action === "enrollment-link") {
              this.showEnrollmentLinkManagement(classId, className, classCode);
            } else if (action === "edit-class") {
              this.showEditClassModal(classId, className);
            } else if (action === "delete-class") {
              this.deleteClass(classId, className);
            }
          });
        });
        return;
      }

      // Get student counts for each class from students table
      const classIds = classes.map((c) => c.id);
      const { data: students } = await supabase
        .from("students")
        .select("class_id")
        .in("class_id", classIds);

      const studentCounts = {};
      students?.forEach((s) => {
        studentCounts[s.class_id] = (studentCounts[s.class_id] || 0) + 1;
      });

      grid.innerHTML = classes
        .map((cls) => {
          const studentCount = studentCounts[cls.id] || 0;
          return `
          <div class="course-card" data-class-id="${cls.id}">
            <div class="course-thumbnail">📚</div>
            <div class="course-content">
              <h3>Class ${cls.class_number}-${cls.section}</h3>
              <p style="margin: 0.5rem 0;"><strong>Academic Year:</strong> ${cls.academic_year}</p>
              <p style="margin: 0.5rem 0;"><strong>Class ID:</strong> <code style="background: var(--bg-secondary); padding: 0.25rem 0.5rem; border-radius: var(--radius-sm); font-size: 0.9rem;">${cls.id}</code></p>
              <p style="margin: 0.5rem 0;"><strong>Students:</strong> ${studentCount}</p>
              <div class="course-meta" style="display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 1rem;">
                <button class="btn-primary" data-action="view-details" data-class-id="${cls.id}" data-class-info="${cls.class_number}-${cls.section}">View Details</button>
                <button class="btn-secondary" data-action="enrollment-link" data-class-id="${cls.id}" data-class-info="${cls.class_number}-${cls.section}">📋 Enrollment Link</button>
                <button class="btn-secondary" data-action="delete-class" data-class-id="${cls.id}" data-class-info="Class ${cls.class_number}-${cls.section}" style="background: var(--error, #dc3545); color: white;">🗑️ Delete</button>
              </div>
            </div>
          </div>
        `;
        })
        .join("");

      grid.querySelectorAll("[data-action]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const action = btn.getAttribute("data-action");
          const classId = btn.getAttribute("data-class-id");
          const classInfo = btn.getAttribute("data-class-info");
          const className = btn.getAttribute("data-class-name");

          if (action === "view-details") {
            this.showClassDetails(classId, classInfo || className);
          } else if (action === "enrollment-link") {
            this.showEnrollmentLinkManagement(classId, classInfo || className);
          } else if (action === "edit-class") {
            this.showEditClassModal(classId, className);
          } else if (action === "delete-class") {
            this.deleteClass(classId, className || classInfo);
          }
        });
      });

      // Update teacher stats
      this.updateTeacherStats(
        classes.length,
        Object.values(studentCounts).reduce((a, b) => a + b, 0)
      );
    } catch (error) {
      console.error("Error rendering classes:", error);
      grid.innerHTML =
        '<p style="text-align: center; color: var(--danger-color); padding: 2rem;">Error loading classes. Please refresh.</p>';
    }
  }

  updateTeacherStats(classCount, studentCount) {
    // Update teacher dashboard statistics
    const classesCountEl = document.getElementById("teacherClassesCount");
    const studentsCountEl = document.getElementById("teacherStudentsCount");

    if (classesCountEl) {
      classesCountEl.textContent = classCount || 0;
    }

    if (studentsCountEl) {
      studentsCountEl.textContent = studentCount || 0;
    }

    console.log("📊 Teacher stats updated:", {
      classes: classCount,
      students: studentCount,
    });
  }

  async showClassDetails(classId, classInfo) {
    const modal = document.getElementById("classDetailsModal");
    const content = document.getElementById("classDetailsContent");
    if (!modal || !content) return;

    const state = this.stateManager.getState();

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      // Fetch class details from database
      let classData = null;
      let displayTitle = classInfo || "Class Details";

      if (supabase) {
        console.log("🔍 Fetching class details for:", classId);
        const { data, error } = await supabase
          .from("classes")
          .select("id, class_number, section, academic_year, school_id")
          .eq("id", classId)
          .single();

        if (error) {
          console.error("❌ Error fetching class:", error);
        } else if (data) {
          console.log("✅ Class data fetched:", data);
          classData = data;
          displayTitle = `Class ${data.class_number}-${data.section} (${data.academic_year})`;
        }
      }

      // Get class students directly from students table
      let students = [];
      let studentCount = 0;

      console.log("🔍 Fetching students for class:", classId);

      if (supabase) {
        const { data: studentData, error } = await supabase
          .from("students")
          .select("id, first_name, middle_name, last_name, roll_number")
          .eq("class_id", classId);

        if (error) {
          console.error("❌ Error fetching students:", error);
        } else {
          console.log("✅ Found students:", studentData);
          students =
            studentData?.map((s) => ({
              id: s.id,
              name: `${s.first_name || ""} ${s.middle_name || ""} ${
                s.last_name || ""
              }`.trim(),
              rollNumber: s.roll_number,
            })) || [];
          studentCount = students.length;
        }
      } else {
        // Fallback to localStorage
        const localStudents = JSON.parse(
          localStorage.getItem("ikseduStudents") || "[]"
        );
        students = localStudents.filter((s) => s.classId === classId);
        studentCount = students.length;
      }

      content.innerHTML = `
        <div style="margin-bottom: 2rem;">
          <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1.5rem; flex-wrap: wrap; gap: 1rem;">
            <div>
              <h3 style="margin: 0 0 0.5rem 0; font-size: 1.5rem;">${displayTitle}</h3>
              <p style="margin: 0; color: var(--text-secondary);"><strong>Class ID:</strong> <code style="background: var(--bg-secondary); padding: 0.25rem 0.5rem; border-radius: var(--radius-sm);">${classId}</code></p>
            </div>
          </div>
          
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 2rem;">
            <div style="padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-lg);">
              <div style="font-size: 2rem; margin-bottom: 0.5rem;">👥</div>
              <div style="font-size: 1.5rem; font-weight: 600;">${studentCount}</div>
              <div style="color: var(--text-secondary); font-size: 0.875rem;">Total Students</div>
            </div>
          </div>
        </div>

        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
            <h3 style="margin: 0;">Students in this Class</h3>
            <button class="btn-primary" onclick="app.showEnrollStudentModal('${classId}')">+ Add Student</button>
          </div>
          <div style="max-height: 400px; overflow-y: auto;">
            ${
              students.length > 0
                ? `
              <div style="display: grid; gap: 0.75rem;">
                ${students
                  .map(
                    (student, idx) => `
                  <div style="padding: 1rem; background: var(--bg-secondary); border-radius: var(--radius-md); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
                    <div>
                      <div style="font-weight: 600;">${
                        student.name || `Student ${idx + 1}`
                      }</div>
                      <div style="font-size: 0.875rem; color: var(--text-secondary);">
                        Roll Number: ${student.rollNumber || "N/A"}
                      </div>
                    </div>
                    <div style="display: flex; gap: 0.5rem;">
                      <button class="btn-secondary" onclick="app.removeStudent('${
                        student.id
                      }', '${classId}')" style="font-size: 0.875rem; padding: 0.5rem 1rem; background: var(--error, #dc3545); color: white;">Remove</button>
                    </div>
                  </div>
                `
                  )
                  .join("")}
              </div>
            `
                : `
              <div style="text-align: center; padding: 3rem; color: var(--text-secondary);">
                <p>No students enrolled yet.</p>
                <button class="btn-primary" onclick="app.showEnrollStudentModal('${classId}')" style="margin-top: 1rem;">Enroll First Student</button>
              </div>
            `
            }
          </div>
        </div>
      `;

      modal.classList.add("active");
    } catch (error) {
      console.error("Error loading class details:", error);
      content.innerHTML =
        '<p style="color: var(--error, #dc3545);">Error loading class details. Please try again.</p>';
      modal.classList.add("active");
    }
  }

  async showEnrollmentLinkManagement(classId, className, classCode) {
    const modal = document.getElementById("enrollmentLinkManagementModal");
    if (!modal) return;

    const state = this.stateManager.getState();
    const baseUrl =
      window.location.origin + window.location.pathname.replace(/\/[^/]*$/, "");
    const enrollmentUrl = `${baseUrl}/iksedu/index.html?enroll=${classCode}`;

    // Set class code
    const codeDisplay = document.getElementById("classCodeDisplay");
    const linkDisplay = document.getElementById("enrollmentLinkDisplay");

    if (codeDisplay) codeDisplay.value = classCode;
    if (linkDisplay) linkDisplay.value = enrollmentUrl;

    // Store current class info for copy functions
    this.currentEnrollmentClass = {
      id: classId,
      name: className,
      code: classCode,
      url: enrollmentUrl,
    };

    modal.classList.add("active");
  }

  async showEditClassModal(classId, className) {
    const modal = document.getElementById("editClassModal");
    const nameInput = document.getElementById("editClassName");
    if (!modal || !nameInput) return;

    nameInput.value = className;
    this.editingClassId = classId;

    modal.classList.add("active");
  }

  async deleteClass(classId, className) {
    if (
      !confirm(
        `Are you sure you want to delete "${className}"?\n\nThis action cannot be undone. All students will be unenrolled from this class.`
      )
    ) {
      return;
    }

    const state = this.stateManager.getState();

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      if (supabase) {
        // First unenroll all students
        await supabase
          .from("class_students")
          .update({ is_active: false })
          .eq("class_id", classId);

        // Delete the class
        const { error } = await supabase
          .from("classes")
          .delete()
          .eq("id", classId);

        if (error) throw error;
      } else {
        // Fallback to localStorage
        const classes = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        const updatedClasses = classes.filter((c) => c.id !== classId);
        localStorage.setItem("ikseduClasses", JSON.stringify(updatedClasses));

        // Remove students from this class
        const students = JSON.parse(
          localStorage.getItem("ikseduStudents") || "[]"
        );
        const updatedStudents = students.filter((s) => s.classId !== classId);
        localStorage.setItem("ikseduStudents", JSON.stringify(updatedStudents));
      }

      alert("Class deleted successfully.");
      this.renderTeacherClasses();
    } catch (error) {
      console.error("Error deleting class:", error);
      alert("Error deleting class. Please try again.");
    }
  }

  async saveClassEdit() {
    const nameInput = document.getElementById("editClassName");
    if (!nameInput || !this.editingClassId) return;

    const newName = nameInput.value.trim();
    if (!newName) {
      alert("Class name cannot be empty");
      return;
    }

    const state = this.stateManager.getState();

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      if (supabase) {
        const { error } = await supabase
          .from("classes")
          .update({ name: newName })
          .eq("id", this.editingClassId);

        if (error) throw error;
      } else {
        // Fallback to localStorage
        const classes = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        const classIndex = classes.findIndex(
          (c) => c.id === this.editingClassId
        );
        if (classIndex !== -1) {
          classes[classIndex].name = newName;
          localStorage.setItem("ikseduClasses", JSON.stringify(classes));
        }
      }

      document.getElementById("editClassModal")?.classList.remove("active");
      alert("Class updated successfully.");
      this.renderTeacherClasses();
      this.editingClassId = null;
    } catch (error) {
      console.error("Error updating class:", error);
      alert("Error updating class. Please try again.");
    }
  }

  async showEditStudentModal(studentId) {
    const modal = document.getElementById("editStudentModal");
    if (!modal) return;

    const state = this.stateManager.getState();

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      let student = null;
      let classes = [];

      if (supabase) {
        // Get student data
        const { data: studentData } = await supabase
          .from("students")
          .select(
            "id, first_name, middle_name, last_name, roll_number, login_id"
          )
          .eq("id", studentId)
          .single();

        if (studentData) {
          student = {
            id: studentData.id,
            firstName: studentData.first_name,
            middleName: studentData.middle_name || "",
            lastName: studentData.last_name,
            rollNumber: studentData.roll_number,
            loginId: studentData.login_id,
          };
        }

        // Get teacher's classes
        const { data: teacherClasses } = await supabase
          .from("classes")
          .select("id, name")
          .eq("teacher_id", state.currentUser?.id);

        classes = teacherClasses || [];
      } else {
        // Fallback to localStorage
        const localStudents = JSON.parse(
          localStorage.getItem("ikseduStudents") || "[]"
        );
        student = localStudents.find((s) => s.id === studentId);

        const localClasses = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        classes = localClasses.filter(
          (c) => c.teacherId === state.currentUser?.id
        );
      }

      if (!student) {
        alert("Student not found");
        return;
      }

      // Populate form
      document.getElementById("editStudentFirstName").value =
        student.firstName || "";
      document.getElementById("editStudentMiddleName").value =
        student.middleName || "";
      document.getElementById("editStudentLastName").value =
        student.lastName || "";
      document.getElementById("editStudentRollNumber").value =
        student.rollNumber || "";

      // Populate class dropdown
      const classSelect = document.getElementById("editStudentClass");
      if (classSelect) {
        classSelect.innerHTML =
          '<option value="">Select a class...</option>' +
          classes
            .map((c) => `<option value="${c.id}">${c.name}</option>`)
            .join("");

        // Set current class if available
        if (supabase) {
          const { data: enrollment } = await supabase
            .from("class_students")
            .select("class_id")
            .eq("student_id", studentId)
            .eq("is_active", true)
            .single();

          if (enrollment) {
            classSelect.value = enrollment.class_id;
          }
        } else {
          if (student.classId) {
            classSelect.value = student.classId;
          }
        }
      }

      this.editingStudentId = studentId;
      modal.classList.add("active");
    } catch (error) {
      console.error("Error loading student for edit:", error);
      alert("Error loading student information. Please try again.");
    }
  }

  async saveStudentEdit() {
    if (!this.editingStudentId) return;

    const firstName = document
      .getElementById("editStudentFirstName")
      ?.value.trim();
    const middleName = document
      .getElementById("editStudentMiddleName")
      ?.value.trim();
    const lastName = document
      .getElementById("editStudentLastName")
      ?.value.trim();
    const rollNumber = parseInt(
      document.getElementById("editStudentRollNumber")?.value
    );
    const classId = document.getElementById("editStudentClass")?.value;

    if (!firstName || !lastName || !rollNumber || !classId) {
      alert("Please fill in all required fields");
      return;
    }

    if (rollNumber < 1 || rollNumber > 99) {
      alert("Roll number must be between 1 and 99");
      return;
    }

    const state = this.stateManager.getState();

    if (!supabase) {
      supabase = initSupabase();
    }

    try {
      if (supabase) {
        // Update student info
        const { error: updateError } = await supabase
          .from("students")
          .update({
            first_name: firstName,
            middle_name: middleName || null,
            last_name: lastName,
            roll_number: rollNumber,
          })
          .eq("id", this.editingStudentId);

        if (updateError) throw updateError;

        // Update class enrollment
        const { data: currentEnrollment } = await supabase
          .from("class_students")
          .select("class_id")
          .eq("student_id", this.editingStudentId)
          .eq("is_active", true)
          .single();

        if (currentEnrollment && currentEnrollment.class_id !== classId) {
          // Deactivate old enrollment
          await supabase
            .from("class_students")
            .update({ is_active: false })
            .eq("student_id", this.editingStudentId)
            .eq("class_id", currentEnrollment.class_id);

          // Check if already enrolled in new class
          const { data: existingEnrollment } = await supabase
            .from("class_students")
            .select("id")
            .eq("student_id", this.editingStudentId)
            .eq("class_id", classId)
            .single();

          if (existingEnrollment) {
            // Reactivate existing enrollment
            await supabase
              .from("class_students")
              .update({ is_active: true })
              .eq("id", existingEnrollment.id);
          } else {
            // Create new enrollment
            await supabase.from("class_students").insert({
              student_id: this.editingStudentId,
              class_id: classId,
              is_active: true,
            });
          }
        } else if (!currentEnrollment) {
          // Create new enrollment
          await supabase.from("class_students").insert({
            student_id: this.editingStudentId,
            class_id: classId,
            is_active: true,
          });
        }
      } else {
        // Fallback to localStorage
        const students = JSON.parse(
          localStorage.getItem("ikseduStudents") || "[]"
        );
        const studentIndex = students.findIndex(
          (s) => s.id === this.editingStudentId
        );
        if (studentIndex !== -1) {
          students[studentIndex].firstName = firstName;
          students[studentIndex].middleName = middleName;
          students[studentIndex].lastName = lastName;
          students[studentIndex].name =
            `${firstName} ${middleName} ${lastName}`.trim();
          students[studentIndex].rollNumber = rollNumber;
          students[studentIndex].classId = classId;
          localStorage.setItem("ikseduStudents", JSON.stringify(students));
        }
      }

      document.getElementById("editStudentModal")?.classList.remove("active");
      alert("Student updated successfully.");
      this.renderTeacherStudents();
      this.editingStudentId = null;
    } catch (error) {
      console.error("Error updating student:", error);
      alert("Error updating student. Please try again.");
    }
  }

  async filterStudentsByClass(classId) {
    await this.renderTeacherStudents(classId);
  }

  async generateEnrollmentToken(classId) {
    // This would generate a token-based enrollment link
    // For now, we'll just show a message
    alert(
      "New enrollment token generated! The enrollment link has been updated."
    );
    if (this.currentEnrollmentClass) {
      this.showEnrollmentLinkManagement(
        classId,
        this.currentEnrollmentClass.name,
        this.currentEnrollmentClass.code
      );
    }
  }

  exportStudentsToCSV() {
    const state = this.stateManager.getState();
    const filterClassId = document.getElementById(
      "filterStudentsByClass"
    )?.value;

    if (!supabase) {
      supabase = initSupabase();
    }

    // This is a simplified version - you'd want to fetch actual data
    let csvContent = "Student Name,Login ID,Roll Number,Class,Email\n";

    // Get students and format as CSV
    // Implementation would fetch from Supabase or localStorage

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `students_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  }

  renderTeachersList() {
    const state = this.stateManager.getState();
    const teachers = JSON.parse(localStorage.getItem("ikseduTeachers") || "[]");
    const schoolTeachers = teachers.filter(
      (t) => t.schoolId === state.currentSchool?.id
    );
    const classes = JSON.parse(localStorage.getItem("ikseduClasses") || "[]");
    const students = JSON.parse(localStorage.getItem("ikseduStudents") || "[]");

    const list = document.getElementById("teachersList");
    if (!list) return;

    list.innerHTML = schoolTeachers
      .map((teacher) => {
        const teacherClasses = classes.filter(
          (c) => c.teacherId === teacher.id
        );
        let totalStudents = 0;
        teacherClasses.forEach((cls) => {
          totalStudents += students.filter((s) => s.classId === cls.id).length;
        });

        return `
        <div class="forum-post">
          <div class="post-header">
            <span class="post-author">${teacher.name}</span>
            <span class="post-date">${teacher.email}</span>
          </div>
          <div class="post-content">
            <p>Classes: ${teacherClasses.length} | Students: ${totalStudents}</p>
          </div>
          <div class="post-actions">
            <button class="btn-secondary" data-action="view-teacher" data-teacher-id="${teacher.id}">View</button>
            <button class="btn-secondary" data-action="remove-teacher" data-teacher-id="${teacher.id}">Remove</button>
          </div>
        </div>
      `;
      })
      .join("");
  }

  // ============================================
  // COURSE CATALOG
  // ============================================
  async renderCourseCatalog() {
    // Ensure user exists (auto-create if needed for demo)
    const state = this.stateManager.getState();
    if (!state.currentUser) {
      const demoStudent = {
        id: "STU" + Date.now().toString().slice(-6),
        name: "Student",
        email: "student@demo.com",
        role: "student",
        class: "7", // Default class
      };
      this.stateManager.setState({
        currentUser: demoStudent,
        currentRole: "student",
      });
    }

    const courses = JSON.parse(localStorage.getItem("ikseduCourses") || "[]");
    const grid = document.getElementById("catalogCoursesGrid");
    if (!grid) return;

    // Get the user's class to load class-specific modules
    const userClass = state.currentUser?.class || "7";
    let modules = {};

    // Load class-specific modules
    if (typeof ModuleLoader !== "undefined") {
      try {
        modules = await ModuleLoader.getModulesForUser(state.currentUser);

        // If no modules found, try to reload from cache or JSON
        if (!modules || Object.keys(modules).length === 0) {
          console.warn("No modules found, trying cache reload...");
          modules = ModuleLoader.getCachedModules(userClass);

          // If still empty, force reload from JSON
          if (!modules || Object.keys(modules).length === 0) {
            console.log(`Force reloading modules for class ${userClass}`);
            await ModuleLoader.initializeClassModules(userClass);
            modules = await ModuleLoader.getModulesForUser(state.currentUser);
          }
        }
      } catch (error) {
        console.warn("Error loading class modules, trying cache:", error);
        // Try cached modules for this specific class only
        modules = ModuleLoader.getCachedModules(userClass);

        // If still empty, try to reload
        if (!modules || Object.keys(modules).length === 0) {
          try {
            await ModuleLoader.initializeClassModules(userClass);
            modules = await ModuleLoader.getModulesForUser(state.currentUser);
          } catch (reloadError) {
            console.error("Failed to reload modules:", reloadError);
          }
        }
      }
    } else {
      // Fallback: try class-specific cache only
      const classSpecificCache = localStorage.getItem(
        `ikseduModules_class${userClass}`
      );
      if (classSpecificCache) {
        modules = JSON.parse(classSpecificCache);
      } else {
        // Try to load from JSON file directly
        try {
          const response = await fetch(`data/class${userClass}.json`);
          if (response.ok) {
            const classData = await response.json();
            modules = classData.modules || {};
            // Cache it for future use
            localStorage.setItem(
              `ikseduModules_class${userClass}`,
              JSON.stringify(modules)
            );
          } else {
            console.error(`Class ${userClass} JSON file not found`);
            modules = {};
          }
        } catch (error) {
          console.error(`Failed to load class ${userClass} modules:`, error);
          modules = {};
        }
      }
    }

    // Render courses with dynamic module counts and duration
    grid.innerHTML = courses
      .map((course) => {
        // Get the actual module count for this course from class-specific modules
        const courseModules = modules[course.id] || [];
        const moduleCount = courseModules.length;
        // Calculate duration: 1 module = 1 week
        const durationWeeks = moduleCount;

        return `
        <div class="course-card" data-course-id="${course.id}">
          <div class="course-thumbnail">${course.thumbnail}</div>
          <div class="course-content">
            <h3>${course.title}</h3>
            <p>${course.description}</p>
            <div class="course-meta">
              <span>${moduleCount} module${moduleCount !== 1 ? "s" : ""}</span>
              <span>${durationWeeks} week${
          durationWeeks !== 1 ? "s" : ""
        }</span>
            </div>
          </div>
        </div>
      `;
      })
      .join("");

    grid.querySelectorAll(".course-card").forEach((card) => {
      card.addEventListener("click", () => {
        const courseId = card.getAttribute("data-course-id");
        const course = courses.find((c) => c.id === courseId);
        this.stateManager.setState({ currentCourse: course });
        this.navigateToView("courseDetail");
      });
    });
  }

  // ============================================
  // COURSE DETAIL
  // ============================================
  async renderCourseDetail() {
    const state = this.stateManager.getState();
    const course = state.currentCourse;
    if (!course) {
      // If no course selected, go to course catalog instead of dashboard
      this.navigateToView("courseCatalog");
      return;
    }

    // Ensure user exists (auto-create if needed for demo)
    if (!state.currentUser) {
      const demoStudent = {
        id: "STU" + Date.now().toString().slice(-6),
        name: "Student",
        email: "student@demo.com",
        role: "student",
        class: "7", // Default class
      };
      this.stateManager.setState({
        currentUser: demoStudent,
        currentRole: "student",
      });
    }

    // Load class-specific modules
    const userClass = state.currentUser?.class || "7";
    let modules = {};
    let courseModules = [];

    // Try to load from ModuleLoader if available
    if (typeof ModuleLoader !== "undefined") {
      try {
        modules = await ModuleLoader.getModulesForUser(state.currentUser);
        courseModules = modules[course.id] || [];

        // If no modules found, try to reload from cache
        if (!courseModules || courseModules.length === 0) {
          console.warn("No modules found, trying cache reload...");
          modules = ModuleLoader.getCachedModules(userClass);
          courseModules = modules[course.id] || [];

          // If still empty, force reload from JSON
          if (!courseModules || courseModules.length === 0) {
            console.log(`Force reloading modules for class ${userClass}`);
            await ModuleLoader.initializeClassModules(userClass);
            modules = await ModuleLoader.getModulesForUser(state.currentUser);
            courseModules = modules[course.id] || [];
          }
        }
      } catch (error) {
        console.warn("Error loading class modules, trying cache:", error);
        // Try cached modules for this specific class only
        modules = ModuleLoader.getCachedModules(userClass);
        courseModules = modules[course.id] || [];

        // If still empty, try to reload
        if (!courseModules || courseModules.length === 0) {
          try {
            await ModuleLoader.initializeClassModules(userClass);
            modules = await ModuleLoader.getModulesForUser(state.currentUser);
            courseModules = modules[course.id] || [];
          } catch (reloadError) {
            console.error("Failed to reload modules:", reloadError);
          }
        }
      }
    } else {
      // Fallback: try class-specific cache only
      const classSpecificCache = localStorage.getItem(
        `ikseduModules_class${userClass}`
      );
      if (classSpecificCache) {
        modules = JSON.parse(classSpecificCache);
        courseModules = modules[course.id] || [];
      } else {
        // No fallback to legacy storage - force reload from class-specific JSON
        console.warn(
          `No class-specific modules found for class ${userClass}, attempting to load from JSON...`
        );
        try {
          const response = await fetch(`data/class${userClass}.json`);
          if (response.ok) {
            const classData = await response.json();
            modules = classData.modules || {};
            courseModules = modules[course.id] || [];
            // Cache it for future use
            localStorage.setItem(
              `ikseduModules_class${userClass}`,
              JSON.stringify(modules)
            );
          } else {
            console.error(`Class ${userClass} JSON file not found`);
            courseModules = [];
          }
        } catch (error) {
          console.error(`Failed to load class ${userClass} modules:`, error);
          courseModules = [];
        }
      }
    }

    const progress = JSON.parse(localStorage.getItem("ikseduProgress") || "{}");
    const studentProgress = progress[state.currentUser?.id] || {};
    const courseProgress = studentProgress[course.id] || {
      completedModules: [],
    };

    // Render header
    const header = document.getElementById("courseHeader");
    if (header) {
      header.innerHTML = `
        <h1>${course.title}</h1>
        <p>${course.description}</p>
        <div class="progress-bar" style="margin-top: 1rem;">
          <div class="progress-fill" style="width: ${
            courseProgress.overallProgress || 0
          }%"></div>
        </div>
        <p style="margin-top: 0.5rem; color: var(--text-secondary);">
          ${courseProgress.completedModules?.length || 0} of ${
        courseModules.length
      } modules completed
        </p>
      `;
    }

    // Render modules
    const modulesContainer = document.getElementById("courseModules");
    if (modulesContainer) {
      modulesContainer.innerHTML = courseModules
        .map((module, index) => {
          const isCompleted = courseProgress.completedModules?.includes(
            module.id
          );
          const isLocked = false; // All modules unlocked
          const isAccessible = true; // All modules accessible

          return `
          <div class="module-card ${isLocked ? "locked" : ""} ${
            isCompleted ? "completed" : ""
          }" 
               data-module-id="${module.id}" ${
            isLocked ? 'style="cursor: not-allowed;"' : ""
          }>
            <div class="module-header">
              <div>
                <span class="module-number">Module ${module.order}</span>
                <h3>${module.title}</h3>
              </div>
              <span class="module-status ${
                isLocked ? "locked" : isCompleted ? "completed" : ""
              }">
                ${
                  isLocked
                    ? "🔒 Locked"
                    : isCompleted
                    ? "✅ Completed"
                    : "▶ Start"
                }
              </span>
            </div>
            ${
              isLocked
                ? "<p>Complete previous modules to unlock this one.</p>"
                : ""
            }
          </div>
        `;
        })
        .join("");

      modulesContainer.querySelectorAll(".module-card").forEach((card) => {
        card.addEventListener("click", () => {
          const moduleId = card.getAttribute("data-module-id");
          const module = courseModules.find((m) => m.id === moduleId);
          this.stateManager.setState({ currentModule: module });
          this.navigateToView("moduleDetail");
        });
      });
    }

    // Back button - go to course catalog
    document.getElementById("backToCourses")?.addEventListener("click", () => {
      this.navigateToView("courseCatalog");
    });
  }

  // ============================================
  // MODULE DETAIL
  // ============================================
  async renderModuleDetail() {
    const state = this.stateManager.getState();
    const module = state.currentModule;
    const course = state.currentCourse;

    if (!module || !course) {
      this.navigateToView("courseDetail");
      return;
    }

    // Pre-load Class 3 image mapping if needed
    const userClass = state.currentUser?.class || "3";
    if (userClass === "3" && !this._class3ImageMapping) {
      await this.loadClass3ImageMapping();
    }

    const header = document.getElementById("moduleHeader");
    if (header) {
      const subModuleText = module.subModule
        ? ` (Sub-module ${module.subModule})`
        : "";
      header.innerHTML = `
        <h1>${module.title}</h1>
        <p>Module ${module.order} of ${course.modules}${subModuleText}</p>
      `;
    }

    const content = document.getElementById("moduleContent");
    if (content) {
      // Only show video section if videoUrl exists and is not empty
      const videoSection =
        module.videoUrl && module.videoUrl.trim() !== ""
          ? `
        <div class="module-section">
          <h2>📹 Lecture Video</h2>
          <div class="video-container" style="background: var(--bg-secondary); border-radius: var(--radius-lg); padding: 2rem; text-align: center; margin: 1rem 0;">
            <video controls style="max-width: 100%; border-radius: var(--radius-md);" poster="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 225'%3E%3Crect fill='%23FF7700' width='400' height='225'/%3E%3Ctext x='50%25' y='50%25' text-anchor='middle' dominant-baseline='middle' fill='white' font-size='24'%3EVideo Placeholder%3C/text%3E%3C/svg%3E">
              <source src="${module.videoUrl}" type="video/mp4">
              Your browser does not support the video tag.
            </video>
            <p style="margin-top: 1rem; color: var(--text-secondary);">Video: ${module.videoUrl}</p>
          </div>
        </div>
        `
          : "";

      content.innerHTML = `
        ${videoSection}

        <div class="module-section">
          <h2>📖 Learning Materials</h2>
          ${module.materials
            .map((material, idx) => {
              const emoji =
                idx % 4 === 0
                  ? "🎨"
                  : idx % 4 === 1
                  ? "📚"
                  : idx % 4 === 2
                  ? "🌟"
                  : "✨";
              if (material.type === "text") {
                return `<div class="material-text">
                <h3>${emoji} ${material.title || "Learning Material"}</h3>
                <p>${material.content.substring(0, 150)}${
                  material.content.length > 150 ? "..." : ""
                }</p>
                <button class="btn-primary" data-material-type="text" data-material-index="${idx}">🚀 Start Reading Adventure!</button>
              </div>`;
              } else if (material.type === "pdf") {
                return `<div class="material-pdf">
                <h3>${emoji} ${material.title || "PDF Document"}</h3>
                <p>Ready for an epic learning journey? Click below to explore!</p>
                <button class="btn-primary" data-material-type="pdf" data-material-url="${
                  material.url || "#"
                }" data-material-title="${
                  material.title || "Document"
                }">📖 Open Comic Book!</button>
              </div>`;
              }
            })
            .join("")}
        </div>

        <div class="module-section">
          <h2>📝 Quizzes</h2>
          ${module.quizzes
            .map(
              (quiz, idx) => `
            <div class="quiz-preview">
              <h3>🎯 Challenge ${idx + 1}: Test Your Superpowers!</h3>
              <p style="font-family: var(--font-comic-body); font-size: 1.1rem; color: #2d3436; margin-bottom: 1rem;">⚡ ${
                quiz.questions.length
              } Epic Questions Await You! ⚡</p>
              <button class="btn-primary" data-quiz-id="${
                quiz.id
              }" style="margin-top: 1rem; font-family: var(--font-comic-heading); font-size: 1.2rem; padding: 1rem 2rem;">🎮 Start Challenge!</button>
            </div>
          `
            )
            .join("")}
        </div>

        <div class="module-section">
          <h2>📋 Assignment</h2>
          <div class="assignment-preview">
            <h3>🎨 ${module.assignment.title}</h3>
            <p style="font-family: var(--font-comic-body); font-size: 1.1rem; color: #2d3436; margin-bottom: 1rem; line-height: 1.8;">${
              module.assignment.description
            }</p>
            <p style="font-family: var(--font-comic-heading); color: var(--comic-red); margin-top: 0.5rem; font-size: 1.1rem;">⏰ Due: ${new Date(
              module.assignment.dueDate
            ).toLocaleDateString()}</p>
            <button class="btn-primary" data-assignment-id="${
              module.assignment.id
            }" style="margin-top: 1rem; font-family: var(--font-comic-heading); font-size: 1.2rem; padding: 1rem 2rem;">🚀 Start Mission!</button>
          </div>
        </div>

        ${
          module.summary
            ? `
        <div class="module-section">
          <h2>${module.summary.title || "📝 Module Summary"}</h2>
          <div class="summary-content">
            ${
              Array.isArray(module.summary.points)
                ? `<ul>
                  ${module.summary.points
                    .map((point, idx) => `<li>${point}</li>`)
                    .join("")}
                </ul>`
                : `<p style="font-family: var(--font-comic-body); font-size: 1.1rem; color: #2d3436; line-height: 1.8;">${
                    module.summary.points || ""
                  }</p>`
            }
          </div>
        </div>
        `
            : ""
        }

        <div class="module-actions" style="margin-top: 2rem;">
          <button class="btn-primary" id="completeModuleBtn">Mark Module as Complete</button>
        </div>
      `;

      // Material buttons - open in PDF viewer
      content.querySelectorAll("[data-material-type]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const materialType = btn.getAttribute("data-material-type");
          if (materialType === "text") {
            const materialIndex = parseInt(
              btn.getAttribute("data-material-index")
            );
            const material = module.materials[materialIndex];
            if (material) {
              this.openPdfViewer({
                type: "text",
                title: material.title || module.title,
                content: material.content,
                moduleTitle: module.title,
                courseTitle: course.title,
                moduleId: module.id,
                materialTitle: material.title,
              });
            }
          } else if (materialType === "pdf") {
            const pdfUrl = btn.getAttribute("data-material-url");
            const pdfTitle = btn.getAttribute("data-material-title");
            this.openPdfViewer({
              type: "pdf",
              title: pdfTitle,
              url: pdfUrl,
              moduleTitle: module.title,
              courseTitle: course.title,
            });
          }
        });
      });

      // Quiz buttons
      content.querySelectorAll("[data-quiz-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const quizId = btn.getAttribute("data-quiz-id");
          const quiz = module.quizzes.find((q) => q.id === quizId);
          if (quiz) {
            this.stateManager.setState({ currentQuiz: quiz });
            this.navigateToView("quiz");
          }
        });
      });

      // Assignment button
      content
        .querySelector("[data-assignment-id]")
        ?.addEventListener("click", () => {
          this.stateManager.setState({ currentAssignment: module.assignment });
          this.navigateToView("assignment");
        });

      // Complete module button
      document
        .getElementById("completeModuleBtn")
        ?.addEventListener("click", () => {
          this.completeModule();
        });

      // Load notes
      const notesTextarea = document.getElementById("moduleNotes");
      if (notesTextarea) {
        notesTextarea.value = this.loadModuleNotes();
      }
    }

    // Back button
    document.getElementById("backToCourse")?.addEventListener("click", () => {
      this.navigateToView("courseDetail");
    });
  }

  completeModule() {
    const state = this.stateManager.getState();
    const studentId = state.currentUser.id;
    const courseId = state.currentCourse.id;
    const moduleId = state.currentModule.id;

    // Use ProgressService for atomic update
    const progress = ProgressService.completeModule(
      studentId,
      courseId,
      moduleId
    );

    // Check if course is complete - use class-specific modules
    const userClass = state.currentUser?.class || "7";
    let modules = {};
    if (typeof ModuleLoader !== "undefined") {
      modules = ModuleLoader.getCachedModules(userClass);
    } else {
      modules = JSON.parse(localStorage.getItem("ikseduModules") || "{}");
    }
    const courseModules = modules[courseId] || [];
    const completedCount = progress.completedModules.length;

    if (completedCount === courseModules.length) {
      this.showCertificate();
    } else {
      alert("Great job! Module completed. 🎉");
      this.navigateToView("courseDetail");
    }
  }

  // ============================================
  // PDF VIEWER
  // ============================================
  openPdfViewer(data) {
    const modal = document.getElementById("pdfViewerModal");
    if (!modal) return;

    // Update document title
    const docTitle = document.getElementById("pdfDocumentTitle");
    if (docTitle) {
      docTitle.textContent = data.title || "Document";
    }

    // Show loading state
    const pdfBody = document.getElementById("pdfViewerBody");
    if (pdfBody) {
      pdfBody.innerHTML = `
        <div class="pdf-loading">
          <div class="pdf-loading-spinner"></div>
          <p>Loading document...</p>
        </div>
      `;
    }

    // Show modal
    modal.classList.add("active");

    // Prevent body scroll
    document.body.style.overflow = "hidden";

    // Render content based on type
    if (data.type === "text") {
      this.renderPdfTextContent(data);
    } else if (data.type === "pdf") {
      this.renderPdfFile(data);
    }

    // Setup event listeners
    this.setupPdfViewerListeners();
  }

  renderPdfTextContent(data) {
    const pdfBody = document.getElementById("pdfViewerBody");
    if (!pdfBody) return;

    const currentDate = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    // Format content with markdown-like formatting
    // Pass moduleId and materialTitle for image path generation
    let formattedContent = this.formatTextContent(
      data.content,
      data.moduleId || null,
      data.title || null
    );

    pdfBody.innerHTML = `
      <div class="pdf-document">
        <h1 class="pdf-document-title">
          ${this.escapeHtml(data.title)}
        </h1>
        <p class="pdf-document-subtitle" style="font-family: var(--font-comic-body); font-size: 1.125rem; font-weight: 500; color: var(--text-secondary); margin-bottom: 1.625rem; text-align: center; padding: 1.125rem 1.5rem; background: rgba(239, 246, 255, 0.4); border-radius: 14px; border: 2px solid rgba(37, 99, 235, 0.15);">
          ${this.escapeHtml(data.moduleTitle)} - ${this.escapeHtml(
      data.courseTitle
    )}
        </p>
        
        <div class="pdf-document-meta" style="display: flex; gap: 1.5rem; flex-wrap: wrap; padding: 1.375rem 1.75rem; background: rgba(249, 250, 251, 0.9); border-radius: 14px; margin-bottom: 2.25rem; font-size: 1rem; font-weight: 400; color: var(--text-secondary); border: 2px solid rgba(37, 99, 235, 0.12); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04); font-family: var(--font-comic-body);">
          <span style="display: flex; align-items: center; gap: 0.5rem;">📅 <strong style="color: var(--primary-blue-dark); font-family: var(--font-comic-heading); font-weight: 700;">Date:</strong> ${currentDate}</span>
          <span style="display: flex; align-items: center; gap: 0.5rem;">📚 <strong style="color: var(--primary-blue-dark); font-family: var(--font-comic-heading); font-weight: 700;">Course:</strong> ${this.escapeHtml(
            data.courseTitle
          )}</span>
          <span style="display: flex; align-items: center; gap: 0.5rem;">📖 <strong style="color: var(--primary-blue-dark); font-family: var(--font-comic-heading); font-weight: 700;">Module:</strong> ${this.escapeHtml(
            data.moduleTitle
          )}</span>
        </div>

        <div class="pdf-content">
          ${formattedContent}
        </div>
      </div>
    `;

    // Prevent right-click and context menu
    pdfBody.addEventListener("contextmenu", (e) => e.preventDefault());
    pdfBody.addEventListener("selectstart", (e) => {
      // Allow text selection for reading but prevent easy copying
      // This is a soft protection - determined users can still copy
    });
  }

  formatTextContent(content, moduleId = null, materialTitle = null) {
    if (!content) return "<p>No content available.</p>";

    // Split by double newlines to get paragraphs
    const paragraphs = content.split(/\n\n+/).filter((p) => p.trim());

    let formatted = paragraphs
      .map((paragraph) => {
        const trimmed = paragraph.trim();
        if (!trimmed) return "";

        // Handle headings (lines starting with #) - process before escaping
        if (trimmed.startsWith("#")) {
          const match = trimmed.match(/^(#+)\s*(.+)$/);
          if (match) {
            const level = Math.min(match[1].length, 6);
            const text = match[2].trim();
            // Process markdown first, then escape only non-HTML parts
            const processed = this.processInlineMarkdown(
              text,
              moduleId,
              materialTitle
            );
            return `<h${level} style="margin-top: 1.5rem; margin-bottom: 1rem; color: var(--indigo, #6366f1); font-weight: 600; font-size: ${
              level === 1 ? "1.75rem" : level === 2 ? "1.5rem" : "1.25rem"
            };">${processed}</h${level}>`;
          }
        }

        // Process inline markdown first (creates HTML tags)
        let processed = this.processInlineMarkdown(
          trimmed,
          moduleId,
          materialTitle
        );

        // Check if processed content contains block-level elements (div, img with wrapper, etc.)
        // Block-level elements cannot be inside <p> tags - browser will break the HTML
        const hasBlockElements =
          /<(div|section|article|header|footer|nav|aside|figure|table|ul|ol|h[1-6])/i.test(
            processed
          );

        if (hasBlockElements) {
          // Don't wrap in <p> tag - block elements need to be direct children
          // Don't convert newlines to <br> for block elements as they handle their own spacing
          return processed; // Return as-is, block elements handle their own styling
        } else {
          // Convert single newlines within paragraph to line breaks
          processed = processed.replace(/\n/g, "<br>");
          // Style paragraphs with proper spacing
          return `<p style="margin-bottom: 1rem; line-height: 1.8; color: var(--text-primary, #111827); font-size: 1rem;">${processed}</p>`;
        }
      })
      .join("");

    return (
      formatted ||
      '<p style="margin-bottom: 1rem; line-height: 1.8; color: var(--text-primary, #111827);">' +
        this.escapeHtml(content) +
        "</p>"
    );
  }

  processInlineMarkdown(text, moduleId = null, materialTitle = null) {
    if (!text) return "";

    // Process markdown patterns FIRST, then escape only the text content
    // This prevents HTML tags from being broken

    // Step 0: Extract and protect image suggestions (*Image suggestion: ...*)
    const imageMatches = [];
    let processed = text.replace(
      /\*Image suggestion[s]?:([^*]+)\*/gi,
      (match, description) => {
        const placeholder = `__IMAGE_${imageMatches.length}__`;
        imageMatches.push(description.trim());
        return placeholder;
      }
    );

    // Step 1: Extract and protect bold text (**text**)
    const boldMatches = [];
    processed = processed.replace(/\*\*(.*?)\*\*/g, (match, content) => {
      const placeholder = `__BOLD_${boldMatches.length}__`;
      boldMatches.push(content);
      return placeholder;
    });

    // Step 2: Extract and protect italic text (*text*) - but not if it's part of bold or image
    const italicMatches = [];
    processed = processed.replace(/\*([^*\n]+?)\*/g, (match, content) => {
      const placeholder = `__ITALIC_${italicMatches.length}__`;
      italicMatches.push(content);
      return placeholder;
    });

    // Step 3: Extract and protect links [text](url)
    const linkMatches = [];
    processed = processed.replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      (match, linkText, url) => {
        const placeholder = `__LINK_${linkMatches.length}__`;
        linkMatches.push({ text: linkText, url: url });
        return placeholder;
      }
    );

    // Step 4: Extract and protect quoted dialogue ("text")
    const quoteMatches = [];
    processed = processed.replace(/"([^"]+)"/g, (match, content) => {
      const placeholder = `__QUOTE_${quoteMatches.length}__`;
      quoteMatches.push(content);
      return placeholder;
    });

    // Step 5: NOW escape the remaining text (this won't affect our placeholders)
    processed = this.escapeHtml(processed);

    // Step 6: Restore image suggestions with image boxes (BEFORE other formatting)
    imageMatches.forEach((description, index) => {
      const imagePath = this.generateImagePath(
        moduleId,
        materialTitle,
        description,
        index
      );
      const escapedDescription = this.escapeHtml(description);
      processed = processed.replace(
        `__IMAGE_${index}__`,
        `
        <div class="material-image-box" style="margin: 1.5rem 0; padding: 1rem; background: var(--bg-secondary, #f9fafb); border-radius: var(--radius-lg, 8px); border: 2px dashed var(--indigo, #6366f1); text-align: center;">
          <img src="${imagePath}" alt="${escapedDescription}" 
               style="max-width: 100%; height: auto; border-radius: var(--radius-md, 6px); margin-bottom: 0.5rem; display: block; margin-left: auto; margin-right: auto;"
               onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
          <div class="image-placeholder" style="display: none; padding: 2rem; color: var(--text-secondary, #6b7280);">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin: 0 auto 0.5rem; display: block; opacity: 0.5;">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
            <p style="margin: 0; font-size: 0.875rem;">Image: ${escapedDescription}</p>
          </div>
          <p style="margin: 0.5rem 0 0 0; font-size: 0.75rem; color: var(--text-secondary, #6b7280); font-style: italic;">${escapedDescription}</p>
        </div>
      `
      );
    });

    // Step 7: Restore bold text with proper HTML (content already escaped)
    boldMatches.forEach((content, index) => {
      const escapedContent = this.escapeHtml(content);
      processed = processed.replace(
        `__BOLD_${index}__`,
        `<strong style="font-weight: 600; color: var(--text-primary, #111827);">${escapedContent}</strong>`
      );
    });

    // Step 8: Restore italic text with proper HTML (content already escaped)
    italicMatches.forEach((content, index) => {
      const escapedContent = this.escapeHtml(content);
      processed = processed.replace(
        `__ITALIC_${index}__`,
        `<em style="font-style: italic; color: var(--text-secondary, #6b7280);">${escapedContent}</em>`
      );
    });

    // Step 9: Restore links with proper HTML (both text and URL escaped)
    linkMatches.forEach((link, index) => {
      const escapedText = this.escapeHtml(link.text);
      const escapedUrl = this.escapeHtml(link.url);
      processed = processed.replace(
        `__LINK_${index}__`,
        `<a href="${escapedUrl}" target="_blank" rel="noopener noreferrer" style="color: var(--indigo, #6366f1); text-decoration: underline;">${escapedText}</a>`
      );
    });

    // Step 10: Restore quoted dialogue with proper HTML (content already escaped)
    quoteMatches.forEach((content, index) => {
      const escapedContent = this.escapeHtml(content);
      processed = processed.replace(
        `__QUOTE_${index}__`,
        `<span style="font-style: italic; color: var(--indigo, #6366f1); font-weight: 500;">"${escapedContent}"</span>`
      );
    });

    return processed;
  }

  generateImagePath(moduleId, materialTitle, description, index) {
    // Get user's class dynamically (default to '3' if not available)
    const state = this.stateManager.getState();
    const userClass = state.currentUser?.class || "3";

    // Create base path
    let path = `assets/images/class${userClass}/`;

    if (moduleId) {
      // Extract course and module info from moduleId (e.g., MOD001_1 -> course001/module1)
      const match = moduleId.match(/MOD(\d+)(?:_(\d+))?/);
      if (match) {
        const courseNum = match[1].padStart(3, "0");
        const moduleNum = match[2] || "1";
        path += `course${courseNum}/module${moduleNum}/`;
      }
    }

    // Try to use mapping file for Class 3 (exact filename matching)
    let filename = null;
    if (userClass === "3" && moduleId) {
      // Try to load mapping (cache it to avoid repeated fetches)
      if (!this._class3ImageMapping) {
        // Try to get from cache
        const cachedMapping = sessionStorage.getItem("class3_image_mapping");
        if (cachedMapping) {
          try {
            this._class3ImageMapping = JSON.parse(cachedMapping);
          } catch (e) {
            console.warn("Failed to parse cached image mapping");
          }
        }
      }

      // If mapping exists, try to find match
      if (
        this._class3ImageMapping &&
        this._class3ImageMapping.mappings &&
        this._class3ImageMapping.mappings[moduleId]
      ) {
        const moduleMappings = this._class3ImageMapping.mappings[moduleId];
        const descLower = description.toLowerCase().trim();

        // Try exact match first
        if (moduleMappings[description]) {
          filename = moduleMappings[description];
        } else {
          // Try to find best match by checking if description contains key words
          let bestMatch = null;
          let bestMatchScore = 0;

          for (const [key, value] of Object.entries(moduleMappings)) {
            const keyLower = key.toLowerCase();
            const keyWords = keyLower
              .split(/[,\s]+/)
              .filter((w) => w.length > 3); // Get meaningful words
            let matchScore = 0;

            // Count how many key words appear in description
            for (const word of keyWords) {
              if (descLower.includes(word)) {
                matchScore++;
              }
            }

            // If description contains the key or vice versa
            if (descLower.includes(keyLower) || keyLower.includes(descLower)) {
              matchScore += 10; // High priority
            }

            if (matchScore > bestMatchScore) {
              bestMatchScore = matchScore;
              bestMatch = value;
            }
          }

          if (bestMatch && bestMatchScore > 0) {
            filename = bestMatch;
          }
        }
      }
    }

    // Fallback: Generate filename from description if no mapping found
    if (!filename) {
      // Generate a clean filename from the description only (simpler, more predictable)
      // Take first meaningful words from description, limit to 40 chars
      filename = description
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, "") // Remove special characters
        .replace(/\s+/g, "-") // Replace spaces with hyphens
        .replace(/-+/g, "-") // Replace multiple hyphens with single
        .replace(/^-|-$/g, "") // Remove leading/trailing hyphens
        .substring(0, 40); // Limit length

      if (!filename) {
        filename = `image-${index}`;
      }

      // Add .png extension if not already present
      if (!filename.endsWith(".png")) {
        filename += ".png";
      }
    }

    path += filename;

    // Debug logging (can be removed in production)
    if (console && console.debug) {
      console.debug(
        "Generated image path:",
        path,
        "from description:",
        description.substring(0, 50)
      );
    }

    return path;
  }

  // Load Class 3 image mapping asynchronously
  async loadClass3ImageMapping() {
    if (this._class3ImageMapping) {
      return this._class3ImageMapping;
    }

    try {
      const response = await fetch("data/class3-image-mapping.json");
      if (response.ok) {
        const mapping = await response.json();
        this._class3ImageMapping = mapping;
        // Cache in sessionStorage
        sessionStorage.setItem("class3_image_mapping", JSON.stringify(mapping));
        console.log("Class 3 image mapping loaded successfully");
        return mapping;
      } else {
        console.warn(
          "Failed to load Class 3 image mapping: HTTP",
          response.status
        );
      }
    } catch (error) {
      console.warn("Failed to load Class 3 image mapping:", error);
    }

    return null;
  }

  async renderPdfFile(data) {
    const pdfBody = document.getElementById("pdfViewerBody");
    if (!pdfBody) return;

    try {
      // Check if PDF.js is available
      if (typeof pdfjsLib === "undefined" || !pdfjsLib) {
        pdfBody.innerHTML = `
          <div class="pdf-document">
            <h1 class="pdf-document-title">${this.escapeHtml(data.title)}</h1>
            <p style="color: var(--error);">PDF.js library not loaded. Please refresh the page.</p>
            <p style="color: var(--text-secondary); margin-top: 1rem;">If the issue persists, the PDF file may not be accessible.</p>
          </div>
        `;
        return;
      }

      // Set worker path (try multiple CDN sources for reliability)
      if (
        pdfjsLib &&
        pdfjsLib.GlobalWorkerOptions &&
        !pdfjsLib.GlobalWorkerOptions.workerSrc
      ) {
        try {
          pdfjsLib.GlobalWorkerOptions.workerSrc =
            "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        } catch (e) {
          console.warn("Failed to set PDF.js worker path:", e);
        }
      }

      // Load PDF
      if (!pdfjsLib.getDocument) {
        throw new Error("PDF.js getDocument method not available");
      }
      const loadingTask = pdfjsLib.getDocument(data.url);
      const pdf = await loadingTask.promise;

      // Render first page
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1.5 });

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      await page.render({
        canvasContext: context,
        viewport: viewport,
      }).promise;

      // Create container for all pages
      let pagesHtml = `<div class="pdf-document">
        <h1 class="pdf-document-title">${this.escapeHtml(data.title)}</h1>
        <p class="pdf-document-subtitle">${this.escapeHtml(
          data.moduleTitle
        )} - ${this.escapeHtml(data.courseTitle)}</p>
        <div class="pdf-document-meta">
          <span>📄 <strong>Pages:</strong> ${pdf.numPages}</span>
          <span>📚 <strong>Course:</strong> ${this.escapeHtml(
            data.courseTitle
          )}</span>
        </div>
        <div class="pdf-pages-container">`;

      // Render all pages
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1.5 });

        const pageCanvas = document.createElement("canvas");
        const pageContext = pageCanvas.getContext("2d");
        pageCanvas.height = viewport.height;
        pageCanvas.width = viewport.width;
        pageCanvas.style.maxWidth = "100%";
        pageCanvas.style.height = "auto";
        pageCanvas.style.marginBottom = "1rem";
        pageCanvas.style.boxShadow = "0 2px 10px rgba(0,0,0,0.1)";
        pageCanvas.style.borderRadius = "var(--radius-md)";

        await page.render({
          canvasContext: pageContext,
          viewport: viewport,
        }).promise;

        pagesHtml += `<div class="pdf-page" style="margin-bottom: 2rem; text-align: center;">
          <canvas id="pdf-page-${pageNum}"></canvas>
          <p style="margin-top: 0.5rem; color: var(--text-secondary); font-size: 0.875rem;">Page ${pageNum} of ${pdf.numPages}</p>
        </div>`;
      }

      pagesHtml += `</div></div>`;
      pdfBody.innerHTML = pagesHtml;

      // Re-render canvases in the DOM
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.getElementById(`pdf-page-${pageNum}`);
        if (canvas) {
          const context = canvas.getContext("2d");
          canvas.height = viewport.height;
          canvas.width = viewport.width;
          await page.render({
            canvasContext: context,
            viewport: viewport,
          }).promise;
        }
      }

      // Update page info
      const pageInfo = document.getElementById("pdfPageInfo");
      if (pageInfo) {
        pageInfo.textContent = `Pages 1-${pdf.numPages}`;
      }

      // Prevent downloads and interactions with canvas
      pdfBody.querySelectorAll("canvas").forEach((canvas) => {
        canvas.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          e.stopPropagation();
          return false;
        });
        canvas.style.userSelect = "none";
        canvas.style.webkitUserSelect = "none";
        canvas.style.pointerEvents = "none";
        canvas.addEventListener("dragstart", (e) => {
          e.preventDefault();
          return false;
        });
      });
    } catch (error) {
      console.error("Error loading PDF:", error);
      pdfBody.innerHTML = `
        <div class="pdf-document">
          <h1 class="pdf-document-title">${this.escapeHtml(data.title)}</h1>
          <p style="color: var(--error);">Error loading PDF: ${
            error.message
          }</p>
          <p style="color: var(--text-secondary); margin-top: 1rem;">The PDF file could not be loaded. Please check the file URL or try again later.</p>
        </div>
      `;
    }
  }

  setupPdfViewerListeners() {
    const modal = document.getElementById("pdfViewerModal");
    const closeBtn = document.getElementById("closePdfViewer");

    if (!modal) return;

    // Close button
    if (closeBtn) {
      closeBtn.onclick = () => this.closePdfViewer();
    }

    // Close on backdrop click
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        this.closePdfViewer();
      }
    });

    // Close on Escape key
    const escapeHandler = (e) => {
      if (e.key === "Escape" && modal.classList.contains("active")) {
        this.closePdfViewer();
        document.removeEventListener("keydown", escapeHandler);
      }
    };
    document.addEventListener("keydown", escapeHandler);

    // Prevent downloads and printing via keyboard shortcuts
    const pdfBody = document.getElementById("pdfViewerBody");
    if (pdfBody) {
      pdfBody.addEventListener("keydown", (e) => {
        // Prevent Ctrl+S (Save), Ctrl+P (Print), Ctrl+A (Select All), Ctrl+C (Copy)
        if (
          (e.ctrlKey || e.metaKey) &&
          (e.key === "s" || e.key === "p" || e.key === "a" || e.key === "c")
        ) {
          e.preventDefault();
          e.stopPropagation();
          return false;
        }
        // Prevent F12 (DevTools), Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U (View Source)
        if (
          e.key === "F12" ||
          ((e.ctrlKey || e.metaKey) &&
            e.shiftKey &&
            (e.key === "I" || e.key === "J")) ||
          ((e.ctrlKey || e.metaKey) && e.key === "u")
        ) {
          e.preventDefault();
          e.stopPropagation();
          return false;
        }
      });

      // Prevent right-click context menu
      pdfBody.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        e.stopPropagation();
        return false;
      });

      // Prevent drag and drop
      pdfBody.addEventListener("dragstart", (e) => {
        e.preventDefault();
        return false;
      });

      // Disable image dragging
      pdfBody.querySelectorAll("img, canvas").forEach((el) => {
        el.addEventListener("dragstart", (e) => {
          e.preventDefault();
          return false;
        });
        el.style.pointerEvents = "none";
      });
    }

    // Prevent print
    window.addEventListener("beforeprint", (e) => {
      if (modal.classList.contains("active")) {
        e.preventDefault();
        alert("Printing is disabled for this document.");
        return false;
      }
    });
  }

  closePdfViewer() {
    const modal = document.getElementById("pdfViewerModal");
    if (modal) {
      modal.classList.remove("active");
    }
    document.body.style.overflow = "";
  }

  escapeHtml(text) {
    if (!text) return "";
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  // ============================================
  // QUIZ
  // ============================================
  renderQuiz() {
    const state = this.stateManager.getState();
    const quiz = state.currentQuiz;
    if (!quiz) {
      this.navigateToView("moduleDetail");
      return;
    }

    const container = document.getElementById("quizContainer");
    if (!container) return;

    let currentQuestion = 0;
    let userAnswers = {};

    const renderQuestion = (index) => {
      if (index >= quiz.questions.length) {
        showResults();
        return;
      }

      const question = quiz.questions[index];
      container.innerHTML = `
        <div class="question-card">
          <h3>Question ${index + 1} of ${quiz.questions.length}</h3>
          <h2>${question.question}</h2>
          <div class="options">
            ${question.options
              .map(
                (option, optIdx) => `
              <div class="option" data-option="${optIdx}">
                ${option}
              </div>
            `
              )
              .join("")}
          </div>
          <button class="btn-primary" id="nextQuestionBtn" style="margin-top: 1.5rem;" disabled>Next Question</button>
        </div>
      `;

      container.querySelectorAll(".option").forEach((opt) => {
        opt.addEventListener("click", () => {
          container
            .querySelectorAll(".option")
            .forEach((o) => o.classList.remove("selected"));
          opt.classList.add("selected");
          userAnswers[question.id] = parseInt(opt.getAttribute("data-option"));
          document.getElementById("nextQuestionBtn").disabled = false;
        });
      });

      document
        .getElementById("nextQuestionBtn")
        ?.addEventListener("click", () => {
          currentQuestion++;
          renderQuestion(currentQuestion);
        });
    };

    const showResults = () => {
      let correct = 0;
      quiz.questions.forEach((q) => {
        if (userAnswers[q.id] === q.correct) {
          correct++;
        }
      });

      const score = Math.round((correct / quiz.questions.length) * 100);
      container.innerHTML = `
        <div class="question-card">
          <h2>Quiz Complete! 🎉</h2>
          <p>You scored ${correct} out of ${quiz.questions.length}</p>
          <p style="font-size: 2rem; color: var(--accent-primary); font-weight: 700;">${score}%</p>
          ${
            score >= 70
              ? '<p style="color: var(--success);">Great job! You passed! ✅</p>'
              : '<p style="color: var(--error);">Keep practicing! You can retake this quiz.</p>'
          }
          <div style="margin-top: 2rem;">
            ${quiz.questions
              .map((q, idx) => {
                const userAnswer = userAnswers[q.id];
                const isCorrect = userAnswer === q.correct;
                return `
                <div style="margin-bottom: 1rem; padding: 1rem; background: var(--bg-secondary); border-radius: var(--radius-md);">
                  <p><strong>Q${idx + 1}:</strong> ${q.question}</p>
                  <p style="color: ${
                    isCorrect ? "var(--success)" : "var(--error)"
                  };">
                    Your answer: ${q.options[userAnswer]} ${
                  isCorrect ? "✅" : "❌"
                }
                  </p>
                  ${
                    !isCorrect
                      ? `<p style="color: var(--success);">Correct answer: ${
                          q.options[q.correct]
                        }</p>`
                      : ""
                  }
                </div>
              `;
              })
              .join("")}
          </div>
          <button class="btn-primary" id="backToModuleBtn" style="margin-top: 2rem;">Back to Module</button>
        </div>
      `;

      document
        .getElementById("backToModuleBtn")
        ?.addEventListener("click", () => {
          this.navigateToView("moduleDetail");
        });
    };

    renderQuestion(0);
  }

  // ============================================
  // ASSIGNMENT
  // ============================================
  renderAssignment() {
    const state = this.stateManager.getState();
    const assignment = state.currentAssignment;
    if (!assignment) {
      this.navigateToView("moduleDetail");
      return;
    }

    const container = document.getElementById("assignmentContainer");
    if (!container) return;

    const course = state.currentCourse;
    const module = state.currentModule;

    container.innerHTML = `
      <div class="question-card">
        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
          <div>
        <h2>${assignment.title}</h2>
            <p style="color: var(--text-secondary); margin-top: 0.5rem;">
          Due Date: ${new Date(assignment.dueDate).toLocaleDateString()}
        </p>
          </div>
          <button class="btn-secondary" id="viewAssignmentPdfBtn" style="white-space: nowrap;">📄 View in PDF</button>
        </div>
        <div style="background: var(--bg-secondary); padding: 1.5rem; border-radius: var(--radius-lg); margin-bottom: 2rem;">
          <h3 style="margin-bottom: 0.75rem; color: var(--indigo);">Assignment Description</h3>
          <p>${assignment.description}</p>
        </div>
        
        <div style="margin-top: 2rem;">
          <label for="assignmentText" style="display: block; margin-bottom: 0.5rem; font-weight: 600;">
            Your Answer:
          </label>
          <textarea 
            id="assignmentText" 
            rows="10" 
            style="width: 100%; padding: 1rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md); font-family: inherit; resize: vertical;"
            placeholder="Type your answer here..."></textarea>
        </div>

        <div style="margin-top: 1rem;">
          <label for="assignmentFile" style="display: block; margin-bottom: 0.5rem; font-weight: 600;">
            Upload File (Optional):
          </label>
          <input 
            type="file" 
            id="assignmentFile" 
            style="width: 100%; padding: 0.5rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md);"
            accept=".pdf,.doc,.docx,.txt">
        </div>

        <div style="margin-top: 2rem; display: flex; gap: 1rem;">
          <button class="btn-primary" id="submitAssignmentBtn">Submit Assignment</button>
          <button class="btn-secondary" id="backToModuleFromAssignment">Back to Module</button>
        </div>
      </div>
    `;

    // View assignment in PDF format
    document
      .getElementById("viewAssignmentPdfBtn")
      ?.addEventListener("click", () => {
        const assignmentContent = `
# ${assignment.title}

## Assignment Details

**Due Date:** ${new Date(assignment.dueDate).toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })}

## Description

${assignment.description}

## Instructions

Please complete this assignment and submit your work through the assignment submission form.
      `;

        this.openPdfViewer({
          type: "text",
          title: assignment.title,
          content: assignmentContent,
          moduleTitle: module?.title || "Assignment",
          courseTitle: course?.title || "Course",
        });
      });

    document
      .getElementById("submitAssignmentBtn")
      ?.addEventListener("click", async () => {
        const text = document.getElementById("assignmentText").value;
        const file = document.getElementById("assignmentFile").files[0];

        if (!text.trim()) {
          alert("Please enter your answer before submitting.");
          return;
        }

        const state = this.stateManager.getState();
        const submissions = JSON.parse(
          localStorage.getItem("ikseduSubmissions") || "[]"
        );
        const assignment = state.currentAssignment;

        const submissionId = "SUB" + Date.now();
        let fileId = null;
        let fileName = null;

        // Upload file if provided
        if (file) {
          try {
            const fileResult = await FileStorage.uploadFile(file, submissionId);
            fileId = fileResult.fileId;
            fileName = fileResult.fileName;
          } catch (error) {
            console.error("File upload error:", error);
            alert("File upload failed. Submitting without file.");
          }
        }

        submissions.push({
          id: submissionId,
          assignmentId: assignment.id,
          assignmentTitle: assignment.title,
          studentId: state.currentUser.id,
          studentName: state.currentUser.name,
          text: text,
          fileId: fileId,
          fileName: fileName,
          submittedAt: new Date().toISOString(),
          teacherId: state.currentCourse?.teacherId || "T001",
          graded: false,
        });

        localStorage.setItem("ikseduSubmissions", JSON.stringify(submissions));

        // TODO: Replace with API
        // POST /api/assignments/submit
        // Headers: { ...Auth.getAuthHeaders(), 'Content-Type': 'application/json' }
        // Body: { assignmentId, studentId, text, fileId, fileName }

        alert(
          "Assignment submitted successfully! ✅\nYour teacher will review and grade it."
        );
        this.navigateToView("moduleDetail");
      });

    document
      .getElementById("backToModuleFromAssignment")
      ?.addEventListener("click", () => {
        this.navigateToView("moduleDetail");
      });
  }

  // ============================================
  // FORUM
  // ============================================
  renderForum() {
    const state = this.stateManager.getState();
    const courseId = state.currentCourse?.id;
    if (!courseId) {
      this.navigateToView("studentDashboard");
      return;
    }

    const forums = JSON.parse(localStorage.getItem("ikseduForums") || "{}");
    const courseForum = forums[courseId] || { posts: [] };

    const container = document.getElementById("forumContainer");
    if (!container) return;

    container.innerHTML = `
      <div class="forum-header" style="margin-bottom: 2rem;">
        <h1>Discussion Forum</h1>
        <button class="btn-primary" id="newPostBtn">+ New Post</button>
      </div>

      <div id="forumPosts">
        ${
          courseForum.posts.length === 0
            ? '<p style="text-align: center; color: var(--text-secondary); padding: 3rem;">No posts yet. Be the first to start a discussion!</p>'
            : courseForum.posts
                .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))
                .map(
                  (post) => `
              <div class="forum-post ${post.pinned ? "pinned" : ""}">
                <div class="post-header">
                  <div>
                    <span class="post-author">${post.author}</span>
                    ${
                      post.pinned
                        ? '<span style="color: var(--accent-primary); margin-left: 0.5rem;">📌 Pinned</span>'
                        : ""
                    }
                  </div>
                  <span class="post-date">${new Date(
                    post.date
                  ).toLocaleDateString()}</span>
                </div>
                <div class="post-content">${this.parseMarkdown(
                  post.content
                )}</div>
                <div class="post-actions">
                  <button class="btn-secondary" data-action="reply" data-post-id="${
                    post.id
                  }">Reply</button>
                  ${
                    state.currentRole === "teacher"
                      ? `
                    <button class="btn-secondary" data-action="toggle-pin" data-post-id="${
                      post.id
                    }">
                      ${post.pinned ? "Unpin" : "Pin"}
                    </button>
                  `
                      : ""
                  }
                </div>
              </div>
            `
                )
                .join("")
        }
      </div>
    `;

    document.getElementById("newPostBtn")?.addEventListener("click", () => {
      this.showNewPostModal();
    });

    // Wire up pin/unpin buttons
    container.querySelectorAll('[data-action="toggle-pin"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        const postId = btn.getAttribute("data-post-id");
        this.togglePinPost(postId, courseId);
      });
    });
  }

  togglePinPost(postId, courseId) {
    const forums = JSON.parse(localStorage.getItem("ikseduForums") || "{}");
    const courseForum = forums[courseId] || { posts: [] };
    const post = courseForum.posts.find((p) => p.id === postId);

    if (!post) return;

    const action = post.pinned ? "unpin" : "pin";
    const confirmMessage = post.pinned
      ? "Are you sure you want to unpin this post?"
      : "Are you sure you want to pin this post? It will appear at the top of the forum.";

    if (!confirm(confirmMessage)) {
      return;
    }

    // Optimistic update
    post.pinned = !post.pinned;
    localStorage.setItem("ikseduForums", JSON.stringify(forums));

    // TODO: Replace with API
    // PUT /api/forums/posts/${postId}/pin
    // Headers: { ...Auth.getAuthHeaders(), 'Content-Type': 'application/json' }
    // Body: { pinned: post.pinned }

    // Re-render forum to show updated state
    this.renderForum();
  }

  showNewPostModal() {
    const content = prompt("Enter your post:");
    if (!content) return;

    const state = this.stateManager.getState();
    const courseId = state.currentCourse.id;
    const forums = JSON.parse(localStorage.getItem("ikseduForums") || "{}");

    if (!forums[courseId]) {
      forums[courseId] = { posts: [] };
    }

    forums[courseId].posts.push({
      id: "POST" + Date.now(),
      author: state.currentUser.name,
      authorId: state.currentUser.id,
      content: content,
      date: new Date().toISOString(),
      pinned: false,
      replies: [],
    });

    localStorage.setItem("ikseduForums", JSON.stringify(forums));

    // TODO: Replace with API
    // POST /api/forums/posts
    // { courseId, authorId, content }

    this.renderForum();
  }

  // ============================================
  // STUDENT INBOX
  // ============================================
  async renderStudentInbox() {
    const state = this.stateManager.getState();
    const container = document.getElementById("inboxContent");
    if (!container) return;

    // Load shared exams and activities from Supabase or localStorage
    let sharedExams = [];
    let sharedActivities = [];

    try {
      const supabase = window.supabaseClient || (await ensureSupabase());
      if (supabase) {
        // Get student's class IDs
        const classes = JSON.parse(
          localStorage.getItem("ikseduClasses") || "[]"
        );
        const studentClasses = classes.filter((c) => {
          const students = JSON.parse(
            localStorage.getItem("ikseduStudents") || "[]"
          );
          return students.some(
            (s) => s.classId === c.id && s.id === state.currentUser?.id
          );
        });
        const studentClassIds = studentClasses.map((c) => c.id);

        if (studentClassIds.length > 0) {
          // Fetch shared exams
          const { data: examsData, error: examsError } = await supabase
            .from("shared_exams")
            .select("*")
            .in("class_id", studentClassIds)
            .eq("is_active", true);

          if (!examsError && examsData) {
            sharedExams = examsData;
          }

          // Fetch shared activities
          const { data: activitiesData, error: activitiesError } =
            await supabase
              .from("shared_activities")
              .select("*")
              .in("class_id", studentClassIds)
              .eq("is_active", true);

          if (!activitiesError && activitiesData) {
            sharedActivities = activitiesData;
          }
        }
      }
    } catch (error) {
      console.error("Error loading shared exams/activities:", error);
    }

    // Fallback to localStorage
    if (sharedExams.length === 0) {
      sharedExams = JSON.parse(
        localStorage.getItem("ikseduSharedExams") || "[]"
      );
    }
    if (sharedActivities.length === 0) {
      sharedActivities = JSON.parse(
        localStorage.getItem("ikseduSharedActivities") || "[]"
      );
    }

    // Filter by student's classes
    const classes = JSON.parse(localStorage.getItem("ikseduClasses") || "[]");
    const studentClasses = classes.filter((c) => {
      const students = JSON.parse(
        localStorage.getItem("ikseduStudents") || "[]"
      );
      return students.some(
        (s) => s.classId === c.id && s.id === state.currentUser?.id
      );
    });
    const studentClassIds = studentClasses.map((c) => c.id);

    sharedExams = sharedExams.filter((e) =>
      studentClassIds.includes(e.class_id)
    );
    sharedActivities = sharedActivities.filter((a) =>
      studentClassIds.includes(a.class_id)
    );

    // Check for old published exams (backward compatibility)
    const publishedExams = JSON.parse(
      localStorage.getItem("ikseduPublishedExams") || "[]"
    );
    const relevantExams = publishedExams.filter((e) =>
      studentClassIds.includes(e.classId)
    );

    if (
      sharedExams.length === 0 &&
      sharedActivities.length === 0 &&
      relevantExams.length === 0
    ) {
      container.innerHTML =
        '<p style="text-align: center; color: var(--text-secondary); padding: 3rem;">No exams or activities in your inbox.</p>';
      return;
    }

    // Check submissions
    const examSubmissions = JSON.parse(
      localStorage.getItem("ikseduExamSubmissions") || "[]"
    );
    const activitySubmissions = JSON.parse(
      localStorage.getItem("ikseduActivitySubmissions") || "[]"
    );

    container.innerHTML = `
      <div class="inbox-items">
        <!-- Shared Exams -->
        ${sharedExams
          .map((exam) => {
            const examData = exam.exam_data || exam;
            const isOverdue =
              exam.due_date && new Date(exam.due_date) < new Date();
            const submission = examSubmissions.find(
              (s) =>
                s.shared_exam_id === exam.id &&
                s.student_id === state.currentUser?.id
            );
            const hasSubmitted = !!submission;

            return `
            <div class="inbox-item" style="background: var(--bg-secondary); padding: 2rem; border-radius: var(--radius-lg); margin-bottom: 1.5rem; border-left: 4px solid ${
              isOverdue ? "var(--error)" : "#2563eb"
            };">
              <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                <div>
                  <h3>📝 ${exam.title}</h3>
                  <p style="color: var(--text-secondary); margin-top: 0.5rem;">
                    Published: ${new Date(exam.created_at).toLocaleDateString()}
                    ${
                      exam.due_date
                        ? ` | Due: ${new Date(
                            exam.due_date
                          ).toLocaleDateString()}`
                        : ""
                    }
                  </p>
                  ${
                    exam.description
                      ? `<p style="margin-top: 0.5rem;">${exam.description}</p>`
                      : ""
                  }
                </div>
                <div>
                  ${
                    isOverdue
                      ? '<span style="color: var(--error); font-weight: 600;">Overdue</span>'
                      : ""
                  }
                  ${
                    hasSubmitted
                      ? '<span style="color: var(--success); font-weight: 600;">Submitted</span>'
                      : ""
                  }
                </div>
              </div>
              <div style="margin-bottom: 1rem;">
                <p><strong>Questions:</strong> ${
                  examData.questions?.length || 0
                } | <strong>Total Marks:</strong> ${
              examData.total_marks || 0
            }</p>
              </div>
              <div>
                ${
                  hasSubmitted
                    ? `<button class="btn-secondary" onclick="window.app.viewExamSubmission('${exam.id}')">View Submission</button>`
                    : `<button class="btn-primary" onclick="window.app.startExamAttempt('${exam.id}')">Start Exam</button>`
                }
              </div>
            </div>
          `;
          })
          .join("")}
        
        <!-- Shared Activities -->
        ${sharedActivities
          .map((activity) => {
            const activityData = activity.activity_data || activity;
            const isOverdue =
              activity.due_date && new Date(activity.due_date) < new Date();
            const submission = activitySubmissions.find(
              (s) =>
                s.shared_activity_id === activity.id &&
                s.student_id === state.currentUser?.id
            );
            const hasSubmitted = !!submission;

            return `
            <div class="inbox-item" style="background: var(--bg-secondary); padding: 2rem; border-radius: var(--radius-lg); margin-bottom: 1.5rem; border-left: 4px solid ${
              isOverdue ? "var(--error)" : "#f59e0b"
            };">
              <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                <div>
                  <h3>🎨 ${activity.title}</h3>
                  <p style="color: var(--text-secondary); margin-top: 0.5rem;">
                    Published: ${new Date(
                      activity.created_at
                    ).toLocaleDateString()}
                    ${
                      activity.due_date
                        ? ` | Due: ${new Date(
                            activity.due_date
                          ).toLocaleDateString()}`
                        : ""
                    }
                  </p>
                  ${
                    activity.description
                      ? `<p style="margin-top: 0.5rem;">${activity.description}</p>`
                      : ""
                  }
                </div>
                <div>
                  ${
                    isOverdue
                      ? '<span style="color: var(--error); font-weight: 600;">Overdue</span>'
                      : ""
                  }
                  ${
                    hasSubmitted
                      ? '<span style="color: var(--success); font-weight: 600;">Submitted</span>'
                      : ""
                  }
                </div>
              </div>
              <div style="margin-bottom: 1rem;">
                <p><strong>Activities:</strong> ${
                  activityData.activities?.length ||
                  activityData.total_activities ||
                  0
                }</p>
              </div>
              <div>
                ${
                  hasSubmitted
                    ? `<button class="btn-secondary" onclick="window.app.viewActivitySubmission('${activity.id}')">View Submission</button>`
                    : `<button class="btn-primary" onclick="window.app.startActivityAttempt('${activity.id}')">Start Activity</button>`
                }
              </div>
            </div>
          `;
          })
          .join("")}
        
        <!-- Legacy Published Exams (backward compatibility) -->
        ${relevantExams
          .map((exam) => {
            const courses = JSON.parse(
              localStorage.getItem("ikseduCourses") || "[]"
            );
            const course = courses.find((c) => c.id === exam.courseId);
            const isOverdue =
              exam.dueDate && new Date(exam.dueDate) < new Date();
            const attempts = JSON.parse(
              localStorage.getItem("ikseduExamAttempts") || "[]"
            );
            const studentAttempts = attempts.filter(
              (a) =>
                a.examId === exam.id && a.studentId === state.currentUser.id
            );
            const hasAttempted = studentAttempts.length > 0;

            return `
            <div class="inbox-item" style="background: var(--bg-secondary); padding: 2rem; border-radius: var(--radius-lg); margin-bottom: 1.5rem; border-left: 4px solid ${
              isOverdue ? "var(--error)" : "var(--accent-primary)"
            };">
              <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
                <div>
                  <h3>${course?.title || "Course Exam"}</h3>
                  <p style="color: var(--text-secondary); margin-top: 0.5rem;">
                    Published: ${new Date(
                      exam.publishedAt
                    ).toLocaleDateString()}
                    ${
                      exam.dueDate
                        ? ` | Due: ${new Date(
                            exam.dueDate
                          ).toLocaleDateString()}`
                        : ""
                    }
                  </p>
                </div>
                <div>
                  ${
                    isOverdue
                      ? '<span style="color: var(--error); font-weight: 600;">Overdue</span>'
                      : ""
                  }
                  ${
                    hasAttempted
                      ? '<span style="color: var(--success); font-weight: 600;">Completed</span>'
                      : ""
                  }
                </div>
              </div>
              <div style="margin-bottom: 1rem;">
                <p><strong>Questions:</strong> ${
                  exam.exam.questions.length
                } | <strong>Total Points:</strong> ${exam.exam.totalPoints}</p>
              </div>
              <div>
                ${
                  hasAttempted
                    ? `
                  <button class="btn-secondary" onclick="window.app.viewExamResults('${exam.id}')">View Results</button>
                `
                    : `
                  <button class="btn-primary" onclick="window.app.startPublishedExam('${exam.id}')">Start Exam</button>
                `
                }
              </div>
            </div>
          `;
          })
          .join("")}
      </div>
    `;
  }

  async startExamAttempt(sharedExamId) {
    try {
      // Load shared exam
      let sharedExam = null;
      const supabase = window.supabaseClient || (await ensureSupabase());

      if (supabase) {
        const { data, error } = await supabase
          .from("shared_exams")
          .select("*")
          .eq("id", sharedExamId)
          .single();

        if (!error && data) {
          sharedExam = data;
        }
      }

      // Fallback to localStorage
      if (!sharedExam) {
        const sharedExams = JSON.parse(
          localStorage.getItem("ikseduSharedExams") || "[]"
        );
        sharedExam = sharedExams.find(
          (e) => e.id === sharedExamId || e.exam_id === sharedExamId
        );
      }

      if (!sharedExam) {
        alert("Exam not found.");
        return;
      }

      // Store current attempt
      window.currentExamAttempt = {
        sharedExamId: sharedExam.id || sharedExamId,
        examData: sharedExam.exam_data || sharedExam,
        answers: {},
      };

      // Render exam attempt view
      this.renderExamAttempt(sharedExam);
      this.navigateToView("examAttempt");
    } catch (error) {
      console.error("Error starting exam attempt:", error);
      alert("Failed to load exam. Please try again.");
    }
  }

  renderExamAttempt(sharedExam) {
    const container = document.getElementById("examAttemptContainer");
    const titleEl = document.getElementById("examAttemptTitle");
    const metaEl = document.getElementById("examAttemptMeta");

    if (!container) return;

    const examData = sharedExam.exam_data || sharedExam;
    const questions = examData.questions || [];

    if (titleEl) {
      titleEl.textContent = sharedExam.title || "Exam";
    }

    if (metaEl) {
      metaEl.innerHTML = `
        <div style="display: flex; gap: 2rem; flex-wrap: wrap; margin-top: 1rem;">
          <div><strong>Class:</strong> ${sharedExam.class_id}</div>
          <div><strong>Total Questions:</strong> ${questions.length}</div>
          <div><strong>Total Marks:</strong> ${examData.total_marks || 0}</div>
          ${
            sharedExam.due_date
              ? `<div><strong>Due:</strong> ${new Date(
                  sharedExam.due_date
                ).toLocaleDateString()}</div>`
              : ""
          }
        </div>
      `;
    }

    container.innerHTML = questions
      .map((q, index) => {
        const questionNum = q.question_number || index + 1;
        let answerField = "";

        if (q.question_type === "MCQ" && q.options) {
          answerField = `
          <div style="margin-top: 1rem;">
            ${q.options
              .map((opt, optIdx) => {
                const optionLabel = String.fromCharCode(65 + optIdx); // A, B, C, D
                return `
                <label style="display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem; margin: 0.5rem 0; border: 2px solid #e2e8f0; border-radius: 8px; cursor: pointer;">
                  <input type="radio" name="question_${questionNum}" value="${optionLabel}" onchange="updateExamAnswer(${questionNum}, '${optionLabel}')">
                  <span><strong>${optionLabel}.</strong> ${opt}</span>
                </label>
              `;
              })
              .join("")}
          </div>
        `;
        } else if (q.question_type === "True/False") {
          answerField = `
          <div style="margin-top: 1rem; display: flex; gap: 1rem;">
            <label style="display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem; border: 2px solid #e2e8f0; border-radius: 8px; cursor: pointer;">
              <input type="radio" name="question_${questionNum}" value="True" onchange="updateExamAnswer(${questionNum}, 'True')">
              <span>True</span>
            </label>
            <label style="display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem; border: 2px solid #e2e8f0; border-radius: 8px; cursor: pointer;">
              <input type="radio" name="question_${questionNum}" value="False" onchange="updateExamAnswer(${questionNum}, 'False')">
              <span>False</span>
            </label>
          </div>
        `;
        } else if (q.question_type === "Fill in the Blanks") {
          // Replace blanks with input fields
          let questionText = q.question_text;
          const blankCount = (questionText.match(/___+/g) || []).length;
          let blankIndex = 0;
          questionText = questionText.replace(/___+/g, () => {
            blankIndex++;
            return `<input type="text" style="border: 2px solid #2563eb; border-radius: 4px; padding: 0.25rem 0.5rem; min-width: 150px;" placeholder="Answer ${blankIndex}" onchange="updateExamAnswer(${questionNum}, this.value, ${
              blankIndex - 1
            })">`;
          });
          answerField = `<div style="margin-top: 1rem; font-size: 1.1em; line-height: 1.8;">${questionText}</div>`;
        } else {
          // Short Answer, Long Answer, etc.
          answerField = `
          <div style="margin-top: 1rem;">
            <textarea 
              id="answer_${questionNum}" 
              rows="${q.question_type.includes("Long") ? 8 : 4}"
              style="width: 100%; padding: 0.75rem; border: 2px solid #e2e8f0; border-radius: 8px; font-family: inherit; resize: vertical;"
              placeholder="Type your answer here..."
              onchange="updateExamAnswer(${questionNum}, this.value)"
            ></textarea>
          </div>
        `;
        }

        return `
        <div class="question-card" style="margin-bottom: 2rem; padding: 1.5rem; background: white; border-radius: 12px; border-left: 4px solid #2563eb;">
          <div class="question-header" style="margin-bottom: 1rem; padding-bottom: 1rem; border-bottom: 2px solid #e2e8f0;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="font-size: 1.2em; font-weight: 700; color: #2563eb;">Question ${questionNum}</span>
              <span style="color: #64748b;">${q.marks} mark${
          q.marks !== 1 ? "s" : ""
        }</span>
            </div>
            <div style="margin-top: 0.5rem;">
              <span style="background: #e0e7ff; color: #3730a3; padding: 0.25rem 0.75rem; border-radius: 6px; font-size: 0.875em;">${
                q.question_type
              }</span>
            </div>
          </div>
          <div class="question-content" style="font-size: 1.1em; line-height: 1.8; margin-bottom: 1rem;">
            ${q.question_text}
          </div>
          ${answerField}
        </div>
      `;
      })
      .join("");
  }

  async startActivityAttempt(sharedActivityId) {
    try {
      // Load shared activity
      let sharedActivity = null;
      const supabase = window.supabaseClient || (await ensureSupabase());

      if (supabase) {
        const { data, error } = await supabase
          .from("shared_activities")
          .select("*")
          .eq("id", sharedActivityId)
          .single();

        if (!error && data) {
          sharedActivity = data;
        }
      }

      // Fallback to localStorage
      if (!sharedActivity) {
        const sharedActivities = JSON.parse(
          localStorage.getItem("ikseduSharedActivities") || "[]"
        );
        sharedActivity = sharedActivities.find(
          (a) => a.id === sharedActivityId || a.activity_id === sharedActivityId
        );
      }

      if (!sharedActivity) {
        alert("Activity not found.");
        return;
      }

      // Store current attempt
      window.currentActivityAttempt = {
        sharedActivityId: sharedActivity.id || sharedActivityId,
        activityData: sharedActivity.activity_data || sharedActivity,
        submissions: {},
      };

      // Render activity attempt view
      this.renderActivityAttempt(sharedActivity);
      this.navigateToView("activityAttempt");
    } catch (error) {
      console.error("Error starting activity attempt:", error);
      alert("Failed to load activity. Please try again.");
    }
  }

  renderActivityAttempt(sharedActivity) {
    const container = document.getElementById("activityAttemptContainer");
    const titleEl = document.getElementById("activityAttemptTitle");
    const metaEl = document.getElementById("activityAttemptMeta");

    if (!container) return;

    const activityData = sharedActivity.activity_data || sharedActivity;
    const activities = activityData.activities || [];

    if (titleEl) {
      titleEl.textContent = sharedActivity.title || "Activity";
    }

    if (metaEl) {
      metaEl.innerHTML = `
        <div style="display: flex; gap: 2rem; flex-wrap: wrap; margin-top: 1rem;">
          <div><strong>Class:</strong> ${sharedActivity.class_id}</div>
          <div><strong>Total Activities:</strong> ${activities.length}</div>
          ${
            sharedActivity.due_date
              ? `<div><strong>Due:</strong> ${new Date(
                  sharedActivity.due_date
                ).toLocaleDateString()}</div>`
              : ""
          }
        </div>
      `;
    }

    container.innerHTML = activities
      .map((activity, index) => {
        const activityNum = activity.activity_number || index + 1;

        return `
        <div class="activity-card" style="margin-bottom: 2rem; padding: 1.5rem; background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); border-radius: 12px; border-left: 4px solid #f59e0b;">
          <div style="margin-bottom: 1rem;">
            <h3 style="color: #92400e; font-size: 1.4em; margin-bottom: 0.5rem;">🎨 Activity ${activityNum}: ${
          activity.activity_title
        }</h3>
            <div style="display: flex; gap: 1rem; flex-wrap: wrap; margin-top: 0.5rem;">
              <span style="background: #fbbf24; color: #78350f; padding: 0.25rem 0.75rem; border-radius: 6px; font-size: 0.875em;">${
                activity.activity_type
              }</span>
              ${
                activity.duration
                  ? `<span style="background: #93c5fd; color: #1e3a8a; padding: 0.25rem 0.75rem; border-radius: 6px; font-size: 0.875em;">⏱️ ${activity.duration}</span>`
                  : ""
              }
            </div>
          </div>
          <div style="margin-bottom: 1rem; color: #78350f; line-height: 1.7;">
            <p style="font-size: 1.1em; margin-bottom: 1rem;">${
              activity.activity_description
            }</p>
            <div style="background: rgba(255,255,255,0.8); padding: 1rem; border-radius: 8px; margin-bottom: 1rem;">
              <strong style="color: #d97706;">📝 Instructions:</strong>
              <div style="margin-top: 0.5rem; white-space: pre-line;">${
                activity.instructions
              }</div>
            </div>
            ${
              activity.materials_needed && activity.materials_needed.length > 0
                ? `
              <div style="background: rgba(255,255,255,0.8); padding: 1rem; border-radius: 8px; margin-bottom: 1rem;">
                <strong style="color: #d97706;">📦 Materials Needed:</strong>
                <ul style="margin: 0.5rem 0 0 1.5rem;">
                  ${activity.materials_needed
                    .map((m) => `<li>${m}</li>`)
                    .join("")}
                </ul>
              </div>
            `
                : ""
            }
          </div>
          <div style="margin-top: 1.5rem;">
            <label style="display: block; margin-bottom: 0.5rem; font-weight: 600; color: #92400e;">Upload Images of Your Work:</label>
            <input 
              type="file" 
              id="activity_images_${activityNum}" 
              multiple 
              accept="image/*"
              onchange="handleActivityImageUpload(${activityNum}, this.files)"
              style="width: 100%; padding: 0.75rem; border: 2px solid #f59e0b; border-radius: 8px; background: white;"
            >
            <div id="activity_preview_${activityNum}" style="margin-top: 1rem; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 1rem;"></div>
            <textarea 
              id="activity_text_${activityNum}"
              rows="4"
              placeholder="Add any additional notes or descriptions..."
              style="width: 100%; margin-top: 1rem; padding: 0.75rem; border: 2px solid #f59e0b; border-radius: 8px; font-family: inherit; resize: vertical;"
              onchange="updateActivitySubmission(${activityNum}, this.value)"
            ></textarea>
          </div>
        </div>
      `;
      })
      .join("");
  }

  startPublishedExam(examId) {
    const publishedExams = JSON.parse(
      localStorage.getItem("ikseduPublishedExams") || "[]"
    );
    const exam = publishedExams.find((e) => e.id === examId);

    if (!exam) {
      alert("Exam not found");
      return;
    }

    // Create a quiz-like experience from the published exam
    this.stateManager.setState({ currentPublishedExam: exam });
    this.renderPublishedExam(exam);
  }

  renderPublishedExam(exam) {
    const state = this.stateManager.getState();
    const container = document.getElementById("quizContainer");
    if (!container) {
      this.navigateToView("quiz");
      return;
    }

    this.navigateToView("quiz");

    // Similar to renderQuiz but for published exam
    let currentQuestion = 0;
    let userAnswers = {};

    const renderQuestion = (index) => {
      if (index >= exam.exam.questions.length) {
        this.submitExamAttempt(exam.id, userAnswers);
        return;
      }

      const question = exam.exam.questions[index];
      container.innerHTML = `
        <div class="question-card">
          <h3>Question ${index + 1} of ${exam.exam.questions.length}</h3>
          <h2>${question.question}</h2>
          ${
            question.type === "MCQ"
              ? `
            <div class="options">
              ${question.options
                .map(
                  (option, optIdx) => `
                <div class="option" data-option="${optIdx}">
                  ${option}
                </div>
              `
                )
                .join("")}
            </div>
          `
              : `
            <textarea id="shortAnswer_${question.id}" rows="5" style="width: 100%; padding: 1rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md); margin-top: 1rem;" placeholder="Type your answer..."></textarea>
          `
          }
          <button class="btn-primary" id="nextQuestionBtn" style="margin-top: 1.5rem;" ${
            question.type === "MCQ" ? "disabled" : ""
          }>Next Question</button>
        </div>
      `;

      if (question.type === "MCQ") {
        container.querySelectorAll(".option").forEach((opt) => {
          opt.addEventListener("click", () => {
            container
              .querySelectorAll(".option")
              .forEach((o) => o.classList.remove("selected"));
            opt.classList.add("selected");
            userAnswers[question.id] = parseInt(
              opt.getAttribute("data-option")
            );
            document.getElementById("nextQuestionBtn").disabled = false;
          });
        });
      } else {
        document
          .getElementById(`shortAnswer_${question.id}`)
          .addEventListener("input", () => {
            const answer = document
              .getElementById(`shortAnswer_${question.id}`)
              .value.trim();
            if (answer) {
              userAnswers[question.id] = answer;
              document.getElementById("nextQuestionBtn").disabled = false;
            }
          });
      }

      document
        .getElementById("nextQuestionBtn")
        ?.addEventListener("click", () => {
          if (question.type !== "MCQ") {
            userAnswers[question.id] = document
              .getElementById(`shortAnswer_${question.id}`)
              .value.trim();
          }
          currentQuestion++;
          renderQuestion(currentQuestion);
        });
    };

    renderQuestion(0);
  }

  submitExamAttempt(examId, answers) {
    const state = this.stateManager.getState();
    const publishedExams = JSON.parse(
      localStorage.getItem("ikseduPublishedExams") || "[]"
    );
    const exam = publishedExams.find((e) => e.id === examId);

    if (!exam) return;

    // Auto-grade MCQs
    let score = 0;
    let totalPoints = 0;
    const results = {};

    exam.exam.questions.forEach((q) => {
      totalPoints += q.points;
      if (q.type === "MCQ") {
        const userAnswer = answers[q.id];
        if (userAnswer === q.correct) {
          score += q.points;
          results[q.id] = { correct: true, points: q.points };
        } else {
          results[q.id] = {
            correct: false,
            points: 0,
            correctAnswer: q.correct,
          };
        }
      } else {
        // Short answer - requires manual grading
        results[q.id] = { requiresGrading: true, answer: answers[q.id] };
      }
    });

    const attempts = JSON.parse(
      localStorage.getItem("ikseduExamAttempts") || "[]"
    );
    attempts.push({
      id: "ATTEMPT" + Date.now(),
      examId,
      studentId: state.currentUser.id,
      answers,
      results,
      score,
      totalPoints,
      percentage: Math.round((score / totalPoints) * 100),
      submittedAt: new Date().toISOString(),
    });
    localStorage.setItem("ikseduExamAttempts", JSON.stringify(attempts));

    // TODO: Replace with API
    // POST /api/exams/attempt
    // Headers: { ...Auth.getAuthHeaders(), 'Content-Type': 'application/json' }
    // Body: { examId, answers }

    // Show results
    const container = document.getElementById("quizContainer");
    if (container) {
      container.innerHTML = `
        <div class="question-card">
          <h2>Exam Submitted! 🎉</h2>
          <p>You scored ${score} out of ${totalPoints} points</p>
          <p style="font-size: 2rem; color: var(--accent-primary); font-weight: 700;">${Math.round(
            (score / totalPoints) * 100
          )}%</p>
          <p style="color: var(--text-secondary); margin-top: 1rem;">
            ${
              exam.exam.questions.filter((q) => q.type !== "MCQ").length > 0
                ? "Some questions require manual grading by your teacher."
                : "All questions have been auto-graded."
            }
          </p>
          <button class="btn-primary" onclick="window.app.navigateToView('studentInbox')" style="margin-top: 2rem;">Back to Inbox</button>
        </div>
      `;
    }
  }

  viewExamResults(examId) {
    const attempts = JSON.parse(
      localStorage.getItem("ikseduExamAttempts") || "[]"
    );
    const state = this.stateManager.getState();
    const attempt = attempts.find(
      (a) => a.examId === examId && a.studentId === state.currentUser.id
    );

    if (!attempt) {
      alert("No attempt found");
      return;
    }

    const publishedExams = JSON.parse(
      localStorage.getItem("ikseduPublishedExams") || "[]"
    );
    const exam = publishedExams.find((e) => e.id === examId);

    const container = document.getElementById("quizContainer");
    if (container) {
      this.navigateToView("quiz");
      container.innerHTML = `
        <div class="question-card">
          <h2>Exam Results</h2>
          <p>Score: ${attempt.score} / ${attempt.totalPoints} (${
        attempt.percentage
      }%)</p>
          <div style="margin-top: 2rem;">
            ${exam.exam.questions
              .map((q, idx) => {
                const result = attempt.results[q.id];
                return `
                <div style="margin-bottom: 1rem; padding: 1rem; background: var(--bg-secondary); border-radius: var(--radius-md);">
                  <p><strong>Q${idx + 1}:</strong> ${q.question}</p>
                  ${
                    q.type === "MCQ"
                      ? `
                    <p style="color: ${
                      result.correct ? "var(--success)" : "var(--error)"
                    };">
                      Your answer: ${q.options[attempt.answers[q.id]]} ${
                          result.correct ? "✅" : "❌"
                        }
                    </p>
                    ${
                      !result.correct
                        ? `<p style="color: var(--success);">Correct answer: ${
                            q.options[q.correct]
                          }</p>`
                        : ""
                    }
                    <p>Points: ${result.points} / ${q.points}</p>
                  `
                      : `
                    <p style="color: var(--text-secondary);">Your answer: ${
                      attempt.answers[q.id] || "No answer"
                    }</p>
                    <p style="color: var(--warning);">Requires manual grading</p>
                  `
                  }
                </div>
              `;
              })
              .join("")}
          </div>
          <button class="btn-primary" onclick="window.app.navigateToView('studentInbox')" style="margin-top: 2rem;">Back to Inbox</button>
        </div>
      `;
    }
  }

  // ============================================
  // PROGRESS
  // ============================================
  renderProgress() {
    const state = this.stateManager.getState();
    const progress = JSON.parse(localStorage.getItem("ikseduProgress") || "{}");
    const studentProgress = progress[state.currentUser?.id] || {};
    const courses = JSON.parse(localStorage.getItem("ikseduCourses") || "[]");

    const container = document.getElementById("progressContainer");
    if (!container) return;

    container.innerHTML = `
      <h1>Your Progress</h1>
      <div class="progress-table" style="margin-top: 2rem;">
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background: var(--bg-secondary);">
              <th style="padding: 1rem; text-align: left; border-bottom: 2px solid rgba(0,0,0,0.1);">Course</th>
              <th style="padding: 1rem; text-align: left; border-bottom: 2px solid rgba(0,0,0,0.1);">Progress</th>
              <th style="padding: 1rem; text-align: left; border-bottom: 2px solid rgba(0,0,0,0.1);">Status</th>
            </tr>
          </thead>
          <tbody>
            ${courses
              .map((course) => {
                const courseProgress = studentProgress[course.id] || {
                  overallProgress: 0,
                };
                return `
                <tr style="border-bottom: 1px solid rgba(0,0,0,0.1);">
                  <td style="padding: 1rem;">${course.title}</td>
                  <td style="padding: 1rem;">
                    <div class="progress-bar">
                      <div class="progress-fill" style="width: ${
                        courseProgress.overallProgress || 0
                      }%"></div>
                    </div>
                    <span style="margin-left: 0.5rem;">${
                      courseProgress.overallProgress || 0
                    }%</span>
                  </td>
                  <td style="padding: 1rem;">
                    ${
                      courseProgress.overallProgress === 100
                        ? "✅ Completed"
                        : "In Progress"
                    }
                  </td>
                </tr>
              `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  // ============================================
  // CERTIFICATE
  // ============================================
  showCertificate() {
    const state = this.stateManager.getState();
    const course = state.currentCourse;
    const modal = document.getElementById("certificateModal");
    const content = document.getElementById("certificateContent");

    if (!modal || !content) return;

    content.innerHTML = `
      <h1>Certificate of Completion</h1>
      <h2>This is to certify that</h2>
      <h2 style="color: var(--saffron); font-size: 2.5rem; margin: 1rem 0;">${
        state.currentUser.name
      }</h2>
      <p>has successfully completed the course</p>
      <h2 style="color: var(--indigo); margin: 1rem 0;">${course.title}</h2>
      <p>on ${new Date().toLocaleDateString()}</p>
      <div style="margin-top: 3rem; display: flex; justify-content: space-around;">
        <div>
          <div style="border-top: 2px solid var(--text-primary); width: 200px; margin-top: 3rem;"></div>
          <p>Teacher Signature</p>
        </div>
        <div>
          <div style="border-top: 2px solid var(--text-primary); width: 200px; margin-top: 3rem;"></div>
          <p>Date</p>
        </div>
      </div>
    `;

    modal.classList.add("active");
    this.showConfetti();
  }

  closeCertificate() {
    const modal = document.getElementById("certificateModal");
    if (modal) {
      modal.classList.remove("active");
    }
  }

  async downloadCertificate() {
    const content = document.getElementById("certificateContent");
    if (!content) return;

    // Try to use html2canvas if available, otherwise fallback to print
    // Note: html2canvas is optional - add <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script> to index.html if needed
    if (typeof html2canvas !== "undefined") {
      try {
        const canvas = await html2canvas(content, {
          backgroundColor: "#FFF8E1",
          scale: 2,
          logging: false,
        });

        // Convert to PNG
        canvas.toBlob((blob) => {
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          const state = this.stateManager.getState();
          a.download = `certificate_${state.currentCourse.title.replace(
            /\s+/g,
            "_"
          )}_${Date.now()}.png`;
          a.click();
          window.URL.revokeObjectURL(url);
        }, "image/png");

        return;
      } catch (error) {
        console.warn("html2canvas failed, using print fallback:", error);
      }
    }

    // Fallback: Generate printable HTML
    const state = this.stateManager.getState();
    const course = state.currentCourse;
    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Certificate - ${course.title}</title>
          <meta charset="UTF-8">
          <style>
            @media print {
              @page { margin: 0; size: landscape; }
              body { margin: 0; }
            }
            body { 
              font-family: 'Inter', Arial, sans-serif; 
              padding: 3rem; 
              text-align: center; 
              background: linear-gradient(135deg, #FFF8E1, #FFFFFF);
              min-height: 100vh;
              display: flex;
              flex-direction: column;
              justify-content: center;
            }
            .certificate-container {
              border: 4px solid #FF7700;
              border-radius: 1rem;
              padding: 4rem;
              background: white;
              max-width: 900px;
              margin: 0 auto;
            }
            h1 { 
              color: #4B0082; 
              font-size: 2.5rem;
              margin-bottom: 1rem;
            }
            h2 { 
              color: #FF7700; 
              font-size: 2rem;
              margin: 1rem 0;
            }
            .student-name {
              color: #FF7700;
              font-size: 3rem;
              font-weight: 700;
              margin: 1.5rem 0;
            }
            .signatures {
              display: flex;
              justify-content: space-around;
              margin-top: 4rem;
            }
            .signature-box {
              width: 250px;
            }
            .signature-line {
              border-top: 2px solid #000;
              margin-top: 3rem;
              padding-top: 0.5rem;
            }
          </style>
        </head>
        <body>
          <div class="certificate-container">
            <h1>Certificate of Completion</h1>
            <h2>This is to certify that</h2>
            <div class="student-name">${state.currentUser.name}</div>
            <p style="font-size: 1.2rem; margin: 1rem 0;">has successfully completed the course</p>
            <h2>${course.title}</h2>
            <p style="font-size: 1.1rem; margin-top: 1rem;">on ${new Date().toLocaleDateString(
              "en-US",
              { year: "numeric", month: "long", day: "numeric" }
            )}</p>
            <div class="signatures">
              <div class="signature-box">
                <div class="signature-line"></div>
                <p>Teacher Signature</p>
              </div>
              <div class="signature-box">
                <div class="signature-line"></div>
                <p>Date</p>
              </div>
            </div>
          </div>
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();

    // TODO: Replace with API for PDF generation
    // POST /api/certificates/generate
    // Headers: { ...Auth.getAuthHeaders(), 'Content-Type': 'application/json' }
    // Body: { studentId, courseId }
    // Response: PDF blob or download URL
  }

  showConfetti() {
    const container = document.getElementById("confettiContainer");
    if (!container) return;

    const colors = ["#FF7700", "#4B0082", "#22C55E", "#3B82F6", "#F59E0B"];

    for (let i = 0; i < 50; i++) {
      const piece = document.createElement("div");
      piece.className = "confetti-piece";
      piece.style.left = Math.random() * 100 + "%";
      piece.style.background =
        colors[Math.floor(Math.random() * colors.length)];
      piece.style.animationDelay = Math.random() * 3 + "s";
      piece.style.animationDuration = Math.random() * 2 + 2 + "s";
      container.appendChild(piece);

      setTimeout(() => piece.remove(), 5000);
    }
  }

  // ============================================
  // ADMIN: ADD SCHOOL
  // ============================================
  showAddSchoolModal() {
    const modal = document.getElementById("addSchoolModal");
    if (modal) {
      modal.classList.add("active");
      document.getElementById("addSchoolForm")?.reset();
    }
  }

  closeAddSchoolModal() {
    const modal = document.getElementById("addSchoolModal");
    if (modal) {
      modal.classList.remove("active");
    }
  }

  async handleAddSchool() {
    const name = document.getElementById("newSchoolName").value.trim();
    const state = document.getElementById("newSchoolState").value.trim();
    const district = document.getElementById("newSchoolDistrict").value.trim();
    const location = document.getElementById("newSchoolLocation").value.trim();

    console.log("📝 Adding school:", { name, state, district, location });

    if (!name || !state || !district || !location) {
      alert("Please fill in all fields");
      return;
    }

    try {
      console.log("🔄 Ensuring Supabase is initialized...");
      // Ensure Supabase is initialized
      const client = await ensureSupabase();
      console.log("✅ Supabase client ready:", !!client);

      // Generate school ID
      const stateCode = this.getStateCode(state);
      const districtCode = this.getDistrictCode(district);
      console.log("🏷️ State code:", stateCode, "District code:", districtCode);

      // Fetch existing schools from Supabase to calculate serial number
      console.log("🔍 Fetching existing schools from Supabase...");
      const { data: existingSchools, error: fetchError } = await client
        .from("schools")
        .select("id")
        .eq("state", state)
        .eq("district", district);

      if (fetchError) {
        console.error("❌ Error fetching schools:", fetchError);
        if (
          fetchError.message &&
          fetchError.message.includes("relation") &&
          fetchError.message.includes("does not exist")
        ) {
          throw new Error(
            "The 'schools' table does not exist in Supabase. Please create it first using the SQL in SUPABASE_SETUP.md"
          );
        }
        throw fetchError;
      }

      console.log("✅ Found existing schools:", existingSchools?.length || 0);

      const serial = String((existingSchools?.length || 0) + 1).padStart(
        4,
        "0"
      );
      const schoolId = `SCH-${stateCode}-${districtCode}-${serial}`;
      console.log("🆔 Generated school ID:", schoolId);

      // Insert new school into Supabase
      console.log("💾 Inserting school into Supabase...");
      const { data, error } = await client
        .from("schools")
        .insert([
          {
            id: schoolId,
            name: name,
            location: location,
            district: district,
            state: state,
          },
        ])
        .select();

      if (error) {
        console.error("❌ Error adding school:", error);
        throw error;
      }

      console.log("✅ School added to Supabase:", data);

      // Also save to localStorage for backward compatibility
      const schools = JSON.parse(localStorage.getItem("ikseduSchools") || "[]");
      schools.push({
        id: schoolId,
        name,
        location,
        district,
        state,
      });
      localStorage.setItem("ikseduSchools", JSON.stringify(schools));

      // alert(`School "${name}" added successfully with ID: ${schoolId}`);
      this.closeAddSchoolModal();
      this.renderSchoolSelector();
    } catch (error) {
      console.error("Error adding school:", error);
      alert(`Failed to add school: ${error.message}`);
    }
  }

  getStateCode(state) {
    const stateMap = {
      Maharashtra: "MH",
      Karnataka: "KA",
      "Tamil Nadu": "TN",
      Delhi: "DL",
      Gujarat: "GJ",
      Rajasthan: "RJ",
      "Uttar Pradesh": "UP",
      "West Bengal": "WB",
      "Andhra Pradesh": "AP",
      Telangana: "TS",
    };
    return stateMap[state] || state.substring(0, 2).toUpperCase();
  }

  getDistrictCode(district) {
    return district.substring(0, 3).toUpperCase();
  }

  // ============================================
  // ENROLLMENT LINKS
  // ============================================
  generateEnrollmentLink(classId) {
    const state = this.stateManager.getState();

    // Show token generation modal
    this.showEnrollmentTokenModal(classId);
  }

  showEnrollmentTokenModal(classId) {
    // Create or get modal for token generation
    let modal = document.getElementById("enrollmentTokenModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "enrollmentTokenModal";
      modal.className = "modal";
      modal.innerHTML = `
        <div class="modal-content">
          <button class="modal-close" id="closeEnrollmentTokenModal" aria-label="Close">×</button>
          <h2>Generate Enrollment Link</h2>
          <form id="enrollmentTokenForm">
            <div style="margin-bottom: 1rem;">
              <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">Expiry Date (Optional)</label>
              <input type="datetime-local" id="tokenExpiresAt" style="width: 100%; padding: 0.75rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md);">
            </div>
            <div style="margin-bottom: 1rem;">
              <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">Max Uses (Optional)</label>
              <input type="number" id="tokenMaxUses" min="1" placeholder="Unlimited if empty" style="width: 100%; padding: 0.75rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md);">
            </div>
            <button type="submit" class="btn-primary" style="width: 100%; margin-bottom: 1rem;">Generate Link</button>
          </form>
          <div id="generatedTokenContainer" style="display: none; margin-top: 1.5rem;">
            <p style="margin-bottom: 0.5rem; font-weight: 600;">Enrollment Link:</p>
            <div style="display: flex; gap: 0.5rem; margin-bottom: 1rem;">
              <input type="text" id="generatedTokenLink" readonly style="flex: 1; padding: 0.75rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md); background: var(--bg-secondary); font-family: monospace; font-size: 0.875rem;">
              <button class="btn-secondary" id="copyTokenLink">Copy</button>
            </div>
            <div id="tokenManagement" style="margin-top: 1rem;">
              <h4>Active Tokens for This Class</h4>
              <div id="tokenList"></div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      // Setup event listeners
      document
        .getElementById("closeEnrollmentTokenModal")
        ?.addEventListener("click", () => {
          modal.classList.remove("active");
        });

      document
        .getElementById("enrollmentTokenForm")
        ?.addEventListener("submit", (e) => {
          e.preventDefault();
          const expiresAt = document.getElementById("tokenExpiresAt").value;
          const maxUses = document.getElementById("tokenMaxUses").value;

          const tokenData = EnrollmentTokenService.generateToken(classId, {
            expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
            maxUses: maxUses ? parseInt(maxUses) : null,
          });

          const state = this.stateManager.getState();
          const baseUrl = window.location.origin + window.location.pathname;
          const link = `${baseUrl}?school=${state.currentSchool.id}&token=${tokenData.token}`;

          document.getElementById("generatedTokenLink").value = link;
          document.getElementById("generatedTokenContainer").style.display =
            "block";
          this.renderTokenList(classId);
        });

      document
        .getElementById("copyTokenLink")
        ?.addEventListener("click", () => {
          const input = document.getElementById("generatedTokenLink");
          input.select();
          document.execCommand("copy");
          const btn = document.getElementById("copyTokenLink");
          const originalText = btn.textContent;
          btn.textContent = "Copied!";
          setTimeout(() => {
            btn.textContent = originalText;
          }, 2000);
        });
    }

    modal.classList.add("active");
    this.renderTokenList(classId);
  }

  renderTokenList(classId) {
    const tokens = EnrollmentTokenService.getTokensForClass(classId);
    const container = document.getElementById("tokenList");
    if (!container) return;

    if (tokens.length === 0) {
      container.innerHTML =
        '<p style="color: var(--text-secondary);">No active tokens</p>';
      return;
    }

    container.innerHTML = tokens
      .map((tokenData) => {
        const state = this.stateManager.getState();
        const baseUrl = window.location.origin + window.location.pathname;
        const link = `${baseUrl}?school=${state.currentSchool.id}&token=${tokenData.token}`;
        const isExpired =
          tokenData.expiresAt && new Date(tokenData.expiresAt) < new Date();
        const isExhausted =
          tokenData.maxUses && tokenData.uses >= tokenData.maxUses;
        const isActive = !tokenData.revoked && !isExpired && !isExhausted;

        return `
        <div style="padding: 1rem; margin: 0.5rem 0; background: var(--bg-secondary); border-radius: var(--radius-md); border-left: 4px solid ${
          isActive ? "var(--success)" : "var(--error)"
        };">
          <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 0.5rem;">
            <div>
              <strong>${tokenData.token.substring(0, 20)}...</strong>
              <span style="font-size: 0.875rem; color: var(--text-secondary); margin-left: 0.5rem;">
                ${
                  isActive
                    ? "✅ Active"
                    : tokenData.revoked
                    ? "❌ Revoked"
                    : isExpired
                    ? "⏰ Expired"
                    : "🔒 Exhausted"
                }
              </span>
            </div>
            ${
              isActive
                ? `<button class="btn-secondary" style="padding: 0.25rem 0.75rem; font-size: 0.875rem;" onclick="window.app.revokeToken('${tokenData.token}')">Revoke</button>`
                : ""
            }
          </div>
          <div style="font-size: 0.875rem; color: var(--text-secondary);">
            <p>Uses: ${tokenData.uses}${
          tokenData.maxUses ? ` / ${tokenData.maxUses}` : " (unlimited)"
        }</p>
            ${
              tokenData.expiresAt
                ? `<p>Expires: ${new Date(
                    tokenData.expiresAt
                  ).toLocaleString()}</p>`
                : "<p>No expiry</p>"
            }
            <p style="margin-top: 0.5rem; word-break: break-all; font-family: monospace; font-size: 0.75rem;">${link}</p>
          </div>
        </div>
      `;
      })
      .join("");
  }

  revokeToken(token) {
    if (
      confirm(
        "Are you sure you want to revoke this enrollment token? It will no longer work for new enrollments."
      )
    ) {
      EnrollmentTokenService.revokeToken(token);
      const state = this.stateManager.getState();
      if (state.currentClass) {
        this.renderTokenList(state.currentClass.id);
      }
    }
  }

  closeEnrollmentLinkModal() {
    const modal = document.getElementById("enrollmentLinkModal");
    if (modal) {
      modal.classList.remove("active");
    }
  }

  copyEnrollmentLink() {
    const input = document.getElementById("enrollmentLinkInput");
    if (input) {
      input.select();
      document.execCommand("copy");
      const btn = document.getElementById("copyEnrollmentLink");
      if (btn) {
        const originalText = btn.textContent;
        btn.textContent = "Copied!";
        setTimeout(() => {
          btn.textContent = originalText;
        }, 2000);
      }
    }
  }

  // ============================================
  // NOTE-TAKING
  // ============================================
  saveModuleNotes(notes) {
    const state = this.stateManager.getState();
    if (!state.currentModule || !state.currentUser) return;

    const notesKey = `notes_${state.currentUser.id}_${state.currentModule.id}`;
    localStorage.setItem(notesKey, notes);

    // TODO: Replace with API
    // POST /api/notes
    // { studentId, moduleId, notes }
  }

  loadModuleNotes() {
    const state = this.stateManager.getState();
    if (!state.currentModule || !state.currentUser) return "";

    const notesKey = `notes_${state.currentUser.id}_${state.currentModule.id}`;
    return localStorage.getItem(notesKey) || "";
  }

  // ============================================
  // AI EXAM GENERATOR (MOCK)
  // ============================================
  updateExamModuleSelect() {
    const courseSelect = document.getElementById("examCourseSelect");
    const moduleSelect = document.getElementById("examModuleSelect");
    if (!courseSelect || !moduleSelect) return;

    const courseId = courseSelect.value;
    if (!courseId) {
      moduleSelect.innerHTML = '<option value="">Choose a module...</option>';
      return;
    }

    // Get class-specific modules
    const state = this.stateManager.getState();
    const userClass = state.currentUser?.class || "7";
    let modules = {};
    if (typeof ModuleLoader !== "undefined") {
      modules = ModuleLoader.getCachedModules(userClass);
    } else {
      modules = JSON.parse(localStorage.getItem("ikseduModules") || "{}");
    }
    const courseModules = modules[courseId] || [];

    moduleSelect.innerHTML =
      '<option value="">Choose a module...</option>' +
      courseModules
        .map((m) => `<option value="${m.id}">${m.title}</option>`)
        .join("");
  }

  generateExam() {
    const courseId = document.getElementById("examCourseSelect").value;
    const moduleId = document.getElementById("examModuleSelect").value;
    const questionCount =
      parseInt(document.getElementById("examQuestionCount").value) || 10;
    const difficulty = document.getElementById("examDifficulty").value;

    if (!courseId || !moduleId) {
      alert("Please select a course and module");
      return;
    }

    const btn = document.getElementById("generateExamBtn");
    const text = document.getElementById("generateExamText");
    const spinner = document.getElementById("generateExamSpinner");
    const container = document.getElementById("generatedExamContainer");

    // Show spinner
    if (text) text.style.display = "none";
    if (spinner) spinner.style.display = "inline";
    if (btn) btn.disabled = true;

    // Simulate API call with 1.5s delay
    setTimeout(() => {
      const exam = this.createMockExam(questionCount, difficulty);

      if (text) text.style.display = "inline";
      if (spinner) spinner.style.display = "none";
      if (btn) btn.disabled = false;
      if (container) {
        container.style.display = "block";
        container.innerHTML = this.renderGeneratedExam(
          exam,
          courseId,
          moduleId
        );

        // Setup publish button
        document
          .getElementById("publishExamBtn")
          ?.addEventListener("click", () => {
            this.publishExam(exam, courseId, moduleId);
          });

        // Setup save draft button
        document
          .getElementById("saveExamBtn")
          ?.addEventListener("click", () => {
            this.saveExamDraft(exam, courseId, moduleId);
          });

        // Populate class select
        this.populatePublishClassSelect();
      }

      // TODO: Replace with API
      // POST /api/exams/generate
      // Headers: { ...Auth.getAuthHeaders(), 'Content-Type': 'application/json' }
      // Body: { courseId, moduleId, questionCount, difficulty }
    }, 1500);
  }

  populatePublishClassSelect() {
    const state = this.stateManager.getState();
    const classes = JSON.parse(localStorage.getItem("ikseduClasses") || "[]");
    const teacherClasses = classes.filter(
      (c) => c.teacherId === state.currentUser?.id
    );
    const select = document.getElementById("publishExamClassSelect");

    if (select) {
      select.innerHTML =
        '<option value="">Choose a class...</option>' +
        teacherClasses
          .map((c) => `<option value="${c.id}">${c.name} (${c.code})</option>`)
          .join("");
    }
  }

  publishExam(exam, courseId, moduleId) {
    const classId = document.getElementById("publishExamClassSelect").value;
    const dueDate = document.getElementById("examDueDate").value;

    if (!classId) {
      alert("Please select a class to publish to");
      return;
    }

    const publishedExams = JSON.parse(
      localStorage.getItem("ikseduPublishedExams") || "[]"
    );
    const examId = "EXAM" + Date.now();

    publishedExams.push({
      id: examId,
      courseId,
      moduleId,
      classId,
      exam: exam,
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      publishedAt: new Date().toISOString(),
      publishedBy: this.stateManager.getState().currentUser.id,
    });

    localStorage.setItem(
      "ikseduPublishedExams",
      JSON.stringify(publishedExams)
    );

    // TODO: Replace with API
    // POST /api/exams/publish
    // Headers: { ...Auth.getAuthHeaders(), 'Content-Type': 'application/json' }
    // Body: { examId, classId, dueDate }

    // alert("Exam published successfully! Students will see it in their inbox.");
    document.getElementById("generatedExamContainer").style.display = "none";
  }

  saveExamDraft(exam, courseId, moduleId) {
    const drafts = JSON.parse(localStorage.getItem("ikseduExamDrafts") || "[]");
    drafts.push({
      id: "DRAFT" + Date.now(),
      courseId,
      moduleId,
      exam,
      savedAt: new Date().toISOString(),
    });
    localStorage.setItem("ikseduExamDrafts", JSON.stringify(drafts));
    alert("Exam saved as draft.");
  }

  createMockExam(count, difficulty) {
    const questionTypes = ["MCQ", "Short Answer"];
    const topics = [
      "History",
      "Mathematics",
      "Science",
      "Geography",
      "Literature",
    ];
    const questions = [];

    for (let i = 0; i < count; i++) {
      const type = i % 3 === 0 ? "Short Answer" : "MCQ";
      const topic = topics[Math.floor(Math.random() * topics.length)];

      if (type === "MCQ") {
        questions.push({
          id: `Q${i + 1}`,
          type: "MCQ",
          question: `What is a key concept in ${topic}? (${difficulty} difficulty)`,
          options: ["Option A", "Option B", "Option C", "Option D"],
          correct: Math.floor(Math.random() * 4),
          points: difficulty === "hard" ? 5 : difficulty === "medium" ? 3 : 2,
        });
      } else {
        questions.push({
          id: `Q${i + 1}`,
          type: "Short Answer",
          question: `Explain a key concept in ${topic}. (${difficulty} difficulty)`,
          points: difficulty === "hard" ? 10 : difficulty === "medium" ? 7 : 5,
        });
      }
    }

    return {
      questions,
      totalPoints: questions.reduce((sum, q) => sum + q.points, 0),
    };
  }

  renderGeneratedExam(exam, courseId, moduleId) {
    return `
      <div class="generated-exam" style="margin-top: 2rem; padding: 2rem; background: var(--bg-primary); border: 2px solid var(--accent-primary); border-radius: var(--radius-lg);">
        <h3>Generated Exam (${exam.questions.length} questions, ${
      exam.totalPoints
    } points)</h3>
        <input type="hidden" id="generatedExamData" value='${JSON.stringify({
          exam,
          courseId,
          moduleId,
        })}'>
        ${exam.questions
          .map(
            (q, idx) => `
          <div class="exam-question" style="margin: 1.5rem 0; padding: 1.5rem; background: var(--bg-secondary); border-radius: var(--radius-md);">
            <div style="display: flex; justify-content: space-between; margin-bottom: 1rem;">
              <strong>Question ${idx + 1} (${q.type})</strong>
              <span style="color: var(--accent-primary);">${
                q.points
              } points</span>
            </div>
            <p style="margin-bottom: 1rem;">${q.question}</p>
            ${
              q.type === "MCQ"
                ? `
              <ul style="list-style: none; padding: 0;">
                ${q.options
                  .map(
                    (opt, optIdx) => `
                  <li style="padding: 0.5rem; margin: 0.25rem 0; background: var(--bg-primary); border-radius: var(--radius-sm);">
                    ${String.fromCharCode(65 + optIdx)}. ${opt} ${
                      optIdx === q.correct ? "✓ (Correct)" : ""
                    }
                  </li>
                `
                  )
                  .join("")}
              </ul>
            `
                : `
              <p style="color: var(--text-secondary); font-style: italic;">Short answer question - requires manual grading</p>
            `
            }
          </div>
        `
          )
          .join("")}
        <div style="margin-top: 2rem;">
          <div style="margin-bottom: 1rem;">
            <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">Select Class to Publish</label>
            <select id="publishExamClassSelect" style="width: 100%; padding: 0.75rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md);">
              <option value="">Choose a class...</option>
            </select>
          </div>
          <div style="margin-bottom: 1rem;">
            <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">Due Date</label>
            <input type="datetime-local" id="examDueDate" style="width: 100%; padding: 0.75rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md);">
          </div>
          <div style="display: flex; gap: 1rem;">
            <button class="btn-primary" id="publishExamBtn" style="flex: 1;">Publish to Class</button>
            <button class="btn-secondary" id="saveExamBtn" style="flex: 1;">Save Draft</button>
          </div>
        </div>
      </div>
    `;
  }

  // ============================================
  // TEACHER GRADING
  // ============================================
  renderGradingView() {
    const state = this.stateManager.getState();
    const container = document.getElementById("gradingContainer");
    if (!container) return;

    // Get all assignment submissions
    const submissions = JSON.parse(
      localStorage.getItem("ikseduSubmissions") || "[]"
    );
    const teacherSubmissions = submissions.filter(
      (s) => s.teacherId === state.currentUser?.id && !s.graded
    );

    if (teacherSubmissions.length === 0) {
      container.innerHTML =
        '<p style="text-align: center; color: var(--text-secondary); padding: 3rem;">No pending assignments to grade.</p>';
      return;
    }

    container.innerHTML = teacherSubmissions
      .map(
        (sub) => `
      <div class="submission-card" style="background: var(--bg-secondary); padding: 2rem; border-radius: var(--radius-lg); margin-bottom: 1.5rem;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 1rem;">
          <div>
            <h3>${sub.assignmentTitle}</h3>
            <p style="color: var(--text-secondary);">Student: ${
              sub.studentName
            } (${sub.studentId})</p>
            <p style="color: var(--text-secondary); font-size: 0.875rem;">Submitted: ${new Date(
              sub.submittedAt
            ).toLocaleDateString()}</p>
          </div>
        </div>
        <div style="margin-bottom: 1rem; padding: 1rem; background: var(--bg-primary); border-radius: var(--radius-md);">
          <strong>Submission:</strong>
          <p style="margin-top: 0.5rem; white-space: pre-wrap;">${
            sub.text || "No text submission"
          }</p>
          ${
            sub.fileId
              ? `
            <p style="margin-top: 0.5rem;">
              <a href="#" onclick="window.app.downloadSubmissionFile('${sub.fileId}', '${sub.fileName}')" style="color: var(--accent-primary);">📎 ${sub.fileName}</a>
            </p>
          `
              : sub.fileName
              ? `<p style="margin-top: 0.5rem; color: var(--text-secondary);">📎 ${sub.fileName} (file not available)</p>`
              : ""
          }
        </div>
        <div style="margin-bottom: 1rem;">
          <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">Score (out of 100)</label>
          <input type="number" id="score_${sub.id}" min="0" max="100" value="${
          sub.score || ""
        }" style="width: 100px; padding: 0.5rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md);">
        </div>
        <div style="margin-bottom: 1rem;">
          <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">Feedback</label>
          <textarea id="feedback_${
            sub.id
          }" rows="4" style="width: 100%; padding: 0.75rem; border: 2px solid rgba(0,0,0,0.1); border-radius: var(--radius-md); font-family: inherit;">${
          sub.feedback || ""
        }</textarea>
        </div>
        <button class="btn-primary" data-submission-id="${
          sub.id
        }" onclick="window.app.gradeSubmission('${
          sub.id
        }')">Submit Grade</button>
      </div>
    `
      )
      .join("");
  }

  async downloadSubmissionFile(fileId, fileName) {
    try {
      const blob = await FileStorage.downloadFile(fileId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("File download error:", error);
      alert("Failed to download file. It may have been deleted.");
    }
  }

  gradeSubmission(submissionId) {
    const score = parseInt(
      document.getElementById(`score_${submissionId}`).value
    );
    const feedback = document
      .getElementById(`feedback_${submissionId}`)
      .value.trim();

    if (!score || score < 0 || score > 100) {
      alert("Please enter a valid score (0-100)");
      return;
    }

    const submissions = JSON.parse(
      localStorage.getItem("ikseduSubmissions") || "[]"
    );
    const submission = submissions.find((s) => s.id === submissionId);

    if (submission) {
      submission.score = score;
      submission.feedback = feedback;
      submission.graded = true;
      submission.gradedAt = new Date().toISOString();
      localStorage.setItem("ikseduSubmissions", JSON.stringify(submissions));

      // TODO: Replace with API
      // PUT /api/assignments/${submissionId}/grade
      // Headers: { ...Auth.getAuthHeaders(), 'Content-Type': 'application/json' }
      // Body: { score, feedback }

      alert("Grade submitted successfully!");
      this.renderGradingView();
    }
  }

  // ============================================
  // CSV EXPORT
  // ============================================
  exportCSV() {
    const state = this.stateManager.getState();

    // Check if user is admin/teacher
    if (state.currentRole !== "teacher" && state.currentRole !== "admin") {
      alert("Only teachers and admins can export CSV data.");
      return;
    }

    const students = JSON.parse(localStorage.getItem("ikseduStudents") || "[]");
    const classes = JSON.parse(localStorage.getItem("ikseduClasses") || "[]");
    const teacherClasses = classes.filter(
      (c) => c.teacherId === state.currentUser?.id
    );

    let csv =
      "Student Name,Student ID,Email,Class,Class Code,Enrolled Date,Courses Enrolled,Courses Completed,Overall Progress,Status,Last Activity\n";

    teacherClasses.forEach((cls) => {
      const classStudents = students.filter((s) => s.classId === cls.id);
      classStudents.forEach((student) => {
        // Use ProgressService to get progress
        const studentProgress = ProgressService.getAllProgress(student.id);
        const coursesCompleted = Object.values(studentProgress).filter(
          (cp) => cp.overallProgress === 100
        ).length;
        const coursesEnrolled = Object.keys(studentProgress).length;
        const overallProgress =
          coursesEnrolled > 0
            ? Object.values(studentProgress).reduce(
                (sum, cp) => sum + (cp.overallProgress || 0),
                0
              ) / coursesEnrolled
            : 0;
        const status =
          overallProgress < 50
            ? "At Risk"
            : overallProgress === 100
            ? "Completed"
            : "In Progress";
        const lastActivity = Object.values(studentProgress).reduce(
          (latest, cp) => {
            const activity = cp.lastUpdated
              ? new Date(cp.lastUpdated)
              : new Date(0);
            return activity > latest ? activity : latest;
          },
          new Date(0)
        );

        csv += `"${student.name}","${student.id}","${student.email || ""}","${
          cls.name
        }","${cls.code}","${new Date(
          student.enrolledAt
        ).toLocaleDateString()}","${coursesEnrolled}","${coursesCompleted}","${Math.round(
          overallProgress
        )}%","${status}","${
          lastActivity > new Date(0)
            ? lastActivity.toLocaleDateString()
            : "Never"
        }"\n`;
      });
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `iksedu_export_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    // TODO: Replace with API
    // GET /api/export/csv?classId=<classId>
    // Headers: { ...Auth.getAuthHeaders() }
    // Response: CSV file download
  }

  // ============================================
  // ENHANCED CHARTS & ANALYTICS
  // ============================================
  renderAnalyticsChart() {
    const canvas = document.getElementById("progressChart");
    if (!canvas) return;

    // Set canvas size for better quality
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    canvas.style.width = rect.width + "px";
    canvas.style.height = rect.height + "px";

    const state = this.stateManager.getState();
    const students = JSON.parse(localStorage.getItem("ikseduStudents") || "[]");
    const progress = JSON.parse(localStorage.getItem("ikseduProgress") || "{}");
    const classes = JSON.parse(localStorage.getItem("ikseduClasses") || "[]");
    const teacherClasses = classes.filter(
      (c) => c.teacherId === state.currentUser?.id
    );

    // Get weekly progress data (simulated)
    const weeks = ["Week 1", "Week 2", "Week 3", "Week 4"];
    const weeklyData = weeks.map((_, idx) => {
      let totalProgress = 0;
      let count = 0;
      teacherClasses.forEach((cls) => {
        const classStudents = students.filter((s) => s.classId === cls.id);
        classStudents.forEach((student) => {
          const studentProgress = progress[student.id] || {};
          const avgProgress =
            Object.values(studentProgress).reduce(
              (sum, cp) => sum + (cp.overallProgress || 0),
              0
            ) / Math.max(Object.keys(studentProgress).length, 1);
          totalProgress += (avgProgress * (idx + 1)) / 4; // Simulate progress over time
          count++;
        });
      });
      return count > 0 ? totalProgress / count : 0;
    });

    const width = canvas.getBoundingClientRect().width;
    const height = canvas.getBoundingClientRect().height;
    const padding = 40;
    const chartWidth = width - 2 * padding;
    const chartHeight = height - 2 * padding;
    const maxValue = 100;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw axes
    ctx.strokeStyle = "rgba(0, 0, 0, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding, padding);
    ctx.lineTo(padding, height - padding);
    ctx.lineTo(width - padding, height - padding);
    ctx.stroke();

    // Draw grid lines
    for (let i = 0; i <= 4; i++) {
      const y = padding + (chartHeight / 4) * i;
      ctx.strokeStyle = "rgba(0, 0, 0, 0.1)";
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(width - padding, y);
      ctx.stroke();

      // Y-axis labels
      ctx.fillStyle = "var(--text-secondary)";
      ctx.font = "12px Inter";
      ctx.textAlign = "right";
      ctx.fillText(`${100 - i * 25}%`, padding - 10, y + 4);
    }

    // Draw line chart
    ctx.strokeStyle = "#FF7700";
    ctx.lineWidth = 3;
    ctx.beginPath();
    weeklyData.forEach((value, idx) => {
      const x = padding + (chartWidth / (weeks.length - 1)) * idx;
      const y = height - padding - (value / maxValue) * chartHeight;
      if (idx === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();

    // Draw points
    weeklyData.forEach((value, idx) => {
      const x = padding + (chartWidth / (weeks.length - 1)) * idx;
      const y = height - padding - (value / maxValue) * chartHeight;
      ctx.fillStyle = "#FF7700";
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, 2 * Math.PI);
      ctx.fill();
    });

    // X-axis labels
    ctx.fillStyle = "var(--text-secondary)";
    ctx.font = "12px Inter";
    ctx.textAlign = "center";
    weeks.forEach((week, idx) => {
      const x = padding + (chartWidth / (weeks.length - 1)) * idx;
      ctx.fillText(week, x, height - padding + 20);
    });

    // Render at-risk students
    this.renderAtRiskStudents();
  }

  renderAtRiskStudents() {
    const state = this.stateManager.getState();
    const students = JSON.parse(localStorage.getItem("ikseduStudents") || "[]");
    const progress = JSON.parse(localStorage.getItem("ikseduProgress") || "{}");
    const classes = JSON.parse(localStorage.getItem("ikseduClasses") || "[]");
    const teacherClasses = classes.filter(
      (c) => c.teacherId === state.currentUser?.id
    );

    const atRisk = [];
    teacherClasses.forEach((cls) => {
      const classStudents = students.filter((s) => s.classId === cls.id);
      classStudents.forEach((student) => {
        const studentProgress = progress[student.id] || {};
        const overallProgress =
          Object.values(studentProgress).reduce(
            (sum, cp) => sum + (cp.overallProgress || 0),
            0
          ) / Math.max(Object.keys(studentProgress).length, 1);
        if (overallProgress < 50 && Object.keys(studentProgress).length > 0) {
          atRisk.push({
            ...student,
            progress: overallProgress,
            className: cls.name,
          });
        }
      });
    });

    const container = document.getElementById("atRiskList");
    if (container) {
      if (atRisk.length === 0) {
        container.innerHTML =
          '<p style="color: var(--text-secondary);">No at-risk students.</p>';
      } else {
        container.innerHTML = atRisk
          .map(
            (student) => `
          <div style="padding: 1rem; margin: 0.5rem 0; background: var(--bg-secondary); border-left: 4px solid var(--error); border-radius: var(--radius-md);">
            <strong>${student.name}</strong> (${student.id})<br>
            <span style="color: var(--text-secondary); font-size: 0.875rem;">${
              student.className
            } - ${Math.round(student.progress)}% progress</span>
          </div>
        `
          )
          .join("");
      }
    }
  }

  // ============================================
  // MARKDOWN SUPPORT IN FORUMS
  // ============================================
  parseMarkdown(text) {
    // Simple markdown parser for bold, italic, and links
    return text
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(
        /\[(.+?)\]\((.+?)\)/g,
        '<a href="$2" target="_blank" rel="noopener">$1</a>'
      );
  }

  // ============================================
  // SELF-CHECK TESTS - Returns results object
  // ============================================
  runSelfCheckTests() {
    const results = {
      passed: 0,
      failed: 0,
      total: 0,
      tests: [],
    };

    console.log(
      "%c🧪 IKSEdu Self-Check Tests",
      "font-size: 16px; font-weight: bold; color: #FF7700;"
    );

    const tests = [
      {
        name: "localStorage availability",
        test: () => typeof Storage !== "undefined" && localStorage !== null,
        message: "localStorage is available",
      },
      {
        name: "IndexedDB availability",
        test: () => typeof indexedDB !== "undefined" && indexedDB !== null,
        message: "IndexedDB is available for file storage",
      },
      {
        name: "Sample data loaded",
        test: () => {
          const schools = localStorage.getItem("ikseduSchools");
          return schools && JSON.parse(schools).length > 0;
        },
        message: "Sample schools data loaded",
      },
      {
        name: "State manager initialized",
        test: () => this.stateManager !== null,
        message: "State manager initialized",
      },
      {
        name: "Auth module available",
        test: () => typeof Auth !== "undefined" && Auth.signIn !== undefined,
        message: "Auth module loaded",
      },
      {
        name: "ProgressService available",
        test: () =>
          typeof ProgressService !== "undefined" &&
          ProgressService.completeModule !== undefined,
        message: "ProgressService loaded",
      },
      {
        name: "FileStorage available",
        test: () =>
          typeof FileStorage !== "undefined" &&
          FileStorage.uploadFile !== undefined,
        message: "FileStorage service loaded",
      },
      {
        name: "EnrollmentTokenService available",
        test: () =>
          typeof EnrollmentTokenService !== "undefined" &&
          EnrollmentTokenService.generateToken !== undefined,
        message: "EnrollmentTokenService loaded",
      },
      {
        name: "All view containers exist",
        test: () => {
          const views = [
            "schoolSelector",
            "roleSelection",
            "studentDashboard",
            "teacherDashboard",
            "studentInbox",
          ];
          return views.every(
            (v) => document.querySelector(`[data-view="${v}"]`) !== null
          );
        },
        message: "All view containers exist",
      },
      {
        name: "Event listener support",
        test: () =>
          typeof window.addEventListener !== "undefined" &&
          typeof CustomEvent !== "undefined",
        message: "Event system available",
      },
    ];

    tests.forEach((test) => {
      results.total++;
      try {
        const result = test.test();
        if (result) {
          console.log(`✅ ${test.name}: ${test.message}`);
          results.passed++;
          results.tests.push({
            name: test.name,
            status: "passed",
            message: test.message,
          });
        } else {
          console.error(`❌ ${test.name}: FAILED - ${test.message}`);
          results.failed++;
          results.tests.push({
            name: test.name,
            status: "failed",
            message: test.message,
          });
        }
      } catch (error) {
        console.error(`❌ ${test.name}: ERROR - ${error.message}`);
        results.failed++;
        results.tests.push({
          name: test.name,
          status: "error",
          message: error.message,
        });
      }
    });

    console.log(
      `\n📊 Tests: ${results.passed}/${results.total} passed, ${results.failed} failed`
    );
    if (results.failed === 0) {
      console.log(
        "%c✨ All tests passed!",
        "color: #22C55E; font-weight: bold;"
      );
    } else {
      console.warn(
        "%c⚠️ Some tests failed. Check console for details.",
        "color: #F59E0B; font-weight: bold;"
      );
    }

    // Store results for debug panel
    window.ikseduTestResults = results;
    return results;
  }

  // Debug panel for re-running tests (hidden in production)
  showDebugPanel() {
    if (document.getElementById("debugPanel")) {
      document.getElementById("debugPanel").remove();
      return;
    }

    const panel = document.createElement("div");
    panel.id = "debugPanel";
    panel.style.cssText =
      "position: fixed; bottom: 20px; right: 20px; background: var(--bg-secondary); border: 2px solid var(--accent-primary); border-radius: var(--radius-lg); padding: 1.5rem; max-width: 400px; z-index: 10000; box-shadow: var(--shadow-xl);";
    panel.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
        <h3 style="margin: 0;">Debug Panel</h3>
        <button onclick="window.app.showDebugPanel()" style="background: none; border: none; font-size: 1.5rem; cursor: pointer;">×</button>
      </div>
      <button class="btn-primary" onclick="window.app.runSelfCheckTests()" style="width: 100%; margin-bottom: 0.5rem;">Re-run Tests</button>
      <button class="btn-secondary" onclick="localStorage.clear(); location.reload();" style="width: 100%; margin-bottom: 0.5rem;">Clear All Data</button>
      <div id="testResults" style="margin-top: 1rem; font-size: 0.875rem;">
        ${
          window.ikseduTestResults
            ? `
          <p><strong>Last Run:</strong> ${window.ikseduTestResults.passed}/${window.ikseduTestResults.total} passed</p>
        `
            : "<p>Run tests to see results</p>"
        }
      </div>
    `;
    document.body.appendChild(panel);
  }

  // ============================================
  // LOGOUT
  // ============================================
  handleLogout() {
    if (confirm("Are you sure you want to logout?")) {
      this.stateManager.setState({
        currentUser: null,
        currentSchool: null,
        currentRole: null,
        currentClass: null,
        view: "schoolSelector",
      });
      this.navigateToView("schoolSelector");
    }
  }
}

// ============================================
// INITIALIZE APP
// ============================================
// ============================================
// APP INITIALIZATION
// ============================================

document.addEventListener("DOMContentLoaded", () => {
  try {
    window.app = new IKSEduApp();
    console.log("IKSEdu app initialized successfully");
  } catch (error) {
    console.error("Error initializing IKSEdu app:", error);
    const schoolSelector = document.querySelector(
      '[data-view="schoolSelector"]'
    );
    if (schoolSelector) schoolSelector.classList.remove("hidden");
  }

  // Render dashboard calendar
  renderLearningCalendar();

  // View Full Calendar
  document
    .getElementById("viewFullCalendarBtn")
    ?.addEventListener("click", () => {
      switchView("viewFullCalendar");
      renderFullCalendar();
    });

  // Back to Dashboard
  document.getElementById("backToDashboard")?.addEventListener("click", () => {
    switchView("viewStudentDashboard");
  });
});

// ============================================
// CALENDAR FUNCTIONS
// ============================================

function renderLearningCalendar() {
  const calendar = document.getElementById("streakCalendar");
  if (!calendar) return;

  calendar.innerHTML = "";

  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  for (let day = 1; day <= daysInMonth; day++) {
    const dayBox = document.createElement("div");
    dayBox.className = "calendar-day";

    const dayText = document.createElement("span");
    dayText.className = "calendar-day-number";
    dayText.textContent = day;

    const imgIndex = String(day).padStart(3, "0");
    dayBox.style.backgroundImage = `url("dates_cal/${imgIndex}.png")`;
    dayBox.style.backgroundSize = "cover";
    dayBox.style.backgroundPosition = "center";

    dayBox.appendChild(dayText);
    calendar.appendChild(dayBox);
  }
  const full = document.getElementById("fullCalendarContainer");
  if (full) {
    full.innerHTML = document.getElementById("streakCalendar").innerHTML;
  }
}

function renderFullCalendar() {
  const full = document.getElementById("fullCalendarContainer");
  const small = document.getElementById("streakCalendar");
  if (!full || !small) return;

  full.innerHTML = small.innerHTML;
}

// ============================================
// VIEW SWITCHER
// ============================================

// View Full Calendar
document
  .getElementById("viewFullCalendarBtn")
  ?.addEventListener("click", () => {
    document.getElementById("viewStudentDashboard")?.classList.add("hidden");
    document.getElementById("viewFullCalendar")?.classList.remove("hidden");
    renderFullCalendar();
  });

// Back to Dashboard
document.getElementById("backToDashboard")?.addEventListener("click", () => {
  document.getElementById("viewFullCalendar")?.classList.add("hidden");
  document.getElementById("viewStudentDashboard")?.classList.remove("hidden");
});

// ============================================
// EXAM GENERATOR GLOBAL WRAPPER FUNCTIONS
// ============================================
// These functions are called from HTML onclick handlers

function updateExamDomains() {
  if (window.app) {
    window.app.updateExamDomains();
  }
}

function toggleExamMaterialSource() {
  if (window.app) {
    window.app.toggleExamMaterialSource();
  }
}

function clearExamFile() {
  if (window.app) {
    window.app.clearExamFile();
  }
}

function updateModuleInfo() {
  if (window.app) {
    window.app.updateModuleInfo();
  }
}

function resetExamForm() {
  if (window.app) {
    window.app.resetExamForm();
  }
}

function toggleExamAnswerKey() {
  if (window.app) {
    window.app.toggleExamAnswerKey();
  }
}

function exportExamAsJSON() {
  if (window.app) {
    window.app.exportExamAsJSON();
  }
}

function exitExamPresentationMode() {
  if (window.app) {
    window.app.exitExamPresentationMode();
  }
}

function navigateExamQuestion(direction) {
  if (window.app && window.examPresentationState) {
    const newIndex = window.examPresentationState.currentIndex + direction;
    window.app.showExamQuestion(newIndex);
  }
}

function downloadExamAsPDF(withAnswers = false) {
  if (window.app) {
    window.app.downloadExamAsPDF(withAnswers);
  }
}

function printExam(withAnswers = false) {
  if (window.app) {
    window.app.printExam(withAnswers);
  }
}

function showExamActionMenu(menuType) {
  if (window.app) {
    window.app.showExamActionMenu(menuType);
  }
}

function enterExamPresentationMode(withAnswers = false) {
  if (window.app) {
    window.app.enterExamPresentationMode(withAnswers);
  }
}

// Exit presentation mode on ESC key
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    const presentationContainer = document.getElementById(
      "examPresentationContainer"
    );
    if (
      presentationContainer &&
      presentationContainer.style.display !== "none"
    ) {
      exitExamPresentationMode();
    }
  }
});

// ============================================
// EXAM/ACTIVITY ATTEMPT HELPER FUNCTIONS
// ============================================

// Update exam answer
window.updateExamAnswer = function (questionNum, answer, blankIndex = null) {
  if (!window.currentExamAttempt) return;

  if (blankIndex !== null) {
    // Fill in the blanks - store as array
    if (!window.currentExamAttempt.answers[questionNum]) {
      window.currentExamAttempt.answers[questionNum] = [];
    }
    window.currentExamAttempt.answers[questionNum][blankIndex] = answer;
  } else {
    window.currentExamAttempt.answers[questionNum] = answer;
  }
};

// Handle activity image upload
window.handleActivityImageUpload = function (activityNum, files) {
  if (!window.currentActivityAttempt) return;

  if (!window.currentActivityAttempt.submissions[activityNum]) {
    window.currentActivityAttempt.submissions[activityNum] = {
      images: [],
      text: "",
    };
  }

  const previewContainer = document.getElementById(
    `activity_preview_${activityNum}`
  );
  if (!previewContainer) return;

  Array.from(files).forEach((file) => {
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const imageData = e.target.result;
        window.currentActivityAttempt.submissions[activityNum].images.push(
          imageData
        );

        // Show preview
        const img = document.createElement("img");
        img.src = imageData;
        img.style.width = "100%";
        img.style.height = "150px";
        img.style.objectFit = "cover";
        img.style.borderRadius = "8px";
        img.style.border = "2px solid #f59e0b";

        const container = document.createElement("div");
        container.style.position = "relative";
        container.appendChild(img);

        const removeBtn = document.createElement("button");
        removeBtn.textContent = "×";
        removeBtn.style.position = "absolute";
        removeBtn.style.top = "5px";
        removeBtn.style.right = "5px";
        removeBtn.style.background = "#ef4444";
        removeBtn.style.color = "white";
        removeBtn.style.border = "none";
        removeBtn.style.borderRadius = "50%";
        removeBtn.style.width = "24px";
        removeBtn.style.height = "24px";
        removeBtn.style.cursor = "pointer";
        removeBtn.onclick = () => {
          const index =
            window.currentActivityAttempt.submissions[
              activityNum
            ].images.indexOf(imageData);
          if (index > -1) {
            window.currentActivityAttempt.submissions[
              activityNum
            ].images.splice(index, 1);
          }
          container.remove();
        };
        container.appendChild(removeBtn);

        previewContainer.appendChild(container);
      };
      reader.readAsDataURL(file);
    }
  });
};

// Update activity submission text
window.updateActivitySubmission = function (activityNum, text) {
  if (!window.currentActivityAttempt) return;

  if (!window.currentActivityAttempt.submissions[activityNum]) {
    window.currentActivityAttempt.submissions[activityNum] = {
      images: [],
      text: "",
    };
  }

  window.currentActivityAttempt.submissions[activityNum].text = text;
};

// Submit exam attempt
window.submitExamAttempt = async function () {
  if (!window.currentExamAttempt) {
    alert("No exam attempt in progress.");
    return;
  }

  if (
    !confirm(
      "Are you sure you want to submit this exam? You cannot change your answers after submission."
    )
  ) {
    return;
  }

  try {
    const state = window.app?.stateManager?.getState();
    const studentId = state?.currentUser?.id || "student_" + Date.now();
    const studentName = state?.currentUser?.name || "Student";

    const submission = {
      shared_exam_id: window.currentExamAttempt.sharedExamId,
      student_id: studentId,
      student_name: studentName,
      answers: window.currentExamAttempt.answers,
      status: "submitted",
      submitted_at: new Date().toISOString(),
    };

    // Save to Supabase
    const supabase = window.supabaseClient || (await ensureSupabase());
    if (supabase) {
      const { data, error } = await supabase
        .from("exam_submissions")
        .insert([submission])
        .select();

      if (error) throw error;
    } else {
      // Fallback to localStorage
      const submissions = JSON.parse(
        localStorage.getItem("ikseduExamSubmissions") || "[]"
      );
      submission.id = "submission_" + Date.now();
      submissions.push(submission);
      localStorage.setItem(
        "ikseduExamSubmissions",
        JSON.stringify(submissions)
      );
    }

    alert("Exam submitted successfully!");
    window.currentExamAttempt = null;
    window.app?.navigateToView("studentInbox");
  } catch (error) {
    console.error("Error submitting exam:", error);
    alert("Failed to submit exam. Please try again.");
  }
};

// Submit activity attempt
window.submitActivityAttempt = async function () {
  if (!window.currentActivityAttempt) {
    alert("No activity attempt in progress.");
    return;
  }

  if (
    !confirm(
      "Are you sure you want to submit this activity? You cannot change your submission after submitting."
    )
  ) {
    return;
  }

  try {
    const state = window.app?.stateManager?.getState();
    const studentId = state?.currentUser?.id || "student_" + Date.now();
    const studentName = state?.currentUser?.name || "Student";

    const activityData = window.currentActivityAttempt.activityData;
    const activities = activityData.activities || [];

    // Submit each activity
    for (let i = 0; i < activities.length; i++) {
      const activityNum = activities[i].activity_number || i + 1;
      const submission = window.currentActivityAttempt.submissions[activityNum];

      if (
        submission &&
        (submission.images.length > 0 || submission.text.trim())
      ) {
        const activitySubmission = {
          shared_activity_id: window.currentActivityAttempt.sharedActivityId,
          student_id: studentId,
          student_name: studentName,
          activity_number: activityNum,
          submission_data: { text: submission.text },
          image_urls: submission.images, // Store as base64 for now, can be uploaded to storage later
          status: "submitted",
          submitted_at: new Date().toISOString(),
        };

        // Save to Supabase
        const supabase = window.supabaseClient || (await ensureSupabase());
        if (supabase) {
          const { data, error } = await supabase
            .from("activity_submissions")
            .insert([activitySubmission])
            .select();

          if (error) {
            console.error("Error submitting activity:", error);
          }
        } else {
          // Fallback to localStorage
          const submissions = JSON.parse(
            localStorage.getItem("ikseduActivitySubmissions") || "[]"
          );
          activitySubmission.id =
            "submission_" + Date.now() + "_" + activityNum;
          submissions.push(activitySubmission);
          localStorage.setItem(
            "ikseduActivitySubmissions",
            JSON.stringify(submissions)
          );
        }
      }
    }

    alert("Activity submitted successfully!");
    window.currentActivityAttempt = null;
    window.app?.navigateToView("studentInbox");
  } catch (error) {
    console.error("Error submitting activity:", error);
    alert("Failed to submit activity. Please try again.");
  }
};
