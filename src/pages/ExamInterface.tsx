import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  Flag,
  AlertTriangle,
  BookOpen,
  Loader2,
  Grid3X3,
  CheckCircle,
  Send,
  Bookmark,
  BookmarkCheck,
} from "lucide-react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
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
import { RichContentRenderer } from "@/components/rich-content/RichContentRenderer";

interface ExamQuestion {
  id: string;
  question_text: string;
  question_type: string;
  options: string[];
  content_blocks?: import("@/types/database").ContentBlock[] | null;
  option_blocks?: import("@/types/database").ContentBlock[][] | null;
  correct_answer: string;
  explanation: string | null;
  chapter_id: string | null;
  order_index: number;
}

interface ExamData {
  id: string;
  title: string;
  description: string | null;
  duration_minutes: number;
  total_questions: number;
  academic_year: number;
  stream: string;
  course: string | null;
}

const ExamInterface = () => {
  const { id: examId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [exam, setExam] = useState<ExamData | null>(null);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [flagged, setFlagged] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [savedQuestionIds, setSavedQuestionIds] = useState<Set<string>>(new Set());

  // Load exam and questions (without correct_answer)
  useEffect(() => {
    if (!examId) return;
    const fetchExam = async () => {
      setLoading(true);

      // Get session token explicitly
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please log in to take exams.");
        navigate('/login');
        return;
      }

      const { data: examData, error: examError } = await supabase
        .from('exams')
        .select('id, title, description, duration_minutes, total_questions, academic_year, stream, course')
        .eq('id', examId)
        .single();

      if (examError || !examData) {
        toast.error("Failed to load exam");
        navigate('/exams');
        return;
      }

      // Fetch questions via edge function — pass token explicitly
      const { data: fnData, error: fnError } = await supabase.functions.invoke('get-exam-questions', {
        body: { exam_id: examId },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (fnError || !fnData?.questions) {
        toast.error("Failed to load questions");
        navigate('/exams');
        return;
      }

      const parsedQuestions: ExamQuestion[] = (fnData.questions || []).map((q: { id: string; question_text: string; question_type: string; options: unknown; content_blocks?: unknown; option_blocks?: unknown; chapter_id: string | null; order_index: number }) => ({
        ...q,
        correct_answer: '', // not provided by server
        explanation: null,
        options: Array.isArray(q.options) ? q.options as string[] : [],
        content_blocks: Array.isArray(q.content_blocks) ? q.content_blocks as import("@/types/database").ContentBlock[] : null,
        option_blocks: Array.isArray(q.option_blocks) ? q.option_blocks as import("@/types/database").ContentBlock[][] : null,
      }));

      setExam(examData);
      setQuestions(parsedQuestions);
      setTimeLeft(examData.duration_minutes * 60);
      setLoading(false);
    };
    fetchExam();
  }, [examId, navigate]);

  // Load saved questions
  useEffect(() => {
    if (!user) return;
    const fetchSaved = async () => {
      const { data, error } = await supabase
        .from('saved_questions')
        .select('question_id')
        .eq('user_id', user.id);
      
      if (data) {
        setSavedQuestionIds(new Set(data.map(q => q.question_id)));
      }
    };
    fetchSaved();
  }, [user]);

  const toggleSaveQuestion = async (questionId: string) => {
    if (!user) {
      toast.error("Please log in to save questions");
      return;
    }

    const isSaved = savedQuestionIds.has(questionId);
    
    if (isSaved) {
      const { error } = await supabase
        .from('saved_questions')
        .delete()
        .eq('user_id', user.id)
        .eq('question_id', questionId);
      
      if (error) {
        toast.error("Failed to remove question");
        return;
      }
      
      setSavedQuestionIds(prev => {
        const next = new Set(prev);
        next.delete(questionId);
        return next;
      });
      toast.success("Question removed from bookmarks");
    } else {
      const { error } = await supabase
        .from('saved_questions')
        .insert({
          user_id: user.id,
          question_id: questionId
        });
      
      if (error) {
        toast.error("Failed to save question");
        return;
      }
      
      setSavedQuestionIds(prev => {
        const next = new Set(prev);
        next.add(questionId);
        return next;
      });
      toast.success("Question saved to bookmarks!");
    }
  };

  // Timer
  useEffect(() => {
    if (loading || timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [loading]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const progress = questions.length > 0 ? (Object.keys(answers).length / questions.length) * 100 : 0;
  const unansweredCount = questions.length - Object.keys(answers).length;
  const answeredCount = Object.keys(answers).length;

  const handleAutoSubmit = () => { confirmSubmit(); };

  const handleSubmit = () => {
    if (unansweredCount > 0) {
      setShowSubmitDialog(true);
    } else {
      confirmSubmit();
    }
  };

  const confirmSubmit = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("Your session has expired. Please log in again.");
      navigate('/login');
      return;
    }
    if (!exam || submitting) return;
    setSubmitting(true);
    setShowSubmitDialog(false);

    const timeTaken = exam.duration_minutes * 60 - timeLeft;
    const answersJson: Record<string, string> = {};
    questions.forEach((q, index) => {
      answersJson[q.id] = answers[index] || "";
    });

    // Grade server-side via edge function — pass token explicitly
    const { data: result, error } = await supabase.functions.invoke('grade-exam', {
      body: {
        exam_id: exam.id,
        answers: answersJson,
        time_spent_seconds: timeTaken,
      },
      headers: { Authorization: `Bearer ${session.access_token}` },
    });

    if (error || !result?.attempt_id) {
      toast.error("Failed to submit exam. Please try again.");
      setSubmitting(false);
      return;
    }
    navigate(`/results/${result.attempt_id}`);
  };

  const toggleFlag = (index: number) => {
    setFlagged((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const timerDanger = timeLeft < 300;
  const timerWarning = timeLeft < 600 && !timerDanger;

  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-background gap-3">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
        <p className="text-sm text-muted-foreground font-medium">Loading exam...</p>
      </div>
    );
  }

  if (!exam || questions.length === 0) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-background gap-3">
        <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 text-destructive" />
        </div>
        <p className="text-muted-foreground font-medium">No questions found for this exam.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/exams')}>Back to Exams</Button>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden relative">
      {/* ═══ HEADER ═══ */}
      <header className="flex-shrink-0 bg-card/80 backdrop-blur-xl border-b border-border/50 z-20">
        <div className="px-4 sm:px-6 h-14 flex items-center justify-between">
          {/* Left: Exam info */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center flex-shrink-0">
              <BookOpen className="w-4.5 h-4.5 text-primary-foreground" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold truncate leading-tight">{exam.title}</h1>
              <p className="text-[11px] text-muted-foreground leading-tight">
                {exam.course && <span>{exam.course} • </span>}Year {exam.academic_year}
              </p>
            </div>
          </div>

          {/* Center: Timer */}
          <div className={`
            flex items-center gap-2 px-3 py-1.5 rounded-xl font-mono text-sm font-bold transition-all
            ${timerDanger
              ? "bg-destructive/15 text-destructive ring-1 ring-destructive/30 animate-pulse"
              : timerWarning
              ? "bg-warning/15 text-warning ring-1 ring-warning/30"
              : "bg-muted/80 text-foreground"
            }
          `}>
            <Clock className="w-4 h-4" />
            <span>{formatTime(timeLeft)}</span>
          </div>

          {/* Right: Progress + Submit */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col items-end gap-0.5">
              <span className="text-xs font-medium">{answeredCount}/{questions.length}</span>
              <div className="w-20 h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-accent to-secondary rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>
        
        </div>
      </header>

      {/* ═══ MAIN CONTENT ═══ */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT: Question + Options + Nav */}
        <div className="flex-1 min-h-0 flex flex-col px-4 sm:px-6 py-3 overflow-hidden">
          <div className="flex-1 min-h-0 flex flex-col max-w-2xl w-full mx-auto">
            {/* Question badge row */}
            <div className="flex-shrink-0 flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-xs font-bold">
                  Q{currentQuestion + 1} of {questions.length}
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-muted text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
                  {questions[currentQuestion].question_type === "true_false" ? "True / False" : "Multiple Choice"}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  className={`h-7 text-xs px-2.5 gap-1.5 transition-all ${
                    savedQuestionIds.has(questions[currentQuestion].id)
                      ? "text-accent hover:text-accent/80 bg-accent/10"
                      : "text-muted-foreground hover:text-accent"
                  }`}
                  onClick={() => toggleSaveQuestion(questions[currentQuestion].id)}
                >
                  {savedQuestionIds.has(questions[currentQuestion].id) ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5 fill-current" />
                      Saved
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5" />
                      Save
                    </>
                  )}
                </Button>
                <Button
                  variant={flagged.includes(currentQuestion) ? "default" : "ghost"}
                  size="sm"
                  className={`h-7 text-xs px-2.5 gap-1 ${
                    flagged.includes(currentQuestion)
                      ? "bg-warning/20 text-warning hover:bg-warning/30 border-0"
                      : "text-muted-foreground hover:text-warning"
                  }`}
                  onClick={() => toggleFlag(currentQuestion)}
                >
                  <Flag className="w-3 h-3" />
                  {flagged.includes(currentQuestion) ? "Flagged" : "Flag"}
                </Button>
              </div>
            </div>

            {/* Question card */}
            <motion.div
              key={currentQuestion}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="flex-1 min-h-0 bg-card rounded-2xl border border-border/60 shadow-sm flex flex-col overflow-hidden"
            >
              {/* Question text */}
              <div className="p-4 sm:p-5 pb-3 flex-shrink-0 border-b border-border/40">
                <div className="text-sm sm:text-base font-semibold leading-relaxed text-foreground">
                  <RichContentRenderer
                    blocks={questions[currentQuestion].content_blocks}
                    fallbackText={questions[currentQuestion].question_text}
                  />
                </div>
              </div>

              {/* Options */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 pt-3">
                <RadioGroup
                  value={answers[currentQuestion] || ""}
                  onValueChange={(value) =>
                    setAnswers((prev) => ({ ...prev, [currentQuestion]: value }))
                  }
                  className="space-y-2"
                >
                  {questions[currentQuestion].options.map((option, index) => {
                    const isSelected = answers[currentQuestion] === option;
                    const letter = String.fromCharCode(65 + index);
                    return (
                      <motion.div
                        key={option}
                        whileTap={{ scale: 0.98 }}
                        className={`
                          group flex items-center gap-3 p-3 sm:p-3.5 rounded-xl border-2 cursor-pointer transition-all duration-150
                          ${isSelected
                            ? "border-accent bg-accent/8 shadow-sm shadow-accent/10"
                            : "border-border/60 hover:border-accent/40 hover:bg-muted/40"
                          }
                        `}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [currentQuestion]: option }))
                        }
                      >
                        <div className={`
                          w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 transition-all
                          ${isSelected
                            ? "bg-accent text-accent-foreground"
                            : "bg-muted text-muted-foreground group-hover:bg-accent/20 group-hover:text-accent"
                          }
                        `}>
                          {letter}
                        </div>
                        <RadioGroupItem value={option} id={`option-${index}`} className="sr-only" />
                        <Label
                          htmlFor={`option-${index}`}
                          className={`flex-1 cursor-pointer text-sm leading-snug ${
                            isSelected ? "font-medium text-foreground" : "text-muted-foreground"
                          }`}
                        >
                          <RichContentRenderer
                            blocks={questions[currentQuestion].option_blocks?.[index]}
                            fallbackText={option}
                          />
                        </Label>
                        {isSelected && (
                          <CheckCircle className="w-4 h-4 text-accent flex-shrink-0" />
                        )}
                      </motion.div>
                    );
                  })}
                </RadioGroup>
              </div>
            </motion.div>

            {/* Bottom nav buttons */}
            <div className="flex-shrink-0 flex items-center justify-between pt-2.5 gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-9 px-3 text-xs font-medium rounded-xl"
                onClick={() => setCurrentQuestion((prev) => Math.max(0, prev - 1))}
                disabled={currentQuestion === 0}
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>

              <Button
                size="sm"
                onClick={handleSubmit}
                disabled={submitting || authLoading}
                className="h-9 px-4 text-xs font-semibold rounded-xl bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary shadow-md"
              >
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Send className="w-3.5 h-3.5 mr-1" />}
                Submit
              </Button>

              <Button
                variant="outline"
                size="sm"
                className="h-9 px-3 text-xs font-medium rounded-xl"
                onClick={() => setCurrentQuestion((prev) => Math.min(questions.length - 1, prev + 1))}
                disabled={currentQuestion === questions.length - 1}
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        </div>

        {/* RIGHT: Question Navigator Panel (desktop) / Below (mobile) */}
        <div className="flex-shrink-0 max-h-[25vh] lg:max-h-none lg:w-56 xl:w-64 border-t lg:border-t-0 lg:border-l border-border/50 bg-card/50 overflow-y-auto">
          <div className="p-3 sm:p-4">
            {/* Header */}
            <div className="mb-3">
              <div className="flex items-center gap-2 mb-1">
                <Grid3X3 className="w-4 h-4 text-primary" />
                <h3 className="text-xs font-semibold text-foreground">Questions</h3>
              </div>
              <p className="text-[10px] text-muted-foreground">
                {answeredCount} answered • {flagged.length} flagged • {unansweredCount} left
              </p>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-x-3 gap-y-1 mb-3 text-[10px] text-muted-foreground">
              <div className="flex items-center gap-1">
                <div className="w-2.5 h-2.5 rounded bg-accent/20 border border-accent/40" />
                <span>Current</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2.5 h-2.5 rounded bg-success/20 border border-success/40" />
                <span>Done</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2.5 h-2.5 rounded bg-warning/20 border border-warning/40" />
                <span>Flagged</span>
              </div>
            </div>

            {/* Question grid */}
            <div className="grid grid-cols-6 lg:grid-cols-4 xl:grid-cols-5 gap-1.5">
              {questions.map((_, index) => {
                const isCurrent = currentQuestion === index;
                const isAnswered = answers[index] !== undefined;
                const isFlagged = flagged.includes(index);

                return (
                  <button
                    key={index}
                    onClick={() => setCurrentQuestion(index)}
                    className={`
                      relative w-full aspect-square rounded-lg text-[11px] font-bold transition-all
                      flex items-center justify-center
                      ${isCurrent
                        ? "bg-accent/20 text-accent ring-2 ring-accent ring-offset-1 ring-offset-card"
                        : isAnswered
                        ? "bg-success/15 text-success hover:bg-success/25"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }
                      ${isFlagged && !isCurrent ? "ring-2 ring-warning/60 ring-offset-1 ring-offset-card" : ""}
                    `}
                  >
                    {index + 1}
                    {isFlagged && (
                      <Flag className="w-2 h-2 text-warning absolute top-0 right-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ═══ SUBMIT DIALOG ═══ */}
      <AlertDialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-warning/15 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-warning" />
              </div>
              Unanswered Questions
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm">
              You have <span className="font-semibold text-foreground">{unansweredCount}</span> unanswered question{unansweredCount > 1 ? "s" : ""}.
              Are you sure you want to submit your exam?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Continue Exam</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmSubmit}
              className="bg-destructive hover:bg-destructive/90 rounded-xl"
            >
              Submit Anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ExamInterface;
