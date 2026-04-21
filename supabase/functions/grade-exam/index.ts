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

    const body = await req.json();
    const { exam_id, answers, time_spent_seconds } = body;

    if (!exam_id || typeof exam_id !== "string") {
      return new Response(JSON.stringify({ error: "exam_id is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!answers || typeof answers !== "object") {
      return new Response(JSON.stringify({ error: "answers object is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Fetch correct answers server-side
    const { data: questions, error: qError } = await adminClient
      .from("exam_questions")
      .select("id, correct_answer")
      .eq("exam_id", exam_id);

    if (qError || !questions || questions.length === 0) {
      return new Response(JSON.stringify({ error: "Exam questions not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Grade
    let correctCount = 0;
    const sanitizedAnswers: Record<string, string> = {};
    for (const q of questions) {
      const userAnswer = typeof answers[q.id] === "string" ? answers[q.id] : "";
      sanitizedAnswers[q.id] = userAnswer;
      if (userAnswer === q.correct_answer) correctCount++;
    }

    const totalQuestions = questions.length;
    const score = Math.round((correctCount / totalQuestions) * 100);

    // Upsert attempt
    const { data: attempt, error: attemptError } = await adminClient
      .from("exam_attempts")
      .upsert(
        {
          user_id: user.id,
          exam_id,
          answers: sanitizedAnswers,
          correct_answers: correctCount,
          total_questions: totalQuestions,
          score,
          status: "submitted",
          submitted_at: new Date().toISOString(),
          time_spent_seconds: typeof time_spent_seconds === "number" ? time_spent_seconds : null,
        },
        { onConflict: "user_id,exam_id,status" }
      )
      .select("id")
      .single();

    if (attemptError || !attempt) {
      return new Response(JSON.stringify({ error: "Failed to save attempt" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ attempt_id: attempt.id, score, correct_answers: correctCount, total_questions: totalQuestions }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
