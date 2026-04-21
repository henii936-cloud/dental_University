import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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
  academic_year: number | null;
  is_active: boolean;
  education_type: 'university' | 'high_school';
  stream: string | null;
}

interface CourseFormModalProps {
  open: boolean;
  onClose: () => void;
  course: Course | null;
  departments: Department[];
  onSuccess: () => void;
}

interface ChapterInput {
  number: string;
  title: string;
}

interface FormData {
  name: string;
  code: string;
  department_id: string;
  academic_year: string;
  education_type: 'university' | 'high_school';
  stream: string;
}

export function CourseFormModal({ open, onClose, course, departments, onSuccess }: CourseFormModalProps) {
  const [chapters, setChapters] = useState<ChapterInput[]>([]);

  const form = useForm<FormData>({
    defaultValues: {
      name: "",
      code: "",
      department_id: "",
      academic_year: "",
      education_type: "university",
      stream: "both"
    }
  });

  const watchName = form.watch("name");

  useEffect(() => {
    if (!course && watchName) {
      const words = watchName.trim().split(/\s+/);
      if (words.length > 0 && words[0] !== "") {
        let acronym = "";
        if (words.length === 1) {
          acronym = words[0].substring(0, 3).toUpperCase();
        } else {
          acronym = words.slice(0, 4).map(w => w[0]).join("").toUpperCase();
        }
        form.setValue("code", `${acronym}-101`, { shouldDirty: true });
      }
    } else if (!course && !watchName) {
      form.setValue("code", "");
    }
  }, [watchName, course, form]);

  useEffect(() => {
    if (course) {
      form.reset({
        name: course.name,
        code: course.code || "",
        department_id: course.department_id || "",
        academic_year: course.academic_year?.toString() || "",
        education_type: course.education_type || "university",
        stream: course.stream || "both",
      });

      // Try to parse chapters from description
      try {
        if (course.description && course.description.startsWith("[")) {
          const parsedChapters = JSON.parse(course.description);
          if (Array.isArray(parsedChapters)) {
            setChapters(parsedChapters);
          } else {
            setChapters([]);
          }
        } else {
          setChapters([]);
        }
      } catch (e) {
        setChapters([]);
      }
    } else {
      form.reset({ 
        name: "", 
        code: "", 
        department_id: "", 
        academic_year: "",
        education_type: "university",
        stream: "both" 
      });
      setChapters([]);
    }
  }, [course, open]);

  const handleAddChapter = () => {
    setChapters([...chapters, { number: (chapters.length + 1).toString(), title: "" }]);
  };

  const handleRemoveChapter = (index: number) => {
    const newChapters = [...chapters];
    newChapters.splice(index, 1);
    // Re-number remaining chapters
    const renumbered = newChapters.map((c, i) => ({ ...c, number: (i + 1).toString() }));
    setChapters(renumbered);
  };

  const updateChapter = (index: number, field: keyof ChapterInput, value: string) => {
    const newChapters = [...chapters];
    newChapters[index][field] = value;
    setChapters(newChapters);
  };

  const onSubmit = async (data: FormData) => {
    // Filter out empty chapters
    const validChapters = chapters.filter(c => c.title.trim() !== "");
    const chaptersJson = validChapters.length > 0 ? JSON.stringify(validChapters) : null;

    const payload = {
      name: data.name,
      code: data.code || null,
      department_id: data.education_type === 'university' ? (data.department_id || null) : null,
      academic_year: data.academic_year ? parseInt(data.academic_year) : null,
      education_type: data.education_type,
      stream: data.education_type === 'high_school' ? data.stream : 'both',
      description: chaptersJson,
    };

    let error;
    if (course) {
      ({ error } = await supabase.from('courses').update(payload).eq('id', course.id));
    } else {
      ({ error } = await supabase.from('courses').insert(payload));
    }

    if (error) {
      toast.error(`Failed to ${course ? 'update' : 'create'} exam-course`);
      console.error(error);
    } else {
      toast.success(`Exam-Course ${course ? 'updated' : 'created'} successfully`);
      onSuccess();
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{course ? "Edit Exam-Course" : "Add Exam-Course"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Exam-Course / Subject Name *</Label>
            <Input id="name" placeholder="e.g. Introduction to Logic" {...form.register("name", { required: true })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="code">Exam-Course Code (Auto-generated)</Label>
            <Input id="code" placeholder="e.g. PHIL-101" {...form.register("code")} />
          </div>
          <div className="space-y-2">
            <Label>Education Type *</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={form.watch("education_type") === 'university' ? "default" : "outline"}
                onClick={() => form.setValue("education_type", "university")}
                className="w-full"
              >
                University
              </Button>
              <Button
                type="button"
                variant={form.watch("education_type") === 'high_school' ? "default" : "outline"}
                onClick={() => form.setValue("education_type", "high_school")}
                className="w-full"
              >
                High School
              </Button>
            </div>
          </div>

          <div className="space-y-4 py-2 border-y">
            {form.watch("education_type") === 'university' ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="department_id">Department</Label>
                  <select
                    id="department_id"
                    {...form.register("department_id")}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  >
                    <option value="">No Department</option>
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="academic_year">Academic Year</Label>
                  <select
                    id="academic_year"
                    {...form.register("academic_year")}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  >
                    <option value="">Any Year / Not Specified</option>
                    <option value="0">Freshman</option>
                    <option value="1">1st Year</option>
                    <option value="2">2nd Year</option>
                    <option value="3">3rd Year</option>
                    <option value="4">4th Year</option>
                    <option value="5">Exit Exam / Final Mock</option>
                  </select>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="stream">Stream *</Label>
                  <select
                    id="stream"
                    {...form.register("stream")}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  >
                    <option value="natural_science">Natural Science</option>
                    <option value="social_science">Social Science</option>
                    <option value="both">Common (Both)</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="academic_year">Grade *</Label>
                  <select
                    id="academic_year"
                    {...form.register("academic_year")}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  >
                    <option value="9">Grade 9</option>
                    <option value="10">Grade 10</option>
                    <option value="11">Grade 11</option>
                    <option value="12">Grade 12</option>
                  </select>
                </div>
              </>
            )}
          </div>
          
          <div className="space-y-4 pt-2 border-t">
            <div className="flex items-center justify-between">
              <Label>Chapters</Label>
              <Button type="button" variant="outline" size="sm" onClick={handleAddChapter} className="h-8 gap-1">
                <Plus className="w-3 h-3" />
                Add Chapter
              </Button>
            </div>
            
            {chapters.length === 0 ? (
              <p className="text-sm text-muted-foreground italic">No chapters added yet.</p>
            ) : (
              <div className="space-y-3 max-h-[30vh] overflow-y-auto pr-2">
                {chapters.map((chapter, index) => (
                  <div key={index} className="flex items-start gap-2 p-3 bg-muted/30 rounded-lg border border-border">
                    <div className="w-20">
                      <Label className="text-xs mb-1 block text-muted-foreground">Number</Label>
                      <Input
                        value={chapter.number}
                        onChange={(e) => updateChapter(index, "number", e.target.value)}
                        className="h-8 text-sm"
                        placeholder="1"
                      />
                    </div>
                    <div className="flex-1">
                      <Label className="text-xs mb-1 block text-muted-foreground">Chapter Title</Label>
                      <div className="flex gap-2">
                        <Input
                          value={chapter.title}
                          onChange={(e) => updateChapter(index, "title", e.target.value)}
                          className="h-8 text-sm"
                          placeholder="e.g. Introduction"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10"
                          onClick={() => handleRemoveChapter(index)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          
          <div className="flex justify-end gap-3 pt-2 mt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit">{course ? "Update" : "Create"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
