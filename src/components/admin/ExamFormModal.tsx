import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { BookOpen, GraduationCap } from "lucide-react";

const examSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(200),
  description: z.string().max(1000).optional(),
  stream: z.enum(["natural_science", "social_science"]),
  department_id: z.string().optional(),
  academic_year: z.number().min(0).max(5),
  duration_minutes: z.number().min(5).max(300),
  difficulty: z.enum(["easy", "medium", "hard"]),
  is_free: z.boolean(),
  price: z.number().min(0).optional(),
  is_active: z.boolean(),
  course: z.string().max(200).optional(),
  chapter: z.string().max(200).optional(),
  education_type: z.enum(["university", "high_school"]),
});

type ExamFormData = z.infer<typeof examSchema>;

interface Department {
  id: string;
  name: string;
  stream: string;
}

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
}

interface ExamFormModalProps {
  open: boolean;
  onClose: () => void;
  exam: Exam | null;
  onSuccess: () => void;
}

export function ExamFormModal({ open, onClose, exam, onSuccess }: ExamFormModalProps) {
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<{ id: string; name: string; code: string | null; department_id: string | null; education_type: string; stream: string | null; academic_year: number | null; description: string | null }[]>([]);
  const [courseChapters, setCourseChapters] = useState<{ number: string; title: string }[]>([]);
  const isEditing = !!exam;

  const form = useForm<ExamFormData>({
    resolver: zodResolver(examSchema),
    defaultValues: {
      title: "",
      description: "",
      stream: "natural_science",
      department_id: "",
      academic_year: 1,
      duration_minutes: 60,
      difficulty: "medium",
      is_free: false,
      price: 0,
      is_active: true,
      course: "",
      chapter: "",
      education_type: "university"
    },
  });

  const watchStream = form.watch("stream");
  const watchAcademicYear = form.watch("academic_year");
  const watchDepartmentId = form.watch("department_id");
  const watchCourse = form.watch("course");

  // Fetch departments and courses
  useEffect(() => {
    const fetchData = async () => {
      const [deptRes, courseRes] = await Promise.all([
        supabase.from('departments').select('id, name, stream').eq('is_active', true).order('name'),
        supabase.from('courses').select('id, name, code, department_id, education_type, stream, academic_year, description').eq('is_active', true).order('name'),
      ]);
      if (!deptRes.error && deptRes.data) setDepartments(deptRes.data);
      if (!courseRes.error && courseRes.data) setCourses(courseRes.data as any);
    };
    fetchData();
  }, []);

  // Filter departments based on selected stream
  const filteredDepartments = departments.filter(
    dept => dept.stream === watchStream || dept.stream === 'both'
  );

  // Parse chapters from the selected course's description
  useEffect(() => {
    if (watchCourse) {
      const selectedCourse = courses.find(c => c.name === watchCourse);
      if (selectedCourse?.description) {
        try {
          const parsed = JSON.parse(selectedCourse.description);
          if (Array.isArray(parsed)) {
            setCourseChapters(parsed);
          } else {
            setCourseChapters([]);
          }
        } catch {
          setCourseChapters([]);
        }
      } else {
        setCourseChapters([]);
      }
    } else {
      setCourseChapters([]);
      form.setValue("chapter", "");
    }
  }, [watchCourse, courses]);

  useEffect(() => {
    if (exam) {
      form.reset({
        title: exam.title,
        description: exam.description || "",
        stream: exam.stream as "natural_science" | "social_science",
        department_id: exam.department_id || "",
        academic_year: exam.academic_year,
        duration_minutes: exam.duration_minutes,
        difficulty: exam.difficulty as "easy" | "medium" | "hard",
        is_free: exam.is_free,
        price: exam.price || 0,
        is_active: exam.is_active,
        course: exam.course || "",
        chapter: exam.chapter || "",
        education_type: (exam.education_type as "university" | "high_school") || "university",
      });
    } else {
      form.reset({
        title: "",
        description: "",
        stream: "natural_science",
        department_id: "",
        academic_year: 1,
        duration_minutes: 60,
        difficulty: "medium",
        is_free: false,
        price: 0,
        is_active: true,
        course: "",
        chapter: "",
        education_type: "university",
      });
    }
  }, [exam, form]);

  const onSubmit = async (data: ExamFormData) => {
    setLoading(true);
    
    const examData = {
      title: data.title.trim(),
      description: data.description?.trim() || null,
      stream: data.stream,
      department_id: data.department_id || null,
      academic_year: data.academic_year,
      duration_minutes: data.duration_minutes,
      difficulty: data.difficulty,
      is_free: data.is_free,
      price: data.is_free ? 0 : data.price,
      is_active: data.is_active,
      course: data.course?.trim() || null,
      chapter: data.chapter?.trim() || null,
      education_type: data.education_type,
    } as any;

    let error;
    if (isEditing) {
      const result = await supabase
        .from('exams')
        .update(examData)
        .eq('id', exam.id);
      error = result.error;
    } else {
      const result = await supabase
        .from('exams')
        .insert(examData);
      error = result.error;
    }

    if (error) {
      console.error('Error saving exam:', error);
      toast.error('Failed to save exam');
    } else {
      toast.success(isEditing ? 'Exam updated successfully' : 'Exam created successfully');
      onSuccess();
      onClose();
    }
    setLoading(false);
  };

  const watchIsFree = form.watch("is_free");

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Exam' : 'Create New Exam'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Education Type */}
          <div className="space-y-2">
            <Label htmlFor="education_type">Education Type *</Label>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => form.setValue("education_type", "university")}
                className={`p-3 rounded-xl border-2 transition-all flex items-center justify-center gap-2 ${form.watch("education_type") === "university" ? "border-primary bg-primary/5 text-primary" : "border-border bg-card"}`}
              >
                <GraduationCap className="w-4 h-4" />
                University
              </button>
              <button
                type="button"
                onClick={() => form.setValue("education_type", "high_school")}
                className={`p-3 rounded-xl border-2 transition-all flex items-center justify-center gap-2 ${form.watch("education_type") === "high_school" ? "border-primary bg-primary/5 text-primary" : "border-border bg-card"}`}
              >
                <BookOpen className="w-4 h-4" />
                High School
              </button>
            </div>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              placeholder="Enter exam title"
              {...form.register("title")}
            />
            {form.formState.errors.title && (
              <p className="text-sm text-destructive">{form.formState.errors.title.message}</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Enter exam description"
              rows={3}
              {...form.register("description")}
            />
          </div>

          {/* Stream & Year */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="stream">Stream *</Label>
              <select
                id="stream"
                className="w-full px-3 py-2 rounded-md border border-input bg-background"
                {...form.register("stream")}
              >
                <option value="natural_science">Natural Science</option>
                <option value="social_science">Social Science</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="academic_year">{form.watch("education_type") === 'high_school' ? 'Grade' : 'Academic Year'} *</Label>
              <select
                id="academic_year"
                className="w-full px-3 py-2 rounded-md border border-input bg-background"
                {...form.register("academic_year", { valueAsNumber: true })}
              >
                {form.watch("education_type") === 'high_school' ? (
                  [9, 10, 11, 12].map(grade => (
                    <option key={grade} value={grade}>Grade {grade}</option>
                  ))
                ) : (
                  <>
                    <option value={0}>Freshman</option>
                    {[1, 2, 3, 4, 5].map(year => (
                      <option key={year} value={year}>Year {year}</option>
                    ))}
                  </>
                )}
              </select>
            </div>
          </div>

          {/* Department */}
          {form.watch("education_type") === 'university' && (
            <div className="space-y-2">
              <Label htmlFor="department_id">Department (Optional)</Label>
              <select
                id="department_id"
                className="w-full px-3 py-2 rounded-md border border-input bg-background"
                {...form.register("department_id")}
              >
                <option value="">No department</option>
                {filteredDepartments.map(dept => (
                  <option key={dept.id} value={dept.id}>{dept.name}</option>
                ))}
              </select>
              {filteredDepartments.length === 0 && (
                <p className="text-sm text-muted-foreground">No departments available for this stream</p>
              )}
            </div>
          )}

          {/* Course */}
          <div className="space-y-2">
            <Label htmlFor="course">
              {form.watch("education_type") === 'high_school' ? 'Exam-Subject' : `Exam-Course ${watchAcademicYear === 0 ? '*' : '(Optional)'}`}
            </Label>
            <select
              id="course"
              className="w-full px-3 py-2 rounded-md border border-input bg-background"
              {...form.register("course")}
            >
              <option value="">Select an exam-course</option>
              {courses
                .filter(c => {
                  if (form.watch("education_type") === 'university') {
                    return c.education_type === 'university' && (!watchDepartmentId || c.department_id === watchDepartmentId);
                  } else {
                    return c.education_type === 'high_school' && 
                           (c.stream === watchStream || c.stream === 'both') &&
                           (c.academic_year?.toString() === form.watch("academic_year").toString() || !c.academic_year);
                  }
                })
                .map(c => (
                  <option key={c.id} value={c.name}>
                    {c.code ? `${c.code} - ${c.name}` : c.name}
                  </option>
                ))}
            </select>
            <p className="text-sm text-muted-foreground">
              {form.watch("education_type") === 'high_school' 
                ? 'Select an exam-subject from the list' 
                : (watchDepartmentId ? 'Showing exam-courses for selected department' : 'Select a department above to filter exam-courses')}
            </p>
          </div>

          {/* Chapter (dynamically loaded from course) */}
          {watchCourse && (
            <div className="space-y-2">
              <Label htmlFor="chapter" className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-primary" />
                Chapter
              </Label>
              <select
                id="chapter"
                className="w-full px-3 py-2 rounded-md border border-input bg-background"
                {...form.register("chapter")}
              >
                <option value="">Not Specified</option>
                {courseChapters.map((ch, idx) => (
                  <option key={idx} value={`Chapter ${ch.number}: ${ch.title}`}>
                    Chapter {ch.number}: {ch.title}
                  </option>
                ))}
              </select>
              <p className="text-sm text-muted-foreground">
                {courseChapters.length} chapter{courseChapters.length !== 1 ? 's' : ''} available for this {form.watch("education_type") === 'high_school' ? 'exam-subject' : 'exam-course'}
              </p>
            </div>
          )}

          {/* Duration & Difficulty */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="duration_minutes">Duration (minutes) *</Label>
              <Input
                id="duration_minutes"
                type="number"
                min={5}
                max={300}
                {...form.register("duration_minutes", { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="difficulty">Difficulty *</Label>
              <select
                id="difficulty"
                className="w-full px-3 py-2 rounded-md border border-input bg-background"
                {...form.register("difficulty")}
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          {/* Free/Paid Toggle */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-muted">
            <div>
              <Label htmlFor="is_free" className="font-medium">Free Exam</Label>
              <p className="text-sm text-muted-foreground">Make this exam available for free</p>
            </div>
            <Switch
              id="is_free"
              checked={watchIsFree}
              onCheckedChange={(checked) => form.setValue("is_free", checked)}
            />
          </div>

          {/* Price (if not free) */}
          {!watchIsFree && (
            <div className="space-y-2">
              <Label htmlFor="price">Price (ETB) *</Label>
              <Input
                id="price"
                type="number"
                min={0}
                placeholder="Enter price"
                {...form.register("price", { valueAsNumber: true })}
              />
            </div>
          )}

          {/* Active Toggle */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-muted">
            <div>
              <Label htmlFor="is_active" className="font-medium">Active</Label>
              <p className="text-sm text-muted-foreground">Exam is visible to students</p>
            </div>
            <Switch
              id="is_active"
              checked={form.watch("is_active")}
              onCheckedChange={(checked) => form.setValue("is_active", checked)}
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? 'Saving...' : (isEditing ? 'Update Exam' : 'Create Exam')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
