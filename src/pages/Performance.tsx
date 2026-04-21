import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  GraduationCap,
  Home,
  BookOpen,
  BarChart3,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  X,
  Shield,
  Target,
  Clock,
  TrendingUp,
  TrendingDown,
  CheckCircle,
  XCircle,
  Award,
  Flame,
  Calendar,
  ChevronRight,
  BookMarked,
  AlertTriangle,
  Zap,
  Info,
  Bookmark,
} from "lucide-react";
import { Link } from "react-router-dom";
 import { StudyRecommendations } from "@/components/performance/StudyRecommendations";
import { useAdmin } from "@/hooks/useAdmin";
import { useAuth } from "@/hooks/useAuth";
import { usePerformance } from "@/hooks/usePerformance";
import { Skeleton } from "@/components/ui/skeleton";

const Performance = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isAdmin } = useAdmin();
  const { profile, signOut } = useAuth();
  const { data: stats, isLoading, error } = usePerformance();

  const navItems = [
    { icon: Home, label: "Dashboard", href: "/dashboard" },
    { icon: BookOpen, label: "My Exams", href: "/exams" },
    { icon: Bookmark, label: "Saved Questions", href: "/saved-questions" },
    { icon: BarChart3, label: "Performance", href: "/performance", active: true },
    { icon: CreditCard, label: "Payments", href: "/payments" },
    { icon: Settings, label: "Settings", href: "/settings" },
    ...(isAdmin
      ? [{ icon: Shield, label: "Admin Panel", href: "/admin" }]
      : []),
  ];

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  const getPerformanceColor = (percentage: number) => {
    if (percentage >= 80) return "text-success";
    if (percentage >= 60) return "text-warning";
    return "text-destructive";
  };

  const getPerformanceBg = (percentage: number) => {
    if (percentage >= 80) return "bg-success";
    if (percentage >= 60) return "bg-warning";
    return "bg-destructive";
  };

  const getPerformanceLabel = (percentage: number) => {
    if (percentage >= 90) return "Excellent";
    if (percentage >= 80) return "Very Good";
    if (percentage >= 70) return "Good";
    if (percentage >= 60) return "Average";
    if (percentage >= 50) return "Below Average";
    return "Needs Improvement";
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar Overlay for Mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-foreground/20 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
        fixed lg:static inset-y-0 left-0 z-50
        w-72 bg-card border-r border-border
        transform transition-transform duration-300
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
      `}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between p-6 border-b border-border">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="font-display font-bold text-xl">MockPrep</span>
            </Link>
            <button
              className="lg:hidden p-2"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.href}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all
                  ${
                    item.active
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }
                `}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </Link>
            ))}
          </nav>

          {/* User Section */}
          <div className="p-4 border-t border-border">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center">
                <span className="font-semibold text-accent">
                  {profile?.full_name?.slice(0, 2).toUpperCase() || "U"}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">
                  {profile?.full_name || "User"}
                </div>
                <div className="text-sm text-muted-foreground truncate">
                  {profile?.stream === "natural_science"
                    ? "Natural Science"
                    : "Social Science"}
                </div>
              </div>
            </div>
            <Button
              variant="ghost"
              className="w-full justify-start text-muted-foreground"
              onClick={signOut}
            >
              <LogOut className="w-5 h-5 mr-3" />
              Sign Out
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
          <div className="flex items-center justify-between px-4 md:px-8 h-16">
            <div className="flex items-center gap-4">
              <button
                className="lg:hidden p-2"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu className="w-6 h-6" />
              </button>
              <h1 className="font-display text-xl font-semibold">
                Performance Analytics
              </h1>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="p-4 md:p-8">
          {isLoading ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-32 rounded-2xl" />
                ))}
              </div>
              <Skeleton className="h-64 rounded-2xl" />
              <Skeleton className="h-64 rounded-2xl" />
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <AlertTriangle className="w-12 h-12 text-destructive mx-auto mb-4" />
              <h2 className="font-display text-xl font-semibold mb-2">
                Failed to load performance data
              </h2>
              <p className="text-muted-foreground">Please try again later</p>
            </div>
          ) : !stats ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center py-16"
            >
              <BookOpen className="w-16 h-16 text-muted-foreground mx-auto mb-6" />
              <h2 className="font-display text-2xl font-bold mb-3">
                No Performance Data Yet
              </h2>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                Complete your first exam to see detailed performance analytics,
                chapter-wise breakdowns, and track your progress over time.
              </p>
              <Link to="/exams">
                <Button variant="hero" size="lg">
                  <BookOpen className="w-5 h-5 mr-2" />
                  Start Your First Exam
                </Button>
              </Link>
            </motion.div>
          ) : (
            <>
              {/* Mock Data Banner */}
              {stats.isMockData && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-6 p-4 rounded-xl bg-primary/10 border border-primary/20 flex items-center gap-3"
                >
                  <Info className="w-5 h-5 text-primary flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-primary">
                      Showing Demo Data
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Complete exams to see your real performance analytics. This is sample data to show you what the dashboard looks like.
                    </p>
                  </div>
                </motion.div>
              )}
              {/* Overview Stats */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-card rounded-2xl p-5 border border-border"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
                      <CheckCircle className="w-5 h-5 text-success" />
                    </div>
                  </div>
                  <div className="font-display text-2xl font-bold text-success">
                    {stats.correctAnswers}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Correct Answers
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 }}
                  className="bg-card rounded-2xl p-5 border border-border"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center">
                      <XCircle className="w-5 h-5 text-destructive" />
                    </div>
                  </div>
                  <div className="font-display text-2xl font-bold text-destructive">
                    {stats.wrongAnswers}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Wrong Answers
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="bg-card rounded-2xl p-5 border border-border"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <Target className="w-5 h-5 text-primary" />
                    </div>
                  </div>
                  <div className="font-display text-2xl font-bold">
                    {stats.averageScore}%
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Average Score
                  </div>
                  <div
                    className={`text-xs mt-1 flex items-center gap-1 ${
                      stats.improvementTrend >= 0
                        ? "text-success"
                        : "text-destructive"
                    }`}
                  >
                    {stats.improvementTrend >= 0 ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : (
                      <TrendingDown className="w-3 h-3" />
                    )}
                    {stats.improvementTrend >= 0 ? "+" : ""}
                    {stats.improvementTrend}% trend
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                  className="bg-card rounded-2xl p-5 border border-border"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
                      <BookOpen className="w-5 h-5 text-accent" />
                    </div>
                  </div>
                  <div className="font-display text-2xl font-bold">
                    {stats.completedExams}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Exams Completed
                  </div>
                </motion.div>
              </div>

              {/* Secondary Stats Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="bg-card rounded-2xl p-5 border border-border"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
                      <Award className="w-5 h-5 text-warning" />
                    </div>
                  </div>
                  <div className="font-display text-2xl font-bold">
                    {stats.bestScore}%
                  </div>
                  <div className="text-sm text-muted-foreground">Best Score</div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                  className="bg-card rounded-2xl p-5 border border-border"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center">
                      <Zap className="w-5 h-5 text-muted-foreground" />
                    </div>
                  </div>
                  <div className="font-display text-2xl font-bold">
                    {stats.worstScore}%
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Lowest Score
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="bg-card rounded-2xl p-5 border border-border"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center">
                      <Clock className="w-5 h-5 text-secondary-foreground" />
                    </div>
                  </div>
                  <div className="font-display text-2xl font-bold">
                    {formatTime(stats.totalTimeSpent)}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Total Study Time
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 }}
                  className="bg-card rounded-2xl p-5 border border-border"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center">
                      <Flame className="w-5 h-5 text-orange-500" />
                    </div>
                  </div>
                  <div className="font-display text-2xl font-bold">
                    {stats.streakDays}
                  </div>
                  <div className="text-sm text-muted-foreground">Day Streak</div>
                </motion.div>
              </div>

              {/* Tabs for Chapter & Year Performance */}
              <Tabs defaultValue="chapters" className="space-y-6">
                <TabsList className="grid w-full max-w-md grid-cols-2">
                  <TabsTrigger value="chapters">
                    <BookMarked className="w-4 h-4 mr-2" />
                    By Chapter
                  </TabsTrigger>
                  <TabsTrigger value="years">
                    <Calendar className="w-4 h-4 mr-2" />
                    By Year
                  </TabsTrigger>
                </TabsList>

                {/* Chapter Performance */}
                <TabsContent value="chapters">
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-card rounded-2xl p-6 border border-border"
                  >
                    <h2 className="font-display text-xl font-semibold mb-6">
                      Chapter Performance
                    </h2>
                    {stats.chapterPerformance.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <BookMarked className="w-10 h-10 mx-auto mb-3 opacity-50" />
                        <p>No chapter data available yet</p>
                        <p className="text-sm">
                          Complete exams with chapter-based questions to see
                          performance breakdown
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {/* Good Performance */}
                        {stats.chapterPerformance.filter((c) => c.percentage >= 70)
                          .length > 0 && (
                          <div className="mb-6">
                            <div className="flex items-center gap-2 mb-4">
                              <TrendingUp className="w-5 h-5 text-success" />
                              <h3 className="font-semibold text-success">
                                Strong Performance
                              </h3>
                            </div>
                            <div className="space-y-3">
                              {stats.chapterPerformance
                                .filter((c) => c.percentage >= 70)
                                .map((chapter, index) => (
                                  <motion.div
                                    key={chapter.chapter_id}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: index * 0.05 }}
                                    className="p-4 rounded-xl bg-success/5 border border-success/20"
                                  >
                                    <div className="flex items-center justify-between mb-2">
                                      <span className="font-medium">
                                        {chapter.chapter_name}
                                      </span>
                                      <div className="flex items-center gap-2">
                                        <span className="text-sm text-muted-foreground">
                                          {chapter.correct_answers}/
                                          {chapter.total_questions}
                                        </span>
                                        <span
                                          className={`text-sm font-semibold ${getPerformanceColor(
                                            chapter.percentage
                                          )}`}
                                        >
                                          {chapter.percentage}%
                                        </span>
                                      </div>
                                    </div>
                                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full ${getPerformanceBg(
                                          chapter.percentage
                                        )}`}
                                        style={{
                                          width: `${chapter.percentage}%`,
                                        }}
                                      />
                                    </div>
                                  </motion.div>
                                ))}
                            </div>
                          </div>
                        )}

                        {/* Needs Improvement */}
                        {stats.chapterPerformance.filter((c) => c.percentage < 70)
                          .length > 0 && (
                          <div>
                            <div className="flex items-center gap-2 mb-4">
                              <TrendingDown className="w-5 h-5 text-warning" />
                              <h3 className="font-semibold text-warning">
                                Needs Improvement
                              </h3>
                            </div>
                            <div className="space-y-3">
                              {stats.chapterPerformance
                                .filter((c) => c.percentage < 70)
                                .sort((a, b) => a.percentage - b.percentage)
                                .map((chapter, index) => (
                                  <motion.div
                                    key={chapter.chapter_id}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: index * 0.05 }}
                                    className="p-4 rounded-xl bg-warning/5 border border-warning/20"
                                  >
                                    <div className="flex items-center justify-between mb-2">
                                      <span className="font-medium">
                                        {chapter.chapter_name}
                                      </span>
                                      <div className="flex items-center gap-2">
                                        <span className="text-sm text-muted-foreground">
                                          {chapter.correct_answers}/
                                          {chapter.total_questions}
                                        </span>
                                        <span
                                          className={`text-sm font-semibold ${getPerformanceColor(
                                            chapter.percentage
                                          )}`}
                                        >
                                          {chapter.percentage}%
                                        </span>
                                      </div>
                                    </div>
                                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full ${getPerformanceBg(
                                          chapter.percentage
                                        )}`}
                                        style={{
                                          width: `${chapter.percentage}%`,
                                        }}
                                      />
                                    </div>
                                  </motion.div>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                </TabsContent>

                {/* Year Performance */}
                <TabsContent value="years">
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-card rounded-2xl p-6 border border-border"
                  >
                    <h2 className="font-display text-xl font-semibold mb-6">
                      Performance by Academic Year
                    </h2>
                    {stats.yearPerformance.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Calendar className="w-10 h-10 mx-auto mb-3 opacity-50" />
                        <p>No year data available yet</p>
                      </div>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        {stats.yearPerformance.map((year, index) => (
                          <motion.div
                            key={year.year}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: index * 0.1 }}
                            className={`p-5 rounded-xl border ${
                              year.average_score >= 70
                                ? "bg-success/5 border-success/20"
                                : year.average_score >= 50
                                ? "bg-warning/5 border-warning/20"
                                : "bg-destructive/5 border-destructive/20"
                            }`}
                          >
                            <div className="flex items-center justify-between mb-4">
                              <h3 className="font-display text-lg font-semibold">
                                {year.yearLabel}
                              </h3>
                              <span
                                className={`px-3 py-1 rounded-full text-sm font-medium ${
                                  year.average_score >= 70
                                    ? "bg-success/10 text-success"
                                    : year.average_score >= 50
                                    ? "bg-warning/10 text-warning"
                                    : "bg-destructive/10 text-destructive"
                                }`}
                              >
                                {getPerformanceLabel(year.average_score)}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-4 mb-4">
                              <div>
                                <div className="text-2xl font-bold">
                                  {year.average_score}%
                                </div>
                                <div className="text-sm text-muted-foreground">
                                  Avg Score
                                </div>
                              </div>
                              <div>
                                <div className="text-2xl font-bold">
                                  {year.completed_exams}
                                </div>
                                <div className="text-sm text-muted-foreground">
                                  Attempts
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-sm">
                              <span className="text-muted-foreground">
                                {year.correct_answers}/{year.total_questions}{" "}
                                correct
                              </span>
                              <span
                                className={getPerformanceColor(
                                  year.total_questions > 0
                                    ? Math.round(
                                        (year.correct_answers /
                                          year.total_questions) *
                                          100
                                      )
                                    : 0
                                )}
                              >
                                {year.total_questions > 0
                                  ? Math.round(
                                      (year.correct_answers /
                                        year.total_questions) *
                                        100
                                    )
                                  : 0}
                                % accuracy
                              </span>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                </TabsContent>
              </Tabs>

               {/* Study Recommendations */}
               <div className="mt-8">
                 <StudyRecommendations
                   chapterPerformance={stats.chapterPerformance}
                   yearPerformance={stats.yearPerformance}
                   averageScore={stats.averageScore}
                   streakDays={stats.streakDays}
                   totalTimeSpent={stats.totalTimeSpent}
                 />
               </div>

              {/* Recent Exams */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="mt-8 bg-card rounded-2xl p-6 border border-border"
              >
                <div className="flex items-center justify-between mb-6">
                  <h2 className="font-display text-xl font-semibold">
                    Recent Exam Results
                  </h2>
                  <Link to="/exams">
                    <Button variant="ghost" size="sm">
                      View All
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </Link>
                </div>
                <div className="space-y-3">
                  {stats.recentAttempts.slice(0, 5).map((attempt, index) => {
                    const exam = attempt.exam as any;
                    return (
                      <motion.div
                        key={attempt.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.5 + index * 0.05 }}
                        className="flex items-center justify-between p-4 rounded-xl bg-muted/50 hover:bg-muted transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                              (attempt.score || 0) >= 70
                                ? "bg-success/10"
                                : (attempt.score || 0) >= 50
                                ? "bg-warning/10"
                                : "bg-destructive/10"
                            }`}
                          >
                            <span
                              className={`font-bold ${
                                (attempt.score || 0) >= 70
                                  ? "text-success"
                                  : (attempt.score || 0) >= 50
                                  ? "text-warning"
                                  : "text-destructive"
                              }`}
                            >
                              {attempt.score}%
                            </span>
                          </div>
                          <div>
                            <div className="font-medium">
                              {exam?.title || "Unknown Exam"}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {attempt.correct_answers}/{attempt.total_questions}{" "}
                              correct •{" "}
                              {attempt.submitted_at
                                ? new Date(
                                    attempt.submitted_at
                                  ).toLocaleDateString()
                                : "N/A"}
                            </div>
                          </div>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {attempt.time_spent_seconds
                            ? formatTime(attempt.time_spent_seconds)
                            : "N/A"}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default Performance;
