import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ArrowLeft, User, Lock, Palette, Trash2, Loader2, Save, Moon, Sun } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { z } from "zod";

const naturalScienceDepartments = [
  "Biology", "Chemistry", "Physics", "Mathematics", "Computer Science",
  "Civil Engineering", "Electrical Engineering", "Mechanical Engineering",
];
const socialScienceDepartments = [
  "Economics", "Accounting", "Management", "Law",
  "Psychology", "Sociology", "Political Science", "History",
];

const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  stream: z.enum(["natural_science", "social_science"]),
  department: z.string().trim().min(1, "Department is required"),
  academic_year: z.number().int().min(1).max(7),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string(),
}).refine(d => d.newPassword === d.confirmPassword, {
  message: "Passwords do not match", path: ["confirmPassword"],
});

const Settings = () => {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<"profile" | "password" | "appearance" | "danger">("profile");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Profile form
  const [fullName, setFullName] = useState("");
  const [stream, setStream] = useState("");
  const [department, setDepartment] = useState("");
  const [academicYear, setAcademicYear] = useState("1");

  // Password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Theme
  const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    if (!user) { navigate("/login"); return; }
    if (profile) {
      setFullName(profile.full_name || "");
      setStream(profile.stream || "");
      setDepartment(profile.department || "");
      setAcademicYear(String(profile.academic_year || 1));
    }
  }, [user, profile, navigate]);

  const departments = stream === "natural_science" ? naturalScienceDepartments : socialScienceDepartments;

  const handleProfileSave = async () => {
    const result = profileSchema.safeParse({
      full_name: fullName,
      stream,
      department,
      academic_year: parseInt(academicYear),
    });
    if (!result.success) {
      toast.error(result.error.errors[0].message);
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: result.data.full_name,
        stream: result.data.stream,
        department: result.data.department,
        academic_year: result.data.academic_year,
      })
      .eq("user_id", user!.id);

    setSaving(false);
    if (error) { toast.error("Failed to update profile"); return; }
    toast.success("Profile updated successfully");
  };

  const handlePasswordChange = async () => {
    const result = passwordSchema.safeParse({ currentPassword, newPassword, confirmPassword });
    if (!result.success) {
      toast.error(result.error.errors[0].message);
      return;
    }
    setSaving(true);
    // Verify current password by re-signing in
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user!.email!,
      password: currentPassword,
    });
    if (signInError) {
      setSaving(false);
      toast.error("Current password is incorrect");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSaving(false);
    if (error) { toast.error("Failed to update password"); return; }
    toast.success("Password updated successfully");
    setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
  };

  const handleThemeToggle = (dark: boolean) => {
    setDarkMode(dark);
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    // Delete user profile data, then sign out
    await supabase.from("profiles").delete().eq("user_id", user!.id);
    await signOut();
    setDeleting(false);
    toast.success("Your account data has been removed");
    navigate("/");
  };

  const tabs = [
    { key: "profile" as const, label: "Profile", icon: User },
    { key: "password" as const, label: "Password", icon: Lock },
    { key: "appearance" as const, label: "Appearance", icon: Palette },
    { key: "danger" as const, label: "Danger Zone", icon: Trash2 },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="flex items-center gap-4 px-4 md:px-8 h-16">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/dashboard"><ArrowLeft className="w-5 h-5" /></Link>
          </Button>
          <h1 className="font-display text-xl font-bold">Settings</h1>
        </div>
      </header>

      <div className="max-w-3xl mx-auto p-4 md:p-8">
        {/* Tab Navigation */}
        <div className="flex gap-1 mb-8 bg-muted p-1 rounded-xl overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap flex-1 justify-center
                ${activeTab === tab.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              <tab.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
          {/* Profile Tab */}
          {activeTab === "profile" && (
            <Card className="border-border">
              <CardHeader>
                <CardTitle>Profile Information</CardTitle>
                <CardDescription>Update your personal and academic details.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input id="fullName" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your full name" maxLength={100} />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input value={user?.email || ""} disabled className="opacity-60" />
                  <p className="text-xs text-muted-foreground">Email cannot be changed.</p>
                </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Stream</Label>
                      <Select value={stream} onValueChange={v => { setStream(v); setDepartment(""); }} disabled={!!profile?.stream}>
                        <SelectTrigger><SelectValue placeholder="Select stream" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="natural_science">Natural Science</SelectItem>
                          <SelectItem value="social_science">Social Science</SelectItem>
                        </SelectContent>
                      </Select>
                      {profile?.stream && <p className="text-[10px] text-muted-foreground">Stream cannot be changed after selection.</p>}
                    </div>
                    {profile?.education_type !== 'high_school' && (
                      <div className="space-y-2">
                        <Label>Department</Label>
                        <Select value={department} onValueChange={setDepartment} disabled={!!profile?.department}>
                          <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                          <SelectContent>
                            {departments.map(d => <SelectItem key={d} value={d.toLowerCase().replace(/\s+/g, '_')}>{d}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        {profile?.department && <p className="text-[10px] text-muted-foreground">Department cannot be changed after selection.</p>}
                      </div>
                    )}
                  </div>
                <div className="space-y-2">
                  <Label>{profile?.education_type === 'high_school' ? 'High School Year' : 'Academic Year'}</Label>
                  <Select value={academicYear} onValueChange={setAcademicYear}>
                    <SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {profile?.education_type === 'high_school' 
                        ? [9, 10, 11, 12].map(g => <SelectItem key={g} value={String(g)}>Grade {g}</SelectItem>)
                        : [1, 2, 3, 4, 5, 6, 7].map(y => <SelectItem key={y} value={String(y)}>Year {y}</SelectItem>)
                      }
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={handleProfileSave} disabled={saving} className="w-full sm:w-auto">
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  Save Changes
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Password Tab */}
          {activeTab === "password" && (
            <Card className="border-border">
              <CardHeader>
                <CardTitle>Change Password</CardTitle>
                <CardDescription>Update your password to keep your account secure.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="currentPw">Current Password</Label>
                  <Input id="currentPw" type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="Enter current password" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="newPw">New Password</Label>
                  <Input id="newPw" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="At least 6 characters" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPw">Confirm New Password</Label>
                  <Input id="confirmPw" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Re-enter new password" />
                </div>
                <Button onClick={handlePasswordChange} disabled={saving} className="w-full sm:w-auto">
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Lock className="w-4 h-4 mr-2" />}
                  Update Password
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Appearance Tab */}
          {activeTab === "appearance" && (
            <Card className="border-border">
              <CardHeader>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>Customize how the app looks.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
                  <div className="flex items-center gap-3">
                    {darkMode ? <Moon className="w-5 h-5 text-accent" /> : <Sun className="w-5 h-5 text-accent" />}
                    <div>
                      <div className="font-medium">Dark Mode</div>
                      <div className="text-sm text-muted-foreground">
                        {darkMode ? "Dark theme is active" : "Light theme is active"}
                      </div>
                    </div>
                  </div>
                  <Switch checked={darkMode} onCheckedChange={handleThemeToggle} />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Danger Zone Tab */}
          {activeTab === "danger" && (
            <Card className="border-destructive/30">
              <CardHeader>
                <CardTitle className="text-destructive">Danger Zone</CardTitle>
                <CardDescription>Irreversible actions that affect your account.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-destructive/20 bg-destructive/5">
                  <div>
                    <div className="font-medium">Delete Account</div>
                    <div className="text-sm text-muted-foreground">
                      This will permanently remove your profile data. This action cannot be undone.
                    </div>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" size="sm">
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete Account
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete your profile data and sign you out. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={handleDeleteAccount}
                          disabled={deleting}
                          className="bg-destructive hover:bg-destructive/90"
                        >
                          {deleting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                          Yes, delete my account
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardContent>
            </Card>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default Settings;
