import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface ExamAttempt {
  id: string;
  exam_id: string;
  score: number | null;
  correct_answers: number | null;
  total_questions: number;
  status: string;
  submitted_at: string | null;
  time_spent_seconds: number | null;
  answers: Record<string, string>;
  exam?: {
    id: string;
    title: string;
    academic_year: number;
    stream: string;
    department: string | null;
  };
}

interface ChapterPerformance {
  chapter_id: string;
  chapter_name: string;
  total_questions: number;
  correct_answers: number;
  percentage: number;
}

interface YearPerformance {
  year: number;
  yearLabel: string;
  total_exams: number;
  completed_exams: number;
  total_questions: number;
  correct_answers: number;
  average_score: number;
}

interface PerformanceStats {
  totalExams: number;
  completedExams: number;
  totalQuestions: number;
  correctAnswers: number;
  wrongAnswers: number;
  averageScore: number;
  bestScore: number;
  worstScore: number;
  totalTimeSpent: number;
  averageTimePerExam: number;
  improvementTrend: number;
  chapterPerformance: ChapterPerformance[];
  yearPerformance: YearPerformance[];
  recentAttempts: ExamAttempt[];
  streakDays: number;
  isMockData?: boolean;
}

const getYearLabel = (year: number): string => {
  if (year === 5) return "Exit Exam";
  return `Year ${year}`;
};



export function usePerformance() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["performance", user?.id],
    queryFn: async (): Promise<PerformanceStats | null> => {
      if (!user) throw new Error("User not authenticated");

      // Fetch all completed exam attempts with exam details
      const { data: attempts, error: attemptsError } = await supabase
        .from("exam_attempts")
        .select(`
          id,
          exam_id,
          score,
          correct_answers,
          total_questions,
          status,
          submitted_at,
          time_spent_seconds,
          answers,
          exam:exams (
            id,
            title,
            academic_year,
            stream,
            department,
            course,
            chapter
          )
        `)
        .eq("user_id", user.id)
        .order("submitted_at", { ascending: false });

      if (attemptsError) throw attemptsError;

      const completedAttempts = (attempts || []).filter(
        (a) => (a.status === "completed" || a.status === "submitted") && a.score !== null
      ) as unknown as ExamAttempt[];

      // If no completed attempts, return null to show empty state
      if (completedAttempts.length === 0) {
        return null;
      }

      // Calculate basic stats
      const totalExams = attempts?.length || 0;
      const completedExams = completedAttempts.length;
      const totalQuestions = completedAttempts.reduce(
        (sum, a) => sum + (a.total_questions || 0),
        0
      );
      const correctAnswers = completedAttempts.reduce(
        (sum, a) => sum + (a.correct_answers || 0),
        0
      );
      const wrongAnswers = totalQuestions - correctAnswers;
      const scores = completedAttempts
        .map((a) => a.score)
        .filter((s): s is number => s !== null);
      const averageScore =
        scores.length > 0
          ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
          : 0;
      const bestScore = scores.length > 0 ? Math.max(...scores) : 0;
      const worstScore = scores.length > 0 ? Math.min(...scores) : 0;
      const totalTimeSpent = completedAttempts.reduce(
        (sum, a) => sum + (a.time_spent_seconds || 0),
        0
      );
      const averageTimePerExam =
        completedExams > 0 ? Math.round(totalTimeSpent / completedExams) : 0;

      // Calculate improvement trend (compare recent 5 vs previous 5)
      let improvementTrend = 0;
      if (scores.length >= 4) {
        const recentScores = scores.slice(0, Math.min(5, Math.floor(scores.length / 2)));
        const olderScores = scores.slice(Math.min(5, Math.floor(scores.length / 2)));
        const recentAvg = recentScores.reduce((a, b) => a + b, 0) / recentScores.length;
        const olderAvg = olderScores.reduce((a, b) => a + b, 0) / olderScores.length;
        improvementTrend = Math.round(recentAvg - olderAvg);
      }

      // Fetch chapter performance
      const examIds = [...new Set(completedAttempts.map((a) => a.exam_id))];
      let chapterPerformance: ChapterPerformance[] = [];

      if (examIds.length > 0) {
        // Get all questions for completed exams with their chapters
        const { data: questions, error: questionsError } = await supabase
          .from("exam_questions")
          .select(`
            id,
            exam_id,
            chapter_id,
            correct_answer,
            chapter:chapters (
              id,
              name
            )
          `)
          .in("exam_id", examIds);

        if (!questionsError && questions) {
          // Build a map of question_id -> correct_answer
          const questionMap = new Map(
            questions.map((q) => [q.id, { correct: q.correct_answer, chapterId: q.chapter_id, chapterName: (q.chapter as any)?.name }])
          );

          // Aggregate by chapter
          const chapterStats: Record<string, { name: string; total: number; correct: number }> = {};

          for (const attempt of completedAttempts) {
            const answers = attempt.answers as Record<string, string>;
            for (const [questionId, userAnswer] of Object.entries(answers)) {
              const questionInfo = questionMap.get(questionId);
              let chId = questionInfo?.chapterId;
              let chName = questionInfo?.chapterName;

              // Fallback to exam chapter if question chapter is missing
              if (!chId) {
                const exam = (attempt as any).exam;
                if (exam?.chapter) {
                  chName = exam.chapter;
                  chId = `chap-${chName}`; // Use name-based ID for grouping
                } else if (exam?.title) {
                  chName = "Full Course / General";
                  chId = "general";
                }
              }

              if (chId && chName) {
                if (!chapterStats[chId]) {
                  chapterStats[chId] = {
                    name: chName,
                    total: 0,
                    correct: 0,
                  };
                }
                chapterStats[chId].total++;
                if (userAnswer === questionInfo?.correct) {
                  chapterStats[chId].correct++;
                }
              }
            }
          }

          chapterPerformance = Object.entries(chapterStats)
            .map(([chapterId, stats]) => ({
              chapter_id: chapterId,
              chapter_name: stats.name,
              total_questions: stats.total,
              correct_answers: stats.correct,
              percentage: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
            }))
            .sort((a, b) => b.percentage - a.percentage);
        }
      }

      // Calculate year performance
      const yearStats: Record<number, { exams: Set<string>; completed: number; total: number; correct: number; scores: number[] }> = {};

      for (const attempt of completedAttempts) {
        const exam = attempt.exam as any;
        if (exam?.academic_year) {
          const year = exam.academic_year;
          if (!yearStats[year]) {
            yearStats[year] = { exams: new Set(), completed: 0, total: 0, correct: 0, scores: [] };
          }
          yearStats[year].exams.add(attempt.exam_id);
          yearStats[year].completed++;
          yearStats[year].total += attempt.total_questions || 0;
          yearStats[year].correct += attempt.correct_answers || 0;
          if (attempt.score !== null) {
            yearStats[year].scores.push(attempt.score);
          }
        }
      }

      const yearPerformance: YearPerformance[] = Object.entries(yearStats)
        .map(([year, stats]) => ({
          year: parseInt(year),
          yearLabel: getYearLabel(parseInt(year)),
          total_exams: stats.exams.size,
          completed_exams: stats.completed,
          total_questions: stats.total,
          correct_answers: stats.correct,
          average_score:
            stats.scores.length > 0
              ? Math.round(stats.scores.reduce((a, b) => a + b, 0) / stats.scores.length)
              : 0,
        }))
        .sort((a, b) => a.year - b.year);

      // Calculate streak (consecutive days with completed exams)
      let streakDays = 0;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const attemptDates = completedAttempts
        .filter((a) => a.submitted_at)
        .map((a) => {
          const d = new Date(a.submitted_at!);
          d.setHours(0, 0, 0, 0);
          return d.getTime();
        })
        .filter((v, i, arr) => arr.indexOf(v) === i)
        .sort((a, b) => b - a);

      if (attemptDates.length > 0) {
        const todayTime = today.getTime();
        const oneDayMs = 24 * 60 * 60 * 1000;
        
        if (attemptDates[0] >= todayTime - oneDayMs) {
          streakDays = 1;
          for (let i = 1; i < attemptDates.length; i++) {
            if (attemptDates[i - 1] - attemptDates[i] <= oneDayMs) {
              streakDays++;
            } else {
              break;
            }
          }
        }
      }

      return {
        totalExams,
        completedExams,
        totalQuestions,
        correctAnswers,
        wrongAnswers,
        averageScore,
        bestScore,
        worstScore,
        totalTimeSpent,
        averageTimePerExam,
        improvementTrend,
        chapterPerformance,
        yearPerformance,
        recentAttempts: completedAttempts.slice(0, 10) as ExamAttempt[],
        streakDays,
      };
    },
    enabled: !!user,
  });
}
