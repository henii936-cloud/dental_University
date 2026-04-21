import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  GraduationCap,
  Home,
  BookOpen,
  BarChart3,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  X,
  ArrowRight,
  Bookmark,
  ArrowLeft,
  Layers,
  Component,
  Activity,
  FileText,
  Play,
  Lock,
  Clock,
  HelpCircle,
  Users,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useExams } from "@/hooks/useExams";
import { usePayments } from "@/hooks/usePayments";
import { supabase } from "@/integrations/supabase/client";
import { Exam } from "@/types/database";
import { PaymentModal } from "@/components/payment/PaymentModal";
import { PaymentStatusBadge } from "@/components/payment/PaymentStatusBadge";
import { getDeptStyle } from "@/lib/departmentIcons";

const universityYearLabels: Record<number, string> = {
  0: "Freshman / Common",
  1: "1st Year",
  2: "2nd Year",
  3: "3rd Year",
  4: "4th Year",
  5: "Exit Exam / Final Mock",
};

const highSchoolGradeLabels: Record<number, string> = {
  9: "Grade 9",
  10: "Grade 10",
  11: "Grade 11",
  12: "Grade 12",
};

const yearColors: Record<number, string> = {
  0: "from-amber-500 to-orange-500",
  1: "from-blue-500 to-cyan-500",
  2: "from-purple-500 to-pink-500",
  3: "from-emerald-500 to-teal-500",
  4: "from-indigo-500 to-blue-500",
  5: "from-rose-500 to-red-500",
  9: "from-blue-500 to-cyan-500",
  10: "from-purple-500 to-pink-500",
  11: "from-emerald-500 to-teal-500",
  12: "from-rose-500 to-red-500",
};

const colorPalette = [
  "from-blue-500 to-indigo-500",
  "from-emerald-500 to-teal-500",
  "from-purple-500 to-violet-500",
  "from-orange-500 to-amber-500",
  "from-rose-500 to-pink-500",
  "from-cyan-500 to-sky-500",
];

interface Department {
  id: string;
  name: string;
}

interface Course {
  id: string;
  name: string;
  department_id: string | null;
}

const Exams = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const { profile, signOut } = useAuth();
  const { exams, loading: examsLoading } = useExams();
  const {
    hasExamAccess,
    getPaymentStatus,
    loading: paymentsLoading,
  } = usePayments();

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedExamForPayment, setSelectedExamForPayment] =
    useState<Exam | null>(null);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);

  // Extract state from URL with fallbacks for students
  const eduType =
    searchParams.get("eduType") ||
    (profile?.role !== "admin" ? profile?.education_type : null);
  const yearParam = searchParams.get("year");
  const stream = searchParams.get("stream");
  const courseName = searchParams.get("course");
  const chapterName = searchParams.get("chapter");

  // Department ID is special because it's a UUID in URL but a string in profile
  const rawDeptId = searchParams.get("dept");
  const deptId = useMemo(() => {
    if (rawDeptId) return rawDeptId;
    if (
      profile?.role !== "admin" &&
      profile?.education_type === "university" &&
      profile?.department
    ) {
      return (
        departments.find(
          (d) =>
            d.name.toLowerCase().replace(/\s+/g, "_") === profile.department ||
            d.name.toLowerCase() === profile.department?.toLowerCase(),
        )?.id || null
      );
    }
    return null;
  }, [rawDeptId, profile, departments]);

  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    const fetchMetadata = async () => {
      setDataLoading(true);
      const [deptRes, courseRes] = await Promise.all([
        supabase.from("departments").select("id, name").eq("is_active", true),
        supabase
          .from("courses")
          .select("id, name, department_id")
          .eq("is_active", true),
      ]);
      if (deptRes.data) setDepartments(deptRes.data);
      if (courseRes.data) setCourses(courseRes.data);
      setDataLoading(false);
    };
    fetchMetadata();
  }, []);

  // Force Profile-Based Filtering
  useEffect(() => {
    if (profile && !examsLoading && !dataLoading && profile.role !== "admin") {
      const currentEduType = searchParams.get("eduType");
      const currentStream = searchParams.get("stream");
      const currentDept = searchParams.get("dept");
      const currentYear = searchParams.get("year");

      const newParams = new URLSearchParams(searchParams);
      let changed = false;

      // 1. Force Education Type
      if (currentEduType !== profile.education_type) {
        newParams.set("eduType", profile.education_type || "high_school");
        changed = true;
      }

      // 4. Force University Department
      if (
        profile.education_type === "university" &&
        profile.department &&
        !currentDept
      ) {
        const matched = departments.find(
          (d) =>
            d.name.toLowerCase().replace(/\s+/g, "_") === profile.department ||
            d.name.toLowerCase() === profile.department?.toLowerCase(),
        );
        if (matched) {
          newParams.set("dept", matched.id);
          changed = true;
        }
      }

      if (changed) {
        // Prevent clearing everything by mistake
        setSearchParams(newParams, { replace: true });
      }
    }
  }, [profile, examsLoading, dataLoading, departments]);

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  const navItems = [
    { icon: Home, label: "Dashboard", href: "/dashboard" },
    {
      icon: BookOpen,
      label: "My Exams",
      href: "/exams",
      active: location.pathname === "/exams",
    },
    { icon: Bookmark, label: "Saved Questions", href: "/saved-questions" },
    { icon: BarChart3, label: "Performance", href: "/performance" },
    { icon: CreditCard, label: "Payments", href: "/payments" },
    { icon: Settings, label: "Settings", href: "/settings" },
  ];

  const setParam = (key: string, value: string | null) => {
    const newParams = new URLSearchParams(searchParams);
    if (value === null) {
      newParams.delete(key);
    } else {
      newParams.set(key, value);
    }
    setSearchParams(newParams);
  };

  const clearFrom = (level: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (level === "eduType") {
      newParams.delete("eduType");
      newParams.delete("dept");
      newParams.delete("year");
      newParams.delete("stream");
      newParams.delete("course");
      newParams.delete("chapter");
    }
    if (level === "dept") {
      newParams.delete("dept");
      newParams.delete("year");
      newParams.delete("stream");
      newParams.delete("course");
      newParams.delete("chapter");
    }
    if (level === "year") {
      newParams.delete("year");
      newParams.delete("stream");
      newParams.delete("course");
      newParams.delete("chapter");
    }
    if (level === "stream") {
      newParams.delete("stream");
      newParams.delete("course");
      newParams.delete("chapter");
    }
    if (level === "course") {
      newParams.delete("course");
      newParams.delete("chapter");
    }
    if (level === "chapter") {
      newParams.delete("chapter");
    }
    setSearchParams(newParams);
  };

  const goBack = () => {
    if (chapterName) return clearFrom("chapter");
    if (courseName) return clearFrom("course");
    if (stream) return clearFrom("stream");
    if (yearParam) return clearFrom("year");
    if (deptId) return clearFrom("dept");
    if (eduType) return clearFrom("eduType");
  };

  // Build the items to render based on current state
  const renderItems = useMemo(() => {
    // Start with selecting tracked content
    // Root Level logic
    if (!eduType) {
      if (profile && profile.role !== "admin" && profile.education_type) {
        // If profile exists, jump logic depends on type
        // Let the useEffect handle the URL, but show the Year folders immediately
        if (profile.education_type === "university") {
          return [1, 2, 3, 4, 5].map((y) => ({
            id: y.toString(),
            label: universityYearLabels[y],
            icon: Activity,
            color: yearColors[y] || colorPalette[0],
            description: "Academic Year Level",
          }));
        } else {
          return [9, 10, 11, 12].map((g) => ({
            id: g.toString(),
            label: highSchoolGradeLabels[g],
            icon: Component,
            color: yearColors[g] || colorPalette[1],
            description: "High School Grade Level",
          }));
        }
      }

      return [
        {
          id: "university",
          label: "University Exams",
          icon: GraduationCap,
          color: "from-blue-600 to-indigo-600",
          description: "Undergraduate and exit exams",
        },
        {
          id: "high_school",
          label: "High School Exams",
          icon: BookOpen,
          color: "from-emerald-500 to-teal-600",
          description: "Grade 9-12 and matric preparation",
        },
      ];
    }

    if (eduType === "university") {
      if (!deptId) {
        // Only show department selection to Admin
        if (profile && profile.role !== "admin" && profile.department) {
          return [1, 2, 3, 4, 5].map((y) => ({
            id: y.toString(),
            label: universityYearLabels[y],
            icon: Activity,
            color: yearColors[y] || colorPalette[0],
            description: "Academic Year Level",
          }));
        }

        const dptItems = departments.map((d, i) => {
          const style = getDeptStyle(d.name || "Department");
          return {
            id: d.id,
            label: d.name || "Unnamed Department",
            icon: style.icon,
            color: style.gradient,
            description: "University Department",
          };
        });

        // Add a general category for admins or if no profile-restricted department
        if (courses.some((c) => c.department_id === null)) {
          dptItems.push({
            id: "general",
            label: "Common / General Courses",
            icon: Component,
            color: "from-slate-500 to-slate-700",
            description: "1st Year and common subjects",
          });
        }
        return dptItems;
      }

      const activeDeptId = deptId === "general" ? null : deptId;

      if (deptId && !yearParam) {
        const activeDeptId = deptId === "general" ? null : deptId;

        // Find years that have either a course or an exam
        const yearsWithContent = new Set<number>();

        // Check courses for this department
        courses
          .filter((c) => c.department_id === activeDeptId)
          .forEach((c) => {
            if (c.academic_year !== null && c.academic_year !== undefined) {
              yearsWithContent.add(c.academic_year);
            }
          });

        // Check exams for this department
        exams
          .filter(
            (e) =>
              e.education_type === "university" &&
              e.department_id === activeDeptId,
          )
          .forEach((e) => {
            if (e.academic_year !== null && e.academic_year !== undefined) {
              yearsWithContent.add(e.academic_year);
            }
          });

        // Always include Year 1 for 'general' category as a safe fallback
        if (deptId === "general") yearsWithContent.add(1);

        // If no content found anywhere, show all years as fallback for admins to see empty states
        // but for regular users, we'll only show what exists.
        const yearsToRender =
          yearsWithContent.size > 0
            ? Array.from(yearsWithContent).sort((a, b) => a - b)
            : profile?.role === "admin"
              ? [1, 2, 3, 4, 5]
              : [];

        return yearsToRender.map((y) => ({
          id: y.toString(),
          label: universityYearLabels[y] || `Year ${y}`,
          icon: Activity,
          color: yearColors[y] || colorPalette[0],
          description: "Academic Year Level",
        }));
      }

      if (deptId && yearParam && !courseName) {
        const year = parseInt(yearParam);
        const activeDeptId = deptId === "general" ? null : deptId;

        // 1. Get courses from the formal 'courses' table
        const formalCourses = courses.filter(
          (c) =>
            c.education_type === "university" &&
            c.academic_year === year &&
            c.department_id === activeDeptId,
        );

        // 2. Get unique course names from the 'exams' table for this year/dept
        const examCourseNames = new Set<string>();
        exams
          .filter(
            (e) =>
              e.education_type === "university" &&
              e.academic_year === year &&
              e.department_id === activeDeptId &&
              e.course,
          )
          .forEach((e) => examCourseNames.add(e.course!));

        // Create the combined items list
        const courseFolders = formalCourses.map((c) => {
          const style = getDeptStyle(c.name || "Course");
          return {
            id: c.name,
            label: c.name || "Unnamed Course",
            icon: style.icon,
            color: style.gradient,
            description: "University Exam-Course",
          };
        });

        // Add folders for exams that don't have a formal course record
        examCourseNames.forEach((name) => {
          if (!courseFolders.some((f) => f.label === name)) {
            const style = getDeptStyle(name);
            courseFolders.push({
              id: name,
              label: name,
              icon: style.icon,
              color: style.gradient,
              description: "Exams Available",
            });
          }
        });

        // Add a "General" catch-all if there are any orphaned exams for this year
        const hasOrphanedExams = exams.some(
          (e) =>
            e.education_type === "university" &&
            e.academic_year === year &&
            e.department_id === activeDeptId &&
            !e.course,
        );

        if (
          hasOrphanedExams &&
          !courseFolders.some((f) => f.id === "General / All Exam-Course")
        ) {
          courseFolders.push({
            id: "General / All Exam-Course",
            label: "General / All Exam-Course",
            icon: Layers,
            color: "from-slate-500 to-slate-700",
            description: "Miscellaneous exams",
          });
        }

        return courseFolders;
      }

      if (deptId && yearParam && courseName && !chapterName) {
        const year = parseInt(yearParam);
        const relatedExams = exams.filter(
          (e) =>
            e.education_type === "university" &&
            e.academic_year === year &&
            (e.course === courseName ||
              (!e.course && courseName === "General / All Exam-Course")),
        );

        const chaps = new Set<string>();
        relatedExams.forEach((e) => {
          const chap = e.chapter?.trim();
          chaps.add(chap && chap !== "" ? chap : "Full Course / General");
        });

        // If no exams found but course exists, still show a general folder to avoid empty screen
        if (chaps.size === 0) chaps.add("Full Course / General");

        return Array.from(chaps)
          .sort()
          .map((c, i) => ({
            id: c,
            label: c,
            icon: Layers,
            color: colorPalette[i % colorPalette.length],
            description: "Chapter / Section",
          }));
      }

      if (deptId && yearParam && courseName && chapterName) {
        return []; // renders exams instead
      }
    }

    if (eduType === "high_school") {
      if (!yearParam) {
        return [9, 10, 11, 12].map((g) => ({
          id: g.toString(),
          label: highSchoolGradeLabels[g],
          icon: Component,
          color: yearColors[g] || colorPalette[1],
          description: "High School Grade Level",
        }));
      }

      const year = parseInt(yearParam);

      if ((year === 9 || year === 10) && !courseName) {
        const subjExams = exams.filter(
          (e) => e.education_type === "high_school" && e.academic_year === year,
        );
        const subjs = new Set<string>();
        subjExams.forEach((e) => {
          if (e.course) subjs.add(e.course);
        });
        return Array.from(subjs).map((s, i) => {
          const style = getDeptStyle(s);
          return {
            id: s,
            label: s,
            icon: style.icon,
            color: style.gradient,
            description: "Exam-Subject",
          };
        });
      }

      if ((year === 11 || year === 12) && !stream) {
        const streams = [
          {
            id: "natural_science",
            label: "Natural Science",
            icon: Activity,
            color: "from-emerald-500 to-green-500",
            description: "Science Stream",
          },
          {
            id: "social_science",
            label: "Social Science",
            icon: Users,
            color: "from-purple-500 to-pink-500",
            description: "Social Stream",
          },
        ];

        // Filter streams based on profile
        if (profile && profile.role !== "admin" && profile.stream) {
          return streams.filter((s) => s.id === profile.stream);
        }

        return streams;
      }

      if ((year === 11 || year === 12) && stream && !courseName) {
        const subjExams = exams.filter(
          (e) =>
            e.education_type === "high_school" &&
            e.academic_year === year &&
            (e.stream === stream || e.stream === "both" || !e.stream),
        );
        const subjs = new Set<string>();
        subjExams.forEach((e) => {
          if (e.course) subjs.add(e.course);
        });
        return Array.from(subjs).map((s, i) => {
          const style = getDeptStyle(s);
          return {
            id: s,
            label: s,
            icon: style.icon,
            color: style.gradient,
            description: "Exam-Subject",
          };
        });
      }

      if (courseName && !chapterName) {
        const chapExams = exams.filter(
          (e) =>
            e.education_type === "high_school" &&
            (yearParam ? e.academic_year === parseInt(yearParam) : true) &&
            e.course === courseName &&
            (!stream ||
              e.stream === stream ||
              e.stream === "both" ||
              !e.stream),
        );
        const chaps = new Set<string>();
        chapExams.forEach((e) => {
          const chap = e.chapter?.trim();
          chaps.add(chap && chap !== "" ? chap : "Full Course / General");
        });

        if (chaps.size === 0) chaps.add("Full Course / General");

        return Array.from(chaps)
          .sort()
          .map((c, i) => ({
            id: c,
            label: c,
            icon: Layers,
            color: colorPalette[i % colorPalette.length],
            description: "Chapter / Section",
          }));
      }
    }

    return [];
  }, [
    eduType,
    deptId,
    yearParam,
    courseName,
    chapterName,
    stream,
    departments,
    courses,
    exams,
  ]);

  const targetExams = useMemo(() => {
    if (!chapterName) return [];
    const year = parseInt(yearParam || "0");
    return exams.filter((e) => {
      const matchEdu = e.education_type === eduType;
      const matchYear = e.academic_year === year;
      const matchCourse =
        e.course === courseName ||
        (!e.course && courseName === "General / All Exam-Course");
      const dbChapter = e.chapter?.trim();
      const normalizedDbChapter =
        dbChapter && dbChapter !== "" ? dbChapter : "Full Course / General";
      const matchChapter = normalizedDbChapter === chapterName;
      const matchStream =
        eduType === "high_school" && (year === 11 || year === 12)
          ? e.stream === stream || e.stream === "both" || !e.stream
          : true;
      return (
        matchEdu && matchYear && matchCourse && matchChapter && matchStream
      );
    });
  }, [exams, eduType, yearParam, courseName, chapterName, stream]);

  const handleCardClick = (id: string) => {
    // Basic navigation sequence logic
    if (!yearParam) setParam("year", id);
    else if (
      eduType === "high_school" &&
      ["11", "12"].includes(yearParam) &&
      !stream
    )
      setParam("stream", id);
    else if (!courseName) setParam("course", id);
    else if (!chapterName) setParam("chapter", id);
  };

  const getExamStatus = (
    exam: Exam,
  ): "free" | "approved" | "pending" | "rejected" | "locked" => {
    if (exam.is_free) return "free";
    if (hasExamAccess(exam.id)) return "approved";
    return getPaymentStatus(exam.id) || "locked";
  };

  const handleExamAction = (exam: Exam) => {
    if (exam.is_free || hasExamAccess(exam.id)) {
      navigate(`/exam/${exam.id}`);
    } else {
      const status = getPaymentStatus(exam.id);
      if (!status) {
        setSelectedExamForPayment(exam);
        setPaymentModalOpen(true);
      }
    }
  };

  const breadcrumbs = [
    profile?.role === "admin" && {
      label: "All Track",
      onClick: () => clearFrom("eduType"),
      active: !eduType,
    },
    eduType &&
      (profile?.role === "admin" || eduType !== profile?.education_type) && {
        label: eduType === "university" ? "University" : "High School",
        onClick: () => clearFrom("dept"),
        active: eduType === "university" ? !deptId && !yearParam : !yearParam,
      },
    eduType === "university" &&
      deptId &&
      (profile?.role === "admin" || !profile?.department) && {
        label:
          deptId === "general"
            ? "General"
            : departments.find((d) => d.id === deptId)?.name || "Department",
        onClick: () => clearFrom("year"),
        active: !yearParam,
      },
    yearParam && {
      label:
        eduType === "university"
          ? universityYearLabels[parseInt(yearParam)] || `Year ${yearParam}`
          : highSchoolGradeLabels[parseInt(yearParam)] || `Grade ${yearParam}`,
      onClick: () => clearFrom("stream"),
      active: !stream && !courseName,
    },
    stream &&
      (profile?.role === "admin" || !profile?.stream) && {
        label: stream.replace(/_/g, " "),
        onClick: () => clearFrom("course"),
        active: !courseName,
      },
    courseName && {
      label: courseName,
      onClick: () => clearFrom("chapter"),
      active: !chapterName,
    },
    chapterName && { label: chapterName, onClick: () => {}, active: true },
  ].filter(Boolean) as {
    label: string;
    onClick: () => void;
    active: boolean;
  }[];

  // Breadcrumbs logic

  return (
    <div className="min-h-screen bg-background flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-foreground/20 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 bg-card border-r border-border transform transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between p-6 border-b border-border">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="font-display font-bold text-xl">MockPrep</span>
            </Link>
            <button
              className="lg:hidden p-2"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 p-4 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${item.active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="p-4 border-t border-border">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center">
                <span className="font-semibold text-accent">
                  {profile?.full_name?.slice(0, 2).toUpperCase() || "U"}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">
                  {profile?.full_name || "User"}
                </div>
              </div>
            </div>
            <Button
              variant="ghost"
              className="w-full justify-start text-muted-foreground"
              onClick={handleSignOut}
            >
              <LogOut className="w-5 h-5 mr-3" />
              Sign Out
            </Button>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
          <div className="flex items-center justify-between px-4 md:px-8 h-16">
            <div className="flex items-center gap-4">
              <button
                className="lg:hidden p-2"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu className="w-6 h-6" />
              </button>

              {eduType && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={goBack}
                  className="gap-2 mr-2"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </Button>
              )}

              <div className="hidden md:flex items-center gap-2 overflow-x-auto">
                {breadcrumbs.map((crumb, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 whitespace-nowrap"
                  >
                    {idx > 0 && (
                      <span className="text-muted-foreground">/</span>
                    )}
                    <button
                      onClick={crumb.onClick}
                      className={`text-sm font-medium hover:text-primary transition-colors ${crumb.active ? "text-foreground" : "text-muted-foreground"}`}
                    >
                      <span className="capitalize">{crumb.label}</span>
                    </button>
                  </div>
                ))}
              </div>
              <div className="md:hidden">
                <h1 className="font-display font-semibold truncate capitalize max-w-[200px]">
                  {breadcrumbs[breadcrumbs.length - 1]?.label || "Exams"}
                </h1>
              </div>
            </div>
          </div>
        </header>

        <div className="p-4 md:p-8">
          {dataLoading || examsLoading || paymentsLoading ? (
            <div className="flex items-center justify-center py-20">
              <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {!chapterName ? (
                <motion.div
                  key="folders"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  <div className="mb-6">
                    <h2 className="font-display text-2xl font-bold mb-2">
                      {!eduType
                        ? "Browse Exams"
                        : !deptId && eduType === "university" && !yearParam
                          ? "Select Your Department"
                          : !yearParam
                            ? "Select Grade / Year"
                            : !stream && ["11", "12"].includes(yearParam || "")
                              ? "Select Your Stream"
                              : !courseName
                                ? eduType === "university"
                                  ? "Select an Exam-Course"
                                  : "Select an Exam-Subject"
                                : "Select a Chapter"}
                    </h2>
                    <p className="text-muted-foreground">
                      Navigate through the folders to find your exams.
                    </p>
                  </div>

                  {renderItems.length === 0 ? (
                    <div className="text-center py-12 bg-muted/30 rounded-2xl border border-dashed">
                      <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                      <h3 className="font-semibold text-lg">
                        No content found
                      </h3>
                      <p className="text-muted-foreground">
                        It looks like there are no exams in this category.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {renderItems.map((item, index) => (
                        <motion.div
                          key={item.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.05 }}
                          onClick={() => handleCardClick(item.id)}
                          className="group cursor-pointer"
                        >
                          <div className="bg-card rounded-2xl border border-border p-6 hover:shadow-xl hover:border-primary/40 transition-all duration-300 h-full flex flex-col">
                            <div
                              className={`w-14 h-14 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}
                            >
                              <item.icon className="w-7 h-7 text-white" />
                            </div>
                            <h3 className="font-display text-lg font-semibold mb-1 group-hover:text-primary transition-colors capitalize">
                              {item.label}
                            </h3>
                            <p className="text-sm text-muted-foreground mt-auto pt-4 flex items-center justify-between">
                              {item.description}
                              <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                            </p>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="exams"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  <div className="mb-6">
                    <h2 className="font-display text-2xl font-bold mb-2">
                      Available Exams
                    </h2>
                    <p className="text-muted-foreground">
                      Exams for {courseName} - {chapterName}
                    </p>
                  </div>

                  {targetExams.length === 0 ? (
                    <div className="text-center py-12 bg-muted/30 rounded-2xl border border-dashed">
                      <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                      <h3 className="font-semibold text-lg">No exams found</h3>
                    </div>
                  ) : (
                    <div className="grid gap-4">
                      {targetExams.map((exam, index) => {
                        const status = getExamStatus(exam);
                        const canStart =
                          status === "free" || status === "approved";
                        const style = getDeptStyle(exam.course || exam.title);

                        return (
                          <motion.div
                            key={exam.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className="bg-card rounded-2xl border border-border p-6 hover:shadow-lg transition-all"
                          >
                            <div className="flex flex-col md:flex-row md:items-center gap-4">
                              <div
                                className={`w-12 h-12 rounded-xl ${style.color} flex items-center justify-center shrink-0 hidden sm:flex`}
                              >
                                <style.icon className="w-6 h-6" />
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <h4 className="font-display text-lg font-semibold">
                                    {exam.title}
                                  </h4>
                                  <PaymentStatusBadge status={status} />
                                </div>
                                {exam.description && (
                                  <p className="text-muted-foreground text-sm mb-3">
                                    {exam.description}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                                  <span className="flex items-center gap-1.5">
                                    <HelpCircle className="w-4 h-4" />
                                    {exam.total_questions} questions
                                  </span>
                                  <span className="flex items-center gap-1.5">
                                    <Clock className="w-4 h-4" />
                                    {exam.duration_minutes} min
                                  </span>
                                  <span className="capitalize px-2 py-0.5 rounded-full bg-muted text-xs">
                                    {exam.difficulty}
                                  </span>
                                  {!exam.is_free && (
                                    <span className="font-medium text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full text-[10px] uppercase tracking-wider">
                                      Premium
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex gap-2">
                                {canStart ? (
                                  <Button
                                    size="lg"
                                    onClick={() => handleExamAction(exam)}
                                  >
                                    <Play className="w-4 h-4 mr-2" />
                                    Start Exam
                                  </Button>
                                ) : status === "pending" ? (
                                  <Button variant="outline" size="lg" disabled>
                                    <Clock className="w-4 h-4 mr-2" />
                                    Pending Approval
                                  </Button>
                                ) : status === "rejected" ? (
                                  <Button
                                    variant="outline"
                                    size="lg"
                                    onClick={() => {
                                      setSelectedExamForPayment(exam);
                                      setPaymentModalOpen(true);
                                    }}
                                  >
                                    <CreditCard className="w-4 h-4 mr-2" />
                                    Retry Payment
                                  </Button>
                                ) : (
                                  <Button
                                    variant="outline"
                                    size="lg"
                                    onClick={() => handleExamAction(exam)}
                                  >
                                    <Lock className="w-4 h-4 mr-2" />
                                    Unlock (Premium)
                                  </Button>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      </main>

      <PaymentModal
        exam={selectedExamForPayment}
        isOpen={paymentModalOpen}
        onClose={() => {
          setPaymentModalOpen(false);
          setSelectedExamForPayment(null);
        }}
      />
    </div>
  );
};

export default Exams;
