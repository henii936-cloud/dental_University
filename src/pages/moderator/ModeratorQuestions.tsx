import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, UserCog, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { QuestionManager } from "@/components/admin/QuestionManager";

export default function ModeratorQuestions() {
  const { examId } = useParams<{ examId: string }>();
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [examTitle, setExamTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    if (!user || !examId) return;
    checkAccess();
  }, [user, examId]);

  async function checkAccess() {
    // Verify moderator role
    const { data: isMod } = await supabase.rpc("has_role", { _user_id: user!.id, _role: "moderator" });
    if (!isMod) {
      navigate("/moderator/login");
      return;
    }

    // Get exam details
    const { data: exam } = await supabase.from("exams").select("*").eq("id", examId!).single();
    if (!exam) {
      navigate("/moderator");
      return;
    }
    setExamTitle(exam.title);

    // Check if moderator has access to this exam's department or course
    const { data: assigns } = await supabase
      .from("moderator_assignments" as any)
      .select("department_id, course_id")
      .eq("moderator_user_id", user!.id);

    const a = (assigns as any[]) || [];
    const hasDeptAccess = exam.department_id && a.some((x: any) => x.department_id === exam.department_id);
    const hasCourseAccess = exam.course && a.some((x: any) => x.course_id === exam.course);

    if (!hasDeptAccess && !hasCourseAccess) {
      navigate("/moderator");
      return;
    }

    setAuthorized(true);
    setLoading(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!authorized) return null;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center">
            <UserCog className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-display font-bold text-lg">Moderator Dashboard</h1>
            <p className="text-sm text-muted-foreground">{profile?.full_name}</p>
          </div>
        </div>
        <Button variant="ghost" onClick={() => { signOut(); navigate("/moderator/login"); }}>
          <LogOut className="w-4 h-4 mr-2" /> Sign Out
        </Button>
      </header>

      <main className="max-w-6xl mx-auto p-6">
        <Button variant="ghost" className="mb-4" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h2 className="text-2xl font-bold mb-6">{examTitle} — Questions</h2>
          <QuestionManager examId={examId!} />
        </motion.div>
      </main>
    </div>
  );
}
