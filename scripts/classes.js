import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { supabase } from "/Users/ansh/Desktop/winter/IKSEdu/iksedu/data/supabase-client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function importOneClass(fileName) {
  const filePath = path.join(__dirname, "..", "data", fileName);
  const raw = fs.readFileSync(filePath, "utf-8");
  const json = JSON.parse(raw);

  const grade = parseInt(json.class, 10);
  const description = json.description;
  const modules = json.modules.COURSE001;

  // 1) Upsert a course row for this grade (composite unique on code, grade)
  const { data: courseRows, error: courseErr } = await supabase
    .from("courses")
    .upsert(
      {
        code: "COURSE001",
        grade,
        title: `Course for Class ${grade}`,
        description,
      },
      { onConflict: "code,grade" }
    )
    .select()
    .limit(1);

  if (courseErr || !courseRows || courseRows.length === 0) {
    console.error("Course error", courseErr);
    return;
  }

  const courseId = courseRows[0].id;

  // 2) For each module in JSON, insert into modules, materials, quizzes, assignments
  for (const m of modules) {
    const { data: modRows, error: modErr } = await supabase
      .from("modules")
      .insert({
        course_id: courseId,
        code: m.id,
        title: m.title,
        order_index: m.order,
        sub_module: m.subModule ?? null,
        video_url: m.videoUrl ?? null,
      })
      .select()
      .limit(1);

    if (modErr || !modRows || modRows.length === 0) {
      console.error("Module error", m.id, modErr);
      continue;
    }

    const moduleId = modRows[0].id;

    // materials
    if (m.materials?.length) {
      const materialRows = m.materials.map((mat) => ({
        module_id: moduleId,
        type: mat.type,
        title: mat.title ?? null,
        content: mat.content ?? null,
        url: mat.url ?? null,
      }));
      const { error: matErr } = await supabase
        .from("materials")
        .insert(materialRows);
      if (matErr) console.error("Material error", m.id, matErr);
    }

    // quizzes + questions
    for (const qz of m.quizzes ?? []) {
      const { data: quizRows, error: quizErr } = await supabase
        .from("quizzes")
        .upsert(
          {
            module_id: moduleId,
            code: qz.id,
          },
          { onConflict: "module_id,code" }
        )
        .select()
        .limit(1);

      if (quizErr || !quizRows || quizRows.length === 0) {
        console.error("Quiz error", qz.id, quizErr);
        continue;
      }

      const quizId = quizRows[0].id;

      const questionRows = qz.questions.map((qq) => ({
        quiz_id: quizId,
        code: qq.id,
        question: qq.question,
        options: qq.options, // jsonb column
        correct_index: qq.correct,
      }));

      const { error: qErr } = await supabase
        .from("quiz_questions")
        .upsert(questionRows, { onConflict: "quiz_id,code" });
      if (qErr) console.error("Question error", qz.id, qErr);
    }

    // assignment
    if (m.assignment) {
      const a = m.assignment;
      const { error: assignErr } = await supabase.from("assignments").insert({
        module_id: moduleId,
        code: a.id,
        title: a.title,
        description: a.description,
        due_date: a.dueDate,
      });
      if (assignErr) console.error("Assignment error", m.id, assignErr);
    }
  }
}

(async () => {
  const files = [
    "class3.json",
    "class4.json",
    "class5.json",
    "class6.json",
    "class7.json",
    "class8.json",
    "class9.json",
    "class10.json",
  ];

  for (const f of files) {
    console.log("Importing", f);
    await importOneClass(f);
  }

  console.log("Done");
})();
