import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Department {
  id: string;
  name: string;
  stream: string;
  description: string | null;
  is_active: boolean;
}

interface DepartmentFormModalProps {
  open: boolean;
  onClose: () => void;
  department: Department | null;
  onSuccess: () => void;
}

export function DepartmentFormModal({ open, onClose, department, onSuccess }: DepartmentFormModalProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    stream: "natural_science",
    description: "",
    is_active: true,
  });

  useEffect(() => {
    if (department) {
      setFormData({
        name: department.name,
        stream: department.stream,
        description: department.description || "",
        is_active: department.is_active,
      });
    } else {
      setFormData({
        name: "",
        stream: "natural_science",
        description: "",
        is_active: true,
      });
    }
  }, [department, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (department) {
        const { error } = await supabase
          .from('departments')
          .update({
            name: formData.name,
            stream: formData.stream,
            description: formData.description || null,
            is_active: formData.is_active,
          })
          .eq('id', department.id);

        if (error) throw error;
        toast.success('Department updated successfully');
      } else {
        const { error } = await supabase
          .from('departments')
          .insert({
            name: formData.name,
            stream: formData.stream,
            description: formData.description || null,
            is_active: formData.is_active,
          });

        if (error) throw error;
        toast.success('Department created successfully');
      }

      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Error saving department:', error);
      if (error.code === '23505') {
        toast.error('A department with this name already exists for this stream');
      } else {
        toast.error('Failed to save department');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{department ? 'Edit Department' : 'Add Department'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Department Name</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Computer Science"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="stream">Stream</Label>
            <select
              id="stream"
              value={formData.stream}
              onChange={(e) => setFormData({ ...formData, stream: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-input bg-background text-sm"
              required
            >
              <option value="natural_science">Natural Science</option>
              <option value="social_science">Social Science</option>
              <option value="both">Both Streams</option>
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Brief description of the department..."
              rows={3}
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="is_active"
              checked={formData.is_active}
              onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              className="h-4 w-4 rounded border-input"
            />
            <Label htmlFor="is_active" className="text-sm font-normal">
              Active (visible to users)
            </Label>
          </div>

          <div className="flex gap-3 pt-4">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? 'Saving...' : department ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
