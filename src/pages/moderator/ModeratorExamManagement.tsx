import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, Search, Edit, Trash2, BookOpen, Clock, Users, ArrowLeft, UserCog, LogOut, FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { ExamFormModal } from "@/components/admin/ExamFormModal";
import { QuestionManager } from "@/components/admin/QuestionManager";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Exam {
  id: string;
  title: string;
  description: string | null;
  stream: string;
  department: string | null;
  department_id: string | null;
  academic_year: number;
  duration_minutes: number;
  total_questions: number;
  difficulty: string;
  is_free: boolean;
  price: number | null;
  is_active: boolean;
  course: string | null;
  chapter: string | null;
  education_type: 'university' | 'high_school';
  created_at: string;
  departments?: { name: string } | null;
}

export default function ModeratorExamManagement() {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [deleteExamId, setDeleteExamId] = useState<string | null>(null);
  const [managingQuestionsExamId, setManagingQuestionsExamId] = useState<string | null>(null);

  const [searchParams] = useSearchParams();
  const filterDept = searchParams.get("department");
  const filterCourse = searchParams.get("course");

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/moderator/login");
      return;
    }
    if (user) checkAccessAndFetch();
  }, [user, authLoading, filterDept, filterCourse]);

  async function checkAccessAndFetch() {
    const { data: isMod } = await supabase.rpc("has_role", {
      _user_id: user!.id,
      _role: "moderator",
    });
    if (!isMod) {
      toast.error("You are not a moderator");
      navigate("/moderator/login");
      return;
    }
    setAuthorized(true);
    await fetchExams();
  }

  async function fetchExams() {
    setLoading(true);
    
    // First, fetch the moderator's assignments
    const { data: assignmentsData } = await supabase
      .from("moderator_assignments" as any)
      .select("department_id, course_id")
      .eq("moderator_user_id", user!.id);

    const assignments = (assignmentsData as any[]) || [];
    const assignedDeptIds = assignments.filter((a) => a.department_id).map((a) => a.department_id);
    const assignedCourseIds = assignments.filter((a) => a.course_id).map((a) => a.course_id);

    let query = supabase
      .from("exams")
      .select(`*, departments:department_id (name)`)
      .order("created_at", { ascending: false });

    // Apply URL filters if provided, otherwise filter by ALL assignments
    if (filterDept) {
      query = query.eq("department_id", filterDept);
    } else if (filterCourse) {
      query = query.eq("course", filterCourse);
    } else if (assignedDeptIds.length > 0 || assignedCourseIds.length > 0) {
      // Build an OR condition for RLS fallback (Moderator only sees what they are assigned)
      let orConditions = [];
      if (assignedDeptIds.length > 0) orConditions.push(`department_id.in.(${assignedDeptIds.join(',')})`);
      if (assignedCourseIds.length > 0) orConditions.push(`course.in.(${assignedCourseIds.join(',')})`);
      
      query = query.or(orConditions.join(','));
    } else {
      // Not assigned to anything, return empty
      setExams([]);
      setLoading(false);
      return;
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching exams:", error);
      toast.error("Failed to load exams");
    } else {
      setExams((data as Exam[]) || []);
    }
    setLoading(false);
  }

  const handleDeleteExam = async () => {
    if (!deleteExamId) return;
    const { error } = await supabase.from("exams").delete().eq("id", deleteExamId);
    if (error) {
      console.error("Error deleting exam:", error);
      toast.error("Failed to delete exam");
    } else {
      toast.success("Exam deleted successfully");
      fetchExams();
    }
    setDeleteExamId(null);
  };

  const handleToggleActive = async (exam: Exam) => {
    const { error } = await supabase
      .from("exams")
      .update({ is_active: !exam.is_active })
      .eq("id", exam.id);
    if (error) {
      toast.error("Failed to update exam");
    } else {
      toast.success(`Exam ${exam.is_active ? "deactivated" : "activated"}`);
      fetchExams();
    }
  };

  const filteredExams = exams.filter((exam) =>
    exam.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    exam.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStreamLabel = (stream: string) => {
    switch (stream) {
      case "natural_science": return "Natural";
      case "social_science": return "Social";
      default: return stream;
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "easy": return "bg-success/20 text-success";
      case "medium": return "bg-warning/20 text-warning";
      case "hard": return "bg-destructive/20 text-destructive";
      default: return "bg-muted text-muted-foreground";
    }
  };

  if (authLoading || (loading && !authorized)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!authorized) return null;

  // Question management sub-view
  if (managingQuestionsExamId) {
    const exam = exams.find((e) => e.id === managingQuestionsExamId);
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
          <Button variant="ghost" className="mb-4" onClick={() => setManagingQuestionsExamId(null)}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Exams
          </Button>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <h2 className="text-2xl font-bold mb-6">{exam?.title || "Exam"} — Questions</h2>
            <QuestionManager examId={managingQuestionsExamId} />
          </motion.div>
        </main>
      </div>
    );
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

      <main className="max-w-6xl mx-auto p-6">
        <Button variant="ghost" className="mb-4" onClick={() => navigate("/moderator")}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
        </Button>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="Search exams..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button onClick={() => { setEditingExam(null); setIsFormOpen(true); }}>
              <Plus className="w-4 h-4 mr-2" /> Add Exam
            </Button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filteredExams.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-2xl border border-border">
              <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No exams found</h3>
              <p className="text-muted-foreground">Create your first exam to get started.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredExams.map((exam, index) => (
                <motion.div
                  key={exam.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="bg-card rounded-2xl border border-border p-5"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-lg truncate">{exam.title}</h3>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                          exam.is_active ? "bg-success/20 text-success" : "bg-muted text-muted-foreground"
                        }`}>
                          {exam.is_active ? "Active" : "Inactive"}
                        </span>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${getDifficultyColor(exam.difficulty)}`}>
                          {exam.difficulty}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" onClick={() => { setEditingExam(exam); setIsFormOpen(true); }}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => setDeleteExamId(exam.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                    {exam.description || "No description"}
                  </p>

                  {exam.course && (
                    <p className="text-sm text-muted-foreground mb-2">
                      <span className="font-medium">Course:</span> {exam.course}
                    </p>
                  )}

                  {exam.departments?.name && (
                    <p className="text-sm text-muted-foreground mb-2">
                      <span className="font-medium">Department:</span> {exam.departments.name}
                    </p>
                  )}

                  <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" /> {exam.duration_minutes}min
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-4 h-4" /> {exam.total_questions} Q
                    </span>
                    <span className="px-2 py-0.5 bg-muted rounded text-xs">
                      {exam.education_type === 'high_school' ? `Grade ${exam.academic_year}` : (exam.academic_year === 0 ? "Freshman" : `Year ${exam.academic_year}`)}
                    </span>
                    <span className="px-2 py-0.5 bg-primary/10 text-primary rounded text-[10px] font-bold uppercase">
                      {exam.education_type === 'high_school' ? 'High School' : 'Univ'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mb-3">
                    <span className="px-2 py-1 bg-muted rounded-lg text-sm">{getStreamLabel(exam.stream)}</span>
                    <span className={`font-semibold ${exam.is_free ? "text-success" : "text-foreground"}`}>
                      {exam.is_free ? "FREE" : `${exam.price} ETB`}
                    </span>
                  </div>

                  <div className="flex gap-2 pt-3 border-t border-border">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => handleToggleActive(exam)}>
                      {exam.is_active ? "Deactivate" : "Activate"}
                    </Button>
                    <Button variant="secondary" size="sm" className="flex-1" onClick={() => setManagingQuestionsExamId(exam.id)}>
                      <FileQuestion className="w-4 h-4 mr-1" /> Questions
                    </Button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </main>

      <ExamFormModal
        open={isFormOpen}
        onClose={() => { setIsFormOpen(false); setEditingExam(null); }}
        exam={editingExam}
        onSuccess={fetchExams}
      />

      <AlertDialog open={!!deleteExamId} onOpenChange={() => setDeleteExamId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Exam</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this exam? This will also delete all associated questions and attempts. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteExam} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
