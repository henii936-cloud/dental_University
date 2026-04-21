import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Search, Plus, Key, Trash2, Eye, Copy, Check, Clock, UserCog } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logAdminAction } from "@/hooks/useAdminLog";

interface Moderator {
  user_id: string;
  full_name: string;
  email: string;
  created_at: string;
  assignments: { department_id: string | null; course_id: string | null }[];
}

interface LoginLog {
  id: string;
  login_at: string;
  ip_address: string | null;
  status: string;
}

export default function ModeratorManagement() {
  const [moderators, setModerators] = useState<Moderator[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showAssign, setShowAssign] = useState<Moderator | null>(null);
  const [showLogs, setShowLogs] = useState<Moderator | null>(null);
  const [loginLogs, setLoginLogs] = useState<LoginLog[]>([]);
  const [generatedPassword, setGeneratedPassword] = useState("");
  const [copied, setCopied] = useState(false);
  const [createForm, setCreateForm] = useState({ full_name: "", email: "" });
  const [creating, setCreating] = useState(false);

  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [courses, setCourses] = useState<{ id: string; name: string; department_id: string | null }[]>([]);
  const [selectedDepts, setSelectedDepts] = useState<Set<string>>(new Set());
  const [selectedCourses, setSelectedCourses] = useState<Set<string>>(new Set());
  const [savingAssignments, setSavingAssignments] = useState(false);

  useEffect(() => {
    fetchModerators();
    fetchDeptsCourses();
  }, []);

  async function fetchDeptsCourses() {
    const [{ data: d }, { data: c }] = await Promise.all([
      supabase.from("departments").select("id, name").eq("is_active", true),
      supabase.from("courses").select("id, name, department_id").eq("is_active", true),
    ]);
    setDepartments(d || []);
    setCourses(c || []);
  }

  async function fetchModerators() {
    setLoading(true);
    try {
      // Get all users with moderator role
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "moderator" as any);

      if (!roles || roles.length === 0) {
        setModerators([]);
        setLoading(false);
        return;
      }

      const userIds = roles.map((r) => r.user_id);

      const { data: profiles } = await supabase
        .from("profiles")
        .select("*")
        .in("user_id", userIds);

      // Get assignments
      const { data: assignments } = await supabase
        .from("moderator_assignments" as any)
        .select("moderator_user_id, department_id, course_id")
        .in("moderator_user_id", userIds);

      const mods: Moderator[] = (profiles || []).map((p) => ({
        user_id: p.user_id,
        full_name: p.full_name,
        email: p.email,
        created_at: p.created_at,
        assignments: ((assignments as any[]) || [])
          .filter((a: any) => a.moderator_user_id === p.user_id)
          .map((a: any) => ({ department_id: a.department_id, course_id: a.course_id })),
      }));

      setModerators(mods);
    } catch (err) {
      console.error(err);
      toast.error("Failed to fetch moderators");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    if (!createForm.email || !createForm.full_name) {
      toast.error("Please fill all fields");
      return;
    }
    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-moderator", {
        body: { email: createForm.email, full_name: createForm.full_name },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setGeneratedPassword(data.password);
      await logAdminAction({
        actionType: "moderator_created",
        entityType: "moderator",
        entityId: data.user_id,
        description: `Created moderator account for ${createForm.email}`,
      });
      await fetchModerators();
      toast.success("Moderator created!");
    } catch (err: any) {
      toast.error(err.message || "Failed to create moderator");
    } finally {
      setCreating(false);
    }
  }

  async function handleResetPassword(mod: Moderator) {
    try {
      const { data, error } = await supabase.functions.invoke("reset-moderator-password", {
        body: { user_id: mod.user_id },
      });
      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setGeneratedPassword(data.password);
      setShowCreate(false);
      await logAdminAction({
        actionType: "moderator_password_reset",
        entityType: "moderator",
        entityId: mod.user_id,
        description: `Reset password for moderator ${mod.email}`,
      });
      toast.success("Password reset! Copy the new password.");
    } catch (err: any) {
      toast.error(err.message);
    }
  }

  async function handleRemoveModerator(mod: Moderator) {
    if (!confirm(`Remove moderator role from ${mod.full_name}?`)) return;
    try {
      // Delete role
      await supabase.from("user_roles").delete().eq("user_id", mod.user_id).eq("role", "moderator" as any);
      // Delete assignments
      await (supabase.from("moderator_assignments" as any) as any).delete().eq("moderator_user_id", mod.user_id);
      await logAdminAction({
        actionType: "moderator_deleted",
        entityType: "moderator",
        entityId: mod.user_id,
        description: `Removed moderator role from ${mod.email}`,
      });
      toast.success("Moderator removed");
      fetchModerators();
    } catch {
      toast.error("Failed to remove");
    }
  }

  function openAssign(mod: Moderator) {
    setShowAssign(mod);
    const depts = new Set(mod.assignments.filter((a) => a.department_id).map((a) => a.department_id!));
    const crs = new Set(mod.assignments.filter((a) => a.course_id).map((a) => a.course_id!));
    setSelectedDepts(depts);
    setSelectedCourses(crs);
  }

  async function saveAssignments() {
    if (!showAssign) return;
    setSavingAssignments(true);
    try {
      // Delete existing
      await (supabase.from("moderator_assignments" as any) as any).delete().eq("moderator_user_id", showAssign.user_id);

      const { data: { user } } = await supabase.auth.getUser();
      const rows: any[] = [];
      selectedDepts.forEach((did) => rows.push({ moderator_user_id: showAssign.user_id, department_id: did, course_id: null, assigned_by: user!.id }));
      selectedCourses.forEach((cid) => rows.push({ moderator_user_id: showAssign.user_id, department_id: null, course_id: cid, assigned_by: user!.id }));

      if (rows.length > 0) {
        await (supabase.from("moderator_assignments" as any) as any).insert(rows);
      }

      await logAdminAction({
        actionType: "moderator_updated",
        entityType: "moderator",
        entityId: showAssign.user_id,
        description: `Updated assignments for moderator ${showAssign.email}: ${selectedDepts.size} departments, ${selectedCourses.size} courses`,
      });

      toast.success("Assignments saved");
      setShowAssign(null);
      fetchModerators();
    } catch {
      toast.error("Failed to save assignments");
    } finally {
      setSavingAssignments(false);
    }
  }

  async function viewLoginLogs(mod: Moderator) {
    setShowLogs(mod);
    const { data } = await supabase
      .from("moderator_login_logs" as any)
      .select("*")
      .eq("moderator_user_id", mod.user_id)
      .order("login_at", { ascending: false })
      .limit(50);
    setLoginLogs((data as any[]) || []);
  }

  function copyPassword() {
    navigator.clipboard.writeText(generatedPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const filtered = moderators.filter(
    (m) =>
      m.full_name.toLowerCase().includes(search.toLowerCase()) ||
      m.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminLayout title="Moderator Management">
      {/* Password display dialog */}
      <Dialog open={!!generatedPassword} onOpenChange={() => setGeneratedPassword("")}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generated Password</DialogTitle>
            <DialogDescription>Copy this password now. It won't be shown again.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 p-4 bg-muted rounded-lg font-mono text-lg">
            <span className="flex-1 select-all">{generatedPassword}</span>
            <Button variant="ghost" size="sm" onClick={copyPassword}>
              {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Top bar */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search moderators..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Button onClick={() => { setShowCreate(true); setCreateForm({ full_name: "", email: "" }); }}>
          <Plus className="w-4 h-4 mr-2" /> Add Moderator
        </Button>
      </div>

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Moderator</DialogTitle>
            <DialogDescription>Create a moderator account with auto-generated password</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Full Name</Label>
              <Input value={createForm.full_name} onChange={(e) => setCreateForm((p) => ({ ...p, full_name: e.target.value }))} placeholder="Enter full name" />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={createForm.email} onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))} placeholder="Enter email" />
            </div>
            <Button onClick={handleCreate} disabled={creating} className="w-full">
              {creating ? "Creating..." : "Create Moderator"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign dialog */}
      <Dialog open={!!showAssign} onOpenChange={() => setShowAssign(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assign Departments & Courses</DialogTitle>
            <DialogDescription>{showAssign?.full_name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <div>
              <h4 className="font-semibold mb-3">Departments</h4>
              <div className="space-y-2">
                {departments.map((d) => (
                  <label key={d.id} className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={selectedDepts.has(d.id)}
                      onCheckedChange={(checked) => {
                        const s = new Set(selectedDepts);
                        checked ? s.add(d.id) : s.delete(d.id);
                        setSelectedDepts(s);
                      }}
                    />
                    <span className="text-sm">{d.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-3">Courses</h4>
              <div className="space-y-2">
                {courses.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={selectedCourses.has(c.id)}
                      onCheckedChange={(checked) => {
                        const s = new Set(selectedCourses);
                        checked ? s.add(c.id) : s.delete(c.id);
                        setSelectedCourses(s);
                      }}
                    />
                    <span className="text-sm">{c.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <Button onClick={saveAssignments} disabled={savingAssignments} className="w-full">
              {savingAssignments ? "Saving..." : "Save Assignments"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Login logs dialog */}
      <Dialog open={!!showLogs} onOpenChange={() => setShowLogs(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Login Logs</DialogTitle>
            <DialogDescription>{showLogs?.full_name}</DialogDescription>
          </DialogHeader>
          {loginLogs.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-4">No login logs yet</p>
          ) : (
            <div className="space-y-2">
              {loginLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 text-sm">
                  <div>
                    <div className="font-medium">{new Date(log.login_at).toLocaleString()}</div>
                    <div className="text-muted-foreground">{log.ip_address || "Unknown IP"}</div>
                  </div>
                  <Badge variant={log.status === "success" ? "default" : "destructive"}>{log.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Table */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-card rounded-2xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Assignments</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No moderators found</TableCell>
                </TableRow>
              ) : (
                filtered.map((mod) => (
                  <TableRow key={mod.user_id}>
                    <TableCell className="font-medium">{mod.full_name}</TableCell>
                    <TableCell>{mod.email}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{mod.assignments.length} assigned</Badge>
                    </TableCell>
                    <TableCell>{new Date(mod.created_at).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openAssign(mod)} title="Assign">
                          <UserCog className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => viewLoginLogs(mod)} title="Login logs">
                          <Clock className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleResetPassword(mod)} title="Reset password">
                          <Key className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleRemoveModerator(mod)} title="Remove" className="text-destructive hover:text-destructive">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </motion.div>
    </AdminLayout>
  );
}
