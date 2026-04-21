import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Edit, Trash2, GripVertical, Check, X, Upload, BookOpen, Filter, List, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { QuestionFormModal } from "./QuestionFormModal";
import { BulkImportModal } from "./BulkImportModal";
import { ChapterManager } from "./ChapterManager";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { RichContentRenderer } from "@/components/rich-content/RichContentRenderer";

export interface Question {
  id: string;
  exam_id: string;
  question_text: string;
  question_type: string;
  options: string[];
  content_blocks?: import("@/types/database").ContentBlock[] | null;
  option_blocks?: import("@/types/database").ContentBlock[][] | null;
  correct_answer: string;
  explanation: string | null;
  order_index: number;
  chapter_id: string | null;
}

interface Chapter {
  id: string;
  name: string;
  order_index: number;
}

interface QuestionManagerProps {
  examId: string;
}

type ViewMode = 'flat' | 'grouped';

export function QuestionManager({ examId }: QuestionManagerProps) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [showChapters, setShowChapters] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [deleteQuestionId, setDeleteQuestionId] = useState<string | null>(null);
  const [filterChapterId, setFilterChapterId] = useState<string>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("flat");

  useEffect(() => {
    fetchQuestions();
    fetchChapters();
  }, [examId]);

  const fetchQuestions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('exam_questions')
      .select('*')
      .eq('exam_id', examId)
      .order('order_index', { ascending: true });

    if (error) {
      console.error('Error fetching questions:', error);
      toast.error('Failed to load questions');
    } else {
      // Parse options from JSON
      const parsedQuestions = (data || []).map(q => ({
        ...q,
        options: Array.isArray(q.options) ? q.options : JSON.parse(q.options as string || '[]'),
      }));
      setQuestions(parsedQuestions as unknown as Question[]);
    }
    setLoading(false);
  };

  const fetchChapters = async () => {
    const { data, error } = await supabase
      .from('chapters')
      .select('*')
      .eq('exam_id', examId)
      .order('order_index', { ascending: true });

    if (error) {
      console.error('Error fetching chapters:', error);
    } else {
      setChapters(data || []);
    }
  };

  // Filter and group questions
  const filteredQuestions = useMemo(() => {
    if (filterChapterId === "all") return questions;
    if (filterChapterId === "unassigned") return questions.filter(q => !q.chapter_id);
    return questions.filter(q => q.chapter_id === filterChapterId);
  }, [questions, filterChapterId]);

  const groupedQuestions = useMemo(() => {
    const groups: { chapter: Chapter | null; questions: Question[] }[] = [];
    
    // Sort chapters by order_index
    const sortedChapters = [...chapters].sort((a, b) => a.order_index - b.order_index);
    
    // Add questions for each chapter
    sortedChapters.forEach(chapter => {
      const chapterQuestions = questions.filter(q => q.chapter_id === chapter.id);
      if (chapterQuestions.length > 0) {
        groups.push({ chapter, questions: chapterQuestions });
      }
    });
    
    // Add unassigned questions at the end
    const unassignedQuestions = questions.filter(q => !q.chapter_id);
    if (unassignedQuestions.length > 0) {
      groups.push({ chapter: null, questions: unassignedQuestions });
    }
    
    return groups;
  }, [questions, chapters]);

  const getChapterName = (chapterId: string | null) => {
    if (!chapterId) return null;
    const chapter = chapters.find(c => c.id === chapterId);
    return chapter?.name || null;
  };

  const updateQuestionCount = async () => {
    const { error } = await supabase
      .from('exams')
      .update({ total_questions: questions.length })
      .eq('id', examId);

    if (error) {
      console.error('Error updating question count:', error);
    }
  };

  const handleDeleteQuestion = async () => {
    if (!deleteQuestionId) return;

    const { error } = await supabase
      .from('exam_questions')
      .delete()
      .eq('id', deleteQuestionId);

    if (error) {
      console.error('Error deleting question:', error);
      toast.error('Failed to delete question');
    } else {
      toast.success('Question deleted');
      fetchQuestions().then(() => updateQuestionCount());
    }
    setDeleteQuestionId(null);
  };

  const handleSuccess = () => {
    fetchQuestions().then(() => updateQuestionCount());
  };

  // Render a single question card
  const renderQuestionCard = (question: Question, displayIndex: number) => (
    <motion.div
      key={question.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="bg-background rounded-xl border border-border p-4"
    >
      <div className="flex items-start gap-3">
        <div className="flex items-center gap-2 text-muted-foreground">
          <GripVertical className="w-4 h-4" />
          <span className="font-medium text-sm">{displayIndex}</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-2 py-0.5 rounded text-xs font-medium ${
              question.question_type === 'multiple_choice' 
                ? 'bg-primary/20 text-primary' 
                : 'bg-accent/20 text-accent-foreground'
            }`}>
              {question.question_type === 'multiple_choice' ? 'MCQ' : 'True/False'}
            </span>
            {viewMode === 'flat' && getChapterName(question.chapter_id) && (
              <span className="px-2 py-0.5 rounded text-xs font-medium bg-secondary text-secondary-foreground">
                {getChapterName(question.chapter_id)}
              </span>
            )}
          </div>
          <div className="font-medium mb-3">
            <RichContentRenderer
              blocks={question.content_blocks}
              fallbackText={question.question_text}
            />
          </div>
          
          {/* Options */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-3">
            {question.options.map((option, optIndex) => {
              const isCorrect = option === question.correct_answer;
              const optBlocks = question.option_blocks?.[optIndex];
              return (
                <div
                  key={optIndex}
                  className={`flex items-start gap-2 px-3 py-2 rounded-lg text-sm ${
                    isCorrect
                      ? 'bg-success/20 text-success border border-success/30'
                      : 'bg-muted'
                  }`}
                >
                  {isCorrect ? (
                    <Check className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <X className="w-4 h-4 shrink-0 text-muted-foreground mt-0.5" />
                  )}
                  <div className="flex-1 min-w-0">
                    <RichContentRenderer blocks={optBlocks} fallbackText={option} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Explanation */}
          {question.explanation && (
            <div className="p-3 bg-muted/50 rounded-lg border border-border">
              <p className="text-xs font-medium text-muted-foreground mb-1">Explanation:</p>
              <p className="text-sm">{question.explanation}</p>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              setEditingQuestion(question);
              setIsFormOpen(true);
            }}
          >
            <Edit className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive hover:text-destructive"
            onClick={() => setDeleteQuestionId(question.id)}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className="p-4 md:p-6">
      <div className="flex flex-col gap-4 mb-4">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-lg">
            Questions ({questions.length})
          </h4>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={showChapters ? "secondary" : "outline"}
              onClick={() => setShowChapters(!showChapters)}
            >
              <BookOpen className="w-4 h-4 mr-2" />
              Chapters
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsBulkImportOpen(true)}
            >
              <Upload className="w-4 h-4 mr-2" />
              Bulk Import
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditingQuestion(null);
                setIsFormOpen(true);
              }}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Question
            </Button>
          </div>
        </div>

        {/* Filter and View Controls */}
        {chapters.length > 0 && (
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <Select value={filterChapterId} onValueChange={setFilterChapterId}>
                <SelectTrigger className="w-[200px] h-9">
                  <SelectValue placeholder="Filter by chapter" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Chapters</SelectItem>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {chapters.map((chapter) => (
                    <SelectItem key={chapter.id} value={chapter.id}>
                      {chapter.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
              <TabsList className="h-9">
                <TabsTrigger value="flat" className="gap-1.5 px-3">
                  <List className="w-4 h-4" />
                  Flat
                </TabsTrigger>
                <TabsTrigger value="grouped" className="gap-1.5 px-3">
                  <LayoutGrid className="w-4 h-4" />
                  Grouped
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {filterChapterId !== "all" && (
              <Badge variant="secondary" className="gap-1">
                {filterChapterId === "unassigned" 
                  ? `${filteredQuestions.length} unassigned`
                  : `${filteredQuestions.length} in ${getChapterName(filterChapterId)}`}
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* Chapter Manager */}
      {showChapters && (
        <div className="mb-6 p-4 bg-muted/30 rounded-xl border border-border">
          <ChapterManager examId={examId} onChaptersChange={fetchChapters} />
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <div className="w-6 h-6 border-3 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : questions.length === 0 ? (
        <div className="text-center py-8 bg-background/50 rounded-xl border border-dashed border-border">
          <p className="text-muted-foreground mb-3">No questions added yet</p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditingQuestion(null);
              setIsFormOpen(true);
            }}
          >
            <Plus className="w-4 h-4 mr-2" />
            Add First Question
          </Button>
        </div>
      ) : viewMode === 'flat' ? (
        /* Flat View */
        <div className="space-y-3">
          <AnimatePresence>
            {filteredQuestions.map((question, index) => 
              renderQuestionCard(question, index + 1)
            )}
          </AnimatePresence>
          {filteredQuestions.length === 0 && filterChapterId !== "all" && (
            <div className="text-center py-8 bg-background/50 rounded-xl border border-dashed border-border">
              <p className="text-muted-foreground">No questions in this chapter</p>
            </div>
          )}
        </div>
      ) : (
        /* Grouped View */
        <div className="space-y-6">
          {groupedQuestions.map((group) => (
            <div key={group.chapter?.id || 'unassigned'} className="space-y-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-primary" />
                <h5 className="font-semibold text-base">
                  {group.chapter?.name || 'Unassigned Questions'}
                </h5>
                <Badge variant="outline" className="ml-1">
                  {group.questions.length}
                </Badge>
              </div>
              <div className="space-y-3 pl-6 border-l-2 border-primary/20">
                <AnimatePresence>
                  {group.questions.map((question, index) => 
                    renderQuestionCard(question, index + 1)
                  )}
                </AnimatePresence>
              </div>
            </div>
          ))}
          {groupedQuestions.length === 0 && (
            <div className="text-center py-8 bg-background/50 rounded-xl border border-dashed border-border">
              <p className="text-muted-foreground">No questions to display</p>
            </div>
          )}
        </div>
      )}

      {/* Question Form Modal */}
      <QuestionFormModal
        open={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingQuestion(null);
        }}
        examId={examId}
        question={editingQuestion}
        orderIndex={questions.length}
        onSuccess={handleSuccess}
        chapters={chapters}
      />

      {/* Bulk Import Modal */}
      <BulkImportModal
        open={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
        examId={examId}
        startingOrderIndex={questions.length}
        onSuccess={handleSuccess}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteQuestionId} onOpenChange={() => setDeleteQuestionId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Question</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this question? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteQuestion}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
