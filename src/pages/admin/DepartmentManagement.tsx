import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Plus, Search, Edit, Trash2, Building2, 
  ChevronRight, Home, ArrowLeft, GraduationCap, 
  BookOpen, LayoutGrid, ShieldCheck, Folder,
  Layers
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { DepartmentFormModal } from "@/components/admin/DepartmentFormModal";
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
import { Badge } from "@/components/ui/badge";
import { getDeptStyle } from "@/lib/departmentIcons";

interface Department {
  id: string;
  name: string;
  stream: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export default function DepartmentManagement() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Navigation State
  const [navPath, setNavPath] = useState<{
    educationType: 'high_school' | 'university' | null;
    stream: string | null;
  }>({
    educationType: null,
    stream: null,
  });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [deleteDepartmentId, setDeleteDepartmentId] = useState<string | null>(null);

  useEffect(() => {
    fetchDepartments();
  }, []);

  const fetchDepartments = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('departments')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      console.error('Error fetching departments:', error);
      toast.error('Failed to load departments');
    } else {
      setDepartments(data || []);
    }
    setLoading(false);
  };

  const handleDeleteDepartment = async () => {
    if (!deleteDepartmentId) return;

    const { error } = await supabase
      .from('departments')
      .delete()
      .eq('id', deleteDepartmentId);

    if (error) {
      console.error('Error deleting department:', error);
      toast.error('Failed to delete department');
    } else {
      toast.success('Department deleted successfully');
      fetchDepartments();
    }
    setDeleteDepartmentId(null);
  };

  const handleToggleActive = async (department: Department) => {
    const { error } = await supabase
      .from('departments')
      .update({ is_active: !department.is_active })
      .eq('id', department.id);

    if (error) {
      console.error('Error updating department:', error);
      toast.error('Failed to update department');
    } else {
      toast.success(`Department ${department.is_active ? 'deactivated' : 'activated'}`);
      fetchDepartments();
    }
  };

  const filteredDepartments = useMemo(() => {
    return departments.filter(dept => {
      const matchesSearch = dept.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (dept.description?.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesStream = !navPath.stream || dept.stream === navPath.stream || dept.stream === 'both';
      return matchesSearch && matchesStream;
    });
  }, [departments, searchTerm, navPath.stream]);

  const getStreamLabel = (stream: string) => {
    switch (stream) {
      case 'natural_science': return 'Natural Science';
      case 'social_science': return 'Social Science';
      case 'both': return 'Both Streams';
      default: return stream;
    }
  };

  // Folder Logic
  const getSubItems = () => {
    if (!navPath.educationType) {
      return [
        { id: 'high_school', label: 'High School', type: 'education_type', icon: BookOpen, color: 'text-blue-500 bg-blue-500/10' },
        { id: 'university', label: 'University', type: 'education_type', icon: GraduationCap, color: 'text-amber-500 bg-amber-500/10' },
      ];
    }

    if (navPath.educationType === 'university' && !navPath.stream) {
      return [
        { id: 'natural_science', label: 'Natural Science', type: 'stream', icon: Layers, color: 'text-green-500 bg-green-500/10' },
        { id: 'social_science', label: 'Social Science', type: 'stream', icon: Layers, color: 'text-purple-500 bg-purple-500/10' },
      ];
    }

    return [];
  };

  const handleNavigate = (id: string, type: string) => {
    setNavPath(prev => ({
      ...prev,
      [type === 'education_type' ? 'educationType' : 'stream']: id
    }));
  };

  const goBack = () => {
    if (navPath.stream) setNavPath(p => ({ ...p, stream: null }));
    else if (navPath.educationType) setNavPath(p => ({ ...p, educationType: null }));
  };

  const items = getSubItems();
  const showList = navPath.educationType === 'university' && navPath.stream;

  return (
    <AdminLayout title="Department Management">
      {/* Breadcrumbs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setNavPath({ educationType: null, stream: null })}
            className="flex-shrink-0"
          >
            <Home className="w-4 h-4 mr-2" />
            Departments
          </Button>
          
          {navPath.educationType && (
            <>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setNavPath(p => ({ ...p, stream: null }))}
                className="capitalize flex-shrink-0"
              >
                {navPath.educationType.replace('_', ' ')}
              </Button>
            </>
          )}

          {navPath.stream && (
            <>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Badge variant="secondary" className="px-3 py-1 text-sm font-medium flex-shrink-0 capitalize">
                {navPath.stream.replace('_', ' ')}
              </Badge>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={() => { setEditingDepartment(null); setIsFormOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" />
            Add Department
          </Button>
        </div>
      </div>

      {/* Folders View */}
      <AnimatePresence mode="wait">
        {items.length > 0 && (
          <motion.div
            key={JSON.stringify(navPath)}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-8"
          >
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id, item.type)}
                className="group flex flex-col items-center p-8 bg-card rounded-2xl border border-border hover:border-primary/50 hover:shadow-lg transition-all text-center relative overflow-hidden"
              >
                <div className={`w-16 h-16 rounded-2xl ${item.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <item.icon className="w-8 h-8" />
                </div>
                <h3 className="font-bold text-lg mb-1">{item.label}</h3>
                <p className="text-sm text-muted-foreground">
                  {item.id === 'high_school' ? 'Managed via Streams' : 
                   departments.filter(d => {
                     if (item.type === 'education_type') return true;
                     return d.stream === item.id || d.stream === 'both';
                   }).length + ' Departments'}
                </p>
                <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Content Area */}
      {(showList || (navPath.educationType === 'high_school')) && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-4">
            {navPath.educationType === 'university' ? (
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  placeholder="Search departments..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 h-12 rounded-xl"
                />
              </div>
            ) : (
              <div className="flex-1 p-6 bg-muted/30 rounded-2xl border border-dashed border-border flex flex-col items-center justify-center text-center">
                <ShieldCheck className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-2">High School Management</h3>
                <p className="max-w-md text-muted-foreground text-sm">
                  High School academic structure is managed through <strong>Academic Streams</strong> (Natural and Social Science) in the Course Management section rather than formal Departments.
                </p>
              </div>
            )}
            <Button variant="outline" size="lg" onClick={goBack} className="rounded-xl self-start">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>
          </div>

          {showList && (
            <>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              ) : filteredDepartments.length === 0 ? (
                <div className="text-center py-12 bg-card rounded-2xl border border-border">
                  <Building2 className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No departments found</h3>
                  <p className="text-muted-foreground">Add your first department in this stream to get started.</p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredDepartments.map((department, index) => {
                    const style = getDeptStyle(department.name);
                    return (
                    <motion.div
                      key={department.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="bg-card rounded-2xl border border-border p-5 hover:border-primary/30 transition-colors group flex flex-col"
                    >
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className={`w-10 h-10 rounded-xl ${style.color} flex items-center justify-center shrink-0`}>
                          <style.icon className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-lg truncate group-hover:text-primary transition-colors">{department.name}</h3>
                          <Badge variant={department.is_active ? "success" : "secondary"} className="mt-1 h-5 text-[10px] uppercase">
                            {department.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" onClick={() => { setEditingDepartment(department); setIsFormOpen(true); }}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => setDeleteDepartmentId(department.id)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>

                      <p className="text-sm text-muted-foreground line-clamp-2 mb-4 h-10">
                        {department.description || 'No description provided.'}
                      </p>

                      <div className="flex items-center justify-between pt-4 border-t border-border">
                        <Badge variant="outline" className="text-[10px] font-medium bg-muted/50">
                          {getStreamLabel(department.stream)}
                        </Badge>
                        <Button variant="outline" size="sm" onClick={() => handleToggleActive(department)} className="h-8 text-[11px]">
                          {department.is_active ? 'Disable' : 'Enable'}
                        </Button>
                      </div>
                    </motion.div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <DepartmentFormModal
        open={isFormOpen}
        onClose={() => { setIsFormOpen(false); setEditingDepartment(null); }}
        department={editingDepartment}
        onSuccess={fetchDepartments}
      />

      <AlertDialog open={!!deleteDepartmentId} onOpenChange={() => setDeleteDepartmentId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Department</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this department? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteDepartment} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
