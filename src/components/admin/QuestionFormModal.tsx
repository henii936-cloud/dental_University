import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RichContentEditor } from "@/components/rich-content/RichContentEditor";
import { ContentBlock } from "@/types/database";
import type { Question } from "./QuestionManager";

interface Chapter {
  id: string;
  name: string;
  order_index: number;
}

const questionSchema = z.object({
  question_type: z.enum(["multiple_choice", "true_false"]),
  explanation: z.string().max(2000).optional(),
});

type QuestionFormData = z.infer<typeof questionSchema>;

interface QuestionFormModalProps {
  open: boolean;
  onClose: () => void;
  examId: string;
  question: Question | null;
  orderIndex: number;
  onSuccess: () => void;
  chapters?: Chapter[];
}

// Convert blocks to a plain text fallback for the legacy question_text column
function blocksToPlainText(blocks: ContentBlock[]): string {
  return blocks
    .map(b => {
      if (b.type === "text") {
        return b.value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      }
      if (b.type === "math") return `[math: ${b.value}]`;
      if (b.type === "image") return "[image]";
      return "";
    })
    .filter(Boolean)
    .join(" ");
}

export function QuestionFormModal({
  open,
  onClose,
  examId,
  question,
  orderIndex,
  onSuccess,
  chapters = [],
}: QuestionFormModalProps) {
  const [loading, setLoading] = useState(false);
  const [questionBlocks, setQuestionBlocks] = useState<ContentBlock[]>([]);
  const [optionBlocks, setOptionBlocks] = useState<ContentBlock[][]>([[], [], [], []]);
  const [correctIndex, setCorrectIndex] = useState<number | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const isEditing = !!question;

  const form = useForm<QuestionFormData>({
    resolver: zodResolver(questionSchema),
    defaultValues: {
      question_type: "multiple_choice",
      explanation: "",
    },
  });

  const questionType = form.watch("question_type");

  useEffect(() => {
    if (question) {
      form.reset({
        question_type: question.question_type as "multiple_choice" | "true_false",
        explanation: question.explanation || "",
      });

      // Hydrate question blocks: prefer content_blocks, fallback to question_text
      const qBlocks = (question.content_blocks && question.content_blocks.length > 0)
        ? question.content_blocks
        : (question.question_text ? [{ type: "text" as const, value: `<p>${question.question_text}</p>` }] : []);
      setQuestionBlocks(qBlocks);

      // Hydrate option blocks
      const opts = question.options || [];
      const oBlocks = (question.option_blocks && question.option_blocks.length === opts.length)
        ? question.option_blocks
        : opts.map(o => o ? [{ type: "text" as const, value: `<p>${o}</p>` }] : []);
      setOptionBlocks(oBlocks.length > 0 ? oBlocks : [[], [], [], []]);

      // Find correct index from correct_answer text
      const idx = opts.findIndex(o => o === question.correct_answer);
      setCorrectIndex(idx >= 0 ? idx : null);
      setSelectedChapterId(question.chapter_id || null);
    } else {
      form.reset({ question_type: "multiple_choice", explanation: "" });
      setQuestionBlocks([]);
      setOptionBlocks([[], [], [], []]);
      setCorrectIndex(null);
      setSelectedChapterId(null);
    }
  }, [question, form]);

  useEffect(() => {
    if (questionType === "true_false") {
      setOptionBlocks([
        [{ type: "text", value: "<p>True</p>" }],
        [{ type: "text", value: "<p>False</p>" }],
      ]);
      setCorrectIndex(prev => (prev !== null && prev <= 1 ? prev : null));
    } else if (questionType === "multiple_choice" && optionBlocks.length === 2) {
      const isTrueFalse = optionBlocks[0]?.[0]?.type === "text"
        && /True/.test(optionBlocks[0]?.[0]?.value || "");
      if (isTrueFalse) {
        setOptionBlocks([[], [], [], []]);
        setCorrectIndex(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionType]);

  const addOption = () => {
    if (optionBlocks.length < 6) {
      setOptionBlocks([...optionBlocks, []]);
    }
  };

  const removeOption = (index: number) => {
    if (optionBlocks.length > 2) {
      const next = optionBlocks.filter((_, i) => i !== index);
      setOptionBlocks(next);
      if (correctIndex === index) setCorrectIndex(null);
      else if (correctIndex !== null && correctIndex > index) setCorrectIndex(correctIndex - 1);
    }
  };

  const updateOption = (index: number, blocks: ContentBlock[]) => {
    const next = [...optionBlocks];
    next[index] = blocks;
    setOptionBlocks(next);
  };

  const onSubmit = async (data: QuestionFormData) => {
    if (questionBlocks.length === 0) {
      toast.error("Please enter the question");
      return;
    }

    const validOptionBlocks = optionBlocks.filter(blocks => blocks.length > 0);
    if (validOptionBlocks.length < 2) {
      toast.error("Please add content to at least 2 options");
      return;
    }

    if (correctIndex === null || !optionBlocks[correctIndex] || optionBlocks[correctIndex].length === 0) {
      toast.error("Please select a correct answer");
      return;
    }

    setLoading(true);

    // Build legacy plain-text representations for the question_text and options columns
    const optionTexts = optionBlocks
      .filter(blocks => blocks.length > 0)
      .map(blocks => blocksToPlainText(blocks));
    const correctOptionText = blocksToPlainText(optionBlocks[correctIndex]);

    // Re-index correctIndex after filtering empty options
    const filteredOptionBlocks = optionBlocks.filter(blocks => blocks.length > 0);
    const newCorrectIdx = optionBlocks.slice(0, correctIndex).filter(b => b.length > 0).length;

    const questionData = {
      exam_id: examId,
      question_text: blocksToPlainText(questionBlocks),
      question_type: data.question_type,
      options: optionTexts,
      content_blocks: questionBlocks as unknown,
      option_blocks: filteredOptionBlocks as unknown,
      correct_answer: optionTexts[newCorrectIdx] || correctOptionText,
      explanation: data.explanation?.trim() || null,
      order_index: question?.order_index ?? orderIndex,
      chapter_id: selectedChapterId || null,
    } as never;

    let error;
    if (isEditing) {
      const result = await supabase
        .from("exam_questions")
        .update(questionData)
        .eq("id", question.id);
      error = result.error;
    } else {
      const result = await supabase.from("exam_questions").insert(questionData);
      error = result.error;
    }

    if (error) {
      console.error("Error saving question:", error);
      toast.error("Failed to save question");
    } else {
      toast.success(isEditing ? "Question updated" : "Question added");
      onSuccess();
      onClose();
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Question" : "Add New Question"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Chapter Selection */}
          {chapters.length > 0 && (
            <div className="space-y-2">
              <Label>Chapter</Label>
              <Select
                value={selectedChapterId || "none"}
                onValueChange={(value) => setSelectedChapterId(value === "none" ? null : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a chapter (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Chapter</SelectItem>
                  {chapters.map((chapter) => (
                    <SelectItem key={chapter.id} value={chapter.id}>
                      {chapter.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Question Type */}
          <div className="space-y-2">
            <Label>Question Type *</Label>
            <div className="flex gap-4">
              <label
                className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-xl border cursor-pointer transition-colors ${
                  questionType === "multiple_choice"
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-muted-foreground"
                }`}
              >
                <input
                  type="radio"
                  value="multiple_choice"
                  {...form.register("question_type")}
                  className="sr-only"
                />
                <span className="font-medium">Multiple Choice</span>
              </label>
              <label
                className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-xl border cursor-pointer transition-colors ${
                  questionType === "true_false"
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-muted-foreground"
                }`}
              >
                <input
                  type="radio"
                  value="true_false"
                  {...form.register("question_type")}
                  className="sr-only"
                />
                <span className="font-medium">True / False</span>
              </label>
            </div>
          </div>

          {/* Question Content */}
          <div className="space-y-2">
            <Label>Question *</Label>
            <RichContentEditor
              value={questionBlocks}
              onChange={setQuestionBlocks}
              placeholder="Enter your question. Use the toolbar to add formulas or images."
            />
          </div>

          {/* Options */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Answer Options *</Label>
              {questionType === "multiple_choice" && optionBlocks.length < 6 && (
                <Button type="button" variant="ghost" size="sm" onClick={addOption}>
                  <Plus className="w-4 h-4 mr-1" />
                  Add Option
                </Button>
              )}
            </div>

            <RadioGroup
              value={correctIndex !== null ? String(correctIndex) : ""}
              onValueChange={(v) => setCorrectIndex(Number(v))}
            >
              {optionBlocks.map((blocks, index) => (
                <div key={index} className="flex items-start gap-3 p-3 rounded-lg border border-border">
                  <RadioGroupItem
                    value={String(index)}
                    id={`option-${index}`}
                    disabled={blocks.length === 0}
                    className="shrink-0 mt-2"
                  />
                  <div className="flex-1 min-w-0">
                    {questionType === "true_false" ? (
                      <Label htmlFor={`option-${index}`} className="cursor-pointer font-medium">
                        {index === 0 ? "True" : "False"}
                      </Label>
                    ) : (
                      <RichContentEditor
                        value={blocks}
                        onChange={(b) => updateOption(index, b)}
                        placeholder={`Option ${index + 1}`}
                        compact
                      />
                    )}
                  </div>
                  {questionType === "multiple_choice" && optionBlocks.length > 2 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0 h-9 w-9 text-destructive hover:text-destructive"
                      onClick={() => removeOption(index)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}
            </RadioGroup>
            <p className="text-sm text-muted-foreground">
              Select the radio button next to the correct answer
            </p>
          </div>

          {/* Explanation */}
          <div className="space-y-2">
            <Label htmlFor="explanation">Explanation (Optional)</Label>
            <Textarea
              id="explanation"
              placeholder="Explain why this is the correct answer"
              rows={3}
              {...form.register("explanation")}
            />
            <p className="text-sm text-muted-foreground">
              This will be shown to students after they complete the exam
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? "Saving..." : isEditing ? "Update Question" : "Add Question"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
