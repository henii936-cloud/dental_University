import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Building2, BookMarked, BookOpen, FileQuestion, LogOut, UserCog, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Link, useLocation } from "react-router-dom";

interface Assignment {
  department_id: string | null;
  course_id: string | null;
}

interface DeptInfo {
  id: string;
  name: string;
  stream: string;
}

interface CourseInfo {
  id: string;
  name: string;
  code: string | null;
  department_id: string | null;
}

export default function ModeratorDashboard() {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [departments, setDepartments] = useState<DeptInfo[]>([]);
  const [courses, setCourses] = useState<CourseInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/moderator/login");
      return;
    }
    if (user) {
      checkRoleAndFetch();
    }
  }, [user, authLoading]);

  async function checkRoleAndFetch() {
    const { data: isMod } = await supabase.rpc("has_role", {
      _user_id: user!.id,
      _role: "moderator",
    });
    if (!isMod) {
      toast.error("You are not a moderator");
      navigate("/moderator/login");
      return;
    }

    const { data: assigns } = await supabase
      .from("moderator_assignments" as any)
      .select("department_id, course_id")
      .eq("moderator_user_id", user!.id);

    const a = (assigns as any[]) || [];
    setAssignments(a);

    const deptIds = a.filter((x) => x.department_id).map((x) => x.department_id);
    const courseIds = a.filter((x) => x.course_id).map((x) => x.course_id);

    if (deptIds.length > 0) {
      const { data } = await supabase.from("departments").select("id, name, stream").in("id", deptIds);
      setDepartments(data || []);
    }
    if (courseIds.length > 0) {
      const { data } = await supabase.from("courses").select("id, name, code, department_id").in("id", courseIds);
      setCourses(data || []);
    }

    setLoading(false);
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <header className="bg-card border-b border-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center">
            <UserCog className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-display font-bold text-lg">Moderator Dashboard</h1>
            <p className="text-sm text-muted-foreground">{profile?.full_name || "Moderator"}</p>
          </div>
        </div>
        <Button variant="ghost" onClick={() => { signOut(); navigate("/moderator/login"); }}>
          <LogOut className="w-4 h-4 mr-2" /> Sign Out
        </Button>
      </header>

      <main className="max-w-5xl mx-auto p-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold">Welcome Back</h2>
            <Link to="/moderator/exams">
              <Button>
                <BookOpen className="w-4 h-4 mr-2" /> All My Exams
              </Button>
            </Link>
          </div>

          <div className="grid gap-6 md:grid-cols-2 mb-8">
            {/* Departments Card */}
            <div className="bg-card rounded-2xl border border-border p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-primary" />
                </div>
                <h3 className="font-semibold text-lg">Assigned Departments</h3>
              </div>
              
              {departments.length === 0 ? (
                <p className="text-muted-foreground text-sm">No departments assigned to you.</p>
              ) : (
                <div className="space-y-3">
                  {departments.map(dept => (
                    <div key={dept.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <div className="font-medium">{dept.name}</div>
                        <div className="text-xs text-muted-foreground capitalize">{dept.stream.replace('_', ' ')}</div>
                      </div>
                      <Link to={`/moderator/exams?department=${dept.id}`}>
                        <Button variant="outline" size="sm">Manage</Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Courses Card */}
            <div className="bg-card rounded-2xl border border-border p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                  <BookMarked className="w-5 h-5 text-accent" />
                </div>
                <h3 className="font-semibold text-lg">Assigned Courses</h3>
              </div>
              
              {courses.length === 0 ? (
                <p className="text-muted-foreground text-sm">No specific courses assigned to you.</p>
              ) : (
                <div className="space-y-3">
                  {courses.map(course => (
                    <div key={course.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <div className="font-medium">{course.name}</div>
                        {course.code && <div className="text-xs text-muted-foreground">{course.code}</div>}
                      </div>
                      <Link to={`/moderator/exams?course=${course.id}`}>
                        <Button variant="outline" size="sm">Manage</Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        </motion.div>
      </main>
    </div>
  );
}
