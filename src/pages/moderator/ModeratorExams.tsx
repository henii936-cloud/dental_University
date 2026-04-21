import { useEffect, useState } from "react";
import { useParams, useNavigate, Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, BookOpen, FileQuestion, UserCog, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

export default function ModeratorExams() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const type = location.pathname.includes("/department/") ? "department" : "course";
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [exams, setExams] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !id) return;
    fetchExams();
  }, [user, id, type]);

  async function fetchExams() {
    setLoading(true);

    if (type === "department") {
      const { data: dept } = await supabase.from("departments").select("name").eq("id", id!).single();
      setTitle(dept?.name || "Department");

      const { data } = await supabase.from("exams").select("*").eq("department_id", id!).eq("is_active", true).order("created_at", { ascending: false });
      setExams(data || []);
    } else {
      const { data: course } = await supabase.from("courses").select("name").eq("id", id!).single();
      setTitle(course?.name || "Course");

      const { data } = await supabase.from("exams").select("*").eq("course", id!).eq("is_active", true).order("created_at", { ascending: false });
      setExams(data || []);
    }
    setLoading(false);
  }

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

      <main className="max-w-5xl mx-auto p-6">
        <Button variant="ghost" className="mb-4" onClick={() => navigate("/moderator")}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
        </Button>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h2 className="text-2xl font-bold mb-6">{title} — Exams</h2>

          {loading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : exams.length === 0 ? (
            <div className="bg-card rounded-2xl border border-border p-12 text-center">
              <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-semibold text-lg mb-2">No Exams Found</h3>
              <p className="text-muted-foreground">No exams in this section yet.</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {exams.map((exam) => (
                <Link
                  key={exam.id}
                  to={`/moderator/exam/${exam.id}/questions`}
                  className="bg-card rounded-xl border border-border p-5 hover:border-primary/50 transition-colors"
                >
                  <h4 className="font-semibold mb-2">{exam.title}</h4>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary">{exam.total_questions} questions</Badge>
                    <Badge variant="outline">{exam.difficulty}</Badge>
                    <Badge variant="outline">Year {exam.academic_year}</Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </motion.div>
      </main>
    </div>
  );
}
