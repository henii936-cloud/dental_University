import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { attempt_id } = await req.json();
    if (!attempt_id || typeof attempt_id !== "string") {
      return new Response(JSON.stringify({ error: "attempt_id is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the attempt belongs to the user and is submitted
    const { data: attempt, error: attemptError } = await adminClient
      .from("exam_attempts")
      .select("*")
      .eq("id", attempt_id)
      .eq("user_id", user.id)
      .eq("status", "submitted")
      .single();

    if (attemptError || !attempt) {
      return new Response(JSON.stringify({ error: "Attempt not found or not submitted" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch exam info
    const { data: exam } = await adminClient
      .from("exams")
      .select("title")
      .eq("id", attempt.exam_id)
      .single();

    // Fetch questions WITH correct_answer (only because attempt is submitted)
    const { data: questions } = await adminClient
      .from("exam_questions")
      .select("id, question_text, question_type, options, correct_answer, explanation, chapter_id, order_index")
      .eq("exam_id", attempt.exam_id)
      .order("order_index");

    // Fetch chapters
    const { data: chapters } = await adminClient
      .from("chapters")
      .select("id, name")
      .eq("exam_id", attempt.exam_id);

    return new Response(
      JSON.stringify({
        attempt: {
          id: attempt.id,
          exam_id: attempt.exam_id,
          score: attempt.score,
          correct_answers: attempt.correct_answers,
          total_questions: attempt.total_questions,
          time_spent_seconds: attempt.time_spent_seconds,
          submitted_at: attempt.submitted_at,
          answers: attempt.answers,
        },
        exam_title: exam?.title || "Exam",
        questions: (questions || []).map((q: any) => ({
          ...q,
          options: Array.isArray(q.options) ? q.options : [],
        })),
        chapters: chapters || [],
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
