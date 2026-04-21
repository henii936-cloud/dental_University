import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ChevronRight, 
  ChevronLeft, 
  GraduationCap, 
  BookOpen, 
  Layers, 
  FileText, 
  Plus, 
  Check,
  X,
  Search
} from "lucide-react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { QuestionManager } from "./QuestionManager";

const STEPS = [
  "Education Type",
  "Stream",
  "Grade",
  "Subject",
  "Chapter",
  "Exam",
  "Questions"
];

const HIGH_SCHOOL_SUBJECTS = {
  natural_science: ["Math", "Physics", "Chemistry", "Biology"],
  social_science: ["History", "Geography", "Economics", "Civics"]
};

interface CreationWorkflowProps {
  open: boolean;
  onClose: () => void;
}

export function CreationWorkflow({ open, onClose }: CreationWorkflowProps) {
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  
  // Selection State
  const [educationType, setEducationType] = useState<string>("");
  const [stream, setStream] = useState<string>("");
  const [grade, setGrade] = useState<number | null>(null);
  const [subject, setSubject] = useState<string>("");
  const [chapter, setChapter] = useState<string>("");
  const [examId, setExamId] = useState<string>("");
  
  // Lists for selection
  const [existingChapters, setExistingChapters] = useState<string[]>([]);
  const [existingExams, setExistingExams] = useState<any[]>([]);
  
  // Creation States
  const [isCreatingChapter, setIsCreatingChapter] = useState(false);
  const [newChapterName, setNewChapterName] = useState("");
  const [isCreatingExam, setIsCreatingExam] = useState(false);
  const [newExamTitle, setNewExamTitle] = useState("");

  // Search/Filter
  const [chapterSearch, setChapterSearch] = useState("");
  const [examSearch, setExamSearch] = useState("");

  useEffect(() => {
    if (open) {
      setStep(0);
      setEducationType("");
      setStream("");
      setGrade(null);
      setSubject("");
      setChapter("");
      setExamId("");
    }
  }, [open]);

  // Fetch chapters when subject/grade changes
  useEffect(() => {
    if (subject && grade) {
      fetchExistingChapters();
    }
  }, [subject, grade]);

  // Fetch exams when chapter changes
  useEffect(() => {
    if (chapter) {
      fetchExistingExams();
    }
  }, [chapter, subject, grade]);

  const fetchExistingChapters = async () => {
    const { data } = await supabase
      .from('exams')
      .select('chapter')
      .eq('education_type', educationType)
      .eq('course', subject)
      .eq('academic_year', grade)
      .not('chapter', 'is', null);
    
    if (data) {
      const uniqueChapters = Array.from(new Set(data.map(d => d.chapter)));
      setExistingChapters(uniqueChapters as string[]);
    }
  };

  const fetchExistingExams = async () => {
    const { data } = await supabase
      .from('exams')
      .select('*')
      .eq('education_type', educationType)
      .eq('course', subject)
      .eq('academic_year', grade)
      .eq('chapter', chapter);
    
    if (data) {
      setExistingExams(data);
    }
  };

  const handleCreateExam = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('exams')
      .insert({
        title: newExamTitle || "Untitled Exam",
        course: subject,
        academic_year: grade,
        stream: stream as any,
        education_type: educationType as any,
        chapter: chapter,
        is_active: true,
        duration_minutes: 60,
        difficulty: 'medium',
        is_free: false,
        price: 0
      })
      .select()
      .single();

    if (error) {
      toast.error("Failed to create exam");
      setLoading(false);
      return;
    }

    setExamId(data.id);
    setStep(6); // Final step: Questions
    setLoading(false);
  };

  const nextStep = () => {
    if (step === 0 && educationType === "university") {
      // University flow not implemented in this specific requested workflow yet
      toast.info("University flow uses the standard exam management for now.");
      return;
    }
    setStep(prev => prev + 1);
  };

  const prevStep = () => setStep(prev => prev - 1);

  const renderStepContent = () => {
    switch (step) {
      case 0: // Education Type
        return (
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => { setEducationType("university"); nextStep(); }}
              className={`p-6 rounded-2xl border-2 transition-all flex flex-col items-center gap-4 hover:border-primary/50 group ${educationType === "university" ? "border-primary bg-primary/5 shadow-lg" : "border-border bg-card"}`}
            >
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center group-hover:scale-110 transition-transform">
                <GraduationCap className="w-8 h-8 text-white" />
              </div>
              <span className="font-semibold text-lg">University</span>
            </button>
            <button
              onClick={() => { setEducationType("high_school"); nextStep(); }}
              className={`p-6 rounded-2xl border-2 transition-all flex flex-col items-center gap-4 hover:border-primary/50 group ${educationType === "high_school" ? "border-primary bg-primary/5 shadow-lg" : "border-border bg-card"}`}
            >
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                <BookOpen className="w-8 h-8 text-white" />
              </div>
              <span className="font-semibold text-lg">High School</span>
            </button>
          </div>
        );

      case 1: // Stream
        return (
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => { setStream("natural_science"); nextStep(); }}
              className={`p-6 rounded-2xl border-2 transition-all flex flex-col items-center gap-4 hover:border-primary/50 group ${stream === "natural_science" ? "border-primary bg-primary/5 shadow-lg" : "border-border bg-card"}`}
            >
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Layers className="w-8 h-8 text-white" />
              </div>
              <span className="font-semibold text-lg">Natural Science</span>
            </button>
            <button
              onClick={() => { setStream("social_science"); nextStep(); }}
              className={`p-6 rounded-2xl border-2 transition-all flex flex-col items-center gap-4 hover:border-primary/50 group ${stream === "social_science" ? "border-primary bg-primary/5 shadow-lg" : "border-border bg-card"}`}
            >
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Layers className="w-8 h-8 text-white" />
              </div>
              <span className="font-semibold text-lg">Social Science</span>
            </button>
          </div>
        );

      case 2: // Grade
        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[9, 10, 11, 12].map(g => (
              <button
                key={g}
                onClick={() => { setGrade(g); nextStep(); }}
                className={`p-6 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 hover:border-primary/50 group ${grade === g ? "border-primary bg-primary/5 shadow-lg" : "border-border bg-card"}`}
              >
                <span className="text-3xl font-bold bg-gradient-to-br from-primary to-accent bg-clip-text text-transparent group-hover:scale-110 transition-transform">
                  {g}
                </span>
                <span className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Grade</span>
              </button>
            ))}
          </div>
        );

      case 3: // Subject
        const subjects = HIGH_SCHOOL_SUBJECTS[stream as keyof typeof HIGH_SCHOOL_SUBJECTS] || [];
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {subjects.map(s => (
              <button
                key={s}
                onClick={() => { setSubject(s); nextStep(); }}
                className={`p-4 rounded-xl border-2 transition-all flex items-center gap-4 hover:border-primary/50 group ${subject === s ? "border-primary bg-primary/5 shadow-lg" : "border-border bg-card"}`}
              >
                <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  <FileText className="w-6 h-6" />
                </div>
                <span className="font-semibold text-lg">{s}</span>
              </button>
            ))}
          </div>
        );

      case 4: // Chapter
        const filteredChapters = existingChapters.filter(c => c.toLowerCase().includes(chapterSearch.toLowerCase()));
        return (
          <div className="space-y-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  placeholder="Search chapters..." 
                  className="pl-9"
                  value={chapterSearch}
                  onChange={(e) => setChapterSearch(e.target.value)}
                />
              </div>
              <Button 
                variant="outline" 
                onClick={() => { setIsCreatingChapter(true); nextStep(); }}
                className="gap-2"
              >
                <Plus className="w-4 h-4" />
                Add New
              </Button>
            </div>
            
            <div className="grid grid-cols-1 gap-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {filteredChapters.map(c => (
                <button
                  key={c}
                  onClick={() => { setChapter(c); nextStep(); }}
                  className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all hover:border-primary/30 ${chapter === c ? "border-primary bg-primary/5" : "border-border bg-card"}`}
                >
                  <span className="font-medium">{c}</span>
                  {chapter === c && <Check className="w-4 h-4 text-primary" />}
                </button>
              ))}
              {filteredChapters.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  No existing chapters found. Click "Add New" to create one.
                </div>
              )}
            </div>
          </div>
        );

      case 5: // Exam
        if (isCreatingChapter) {
          return (
            <div className="space-y-6 py-4">
              <div className="space-y-2">
                <Label>New Chapter Name</Label>
                <Input 
                  placeholder="e.g. Chapter 3: Electricity" 
                  value={newChapterName}
                  onChange={e => setNewChapterName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label>First Exam Name for this Chapter</Label>
                <Input 
                  placeholder="e.g. Chapter Quiz 1" 
                  value={newExamTitle}
                  onChange={e => setNewExamTitle(e.target.value)}
                />
              </div>
              <Button 
                className="w-full" 
                onClick={() => {
                  setChapter(newChapterName);
                  handleCreateExam();
                }}
                disabled={!newChapterName || !newExamTitle || loading}
              >
                {loading ? "Creating..." : "Create Chapter & Exam"}
              </Button>
            </div>
          );
        }

        const filteredExams = existingExams.filter(e => e.title.toLowerCase().includes(examSearch.toLowerCase()));

        return (
          <div className="space-y-4">
             <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  placeholder="Search exams..." 
                  className="pl-9"
                  value={examSearch}
                  onChange={(e) => setExamSearch(e.target.value)}
                />
              </div>
              <Button 
                variant="outline" 
                onClick={() => { setIsCreatingExam(true); }}
                className="gap-2"
              >
                <Plus className="w-4 h-4" />
                Add New
              </Button>
            </div>

            {isCreatingExam ? (
              <div className="p-4 rounded-xl border-2 border-primary bg-primary/5 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-primary">Create New Exam</h4>
                  <button onClick={() => setIsCreatingExam(false)}><X className="w-4 h-4"/></button>
                </div>
                <div className="space-y-2">
                  <Label>Exam Title</Label>
                  <Input 
                    placeholder="e.g. Mid Exam 2024" 
                    value={newExamTitle} 
                    onChange={e => setNewExamTitle(e.target.value)}
                    autoFocus
                  />
                </div>
                <Button 
                  className="w-full" 
                  onClick={handleCreateExam}
                  disabled={!newExamTitle || loading}
                >
                   {loading ? "Creating..." : "Create & Continue"}
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                {filteredExams.map(e => (
                  <button
                    key={e.id}
                    onClick={() => { setExamId(e.id); nextStep(); }}
                    className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all hover:border-primary/30 ${examId === e.id ? "border-primary bg-primary/5" : "border-border bg-card"}`}
                  >
                    <div>
                      <div className="font-medium">{e.title}</div>
                      <div className="text-xs text-muted-foreground uppercase">{e.difficulty} • {e.duration_minutes} min</div>
                    </div>
                    <Check className={`w-4 h-4 text-primary transition-opacity ${examId === e.id ? "opacity-100" : "opacity-0"}`} />
                  </button>
                ))}
                {filteredExams.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    No existing exams found for this chapter. Click "Add New" to create one.
                  </div>
                )}
              </div>
            )}
          </div>
        );

      case 6: // Questions
        return (
          <div className="-mx-6">
            <QuestionManager examId={examId} />
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className={`${step === 6 ? 'max-w-6xl w-[95vw]' : 'max-w-2xl'} min-h-[400px] max-h-[90vh] flex flex-col p-0 overflow-hidden`}>
        <div className="p-6 border-b bg-muted/30">
          <DialogTitle className="flex items-center justify-between text-2xl font-display mb-4">
            <span>{step === 6 ? "Manage Questions" : "Question Creation Flow"}</span>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
          </DialogTitle>
          
          {step < 6 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
              {STEPS.slice(0, 6).map((s, i) => (
                <div key={s} className="flex items-center shrink-0">
                  <div className={`
                    w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all
                    ${i < step ? "bg-success text-white" : i === step ? "bg-primary text-white scale-110 shadow-lg" : "bg-muted text-muted-foreground"}
                  `}>
                    {i < step ? <Check className="w-4 h-4" /> : i + 1}
                  </div>
                  {i < 5 && (
                    <div className={`w-8 h-0.5 mx-1 ${i < step ? "bg-success" : "bg-muted"}`} />
                  )}
                </div>
              ))}
            </div>
          )}

          {step < 6 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {educationType && <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">{educationType === 'high_school' ? 'High School' : 'University'}</Badge>}
              {stream && <Badge variant="secondary" className="bg-teal-500/10 text-teal-600 border-teal-500/20">{stream.replace('_', ' ')}</Badge>}
              {grade && <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 border-blue-500/20">Grade {grade}</Badge>}
              {subject && <Badge variant="secondary" className="bg-orange-500/10 text-orange-600 border-orange-500/20">{subject}</Badge>}
              {chapter && <Badge variant="secondary" className="bg-purple-500/10 text-purple-600 border-purple-500/20">{chapter}</Badge>}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 scroll-smooth custom-scrollbar">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              {renderStepContent()}
            </motion.div>
          </AnimatePresence>
        </div>

        {step > 0 && step < 6 && (
          <div className="p-4 border-t flex justify-between bg-card">
            <Button variant="ghost" onClick={prevStep} className="gap-2">
              <ChevronLeft className="w-4 h-4" />
              Back
            </Button>
            {/* Some steps auto-advance, so Next button might be optional or for later steps */}
            {(step === 4 || step === 5) && !isCreatingExam && !isCreatingChapter && (
              <Button onClick={nextStep} disabled={step === 4 ? !chapter : !examId} className="gap-2">
                Next
                <ChevronRight className="w-4 h-4" />
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Badge({ children, className, variant }: { children: React.ReactNode, className?: string, variant?: any }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${className}`}>
      {children}
    </span>
  );
}
