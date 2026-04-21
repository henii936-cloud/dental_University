import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Search, Filter, UserCheck, UserX, Eye, ChevronLeft, ChevronRight } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface UserWithStatus {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  stream: string;
  education_type: string;
  department: string;
  academic_year: number;
  created_at: string;
  updated_at: string;
  is_blocked?: boolean;
  exam_attempts_count?: number;
}

export default function UserManagement() {
  const [users, setUsers] = useState<UserWithStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [educationTypeFilter, setEducationTypeFilter] = useState<string>("all");
  const [streamFilter, setStreamFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [selectedUser, setSelectedUser] = useState<UserWithStatus | null>(null);
  const [userAttempts, setUserAttempts] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 10;

  useEffect(() => {
    fetchUsers();
  }, [page, educationTypeFilter, streamFilter, yearFilter, search]);

  async function fetchUsers() {
    setLoading(true);
    try {
      let query = supabase
        .from('profiles')
        .select('*', { count: 'exact' });

      if (educationTypeFilter !== "all") {
        query = query.eq('education_type', educationTypeFilter);
      }

      if (streamFilter !== "all") {
        query = query.eq('stream', streamFilter);
      }

      if (yearFilter !== "all") {
        query = query.eq('academic_year', parseInt(yearFilter));
      }

      if (search) {
        query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`);
      }

      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to).order('created_at', { ascending: false });

      const { data, count, error } = await query;

      if (error) throw error;

      setUsers(data || []);
      setTotalCount(count || 0);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast.error('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  }

  async function viewUserDetails(user: UserWithStatus) {
    setSelectedUser(user);
    
    // Fetch user's exam attempts
    const { data: attempts } = await supabase
      .from('exam_attempts')
      .select(`
        *,
        exam:exams(title)
      `)
      .eq('user_id', user.user_id)
      .order('created_at', { ascending: false })
      .limit(10);

    setUserAttempts(attempts || []);
  }

  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <AdminLayout title="User Management">
      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-2xl p-6 border border-border mb-6"
      >
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-10"
            />
          </div>
          <Select value={educationTypeFilter} onValueChange={(v) => { setEducationTypeFilter(v); setPage(1); }}>
            <SelectTrigger className="w-full md:w-48">
              <SelectValue placeholder="Education Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="high_school">High School</SelectItem>
              <SelectItem value="university">University</SelectItem>
            </SelectContent>
          </Select>
          <Select value={streamFilter} onValueChange={(v) => { setStreamFilter(v); setPage(1); }}>
            <SelectTrigger className="w-full md:w-48">
              <SelectValue placeholder="Filter by Stream" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Streams</SelectItem>
              <SelectItem value="natural_science">Natural Science</SelectItem>
              <SelectItem value="social_science">Social Science</SelectItem>
            </SelectContent>
          </Select>
          <Select value={yearFilter} onValueChange={(v) => { setYearFilter(v); setPage(1); }}>
            <SelectTrigger className="w-full md:w-48">
              <SelectValue placeholder="Filter by Year" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              <SelectItem value="1">1st Year</SelectItem>
              <SelectItem value="2">2nd Year</SelectItem>
              <SelectItem value="3">3rd Year</SelectItem>
              <SelectItem value="4">4th Year</SelectItem>
              <SelectItem value="5">5th Year</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </motion.div>

      {/* Users Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-2xl border border-border overflow-hidden"
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Education</TableHead>
                <TableHead>Stream/Dept</TableHead>
                <TableHead>Year</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    <div className="flex items-center justify-center">
                      <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    </div>
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.full_name}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <span className={`
                        px-2 py-1 rounded-full text-xs font-medium
                        ${user.education_type === 'high_school' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}
                      `}>
                        {user.education_type === 'high_school' ? 'High School' : 'University'}
                      </span>
                    </TableCell>
                    <TableCell>
                      {user.education_type === 'high_school' 
                        ? (user.stream?.replace(/_/g, ' ') || '-')
                        : (user.department || user.stream?.replace(/_/g, ' ') || '-')}
                    </TableCell>
                    <TableCell>
                      {user.education_type === 'high_school' ? `Grade ${user.academic_year}` : `Year ${user.academic_year}`}
                    </TableCell>
                    <TableCell>{new Date(user.created_at).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => viewUserDetails(user)}
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-border">
            <div className="text-sm text-muted-foreground">
              Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, totalCount)} of {totalCount} users
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm font-medium">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </motion.div>

      {/* User Details Dialog */}
      <Dialog open={!!selectedUser} onOpenChange={() => setSelectedUser(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>User Details</DialogTitle>
            <DialogDescription>
              View user profile and exam history
            </DialogDescription>
          </DialogHeader>
          
          {selectedUser && (
            <div className="space-y-6">
              {/* Profile Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-muted-foreground">Full Name</label>
                  <p className="font-medium">{selectedUser.full_name}</p>
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">Email</label>
                  <p className="font-medium">{selectedUser.email}</p>
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">Stream</label>
                  <p className="font-medium">
                    {selectedUser.stream === 'natural_science' ? 'Natural Science' : 'Social Science'}
                  </p>
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">Department</label>
                  <p className="font-medium">{selectedUser.department || '-'}</p>
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">Academic Year</label>
                  <p className="font-medium">Year {selectedUser.academic_year}</p>
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">Joined</label>
                  <p className="font-medium">
                    {new Date(selectedUser.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {/* Exam History */}
              <div>
                <h3 className="font-semibold mb-3">Recent Exam Attempts</h3>
                {userAttempts.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No exam attempts yet</p>
                ) : (
                  <div className="space-y-2">
                    {userAttempts.map((attempt) => (
                      <div
                        key={attempt.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                      >
                        <div>
                          <div className="font-medium">{attempt.exam?.title || 'Unknown'}</div>
                          <div className="text-sm text-muted-foreground">
                            {new Date(attempt.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold">
                            {attempt.score !== null ? `${attempt.score}%` : 'In Progress'}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {attempt.correct_answers || 0}/{attempt.total_questions}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
