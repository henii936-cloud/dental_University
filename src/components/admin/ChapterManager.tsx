import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, GripVertical, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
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

export interface Chapter {
  id: string;
  exam_id: string;
  name: string;
  order_index: number;
  description: string | null;
}

interface ChapterManagerProps {
  examId: string;
  onChaptersChange?: () => void;
}

export function ChapterManager({ examId, onChaptersChange }: ChapterManagerProps) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [newChapterName, setNewChapterName] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [deleteChapterId, setDeleteChapterId] = useState<string | null>(null);

  useEffect(() => {
    fetchChapters();
  }, [examId]);

  const fetchChapters = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('chapters')
      .select('*')
      .eq('exam_id', examId)
      .order('order_index', { ascending: true });

    if (error) {
      console.error('Error fetching chapters:', error);
      toast.error('Failed to load chapters');
    } else {
      setChapters(data || []);
    }
    setLoading(false);
  };

  const handleAddChapter = async () => {
    if (!newChapterName.trim()) {
      toast.error('Please enter a chapter name');
      return;
    }

    const { error } = await supabase
      .from('chapters')
      .insert({
        exam_id: examId,
        name: newChapterName.trim(),
        order_index: chapters.length,
      });

    if (error) {
      console.error('Error adding chapter:', error);
      toast.error('Failed to add chapter');
    } else {
      toast.success('Chapter added');
      setNewChapterName("");
      setIsAdding(false);
      fetchChapters();
      onChaptersChange?.();
    }
  };

  const handleUpdateChapter = async (id: string) => {
    if (!editingName.trim()) {
      toast.error('Please enter a chapter name');
      return;
    }

    const { error } = await supabase
      .from('chapters')
      .update({ name: editingName.trim() })
      .eq('id', id);

    if (error) {
      console.error('Error updating chapter:', error);
      toast.error('Failed to update chapter');
    } else {
      toast.success('Chapter updated');
      setEditingId(null);
      setEditingName("");
      fetchChapters();
      onChaptersChange?.();
    }
  };

  const handleDeleteChapter = async () => {
    if (!deleteChapterId) return;

    const { error } = await supabase
      .from('chapters')
      .delete()
      .eq('id', deleteChapterId);

    if (error) {
      console.error('Error deleting chapter:', error);
      toast.error('Failed to delete chapter');
    } else {
      toast.success('Chapter deleted');
      fetchChapters();
      onChaptersChange?.();
    }
    setDeleteChapterId(null);
  };

  const startEditing = (chapter: Chapter) => {
    setEditingId(chapter.id);
    setEditingName(chapter.name);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingName("");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-4">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h5 className="font-medium text-sm text-muted-foreground">
          Chapters ({chapters.length})
        </h5>
        {!isAdding && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setIsAdding(true)}
            className="h-7 text-xs"
          >
            <Plus className="w-3 h-3 mr-1" />
            Add Chapter
          </Button>
        )}
      </div>

      {/* Chapter List */}
      <div className="space-y-2">
        {chapters.map((chapter, index) => (
          <div
            key={chapter.id}
            className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg border border-border"
          >
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <GripVertical className="w-3 h-3" />
              <span className="text-xs font-medium w-4">{index + 1}</span>
            </div>
            
            {editingId === chapter.id ? (
              <>
                <Input
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  className="h-7 text-sm flex-1"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleUpdateChapter(chapter.id);
                    if (e.key === 'Escape') cancelEditing();
                  }}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  onClick={() => handleUpdateChapter(chapter.id)}
                >
                  <Save className="w-3 h-3" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  onClick={cancelEditing}
                >
                  <X className="w-3 h-3" />
                </Button>
              </>
            ) : (
              <>
                <span className="flex-1 text-sm">{chapter.name}</span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  onClick={() => startEditing(chapter)}
                >
                  <Edit className="w-3 h-3" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-destructive hover:text-destructive"
                  onClick={() => setDeleteChapterId(chapter.id)}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </>
            )}
          </div>
        ))}

        {chapters.length === 0 && !isAdding && (
          <p className="text-xs text-muted-foreground text-center py-2">
            No chapters added yet
          </p>
        )}
      </div>

      {/* Add New Chapter */}
      {isAdding && (
        <div className="flex items-center gap-2 p-2 bg-primary/5 rounded-lg border border-primary/20">
          <Input
            placeholder="Enter chapter name"
            value={newChapterName}
            onChange={(e) => setNewChapterName(e.target.value)}
            className="h-7 text-sm flex-1"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddChapter();
              if (e.key === 'Escape') {
                setIsAdding(false);
                setNewChapterName("");
              }
            }}
          />
          <Button
            size="sm"
            className="h-7"
            onClick={handleAddChapter}
          >
            Add
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7"
            onClick={() => {
              setIsAdding(false);
              setNewChapterName("");
            }}
          >
            Cancel
          </Button>
        </div>
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteChapterId} onOpenChange={() => setDeleteChapterId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Chapter</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this chapter? Questions assigned to this chapter will be unassigned.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteChapter}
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
