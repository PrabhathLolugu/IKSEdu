// supabase-client.js
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://scmqdsnkflubtsuzlbfr.supabase.co";
const supabaseKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNjbXFkc25rZmx1YnRzdXpsYmZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU4MTM3MDgsImV4cCI6MjA4MTM4OTcwOH0.G8W6wZas1mmXFAMgcfBm8jvxWz6fHV89ZvkkQfvmSyk";

// SINGLE client + named export
export const supabase = createClient(supabaseUrl, supabaseKey);
