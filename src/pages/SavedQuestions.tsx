import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
  Bookmark,
  Search,
  Filter,
  Trash2,
  ChevronRight,
  HelpCircle,
  Clock,
  CheckCircle,
  Lightbulb,
  Users
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface SavedQuestion {
  id: string; // bookmark id
  question_id: string;
  created_at: string;
  question: {
    id: string;
    question_text: string;
    options: string[];
    correct_answer: string;
    explanation: string | null;
    exam: {
      id: string;
      title: string;
      academic_year: number;
      course: string | null;
      chapter: string | null;
    };
  };
}

const SavedQuestions = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savedQuestions, setSavedQuestions] = useState<SavedQuestion[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { icon: Home, label: 'Dashboard', href: '/dashboard' },
    { icon: BookOpen, label: 'My Exams', href: '/exams' },
    { icon: Bookmark, label: 'Saved Questions', href: '/saved-questions', active: true },
    { icon: BarChart3, label: 'Performance', href: '/performance' },
    { icon: CreditCard, label: 'Payments', href: '/payments' },
    { icon: Users, label: 'Referrals', href: '/referrals' },
    { icon: Settings, label: 'Settings', href: '/settings' },
  ];

  const fetchSavedQuestions = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setLoading(true);
    const { data, error } = await supabase
      .from('saved_questions')
      .select(`
        id,
        question_id,
        created_at,
        question:exam_questions (
          id,
          question_text,
          options,
          correct_answer,
          explanation,
          exam:exams (
            id,
            title,
            academic_year,
            course,
            chapter
          )
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      toast.error("Failed to load saved questions");
    } else {
      // Filter out any entries where question might be null (e.g. deleted)
      const validQuestions = (data || []).filter(item => item.question) as unknown as SavedQuestion[];
      setSavedQuestions(validQuestions);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSavedQuestions();
  }, []);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const removeSaved = async (bookmarkId: string) => {
    const { error } = await supabase
      .from('saved_questions')
      .delete()
      .eq('id', bookmarkId);

    if (error) {
      toast.error("Failed to remove question");
    } else {
      setSavedQuestions(prev => prev.filter(q => q.id !== bookmarkId));
      toast.success("Question removed from bookmarks");
    }
  };

  // Get unique courses and years for filters
  const filters = useMemo(() => {
    const years = new Set<number>();
    const courses = new Set<string>();
    
    savedQuestions.forEach(q => {
      years.add(q.question.exam.academic_year);
      if (q.question.exam.course) courses.add(q.question.exam.course);
    });
    
    return {
      years: Array.from(years).sort((a, b) => a - b),
      courses: Array.from(courses).sort()
    };
  }, [savedQuestions]);

  const filteredQuestions = useMemo(() => {
    return savedQuestions.filter(q => {
      const matchesSearch = q.question.question_text.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          q.question.exam.title.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesYear = yearFilter === 'all' || q.question.exam.academic_year.toString() === yearFilter;
      const matchesCourse = courseFilter === 'all' || q.question.exam.course === courseFilter;
      
      return matchesSearch && matchesYear && matchesCourse;
    });
  }, [savedQuestions, searchQuery, yearFilter, courseFilter]);

  const initials = profile?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';

  return (
    <div className="min-h-screen bg-background flex">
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
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between p-6 border-b border-border">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="font-display font-bold text-xl">MockPrep</span>
            </Link>
            <button className="lg:hidden p-2" onClick={() => setSidebarOpen(false)}>
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.href}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all
                  ${item.active
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }
                `}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="p-4 border-t border-border">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center">
                <span className="font-semibold text-accent">{initials}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{profile?.full_name || 'User'}</div>
                <div className="text-sm text-muted-foreground truncate capitalize">
                  {profile?.stream?.replace('_', ' ') || 'Student'}
                </div>
              </div>
            </div>
            <Button
              variant="ghost"
              className="w-full justify-start text-muted-foreground"
              onClick={handleSignOut}
            >
              <LogOut className="w-5 h-5 mr-3" />
              Sign Out
            </Button>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
          <div className="flex items-center justify-between px-4 md:px-8 h-16">
            <div className="flex items-center gap-4">
              <button className="lg:hidden p-2" onClick={() => setSidebarOpen(true)}>
                <Menu className="w-6 h-6" />
              </button>
              <h1 className="font-display text-xl font-semibold">Saved Questions</h1>
            </div>
          </div>
        </header>

        <div className="p-4 md:p-8">
          <div className="max-w-5xl mx-auto">
            <div className="mb-8">
              <h2 className="font-display text-2xl font-bold mb-2 text-foreground">Saved Questions</h2>
              <p className="text-muted-foreground">Study your bookmarked questions and track your learning progress.</p>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              <div className="md:col-span-2 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search questions or exams..."
                  className="pl-10"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div>
                <select
                  className="w-full h-10 px-3 py-2 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                >
                  <option value="all">All Years</option>
                  {filters.years.map(y => (
                    <option key={y} value={y.toString()}>Year {y}</option>
                  ))}
                </select>
              </div>
              <div>
                <select
                  className="w-full h-10 px-3 py-2 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                >
                  <option value="all">All Courses</option>
                  {filters.courses.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <Bookmark className="w-6 h-6 animate-pulse text-primary" />
                </div>
                <p className="text-muted-foreground animate-pulse">Loading your bookmarks...</p>
              </div>
            ) : filteredQuestions.length === 0 ? (
              <div className="text-center py-20 bg-card rounded-3xl border border-dashed border-border/60">
                <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-muted flex items-center justify-center">
                  <Bookmark className="w-10 h-10 text-muted-foreground opacity-20" />
                </div>
                <h3 className="text-xl font-bold mb-2">No questions found</h3>
                <p className="text-muted-foreground max-w-sm mx-auto mb-8">
                  {searchQuery || yearFilter !== 'all' || courseFilter !== 'all'
                    ? "Adjust your filters to find what you're looking for."
                    : "You haven't saved any questions yet. Save questions while taking exams to review them later."}
                </p>
                {!(searchQuery || yearFilter !== 'all' || courseFilter !== 'all') && (
                  <Button onClick={() => navigate('/exams')}>
                    <BookOpen className="w-4 h-4 mr-2" />
                    Browse Exams
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredQuestions.map((saved, index) => {
                   const q = saved.question;
                   return (
                    <motion.div
                      key={saved.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="bg-card rounded-2xl border border-border/60 p-6 hover:shadow-lg transition-all group"
                    >
                      <div className="flex flex-col md:flex-row gap-6">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-4">
                            <span className="px-2.5 py-0.5 rounded-full bg-accent/10 text-accent text-[10px] font-bold uppercase tracking-wider">
                              {q.exam.course}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground text-[10px] font-bold uppercase tracking-wider">
                              Year {q.exam.academic_year}
                            </span>
                            {q.exam.chapter && (
                              <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wider">
                                {q.exam.chapter}
                              </span>
                            )}
                          </div>
                          
                          <h4 className="text-lg font-semibold mb-6 leading-relaxed">
                            {q.question_text}
                          </h4>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                            {q.options.map((option, optIdx) => (
                              <div
                                key={optIdx}
                                className={`p-3 rounded-xl border text-sm flex items-center gap-3 ${
                                  option === q.correct_answer
                                    ? "bg-success/10 border-success text-success font-medium"
                                    : "bg-muted/50 border-border/60 text-muted-foreground"
                                }`}
                              >
                                <div className={`w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-bold ${
                                  option === q.correct_answer ? "bg-success text-white" : "bg-muted text-muted-foreground"
                                }`}>
                                  {String.fromCharCode(65 + optIdx)}
                                </div>
                                {option}
                                {option === q.correct_answer && (
                                  <CheckCircle className="w-4 h-4 ml-auto" />
                                )}
                              </div>
                            ))}
                          </div>

                          {q.explanation && (
                            <div className="bg-accent/5 rounded-xl p-4 border border-accent/10">
                              <div className="flex gap-3 text-sm">
                                <Lightbulb className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
                                <div>
                                  <span className="font-bold text-accent block mb-1">Explanation</span>
                                  <p className="text-muted-foreground leading-relaxed">
                                    {q.explanation}
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-row md:flex-col gap-2 justify-end">
                          <Button
                            variant="destructive"
                            size="icon"
                            className="bg-transparent text-muted-foreground hover:bg-destructive/10 hover:text-destructive border-0"
                            onClick={() => removeSaved(saved.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm"
                            className="gap-2"
                            onClick={() => navigate(`/exam/${q.exam.id}`)}
                          >
                             Go to Exam
                            <ChevronRight className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default SavedQuestions;
