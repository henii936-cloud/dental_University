import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { GraduationCap, Home, BookOpen, BarChart3, CreditCard, Settings, LogOut, Bell, Search, Play, Clock, Target, TrendingUp, ChevronRight, Menu, X, Shield, CheckCircle, AlertCircle, Users, Bookmark, Calendar } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Progress } from "@/components/ui/progress";
import { useAdmin } from "@/hooks/useAdmin";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow, differenceInDays, differenceInMonths, addMonths, isPast, format } from "date-fns";
import { UserSidebar } from "@/components/UserSidebar";

const YEAR_COLORS = [
  "from-blue-500 to-cyan-500",
  "from-purple-500 to-pink-500",
  "from-orange-500 to-red-500",
  "from-green-500 to-emerald-500",
  "from-indigo-500 to-purple-500",
];

const Dashboard = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isAdmin } = useAdmin();
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  const [attempts, setAttempts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [yearExams, setYearExams] = useState<{ year: string; yearNum: number; exams: number; completed: number; color: string }[]>([]);
  const [testDate, setTestDate] = useState<string | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !profile) return;

      // Fetch profile for test_date
      if (profile?.test_date) setTestDate(profile.test_date);

      // Fetch attempts, exams grouped by criteria, and user's completed attempts in parallel
      const examsQuery = supabase
        .from('exams')
        .select('academic_year, course, stream, id')
        .eq('is_active', true);
      
      // If high school, filter by their grade
      if (profile.education_type === 'high_school') {
        examsQuery.eq('academic_year', profile.academic_year);
      }

      const [attemptsRes, examsRes, completedRes] = await Promise.all([
        supabase
          .from('exam_attempts')
          .select('*, exams(title, course, academic_year)')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(10),
        examsQuery,
        supabase
          .from('exam_attempts')
          .select('exam_id, exams(academic_year, course)')
          .eq('user_id', user.id)
          .eq('status', 'submitted'),
      ]);

      if (attemptsRes.data) setAttempts(attemptsRes.data);

      if (profile.education_type === 'high_school') {
        // High School: Group by Subject (Course)
        const subjectCount: Record<string, number> = {};
        const subjectCompleted: Record<string, Set<string>> = {};

        examsRes.data?.forEach((e: any) => {
          if (e.stream === profile.stream || e.stream === 'both') {
            const subject = e.course || "General";
            subjectCount[subject] = (subjectCount[subject] || 0) + 1;
          }
        });

        completedRes.data?.forEach((a: any) => {
          const subject = (a.exams as any)?.course || "General";
          if (!subjectCompleted[subject]) subjectCompleted[subject] = new Set();
          subjectCompleted[subject].add(a.exam_id);
        });

        const builtSubjects = Object.keys(subjectCount).map((subject, i) => ({
          year: subject,
          yearNum: 0, // Not used for high school subjects here, navigation will handle it
          exams: subjectCount[subject],
          completed: subjectCompleted[subject]?.size || 0,
          color: YEAR_COLORS[i % YEAR_COLORS.length],
          isSubject: true,
          subjectName: subject
        }));
        
        setYearExams(builtSubjects as any);
      } else {
        // University: Group by Year
        const examCountByYear: Record<number, number> = {};
        if (examsRes.data) {
          examsRes.data.forEach((e: any) => {
            if (e.stream === profile.stream || e.stream === 'both') {
              examCountByYear[e.academic_year] = (examCountByYear[e.academic_year] || 0) + 1;
            }
          });
        }

        const completedByYear: Record<number, Set<string>> = {};
        if (completedRes.data) {
          completedRes.data.forEach((a: any) => {
            const year = (a.exams as any)?.academic_year;
            if (year != null) {
              if (!completedByYear[year]) completedByYear[year] = new Set();
              completedByYear[year].add(a.exam_id);
            }
          });
        }

        const yearLabels: Record<number, string> = { 1: "1st Year", 2: "2nd Year", 3: "3rd Year", 4: "4th Year", 5: "Exit Exam" };
        const years = Object.keys(examCountByYear).map(Number).sort((a, b) => a - b);
        
        const builtYearExams = years.map((y, i) => ({
          year: yearLabels[y] || `Year ${y}`,
          yearNum: y,
          exams: examCountByYear[y],
          completed: completedByYear[y]?.size || 0,
          color: YEAR_COLORS[i % YEAR_COLORS.length],
          isSubject: false
        }));

        setYearExams(builtYearExams as any);
      }
      setLoading(false);
    };
    if (profile) fetchData();
  }, [profile]);

  const completedAttempts = attempts.filter(a => a.status === 'submitted');
  const avgScore = completedAttempts.length > 0
    ? Math.round(completedAttempts.reduce((sum, a) => sum + (a.score || 0), 0) / completedAttempts.length)
    : 0;
  const totalTimeHours = Math.round(attempts.reduce((sum, a) => sum + (a.time_spent_seconds || 0), 0) / 3600);

  const navItems: any[] = [];


  const stats = [{
    label: "Exams Completed",
    value: String(completedAttempts.length),
    icon: BookOpen,
    change: `${completedAttempts.length} total`
  }, {
    label: "Average Score",
    value: `${avgScore}%`,
    icon: Target,
    change: completedAttempts.length > 0 ? "Based on all attempts" : "No attempts yet"
  }, {
    label: "Study Hours",
    value: `${totalTimeHours}h`,
    icon: Clock,
    change: "Total time"
  }, {
    label: "Total Attempts",
    value: String(attempts.length),
    icon: TrendingUp,
    change: `${attempts.filter(a => a.status === 'in_progress').length} in progress`
  }];

  const displayName = profile?.full_name || "Student";
  const initials = displayName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  const streamLabel = profile?.stream?.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()) || "Student";
  const gradeLabel = profile?.education_type === 'high_school' ? `Grade ${profile.academic_year}` : `${profile?.academic_year}th Year`;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const handleUpdateTestDate = async (date: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('profiles')
      .update({ test_date: date })
      .eq('user_id', user.id);

    if (!error) {
      setTestDate(date);
      setShowDatePicker(false);
    }
  };

  const getCountdownString = (dateStr: string) => {
    const target = new Date(dateStr);
    if (isPast(target)) return "Exam date passed";
    
    const now = new Date();
    const months = differenceInMonths(target, now);
    const dateAfterMonths = addMonths(now, months);
    const days = differenceInDays(target, dateAfterMonths);

    let parts = [];
    if (months > 0) parts.push(`${months} month${months > 1 ? 's' : ''}`);
    if (days > 0) parts.push(`${days} day${days > 1 ? 's' : ''}`);
    
    return parts.length > 0 ? `Remaining: ${parts.join(' ')}` : "Exam is today!";
  };

  return <div className="min-h-screen bg-background flex">
      <UserSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
          <div className="flex items-center justify-between px-4 md:px-8 h-16">
            <div className="flex items-center gap-4">
              <button className="lg:hidden p-2" onClick={() => setSidebarOpen(true)}>
                <Menu className="w-6 h-6" />
              </button>
              <div className="relative hidden md:block">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input type="search" placeholder="Search exams..." className="w-64 pl-10 pr-4 py-2 rounded-xl bg-muted border-0 text-sm focus:outline-none focus:ring-2 focus:ring-accent" />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button className="relative p-2 rounded-xl hover:bg-muted transition-colors">
                <Bell className="w-5 h-5" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-destructive rounded-full" />
              </button>
            </div>
          </div>
        </header>

        <div className="p-4 md:p-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl md:text-3xl font-bold mb-2">
                Welcome back, {displayName}! 👋
              </h1>
              <p className="text-muted-foreground">
                {completedAttempts.length > 0
                  ? `You've completed ${completedAttempts.length} exams. Keep up the great work!`
                  : "Start your first exam to track your progress!"}
              </p>
            </div>

            {/* Test Date Countdown */}
            <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-2xl p-4 flex items-center gap-4 min-w-[280px]">
              <div className="w-12 h-12 rounded-xl bg-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <Calendar className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <div className="text-xs font-bold text-indigo-600 uppercase tracking-wider mb-0.5">Test Countdown</div>
                {testDate ? (
                  <div className="flex flex-col">
                    <span className="font-bold text-sm text-foreground">{getCountdownString(testDate)}</span>
                    <button 
                      onClick={() => setShowDatePicker(true)}
                      className="text-[10px] text-muted-foreground hover:text-indigo-600 font-medium text-left mt-0.5"
                    >
                      Exam on {format(new Date(testDate), 'MMM dd, yyyy')} • Change
                    </button>
                  </div>
                ) : (
                  <button 
                    onClick={() => setShowDatePicker(true)}
                    className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 underline decoration-indigo-200"
                  >
                    Set your exam date
                  </button>
                )}
              </div>

              {showDatePicker && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
                  <motion.div 
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="bg-card border border-border rounded-2xl p-6 shadow-2xl max-w-sm w-full"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-bold">Set Exam Date</h3>
                      <button onClick={() => setShowDatePicker(false)} className="p-1 hover:bg-muted rounded-lg">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <input 
                      type="date" 
                      className="w-full bg-muted border-border rounded-xl p-3 mb-4 focus:ring-2 focus:ring-primary outline-none"
                      onChange={(e) => handleUpdateTestDate(e.target.value)}
                      defaultValue={testDate || ''}
                      min={new Date().toISOString().split('T')[0]}
                    />
                    <p className="text-xs text-muted-foreground">
                      Setting a test date helps you stay motivated and track your remaining study time.
                    </p>
                  </motion.div>
                </div>
              )}
            </div>
          </motion.div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {stats.map((stat, index) => <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.1 }} className="bg-card rounded-2xl p-5 border border-border hover-lift">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
                    <stat.icon className="w-5 h-5 text-accent" />
                  </div>
                </div>
                <div className="font-display text-2xl font-bold mb-1">{stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
                <div className="text-xs text-success mt-1">{stat.change}</div>
              </motion.div>)}
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Exams by Year - Real Data */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="lg:col-span-2 bg-card rounded-2xl p-6 border border-border">
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-display text-xl font-semibold">
                  {profile?.education_type === 'high_school' ? 'My Exam-Subjects' : 'Exam-Courses by Year'}
                </h2>
                <Button variant="ghost" size="sm" onClick={() => navigate('/my-course')}>
                  View All
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
              <div className="space-y-4">
                {loading ? (
                  <p className="text-sm text-muted-foreground">Loading...</p>
                ) : yearExams.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No exams available yet.</p>
                ) : (
                  yearExams.map((item: any, index) => (
                    <motion.div 
                      key={item.year} 
                      initial={{ opacity: 0, x: -20 }} 
                      animate={{ opacity: 1, x: 0 }} 
                      transition={{ delay: 0.3 + index * 0.1 }} 
                      className="flex items-center gap-4 p-4 rounded-xl bg-muted/50 hover:bg-muted transition-colors cursor-pointer group" 
                      onClick={() => item.isSubject 
                        ? navigate(`/exams?eduType=high_school&year=${profile?.academic_year}&course=${item.year}${profile?.stream ? `&stream=${profile.stream}` : ''}`) 
                        : navigate(`/exams?eduType=university&year=${item.yearNum}`)}
                    >
                      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center`}>
                        <BookOpen className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold mb-1">{item.year}</div>
                        <div className="text-sm text-muted-foreground">
                          {item.completed} of {item.exams} completed
                        </div>
                        <Progress value={item.exams > 0 ? (item.completed / item.exams) * 100 : 0} className="h-2 mt-2" />
                      </div>
                      <Button variant="outline" size="sm" className="opacity-0 group-hover:opacity-100 transition-opacity">
                        <Play className="w-4 h-4 mr-1" />
                        Start
                      </Button>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>

            {/* Recent Attempts */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="bg-card rounded-2xl p-6 border border-border">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-xl font-semibold">Recent Attempts</h2>
              </div>
              <div className="space-y-3">
                {loading ? (
                  <p className="text-sm text-muted-foreground">Loading...</p>
                ) : attempts.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No exam attempts yet. Start an exam to see your history here.</p>
                ) : (
                  attempts.slice(0, 6).map((attempt) => (
                    <div
                      key={attempt.id}
                      onClick={() => attempt.status === 'submitted' && navigate(`/results/${attempt.id}`)}
                      className={`flex items-center gap-3 p-3 rounded-xl bg-muted/50 hover:bg-muted transition-colors ${attempt.status === 'submitted' ? 'cursor-pointer' : ''}`}
                    >
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${attempt.status === 'submitted' ? 'bg-green-500/10' : 'bg-yellow-500/10'}`}>
                        {attempt.status === 'submitted' ? (
                          <CheckCircle className="w-5 h-5 text-green-500" />
                        ) : (
                          <AlertCircle className="w-5 h-5 text-yellow-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">
                          {(attempt.exams as any)?.title || 'Exam'}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(attempt.created_at), { addSuffix: true })}
                        </div>
                      </div>
                      {attempt.status === 'submitted' && attempt.score != null && (
                        <div className={`text-sm font-bold ${attempt.score >= 70 ? 'text-green-500' : attempt.score >= 50 ? 'text-yellow-500' : 'text-destructive'}`}>
                          {attempt.score}%
                        </div>
                      )}
                      {attempt.status !== 'submitted' && (
                        <span className="text-xs bg-yellow-500/10 text-yellow-600 px-2 py-0.5 rounded-full">{attempt.status === 'expired' ? 'Expired' : 'In Progress'}</span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>

          {/* Quick Start Banner */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="mt-8 rounded-2xl bg-gradient-to-r from-primary via-primary/90 to-accent p-6 md:p-8 text-primary-foreground">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl md:text-2xl font-bold mb-2">
                    Ready for your next challenge?
                  </h3>
                  <p className="text-primary-foreground/80 max-w-md">
                    Take a quick practice test to keep your skills sharp and track your improvement.
                  </p>
                </div>
                <Button size="lg" className="bg-white text-primary hover:bg-white/90 shadow-lg" onClick={() => navigate('/my-course')}>
                  <Play className="w-5 h-5 mr-2" />
                  Start Quick Test
                </Button>
              </div>
            </motion.div>
        </div>
      </main>
    </div>;
};
export default Dashboard;
