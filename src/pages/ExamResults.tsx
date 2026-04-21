import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { 
  Trophy, 
  CheckCircle, 
  XCircle,
  ArrowRight,
  RotateCcw,
  Home,
  Clock,
  TrendingUp,
  Loader2,
  Lightbulb,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

interface AttemptData {
  id: string;
  exam_id: string;
  score: number | null;
  correct_answers: number | null;
  total_questions: number;
  time_spent_seconds: number | null;
  submitted_at: string | null;
  answers: Record<string, string>;
}

interface ExamQuestion {
  id: string;
  question_text: string;
  question_type: string;
  options: string[];
  correct_answer: string;
  explanation: string | null;
  chapter_id: string | null;
}

interface ChapterData {
  id: string;
  name: string;
}

const ExamResults = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState<AttemptData | null>(null);
  const [examTitle, setExamTitle] = useState("");
  const [examId, setExamId] = useState("");
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [chapters, setChapters] = useState<ChapterData[]>([]);
  const [wrongExpanded, setWrongExpanded] = useState(true);
  const [correctExpanded, setCorrectExpanded] = useState(false);

  useEffect(() => {
    if (!attemptId) return;

    const fetchData = async () => {
      setLoading(true);

      // Get session token explicitly
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setLoading(false);
        return;
      }

      // Fetch results via edge function (correct_answer only for submitted attempts)
      const { data, error } = await supabase.functions.invoke('get-exam-results', {
        body: { attempt_id: attemptId },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });


      if (error || !data) {
        setLoading(false);
        return;
      }

      const parsedAttempt: AttemptData = {
        ...data.attempt,
        answers: (typeof data.attempt.answers === 'object' && data.attempt.answers !== null && !Array.isArray(data.attempt.answers))
          ? data.attempt.answers as Record<string, string>
          : {},
      };

      setAttempt(parsedAttempt);
      setExamId(data.attempt.exam_id);
      setExamTitle(data.exam_title || "Exam");
      setQuestions(data.questions || []);
      setChapters(data.chapters || []);
      setLoading(false);
    };

    fetchData();
  }, [attemptId]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Results not found.</p>
      </div>
    );
  }

  const score = attempt.score ?? 0;
  const correctAnswers = attempt.correct_answers ?? 0;
  const wrongAnswers = attempt.total_questions - correctAnswers;
  const passed = score >= 50;

  const formatTime = (seconds: number | null) => {
    if (!seconds) return "00:00";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Build chapter breakdown
  const chapterMap = new Map(chapters.map(c => [c.id, c.name]));
  const topicBreakdown: { topic: string; correct: number; total: number; percentage: number }[] = [];

  if (questions.length > 0) {
    const topicStats: Record<string, { correct: number; total: number }> = {};

    questions.forEach(q => {
      const topicName = q.chapter_id ? (chapterMap.get(q.chapter_id) || "General") : "General";
      if (!topicStats[topicName]) topicStats[topicName] = { correct: 0, total: 0 };
      topicStats[topicName].total++;
      const userAnswer = attempt.answers[q.id] || "";
      if (userAnswer === q.correct_answer) topicStats[topicName].correct++;
    });

    for (const [topic, stats] of Object.entries(topicStats)) {
      topicBreakdown.push({
        topic,
        correct: stats.correct,
        total: stats.total,
        percentage: Math.round((stats.correct / stats.total) * 100),
      });
    }
  }

  // Separate wrong/correct questions
  const wrongQuestions = questions.filter(q => (attempt.answers[q.id] || "") !== q.correct_answer);
  const correctQuestionsList = questions.filter(q => (attempt.answers[q.id] || "") === q.correct_answer);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card border-b border-border">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
                <Trophy className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h1 className="text-sm font-semibold">Exam Results</h1>
                <p className="text-xs text-muted-foreground">{examTitle}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Score Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`relative overflow-hidden rounded-2xl p-6 md:p-10 ${
              passed 
                ? "bg-gradient-to-br from-success/20 via-success/10 to-background border-2 border-success/30" 
                : "bg-gradient-to-br from-destructive/20 via-destructive/10 to-background border-2 border-destructive/30"
            }`}
          >
            <div className="relative text-center">
              <div className={`inline-flex items-center justify-center w-28 h-28 md:w-36 md:h-36 rounded-full mb-4 ${
                passed ? "bg-success/20" : "bg-destructive/20"
              }`}>
                <span className={`text-4xl md:text-5xl font-bold ${
                  passed ? "text-success" : "text-destructive"
                }`}>
                  {score}%
                </span>
              </div>

              <h2 className={`text-2xl md:text-3xl font-bold mb-1 ${
                passed ? "text-success" : "text-destructive"
              }`}>
                {passed ? "Congratulations! 🎉" : "Keep Practicing! 💪"}
              </h2>
              <p className="text-sm text-muted-foreground mb-4">
                {passed ? "You've passed the exam!" : "Review the explanations and try again."}
              </p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-2xl mx-auto">
                <div className="bg-card rounded-xl p-3 border border-border">
                  <CheckCircle className="w-4 h-4 text-success mx-auto mb-1" />
                  <div className="text-xl font-bold text-success">{correctAnswers}</div>
                  <div className="text-xs text-muted-foreground">Correct</div>
                </div>
                <div className="bg-card rounded-xl p-3 border border-border">
                  <XCircle className="w-4 h-4 text-destructive mx-auto mb-1" />
                  <div className="text-xl font-bold text-destructive">{wrongAnswers}</div>
                  <div className="text-xs text-muted-foreground">Wrong</div>
                </div>
                <div className="bg-card rounded-xl p-3 border border-border">
                  <Clock className="w-4 h-4 text-muted-foreground mx-auto mb-1" />
                  <div className="text-xl font-bold">{formatTime(attempt.time_spent_seconds)}</div>
                  <div className="text-xs text-muted-foreground">Time</div>
                </div>
                <div className="bg-card rounded-xl p-3 border border-border">
                  <TrendingUp className="w-4 h-4 text-primary mx-auto mb-1" />
                  <div className="text-xl font-bold">{attempt.total_questions}</div>
                  <div className="text-xs text-muted-foreground">Total</div>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-3 mt-6">
                <Link to={`/exam/${examId}`}>
                  <Button variant="outline" size="sm">
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Retake
                  </Button>
                </Link>
                <Link to="/dashboard">
                  <Button size="sm">
                    <Home className="w-4 h-4 mr-2" />
                    Dashboard
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </div>
            </div>
          </motion.div>

          {/* Topic Breakdown */}
          {topicBreakdown.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-card rounded-xl p-4 border border-border"
            >
              <h2 className="font-semibold text-sm mb-3">Performance by Topic</h2>
              <div className="space-y-3">
                {topicBreakdown.map((topic, index) => (
                  <div key={topic.topic}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-xs">{topic.topic}</span>
                      <span className="text-xs text-muted-foreground">
                        {topic.correct}/{topic.total} ({topic.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${topic.percentage}%` }}
                        transition={{ delay: 0.2 + index * 0.05, duration: 0.4 }}
                        className={`h-full rounded-full ${
                          topic.percentage >= 80 ? "bg-success" : topic.percentage >= 60 ? "bg-warning" : "bg-destructive"
                        }`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Wrong Questions */}
          {wrongQuestions.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <div 
                className="flex items-center justify-between p-4 bg-card rounded-xl border border-border cursor-pointer hover:bg-muted/30 transition-colors mb-3"
                onClick={() => setWrongExpanded(!wrongExpanded)}
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-destructive/20 flex items-center justify-center">
                    <XCircle className="w-4 h-4 text-destructive" />
                  </div>
                  <h3 className="text-base font-bold text-destructive">Wrong Answers ({wrongQuestions.length})</h3>
                </div>
                {wrongExpanded ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </div>
              
              {wrongExpanded && (
                <div className="space-y-3">
                  {wrongQuestions.map((q, index) => {
                    const userAnswer = attempt.answers[q.id] || "";
                    return (
                      <motion.div 
                        key={q.id} 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        className="bg-card rounded-xl p-4 border-2 border-destructive/30 shadow-sm"
                      >
                        <p className="font-semibold text-sm mb-3 text-foreground">{index + 1}. {q.question_text}</p>
                        <div className="space-y-1.5 mb-3">
                          {q.options.map((option) => (
                            <div
                              key={option}
                              className={`p-2.5 rounded-lg border text-xs transition-colors ${
                                option === q.correct_answer
                                  ? "bg-success/10 border-success text-success"
                                  : option === userAnswer
                                  ? "bg-destructive/10 border-destructive text-destructive"
                                  : "bg-muted/50 border-border text-muted-foreground"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                {option === q.correct_answer && <CheckCircle className="w-3.5 h-3.5 text-success flex-shrink-0" />}
                                {option === userAnswer && option !== q.correct_answer && <XCircle className="w-3.5 h-3.5 text-destructive flex-shrink-0" />}
                                <span className={option === q.correct_answer || option === userAnswer ? "font-medium" : ""}>{option}</span>
                                {option === q.correct_answer && <span className="ml-auto text-[10px] font-bold bg-success/20 px-2 py-0.5 rounded uppercase tracking-wider">Correct</span>}
                                {option === userAnswer && option !== q.correct_answer && <span className="ml-auto text-[10px] font-bold bg-destructive/20 px-2 py-0.5 rounded uppercase tracking-wider">Your Answer</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                        {q.explanation && (
                          <div className="bg-blue-500/10 rounded-lg p-3.5 border border-blue-200 shadow-sm">
                            <div className="flex items-start gap-2.5">
                              <Lightbulb className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                              <div className="text-xs text-blue-900 leading-relaxed font-medium">
                                <span className="font-bold text-blue-700 mb-1 block uppercase tracking-wider text-[10px]">Detailed Explanation:</span>
                                {q.explanation}
                              </div>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* Correct Questions */}
          {correctQuestionsList.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <div 
                className="flex items-center justify-between p-4 bg-card rounded-xl border border-border cursor-pointer hover:bg-muted/30 transition-colors mb-3"
                onClick={() => setCorrectExpanded(!correctExpanded)}
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-success/20 flex items-center justify-center">
                    <CheckCircle className="w-4 h-4 text-success" />
                  </div>
                  <h3 className="text-base font-bold text-success">Correct Answers ({correctQuestionsList.length})</h3>
                </div>
                {correctExpanded ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </div>

              {correctExpanded && (
                <div className="space-y-3">
                  {correctQuestionsList.map((q, index) => (
                    <motion.div 
                      key={q.id}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="bg-card rounded-xl p-4 border-2 border-success/30 shadow-sm"
                    >
                      <p className="font-semibold text-sm mb-3 text-foreground">{index + 1}. {q.question_text}</p>
                      <div className="space-y-1.5 mb-3">
                        {q.options.map((option) => (
                          <div
                            key={option}
                            className={`p-2.5 rounded-lg border text-xs transition-colors ${
                              option === q.correct_answer
                                ? "bg-success/10 border-success text-success"
                                : "bg-muted/50 border-border text-muted-foreground"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              {option === q.correct_answer && <CheckCircle className="w-3.5 h-3.5 text-success flex-shrink-0" />}
                              <span className={option === q.correct_answer ? "font-medium" : ""}>{option}</span>
                              {option === q.correct_answer && <span className="ml-auto text-[10px] font-bold bg-success/20 px-2 py-0.5 rounded uppercase tracking-wider">Correct ✓</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                      {q.explanation && (
                        <div className="bg-blue-500/10 rounded-lg p-3.5 border border-blue-200 shadow-sm">
                          <div className="flex items-start gap-2.5">
                            <Lightbulb className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                            <div className="text-xs text-blue-900 leading-relaxed font-medium">
                              <span className="font-bold text-blue-700 mb-1 block uppercase tracking-wider text-[10px]">Detailed Explanation:</span>
                              {q.explanation}
                            </div>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExamResults;
