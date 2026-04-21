import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};
 
 interface ExtractedQuestion {
   question_number: number;
   question_text: string;
   question_type: "multiple_choice" | "true_false";
   options: string[];
   correct_answer: string;
   explanation?: string;
 }
 
 Deno.serve(async (req) => {
   if (req.method === 'OPTIONS') {
     return new Response(null, { headers: corsHeaders });
   }
 
   try {
     const authHeader = req.headers.get("Authorization");
     if (!authHeader) {
       return new Response(JSON.stringify({ success: false, error: "Missing authorization" }), {
         status: 401,
         headers: { ...corsHeaders, "Content-Type": "application/json" },
       });
     }

     const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
     const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
     
     const userClient = createClient(supabaseUrl, supabaseAnonKey, {
       global: { headers: { Authorization: authHeader } },
     });
     
     const { data: { user }, error: userError } = await userClient.auth.getUser();
     if (userError || !user) {
       return new Response(JSON.stringify({ success: false, error: "Unauthorized" }), {
         status: 401,
         headers: { ...corsHeaders, "Content-Type": "application/json" },
       });
     }

     const { data: roles } = await userClient
       .from('user_roles')
       .select('role')
       .eq('user_id', user.id);
     
     const hasAccess = roles?.some(r => r.role === 'admin' || r.role === 'moderator');
     if (!hasAccess) {
       return new Response(JSON.stringify({ success: false, error: "Admin or moderator access required" }), {
         status: 403,
         headers: { ...corsHeaders, "Content-Type": "application/json" },
       });
     }

     const { pdfContent } = await req.json();
 
     if (!pdfContent) {
       return new Response(
         JSON.stringify({ success: false, error: 'PDF content is required' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const apiKey = Deno.env.get('AI_API_KEY');
     if (!apiKey) {
       console.error('AI_API_KEY not configured');
       return new Response(
         JSON.stringify({ success: false, error: 'AI service not configured' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     console.log('Parsing PDF content for questions...');
 
     const prompt = `You are an expert at extracting exam questions from PDF documents. Analyze the following text extracted from an exam PDF and extract all questions with their answers and explanations.
 
 For each question, identify:
 1. The question number
 2. The full question text
 3. Whether it's multiple choice or true/false
 4. All answer options (A, B, C, D, etc. or True/False)
 5. The correct answer (the actual text of the correct option, not just the letter)
 6. Any explanation provided for the answer
 
 Return a JSON array of questions in this exact format:
 [
   {
     "question_number": 1,
     "question_text": "What is the capital of France?",
     "question_type": "multiple_choice",
     "options": ["London", "Paris", "Berlin", "Madrid"],
     "correct_answer": "Paris",
     "explanation": "Paris is the capital and largest city of France."
   }
 ]
 
 Important rules:
 - For correct_answer, use the FULL TEXT of the correct option, not just the letter (A, B, C, D)
 - If an answer key is provided separately, match answers to their questions
 - If explanations are in a separate section, match them to their questions
 - For true/false questions, options should be ["True", "False"]
 - Clean up any formatting issues from PDF extraction
 - If question type is ambiguous, default to "multiple_choice"
 
 PDF Content:
 ${pdfContent}
 
 Return ONLY the JSON array, no other text.`;
 
     const aiEndpoint = Deno.env.get('AI_ENDPOINT') || 'https://api.openai.com/v1/chat/completions';
     const response = await fetch(aiEndpoint, {
       method: 'POST',
       headers: {
         'Authorization': `Bearer ${apiKey}`,
         'Content-Type': 'application/json',
       },
       body: JSON.stringify({
        model: Deno.env.get('AI_MODEL') || 'gpt-4o',
        messages: [
           { role: 'user', content: prompt }
         ],
         temperature: 0.1,
       }),
     });
 
     if (!response.ok) {
       const errorText = await response.text();
       console.error('AI service error:', errorText);
       return new Response(
         JSON.stringify({ success: false, error: 'Failed to analyze PDF content' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const data = await response.json();
     const content = data.choices?.[0]?.message?.content || '';
 
     console.log('AI Response received, parsing JSON...');
 
     // Extract JSON from response (handle markdown code blocks)
     let jsonStr = content;
     const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
     if (jsonMatch) {
       jsonStr = jsonMatch[1].trim();
     }
 
     let questions: ExtractedQuestion[];
     try {
       questions = JSON.parse(jsonStr);
     } catch (parseError) {
       console.error('Failed to parse AI response as JSON:', jsonStr);
       return new Response(
         JSON.stringify({ 
           success: false, 
           error: 'Failed to parse extracted questions. The PDF format may not be supported.' 
         }),
         { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     if (!Array.isArray(questions) || questions.length === 0) {
       return new Response(
         JSON.stringify({ 
           success: false, 
           error: 'No questions found in the PDF content' 
         }),
         { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     console.log(`Successfully extracted ${questions.length} questions`);
 
     return new Response(
       JSON.stringify({ success: true, questions }),
       { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   } catch (error) {
     console.error('Error parsing PDF:', error);
     return new Response(
       JSON.stringify({ 
         success: false, 
         error: error instanceof Error ? error.message : 'Failed to parse PDF' 
       }),
       { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   }
 });