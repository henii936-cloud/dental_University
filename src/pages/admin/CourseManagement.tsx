import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Plus, Search, Edit, Trash2, BookMarked, 
  ChevronRight, Home, ArrowLeft, GraduationCap, 
  Layers, ShieldCheck, Folder, BookOpen, Clock,
  CalendarDays
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CourseFormModal } from "@/components/admin/CourseFormModal";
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
import { Badge } from "@/components/ui/badge";
import { getDeptStyle } from "@/lib/departmentIcons";

interface Department {
  id: string;
  name: string;
}

interface Course {
  id: string;
  name: string;
  code: string | null;
  department_id: string | null;
  description: string | null;
  is_active: boolean;
  education_type: 'university' | 'high_school';
  stream: string | null;
  academic_year: number | null;
  created_at: string;
  departments?: Department | null;
}

export default function CourseManagement() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Navigation State
  const [navPath, setNavPath] = useState<{
    educationType: 'high_school' | 'university' | null;
    stream: string | null;
    departmentId: string | null;
    academicYear: number | null;
  }>({
    educationType: null,
    stream: null,
    departmentId: null,
    academicYear: null,
  });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [deleteCourseId, setDeleteCourseId] = useState<string | null>(null);

  useEffect(() => {
    fetchCourses();
    fetchDepartments();
  }, []);

  const fetchCourses = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('courses')
      .select('*, departments(id, name)')
      .order('name', { ascending: true });

    if (error) {
      console.error('Error fetching courses:', error);
      toast.error('Failed to load courses');
    } else {
      setCourses((data || []) as unknown as Course[]);
    }
    setLoading(false);
  };

  const fetchDepartments = async () => {
    const { data } = await supabase
      .from('departments')
      .select('id, name')
      .eq('is_active', true)
      .order('name');
    setDepartments(data || []);
  };

  const handleDeleteCourse = async () => {
    if (!deleteCourseId) return;
    const { error } = await supabase
      .from('courses')
      .delete()
      .eq('id', deleteCourseId);

    if (error) {
      toast.error('Failed to delete course');
    } else {
      toast.success('Course deleted successfully');
      fetchCourses();
    }
    setDeleteCourseId(null);
  };

  const handleToggleActive = async (course: Course) => {
    const { error } = await supabase
      .from('courses')
      .update({ is_active: !course.is_active })
      .eq('id', course.id);

    if (error) {
      toast.error('Failed to update course');
    } else {
      toast.success(`Course ${course.is_active ? 'deactivated' : 'activated'}`);
      fetchCourses();
    }
  };

  // Folder Logic
  const getSubItems = () => {
    if (!navPath.educationType) {
      return [
        { id: 'high_school', label: 'High School', type: 'education_type', icon: BookOpen, color: 'text-blue-500 bg-blue-500/10' },
        { id: 'university', label: 'University', type: 'education_type', icon: GraduationCap, color: 'text-amber-500 bg-amber-500/10' },
      ];
    }

    if (navPath.educationType === 'high_school') {
      if (!navPath.stream && navPath.academicYear === null) {
        return [
          { id: '9', label: 'Grade 9', type: 'academic_year', icon: CalendarDays, color: 'text-rose-500 bg-rose-500/10' },
          { id: '10', label: 'Grade 10', type: 'academic_year', icon: CalendarDays, color: 'text-rose-500 bg-rose-500/10' },
          { id: 'natural_science', label: 'Natural Science', type: 'stream', icon: Layers, color: 'text-green-500 bg-green-500/10' },
          { id: 'social_science', label: 'Social Science', type: 'stream', icon: Layers, color: 'text-purple-500 bg-purple-500/10' },
        ];
      }
      if (navPath.stream && navPath.academicYear === null) {
        return [
          { id: '11', label: 'Grade 11', type: 'academic_year', icon: CalendarDays, color: 'text-rose-500 bg-rose-500/10' },
          { id: '12', label: 'Grade 12', type: 'academic_year', icon: CalendarDays, color: 'text-rose-500 bg-rose-500/10' },
        ];
      }
    }

    if (navPath.educationType === 'university') {
      if (!navPath.departmentId) {
        return departments.map(d => {
          const style = getDeptStyle(d.name);
          return { 
            id: d.id, 
            label: d.name, 
            type: 'department', 
            icon: style.icon, 
            color: style.color 
          };
        });
      }
      if (navPath.academicYear === null) {
        return [
          { id: '0', label: 'Freshman / Year 0', type: 'academic_year', icon: CalendarDays, color: 'text-emerald-500 bg-emerald-500/10' },
          { id: '1', label: 'Year 1', type: 'academic_year', icon: CalendarDays, color: 'text-emerald-500 bg-emerald-500/10' },
          { id: '2', label: 'Year 2', type: 'academic_year', icon: CalendarDays, color: 'text-emerald-500 bg-emerald-500/10' },
          { id: '3', label: 'Year 3', type: 'academic_year', icon: CalendarDays, color: 'text-emerald-500 bg-emerald-500/10' },
          { id: '4', label: 'Year 4', type: 'academic_year', icon: CalendarDays, color: 'text-emerald-500 bg-emerald-500/10' },
          { id: '5', label: 'Year 5 / Exit', type: 'academic_year', icon: CalendarDays, color: 'text-emerald-500 bg-emerald-500/10' },
        ];
      }
    }

    return [];
  };

  const handleNavigate = (id: string, type: string) => {
    setNavPath(prev => ({
      ...prev,
      [type === 'education_type' ? 'educationType' : 
       type === 'stream' ? 'stream' : 
       type === 'department' ? 'departmentId' : 
       type === 'academic_year' ? 'academicYear' : '']: 
       type === 'academic_year' ? parseInt(id) : id
    }));
  };

  const goBack = () => {
    if (navPath.academicYear !== null) setNavPath(p => ({ ...p, academicYear: null }));
    else if (navPath.departmentId) setNavPath(p => ({ ...p, departmentId: null }));
    else if (navPath.stream) setNavPath(p => ({ ...p, stream: null }));
    else if (navPath.educationType) setNavPath(p => ({ ...p, educationType: null }));
  };

  const filteredCourses = useMemo(() => {
    return courses.filter(course => {
      const matchesSearch = course.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (course.code?.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesEduType = !navPath.educationType || course.education_type === navPath.educationType;
      const matchesStream = !navPath.stream || course.stream === navPath.stream || course.stream === "both";
      const matchesDept = !navPath.departmentId || course.department_id === navPath.departmentId;
      const matchesYear = navPath.academicYear === null || course.academic_year === navPath.academicYear;

      return matchesSearch && matchesEduType && matchesStream && matchesDept && matchesYear;
    });
  }, [courses, searchTerm, navPath]);

  const items = getSubItems();
  const showList = navPath.academicYear !== null;

  return (
    <AdminLayout title="Exam-Course Management">
      {/* Breadcrumbs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setNavPath({ educationType: null, stream: null, departmentId: null, academicYear: null })}
            className="flex-shrink-0"
          >
            <Home className="w-4 h-4 mr-2" />
            Exam-Courses
          </Button>
          
          {navPath.educationType && (
            <>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setNavPath(p => ({ ...p, stream: null, departmentId: null, academicYear: null }))}
                className="capitalize flex-shrink-0"
              >
                {navPath.educationType.replace('_', ' ')}
              </Button>
            </>
          )}

          {(navPath.stream || navPath.departmentId) && (
            <>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setNavPath(p => ({ ...p, academicYear: null }))}
                className="flex-shrink-0"
              >
                {navPath.stream ? navPath.stream.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' ') : 
                 departments.find(d => d.id === navPath.departmentId)?.name}
              </Button>
            </>
          )}

          {navPath.academicYear !== null && (
            <>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Badge variant="secondary" className="px-3 py-1 text-sm font-medium flex-shrink-0">
                {navPath.educationType === 'high_school' ? `Grade ${navPath.academicYear}` : `Year ${navPath.academicYear}`}
              </Badge>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={() => { setEditingCourse(null); setIsFormOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" />
            Add New
          </Button>
        </div>
      </div>

      {/* Folders View */}
      <AnimatePresence mode="wait">
        {items.length > 0 && (
          <motion.div
            key={JSON.stringify(navPath)}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-8"
          >
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id, item.type)}
                className="group flex flex-col items-center p-8 bg-card rounded-2xl border border-border hover:border-primary/50 hover:shadow-lg transition-all text-center relative overflow-hidden"
              >
                <div className={`w-16 h-16 rounded-2xl ${item.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <item.icon className="w-8 h-8" />
                </div>
                <h3 className="font-bold text-lg mb-1">{item.label}</h3>
                <p className="text-sm text-muted-foreground">
                  {courses.filter(c => {
                    const matchesEdu = c.education_type === navPath.educationType || !navPath.educationType;
                    const matchesStream = c.stream === navPath.stream || !navPath.stream || c.stream === "both";
                    const matchesDept = c.department_id === navPath.departmentId || !navPath.departmentId;

                    if (item.type === 'education_type') return c.education_type === item.id;
                    if (item.type === 'stream') return matchesEdu && c.stream === item.id;
                    if (item.type === 'department') return matchesEdu && c.department_id === item.id;
                    if (item.type === 'academic_year') return matchesEdu && matchesStream && matchesDept && c.academic_year === parseInt(item.id);
                    return false;
                  }).length} Exam-Courses
                </p>
                <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Course Content Area */}
      {showList && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="Search exam-subjects / exam-courses..."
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
          ) : filteredCourses.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-2xl border border-border">
              <BookMarked className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No exam-courses found</h3>
              <p className="text-muted-foreground">Add your first course in this year/grade to get started.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCourses.map((course, index) => {
                const style = getDeptStyle(course.name);
                return (
                <motion.div
                  key={course.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="bg-card rounded-2xl border border-border p-5 hover:border-primary/30 transition-colors group"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className={`w-10 h-10 rounded-xl ${style.color} flex items-center justify-center shrink-0`}>
                      <style.icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-lg truncate group-hover:text-primary transition-colors">{course.name}</h3>
                      {course.code && (
                        <span className="text-xs text-muted-foreground font-mono">{course.code}</span>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant={course.is_active ? "success" : "secondary"} className="h-5 text-[10px] uppercase">
                          {course.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" onClick={() => { setEditingCourse(course); setIsFormOpen(true); }}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => setDeleteCourseId(course.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground line-clamp-2 mb-4 h-10">
                    {course.description || 'No description provided for this exam-course.'}
                  </p>

                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                       <Clock className="w-3.5 h-3.5" />
                       <span>Updated {new Date(course.created_at).toLocaleDateString()}</span>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => handleToggleActive(course)}
                      className="h-8 text-[11px]"
                    >
                      {course.is_active ? 'Disable' : 'Enable'}
                    </Button>
                  </div>
                </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <CourseFormModal
        open={isFormOpen}
        onClose={() => { setIsFormOpen(false); setEditingCourse(null); }}
        course={editingCourse}
        departments={departments}
        onSuccess={fetchCourses}
      />

      <AlertDialog open={!!deleteCourseId} onOpenChange={() => setDeleteCourseId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Exam-Course</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this exam-course? This action cannot be undone and may affect associated exams.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCourse} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
