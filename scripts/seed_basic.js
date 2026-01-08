// scripts/seed-basic.js
import { supabase } from "../data/supabase-client.js";

async function seed() {
  // 1) Admin user
  const { data: admin, error: adminErr } = await supabase
    .from("users")
    .insert({
      name: "Super Admin",
      email: "admin@example.com",
      role: "admin",
    })
    .select()
    .single();
  if (adminErr) return console.error("adminErr", adminErr);

  // 2) Teacher user + profile
  const { data: teacherUser, error: tUserErr } = await supabase
    .from("users")
    .insert({
      name: "Ravi Sir",
      email: "ravi@example.com",
      role: "teacher",
    })
    .select()
    .single();
  if (tUserErr) return console.error("tUserErr", tUserErr);

  const { data: teacher, error: tErr } = await supabase
    .from("teachers")
    .insert({ user_id: teacherUser.id, bio: "Math & Values teacher" })
    .select()
    .single();
  if (tErr) return console.error("tErr", tErr);

  // 3) Student user + profile
  const { data: studentUser, error: sUserErr } = await supabase
    .from("users")
    .insert({
      name: "Student One",
      email: "s1@example.com",
      role: "student",
    })
    .select()
    .single();
  if (sUserErr) return console.error("sUserErr", sUserErr);

  const { data: student, error: sErr } = await supabase
    .from("students")
    .insert({ user_id: studentUser.id, roll_no: "7A-01" })
    .select()
    .single();
  if (sErr) return console.error("sErr", sErr);

  // 4) Teacher creates a class (Class 7)
  const { data: klass, error: cErr } = await supabase
    .from("classes")
    .insert({
      grade: 7,
      section: "A",
      title: "Class 7A",
      teacher_id: teacher.id,
    })
    .select()
    .single();
  if (cErr) return console.error("cErr", cErr);

  // 5) Enroll student in that class
  const { error: enrErr } = await supabase.from("enrollments").insert({
    student_id: student.id,
    class_id: klass.id,
  });
  if (enrErr) return console.error("enrErr", enrErr);

  console.log("Seed done:", {
    admin,
    teacherUser,
    teacher,
    studentUser,
    student,
    klass,
  });
}

seed().catch(console.error);
