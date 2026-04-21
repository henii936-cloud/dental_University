import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { useRef, useState } from "react";
import { Bold, Italic, List, ListOrdered, Sigma, Image as ImageIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { BlockMath } from "react-katex";
import "katex/dist/katex.min.css";
import { ContentBlock } from "@/types/database";
import { RichContentRenderer } from "./RichContentRenderer";

interface Props {
  value: ContentBlock[];
  onChange: (blocks: ContentBlock[]) => void;
  placeholder?: string;
  compact?: boolean;
}

export function RichContentEditor({ value, onChange, placeholder = "Type here...", compact = false }: Props) {
  const [mathDialogOpen, setMathDialogOpen] = useState(false);
  const [mathInput, setMathInput] = useState("");
  const [editingMathIndex, setEditingMathIndex] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // The "current text block" is always the LAST block if it's text, or we add a new one.
  const textBlocks = value.filter(b => b.type === "text");
  const currentText = textBlocks.length > 0 ? textBlocks[textBlocks.length - 1].value : "";

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: false }),
      Placeholder.configure({ placeholder }),
    ],
    content: currentText || "",
    editorProps: {
      attributes: {
        class: `prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[${compact ? "60" : "120"}px] px-3 py-2`,
      },
    },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      // Replace or append the current text block
      const newBlocks = [...value];
      const lastTextIdx = newBlocks.map((b, i) => b.type === "text" ? i : -1).filter(i => i >= 0).pop();
      const isEmpty = html === "<p></p>" || html === "";
      if (lastTextIdx !== undefined && newBlocks[lastTextIdx]) {
        if (isEmpty) {
          newBlocks.splice(lastTextIdx, 1);
        } else {
          newBlocks[lastTextIdx] = { type: "text", value: html };
        }
      } else if (!isEmpty) {
        newBlocks.push({ type: "text", value: html });
      }
      onChange(newBlocks);
    },
  }, [/* mount once */]);

  const insertMath = () => {
    if (!mathInput.trim()) {
      toast.error("Please enter a formula");
      return;
    }
    const newBlocks = [...value];
    if (editingMathIndex !== null) {
      newBlocks[editingMathIndex] = { type: "math", value: mathInput.trim() };
    } else {
      newBlocks.push({ type: "math", value: mathInput.trim() });
    }
    onChange(newBlocks);
    setMathInput("");
    setMathDialogOpen(false);
    setEditingMathIndex(null);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be smaller than 5MB");
      return;
    }

    setUploading(true);
    const ext = file.name.split(".").pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("question-images")
      .upload(fileName, file);

    if (uploadError) {
      console.error(uploadError);
      toast.error("Failed to upload image");
      setUploading(false);
      return;
    }

    const { data: { publicUrl } } = supabase.storage
      .from("question-images")
      .getPublicUrl(fileName);

    onChange([...value, { type: "image", value: publicUrl }]);
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    toast.success("Image added");
  };

  const removeBlock = (idx: number) => {
    const newBlocks = value.filter((_, i) => i !== idx);
    onChange(newBlocks);
  };

  // Non-text blocks (math + images) shown as chips below the editor
  const nonTextBlocks = value
    .map((b, i) => ({ block: b, idx: i }))
    .filter(({ block }) => block.type !== "text");

  return (
    <div className="space-y-2">
      <div className="border border-input rounded-md bg-background">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-1 border-b border-border p-1.5">
          <Button
            type="button"
            variant={editor?.isActive("bold") ? "secondary" : "ghost"}
            size="sm"
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <Bold className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant={editor?.isActive("italic") ? "secondary" : "ghost"}
            size="sm"
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <Italic className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant={editor?.isActive("bulletList") ? "secondary" : "ghost"}
            size="sm"
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <List className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant={editor?.isActive("orderedList") ? "secondary" : "ghost"}
            size="sm"
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="w-4 h-4" />
          </Button>
          <div className="w-px h-5 bg-border mx-1" />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => { setEditingMathIndex(null); setMathInput(""); setMathDialogOpen(true); }}
            title="Insert math formula (LaTeX)"
          >
            <Sigma className="w-4 h-4 mr-1" />
            Math
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            title="Upload image"
          >
            <ImageIcon className="w-4 h-4 mr-1" />
            {uploading ? "Uploading..." : "Image"}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageUpload}
          />
        </div>

        <EditorContent editor={editor} />
      </div>

      {/* Attached blocks (math + images) */}
      {nonTextBlocks.length > 0 && (
        <div className="space-y-2">
          {nonTextBlocks.map(({ block, idx }) => (
            <div key={idx} className="flex items-start gap-2 p-2 rounded-md border border-border bg-muted/30">
              <div className="flex-1 min-w-0">
                {block.type === "math" ? (
                  <button
                    type="button"
                    onClick={() => { setEditingMathIndex(idx); setMathInput(block.value); setMathDialogOpen(true); }}
                    className="text-left w-full hover:bg-muted rounded p-1"
                  >
                    <BlockMath math={block.value} />
                  </button>
                ) : block.type === "image" ? (
                  <img src={block.value} alt="Attached" className="max-h-40 rounded" />
                ) : null}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0 h-7 w-7 text-destructive"
                onClick={() => removeBlock(idx)}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Math input dialog */}
      <Dialog open={mathDialogOpen} onOpenChange={setMathDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingMathIndex !== null ? "Edit Formula" : "Insert Math Formula"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="math-input">LaTeX Formula</Label>
              <Textarea
                id="math-input"
                value={mathInput}
                onChange={(e) => setMathInput(e.target.value)}
                placeholder="e.g.  x^2 + 5x + 6 = 0"
                rows={3}
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Use LaTeX syntax. Examples: <code>\frac{"{a}{b}"}</code>, <code>\sqrt{"{x}"}</code>, <code>x^2</code>
              </p>
            </div>
            {mathInput.trim() && (
              <div className="p-3 rounded-md border border-border bg-muted/30">
                <p className="text-xs text-muted-foreground mb-1">Preview:</p>
                <RichContentRenderer blocks={[{ type: "math", value: mathInput.trim() }]} />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setMathDialogOpen(false)}>Cancel</Button>
            <Button type="button" onClick={insertMath}>
              {editingMathIndex !== null ? "Update" : "Insert"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
