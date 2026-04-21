import { useState, useRef } from "react";
 import { Upload, FileSpreadsheet, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";

interface ImportedQuestion {
  question_text: string;
  question_type: "multiple_choice" | "true_false";
  options: string[];
  correct_answer: string;
  explanation?: string;
}

interface ValidationResult {
  valid: boolean;
  errors: string[];
  question?: ImportedQuestion;
}

interface BulkImportModalProps {
  open: boolean;
  onClose: () => void;
  examId: string;
  startingOrderIndex: number;
  onSuccess: () => void;
}

export function BulkImportModal({
  open,
  onClose,
  examId,
  startingOrderIndex,
  onSuccess,
}: BulkImportModalProps) {
  const [loading, setLoading] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [parsedQuestions, setParsedQuestions] = useState<ValidationResult[]>([]);
  const [activeTab, setActiveTab] = useState<"upload" | "preview">("upload");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateQuestion = (q: any, index: number): ValidationResult => {
    const errors: string[] = [];

    // Map new CSV headers (stripped spaces/lowercase)
    const qText = q.question || q.question_text;
    const qType = q.question_type || "multiple_choice"; // Default to multiple choice
    const optA = q.optiona || q.option_a;
    const optB = q.optionb || q.option_b;
    const optC = q.optionc || q.option_c;
    const optD = q.optiond || q.option_d;
    let corrAns = q.correctanswer || q.correct_answer;
    const expl = q.explanation;

    // Validate question_text
    if (!qText || typeof qText !== "string" || qText.trim().length < 5) {
      errors.push(`Question ${index + 1}: Question text must be at least 5 characters`);
    }

    // Validate options
    let options: string[] = [];
    if (optA) options.push(optA.toString().trim());
    if (optB) options.push(optB.toString().trim());
    if (optC) options.push(optC.toString().trim());
    if (optD) options.push(optD.toString().trim());
    
    // Fallback for any other format
    if (options.length === 0 && Array.isArray(q.options)) {
      options = q.options.filter((o: any) => typeof o === "string" && o.trim() !== "");
    }

    if (options.length < 2) {
      errors.push(`Question ${index + 1}: Must have at least 2 options`);
    }

    // Handle A/B/C/D mapping to actual option text
    if (corrAns && typeof corrAns === "string") {
      const cleanAns = corrAns.trim().toUpperCase();
      if (cleanAns === "A" && options.length >= 1) corrAns = options[0];
      else if (cleanAns === "B" && options.length >= 2) corrAns = options[1];
      else if (cleanAns === "C" && options.length >= 3) corrAns = options[2];
      else if (cleanAns === "D" && options.length >= 4) corrAns = options[3];
    }

    // Validate correct_answer
    if (!corrAns || typeof corrAns !== "string" || corrAns.trim() === "") {
      errors.push(`Question ${index + 1}: Correct answer is required`);
    } else if (options.length > 0 && !options.includes(corrAns.trim())) {
      errors.push(`Question ${index + 1}: Correct answer must be one of the options (or A, B, C, D)`);
    }

    if (errors.length > 0) {
      return { valid: false, errors };
    }

    return {
      valid: true,
      errors: [],
      question: {
        question_text: qText.trim(),
        question_type: qType,
        options: options,
        correct_answer: corrAns.trim(),
        explanation: expl?.trim() || undefined,
      },
    };
  };

  const parseCSV = (content: string): any[] => {
    const lines = content.split("\n").filter((line) => line.trim() !== "");
    if (lines.length < 2) return [];

    // Normalize headers: strictly remove spaces and quotes
    const headers = lines[0]
      .split(",")
      .map((h) => h.trim().toLowerCase().replace(/[\s"]/g, ""));
    const questions: any[] = [];

    for (let i = 1; i < lines.length; i++) {
      // Handle quoted CSV values
      const values: string[] = [];
      let current = "";
      let inQuotes = false;

      for (const char of lines[i]) {
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === "," && !inQuotes) {
          values.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }
      values.push(current.trim());

      const question: any = {};
      headers.forEach((header, index) => {
        question[header] = values[index] || "";
      });
      questions.push(question);
    }

    return questions;
  };



  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
 
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      let rawQuestions: any[] = [];

      if (file.name.endsWith(".csv")) {
        rawQuestions = parseCSV(content);
      } else {
         toast.error("Please upload a CSV file");
        return;
      }

      if (rawQuestions.length === 0) {
        toast.error("No questions found in file");
        return;
      }

      const validated = rawQuestions.map((q, i) => validateQuestion(q, i));
      setParsedQuestions(validated);
      setActiveTab("preview");
      
      const validCount = validated.filter((v) => v.valid).length;
      toast.success(`Parsed ${rawQuestions.length} questions (${validCount} valid)`);
    };

    reader.readAsText(file);
    // Reset input so same file can be selected again
    event.target.value = "";
  };

  const handleImport = async () => {
    const validQuestions = parsedQuestions
      .filter((v) => v.valid && v.question)
      .map((v) => v.question!);

    if (validQuestions.length === 0) {
      toast.error("No valid questions to import");
      return;
    }

    setLoading(true);
    setImportProgress(0);

    try {
      const questionsToInsert = validQuestions.map((q, index) => ({
        exam_id: examId,
        question_text: q.question_text,
        question_type: q.question_type,
        options: q.options,
        correct_answer: q.correct_answer,
        explanation: q.explanation || null,
        order_index: startingOrderIndex + index,
      }));

      // Insert in batches of 50
      const batchSize = 50;
      let imported = 0;

      for (let i = 0; i < questionsToInsert.length; i += batchSize) {
        const batch = questionsToInsert.slice(i, i + batchSize);
        const { error } = await supabase.from("exam_questions").insert(batch);

        if (error) {
          throw error;
        }

        imported += batch.length;
        setImportProgress(Math.round((imported / questionsToInsert.length) * 100));
      }

      toast.success(`Successfully imported ${validQuestions.length} questions`);
      setParsedQuestions([]);
      setActiveTab("upload");
      onSuccess();
      onClose();
    } catch (error) {
      console.error("Import error:", error);
      toast.error("Failed to import questions");
    } finally {
      setLoading(false);
      setImportProgress(0);
    }
  };

  const downloadTemplate = () => {
    const sampleQuestions = [
      {
        question_text: "What is the capital of France?",
        question_type: "multiple_choice",
        options: ["London", "Paris", "Berlin", "Madrid"],
        correct_answer: "Paris",
        explanation: "Paris is the capital and largest city of France.",
      },
      {
        question_text: "The Earth is flat.",
        question_type: "true_false",
        options: ["True", "False"],
        correct_answer: "False",
        explanation: "The Earth is an oblate spheroid.",
      },
    ];

    let content: string;
    let filename: string;
    let mimeType: string;

    const headers = "Question,Option A,Option B,Option C,Option D,Correct Answer,Explanation";
    const rows = sampleQuestions.map(
      (q) => {
        const a = q.options[0] || "";
        const b = q.options[1] || "";
        const c = q.options[2] || "";
        const d = q.options[3] || "";
        // Map correct answer text back to A/B/C/D if possible
        const ansIndex = q.options.indexOf(q.correct_answer);
        const correctAnsLetter = ansIndex === 0 ? "A" : ansIndex === 1 ? "B" : ansIndex === 2 ? "C" : ansIndex === 3 ? "D" : q.correct_answer;
        
        return `"${q.question_text}","${a}","${b}","${c}","${d}","${correctAnsLetter}","${q.explanation}"`;
      }
    );
    content = [headers, ...rows].join("\n");
    filename = "questions_template.csv";
    mimeType = "text/csv";

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const validCount = parsedQuestions.filter((v) => v.valid).length;
  const invalidCount = parsedQuestions.filter((v) => !v.valid).length;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Bulk Import Questions</DialogTitle>
          <DialogDescription>
             Upload a CSV file to import multiple questions at once
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "upload" | "preview")} className="flex-1 flex flex-col min-h-0">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="upload">Upload File</TabsTrigger>
            <TabsTrigger value="preview" disabled={parsedQuestions.length === 0}>
              Preview ({parsedQuestions.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="flex-1 space-y-6 mt-4">
            {/* Download Templates */}
            <div className="space-y-3">
              <p className="text-sm font-medium">Download Template</p>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadTemplate()}
                  className="gap-2"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  CSV Template
                </Button>
              </div>
            </div>

            {/* Upload Area */}
            <div
               className="border-2 border-dashed border-border rounded-xl p-8 text-center transition-colors hover:border-primary/50 cursor-pointer"
               onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                 accept=".csv"
                onChange={handleFileUpload}
                className="hidden"
              />
               <Upload className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
               <p className="font-medium mb-1">Click to upload or drag and drop</p>
               <p className="text-sm text-muted-foreground">
                 CSV files supported
               </p>
            </div>

            {/* Format Instructions */}
            <div className="bg-muted/50 rounded-xl p-4 space-y-3">
              <p className="text-sm font-medium">File Format Requirements</p>
               <div className="text-sm text-muted-foreground space-y-3">
                 <div className="p-3 bg-background rounded-lg border">
                   <div className="flex items-center gap-2 mb-1">
                     <FileSpreadsheet className="w-4 h-4 text-primary" />
                     <span className="font-medium text-foreground">CSV Files</span>
                   </div>
                   <p className="text-xs"><strong>Required:</strong> Question, Option A, Option B, Option C, Option D, Correct Answer</p>
                   <p className="text-xs"><strong>Note:</strong> "Correct Answer" should be just the letter A, B, C, or D.</p>
                   <p className="text-xs"><strong>Optional:</strong> Explanation</p>
                 </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="preview" className="flex-1 flex flex-col min-h-0 mt-4">
            {/* Summary */}
            <div className="flex items-center gap-4 mb-4 p-3 bg-muted/50 rounded-xl">
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="w-4 h-4 text-success" />
                <span>{validCount} valid</span>
              </div>
              {invalidCount > 0 && (
                <div className="flex items-center gap-2 text-sm text-destructive">
                  <AlertCircle className="w-4 h-4" />
                  <span>{invalidCount} invalid</span>
                </div>
              )}
            </div>

            {/* Questions Preview */}
            <ScrollArea className="flex-1 -mx-6 px-6">
              <div className="space-y-3 pb-4">
                {parsedQuestions.map((result, index) => (
                  <div
                    key={index}
                    className={`p-4 rounded-xl border ${
                      result.valid
                        ? "border-success/30 bg-success/5"
                        : "border-destructive/30 bg-destructive/5"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-sm font-medium text-muted-foreground">
                        Q{index + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        {result.valid && result.question ? (
                          <>
                            <p className="font-medium mb-2">{result.question.question_text}</p>
                            <div className="flex flex-wrap gap-2 mb-2">
                              <span className="px-2 py-0.5 rounded text-xs bg-primary/20 text-primary">
                                {result.question.question_type === "multiple_choice" ? "MCQ" : "T/F"}
                              </span>
                              <span className="px-2 py-0.5 rounded text-xs bg-success/20 text-success">
                                Answer: {result.question.correct_answer}
                              </span>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              Options: {result.question.options.join(", ")}
                            </p>
                          </>
                        ) : (
                          <div className="space-y-1">
                            {result.errors.map((error, i) => (
                              <p key={i} className="text-sm text-destructive">
                                {error}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            {/* Import Progress */}
            {loading && (
              <div className="py-4">
                <Progress value={importProgress} className="h-2" />
                <p className="text-sm text-muted-foreground text-center mt-2">
                  Importing... {importProgress}%
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Actions */}
        <div className="flex gap-3 pt-4 border-t mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setParsedQuestions([]);
              setActiveTab("upload");
              onClose();
            }}
            className="flex-1"
          >
            Cancel
          </Button>
          {activeTab === "preview" && validCount > 0 && (
            <Button onClick={handleImport} disabled={loading} className="flex-1">
              {loading ? "Importing..." : `Import ${validCount} Questions`}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
