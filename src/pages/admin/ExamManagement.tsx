import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Search, Edit, Trash2, BookOpen,
  ChevronRight, Home, ArrowLeft, GraduationCap,
  Layers, ShieldCheck, CalendarDays, BookMarked,
  Clock, Users, Star
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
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
import { CreationWorkflow } from "@/components/admin/CreationWorkflow";
import { Badge } from "@/components/ui/badge";
import { getDeptStyle } from "@/lib/departmentIcons";

interface Exam {
  id: string;
  title: string;
  description: string | null;
  stream: string;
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
  education_type: "university" | "high_school";
  created_at: string;
  departments?: { name: string } | null;
}

interface Department {
  id: string;
  name: string;
  stream: string;
}

interface Course {
  id: string;
  name: string;
  department_id: string | null;
  education_type: "university" | "high_school";
  stream: string | null;
}

interface NavPath {
  educationType: "high_school" | "university" | null;
  stream: string | null;
  departmentId: string | null;
  academicYear: number | null;
  courseName: string | null;
}

export default function ExamManagement() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Navigation State — mirrors CourseManagement exactly, plus courseName
  const [navPath, setNavPath] = useState<NavPath>({
    educationType: null,
    stream: null,
    departmentId: null,
    academicYear: null,
    courseName: null,
  });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [deleteExamId, setDeleteExamId] = useState<string | null>(null);
  const [managingQuestionsExamId, setManagingQuestionsExamId] = useState<string | null>(null);
  const [isWorkflowOpen, setIsWorkflowOpen] = useState(false);

  useEffect(() => {
    fetchExams();
    fetchDepartments();
    fetchCourses();
  }, []);

  const fetchDepartments = async () => {
    const { data } = await supabase
      .from("departments")
      .select("id, name, stream")
      .eq("is_active", true)
      .order("name");
    setDepartments((data as Department[]) || []);
  };

  const fetchCourses = async () => {
    const { data } = await supabase
      .from("courses")
      .select("id, name, department_id, education_type, stream, academic_year")
      .eq("is_active", true)
      .order("name");
    setCourses((data as Course[]) || []);
  };

  const fetchExams = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("exams")
      .select("*, departments:department_id (name)")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("Failed to load exams");
    } else {
      setExams((data as Exam[]) || []);
    }
    setLoading(false);
  };

  const handleDeleteExam = async () => {
    if (!deleteExamId) return;
    const { error } = await supabase.from("exams").delete().eq("id", deleteExamId);
    if (error) {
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

  // ---- Folder Navigation Logic (mirrors CourseManagement) ----
  const getSubItems = () => {
    // Level 0: Choose Education Type
    if (!navPath.educationType) {
      return [
        { id: "high_school", label: "High School", type: "education_type", icon: BookOpen, color: "text-blue-500 bg-blue-500/10" },
        { id: "university", label: "University", type: "education_type", icon: GraduationCap, color: "text-amber-500 bg-amber-500/10" },
      ];
    }

    // HIGH SCHOOL path
    if (navPath.educationType === "high_school") {
      // Level 1: Grades — show 9 & 10 first, then streams (which lead to 11 & 12)
      if (!navPath.stream && navPath.academicYear === null) {
        return [
          { id: "9", label: "Grade 9", type: "academic_year", icon: CalendarDays, color: "text-rose-500 bg-rose-500/10" },
          { id: "10", label: "Grade 10", type: "academic_year", icon: CalendarDays, color: "text-rose-500 bg-rose-500/10" },
          { id: "natural_science", label: "Natural Science (11-12)", type: "stream", icon: Layers, color: "text-green-500 bg-green-500/10" },
          { id: "social_science", label: "Social Science (11-12)", type: "stream", icon: Layers, color: "text-purple-500 bg-purple-500/10" },
        ];
      }
      // Stream selected → pick grade 11 or 12
      if (navPath.stream && navPath.academicYear === null) {
        return [
          { id: "11", label: "Grade 11", type: "academic_year", icon: CalendarDays, color: "text-rose-500 bg-rose-500/10" },
          { id: "12", label: "Grade 12", type: "academic_year", icon: CalendarDays, color: "text-rose-500 bg-rose-500/10" },
        ];
      }
      // Grade selected → pick exam-subject/exam-course
      if (navPath.academicYear !== null && !navPath.courseName) {
        const filtered = courses.filter(
          (c) =>
            c.education_type === "high_school" &&
            (!navPath.stream || c.stream === navPath.stream || c.stream === "both")
        );
        return filtered.map((c) => {
          const style = getDeptStyle(c.name);
          return {
            id: c.name,
            label: c.name,
            type: "course",
            icon: style.icon,
            color: style.color,
          };
        });
      }
    }

    // UNIVERSITY path
    if (navPath.educationType === "university") {
      // Level 1: Departments
      if (!navPath.departmentId) {
        return departments.map((d) => {
          const style = getDeptStyle(d.name);
          return {
            id: d.id,
            label: d.name,
            type: "department",
            icon: style.icon,
            color: style.color,
          };
        });
      }
      // Level 2: Academic Years
      if (navPath.academicYear === null) {
        return [
          { id: "0", label: "Freshman / Year 0", type: "academic_year", icon: CalendarDays, color: "text-emerald-500 bg-emerald-500/10" },
          { id: "1", label: "Year 1", type: "academic_year", icon: CalendarDays, color: "text-emerald-500 bg-emerald-500/10" },
          { id: "2", label: "Year 2", type: "academic_year", icon: CalendarDays, color: "text-emerald-500 bg-emerald-500/10" },
          { id: "3", label: "Year 3", type: "academic_year", icon: CalendarDays, color: "text-emerald-500 bg-emerald-500/10" },
          { id: "4", label: "Year 4", type: "academic_year", icon: CalendarDays, color: "text-emerald-500 bg-emerald-500/10" },
          { id: "5", label: "Year 5 / Exit", type: "academic_year", icon: CalendarDays, color: "text-emerald-500 bg-emerald-500/10" },
        ];
      }
      // Level 3: Exam-Courses for this department
      if (!navPath.courseName) {
        const filtered = courses.filter(
          (c) => c.education_type === "university" && 
                 c.department_id === navPath.departmentId &&
                 c.academic_year === navPath.academicYear
        );
        return filtered.map((c) => {
          const style = getDeptStyle(c.name);
          return {
            id: c.name,
            label: c.name,
            type: "course",
            icon: style.icon,
            color: style.color,
          };
        });
      }
    }

    return [];
  };

  const handleNavigate = (id: string, type: string) => {
    setNavPath((prev) => ({
      ...prev,
      [type === "education_type"
        ? "educationType"
        : type === "stream"
        ? "stream"
        : type === "department"
        ? "departmentId"
        : type === "academic_year"
        ? "academicYear"
        : "courseName"]:
        type === "academic_year" ? parseInt(id) : id,
    }));
  };

  const goBack = () => {
    if (navPath.courseName) return setNavPath((p) => ({ ...p, courseName: null }));
    if (navPath.academicYear !== null) return setNavPath((p) => ({ ...p, academicYear: null }));
    if (navPath.departmentId) return setNavPath((p) => ({ ...p, departmentId: null }));
    if (navPath.stream) return setNavPath((p) => ({ ...p, stream: null }));
    if (navPath.educationType) return setNavPath((p) => ({ ...p, educationType: null }));
  };

  // Filtered exams — only shown when courseName is selected
  const filteredExams = useMemo(() => {
    return exams.filter((exam) => {
      const matchesSearch =
        exam.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (exam.description?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
      const matchesEduType = !navPath.educationType || exam.education_type === navPath.educationType;
      const matchesStream = !navPath.stream || exam.stream === navPath.stream;
      const matchesDept = !navPath.departmentId || exam.department_id === navPath.departmentId;
      const matchesYear = navPath.academicYear === null || exam.academic_year === navPath.academicYear;
      const matchesCourse = !navPath.courseName || exam.course === navPath.courseName;
      return matchesSearch && matchesEduType && matchesStream && matchesDept && matchesYear && matchesCourse;
    });
  }, [exams, searchTerm, navPath]);

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "easy": return "bg-success/20 text-success";
      case "medium": return "bg-warning/20 text-warning";
      case "hard": return "bg-destructive/20 text-destructive";
      default: return "bg-muted text-muted-foreground";
    }
  };

  // Count helper for folder cards
  const countExamsForItem = (item: { id: string; type: string }) => {
    return exams.filter((e) => {
      if (item.type === "education_type") return e.education_type === item.id;
      if (item.type === "stream") return e.education_type === navPath.educationType && e.stream === item.id;
      if (item.type === "department") return e.education_type === "university" && e.department_id === item.id;
      if (item.type === "academic_year") {
        const yr = parseInt(item.id);
        const matchEdu = e.education_type === navPath.educationType;
        const matchStream = !navPath.stream || e.stream === navPath.stream;
        const matchDept = !navPath.departmentId || e.department_id === navPath.departmentId;
        return matchEdu && matchStream && matchDept && e.academic_year === yr;
      }
      if (item.type === "course") {
        const matchEdu = e.education_type === navPath.educationType;
        const matchStream = !navPath.stream || e.stream === navPath.stream;
        const matchDept = !navPath.departmentId || e.department_id === navPath.departmentId;
        const matchYear = navPath.academicYear === null || e.academic_year === navPath.academicYear;
        return matchEdu && matchStream && matchDept && matchYear && e.course === item.id;
      }
      return false;
    }).length;
  };

  // Managing questions view
  if (managingQuestionsExamId) {
    const exam = exams.find((e) => e.id === managingQuestionsExamId);
    return (
      <AdminLayout title={`Questions: ${exam?.title || "Exam"}`}>
        <div className="mb-4">
          <Button variant="outline" onClick={() => setManagingQuestionsExamId(null)}>
            ← Back to Exams
          </Button>
        </div>
        <QuestionManager examId={managingQuestionsExamId} />
      </AdminLayout>
    );
  }

  const items = getSubItems();
  const showList = navPath.courseName !== null;

  return (
    <AdminLayout title="Exam Management">
      {/* Breadcrumbs & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setNavPath({ educationType: null, stream: null, departmentId: null, academicYear: null, courseName: null })}
            className="flex-shrink-0"
          >
            <Home className="w-4 h-4 mr-2" />
            Exams
          </Button>

          {navPath.educationType && (
            <>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setNavPath((p) => ({ ...p, stream: null, departmentId: null, academicYear: null, courseName: null }))}
                className="capitalize flex-shrink-0"
              >
                {navPath.educationType.replace("_", " ")}
              </Button>
            </>
          )}

          {(navPath.stream || navPath.departmentId) && (
            <>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setNavPath((p) => ({ ...p, academicYear: null, courseName: null }))}
                className="flex-shrink-0"
              >
                {navPath.stream
                  ? navPath.stream.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ")
                  : departments.find((d) => d.id === navPath.departmentId)?.name}
              </Button>
            </>
          )}

          {navPath.academicYear !== null && (
            <>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setNavPath((p) => ({ ...p, courseName: null }))}
                className="flex-shrink-0"
              >
                {navPath.educationType === "high_school"
                  ? `Grade ${navPath.academicYear}`
                  : navPath.academicYear === 0
                  ? "Freshman"
                  : `Year ${navPath.academicYear}`}
              </Button>
            </>
          )}

          {navPath.courseName && (
            <>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Badge variant="secondary" className="px-3 py-1 text-sm font-medium flex-shrink-0">
                {navPath.courseName}
              </Badge>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => setIsWorkflowOpen(true)}
            className="border-primary text-primary hover:bg-primary/5"
          >
            <Plus className="w-4 h-4 mr-2" />
            Quick Flow
          </Button>
          <Button onClick={() => { setEditingExam(null); setIsFormOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" />
            Add Exam
          </Button>
        </div>
      </div>

      {/* Folder Cards */}
      <AnimatePresence mode="wait">
        {items.length > 0 ? (
          <motion.div
            key={JSON.stringify(navPath)}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-8"
          >
            {items.map((item) => {
              const count = countExamsForItem(item);
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id, item.type)}
                  className="group flex flex-col items-center p-8 bg-card rounded-2xl border border-border hover:border-primary/50 hover:shadow-lg transition-all text-center relative overflow-hidden"
                >
                  <div className={`w-16 h-16 rounded-2xl ${item.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                    <item.icon className="w-8 h-8" />
                  </div>
                  <h3 className="font-bold text-lg mb-1">{item.label}</h3>
                  <p className="text-sm text-muted-foreground">{count} Exam{count !== 1 ? "s" : ""}</p>
                  <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                </button>
              );
            })}
          </motion.div>
        ) : !showList && !loading && (
          <div className="text-center py-20 bg-card rounded-2xl border border-dashed border-border mb-8">
            <Folder className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No folders available</h3>
            <p className="text-muted-foreground max-w-xs mx-auto">
              There are no {navPath.academicYear !== null ? 'exam-courses' : 'departments'} found in this section yet.
            </p>
            <Button variant="outline" className="mt-4" onClick={goBack}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>
          </div>
        )}
      </AnimatePresence>

      {/* Exam List — only shown when courseName is selected */}
      {showList && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder={`Search exams in ${navPath.courseName}...`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-12 rounded-xl"
              />
            </div>
            <Button variant="outline" size="lg" onClick={goBack} className="rounded-xl">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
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
              <p className="text-muted-foreground">
                {searchTerm ? "Try adjusting your search." : "Add your first exam in this exam-course to get started."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredExams.map((exam, index) => {
                const style = getDeptStyle(exam.course || exam.title);
                return (
                <motion.div
                  key={exam.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="bg-card rounded-2xl border border-border p-5 hover:shadow-md transition-shadow relative overflow-hidden group flex flex-col"
                >
                  {!exam.is_active && (
                    <div className="absolute top-0 right-0 px-3 py-1 bg-muted text-muted-foreground text-[10px] font-bold uppercase rounded-bl-xl">
                      Draft
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className={`w-10 h-10 rounded-xl ${style.color} flex items-center justify-center shrink-0`}>
                      <style.icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-lg truncate group-hover:text-primary transition-colors">
                        {exam.title}
                      </h3>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${getDifficultyColor(exam.difficulty)}`}>
                          {exam.difficulty}
                        </span>
                        {exam.chapter && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                            <Layers className="w-3 h-3" />
                            {exam.chapter.split(":")[0]}
                          </span>
                        )}
                        <Badge variant={exam.is_active ? "success" : "secondary"} className="h-5 text-[10px] uppercase">
                          {exam.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => { setEditingExam(exam); setIsFormOpen(true); }}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteExamId(exam.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground line-clamp-2 mb-4 h-10">
                    {exam.description || "No description provided."}
                  </p>

                  {/* Info Row */}
                  <div className="flex items-center gap-4 text-xs text-muted-foreground mb-4">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {exam.duration_minutes}m
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {exam.total_questions}Q
                    </span>
                    <span className="flex items-center gap-1">
                      <Star className="w-3.5 h-3.5" />
                      {exam.is_free ? "Free" : `${exam.price} ETB`}
                    </span>
                  </div>

                  {/* Footer Actions */}
                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    <span className={`text-sm font-bold ${exam.is_free ? "text-success" : "text-primary"}`}>
                      {exam.is_free ? "FREE" : `${exam.price} ETB`}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant={exam.is_active ? "outline" : "default"}
                        size="sm"
                        className="h-8 text-[11px]"
                        onClick={() => handleToggleActive(exam)}
                      >
                        {exam.is_active ? "Disable" : "Enable"}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="h-8 text-[11px]"
                        onClick={() => setManagingQuestionsExamId(exam.id)}
                      >
                        Questions
                      </Button>
                    </div>
                  </div>
                </motion.div>
              )})}
            </div>
          )}
        </div>
      )}

      {/* Exam Form Modal */}
      <ExamFormModal
        open={isFormOpen}
        onClose={() => { setIsFormOpen(false); setEditingExam(null); }}
        exam={editingExam}
        onSuccess={fetchExams}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteExamId} onOpenChange={() => setDeleteExamId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Exam</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this exam? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteExam}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Creation Workflow Modal */}
      <CreationWorkflow
        open={isWorkflowOpen}
        onClose={() => { setIsWorkflowOpen(false); fetchExams(); }}
      />
    </AdminLayout>
  );
}
