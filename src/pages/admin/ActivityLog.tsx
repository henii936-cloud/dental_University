import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Search, Clock, Filter, ChevronLeft, ChevronRight } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

interface ActivityLog {
  id: string;
  admin_user_id: string;
  action_type: string;
  entity_type: string;
  entity_id: string | null;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
  admin_name?: string;
}

const actionLabels: Record<string, { label: string; color: string }> = {
  payment_approved: { label: "Approved", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  payment_rejected: { label: "Rejected", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
  user_viewed: { label: "Viewed", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  exam_created: { label: "Created", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" },
  exam_updated: { label: "Updated", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
  exam_deleted: { label: "Deleted", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
  department_created: { label: "Created", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" },
  department_updated: { label: "Updated", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
  course_created: { label: "Created", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" },
  course_updated: { label: "Updated", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
  question_created: { label: "Created", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" },
  question_updated: { label: "Updated", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
  question_deleted: { label: "Deleted", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
  question_imported: { label: "Imported", color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400" },
  settings_updated: { label: "Updated", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
  password_changed: { label: "Changed", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
};

const entityIcons: Record<string, string> = {
  payment: "💳",
  user: "👤",
  exam: "📝",
  department: "🏛️",
  course: "📚",
  question: "❓",
  settings: "⚙️",
};

export default function ActivityLog() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    fetchLogs();
  }, [page, entityFilter]);

  async function fetchLogs() {
    setLoading(true);

    let query = supabase
      .from("admin_activity_logs" as any)
      .select("*", { count: "exact" });

    if (entityFilter !== "all") {
      query = query.eq("entity_type", entityFilter);
    }

    if (search) {
      query = query.ilike("description", `%${search}%`);
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) {
      console.error("Error fetching logs:", error);
      setLogs([]);
    } else {
      const rawData = (data || []) as any[];
      // Fetch admin names
      const adminIds = [...new Set(rawData.map((l: any) => l.admin_user_id))];
      let profilesMap: Record<string, string> = {};
      if (adminIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, full_name")
          .in("user_id", adminIds);
        profilesMap = (profiles || []).reduce((acc, p) => {
          acc[p.user_id] = p.full_name;
          return acc;
        }, {} as Record<string, string>);
      }

      setLogs(
        rawData.map((log: any) => ({
          ...log,
          metadata: (log.metadata as Record<string, unknown>) || {},
          admin_name: profilesMap[log.admin_user_id] || "Admin",
        }))
      );
    }

    setTotalCount(count || 0);
    setLoading(false);
  }

  const handleSearch = () => {
    setPage(1);
    fetchLogs();
  };

  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <AdminLayout title="Activity Log">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search activity descriptions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="pl-10"
          />
        </div>
        <Select
          value={entityFilter}
          onValueChange={(v) => {
            setEntityFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder="All Entities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Entities</SelectItem>
            <SelectItem value="payment">Payments</SelectItem>
            <SelectItem value="user">Users</SelectItem>
            <SelectItem value="exam">Exams</SelectItem>
            <SelectItem value="department">Departments</SelectItem>
            <SelectItem value="course">Courses</SelectItem>
            <SelectItem value="question">Questions</SelectItem>
            <SelectItem value="settings">Settings</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={handleSearch}>
          <Filter className="w-4 h-4 mr-2" />
          Apply
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-sm text-muted-foreground mb-1">Total Actions</div>
          <div className="text-2xl font-bold">{totalCount}</div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-sm text-muted-foreground mb-1">Today</div>
          <div className="text-2xl font-bold">
            {logs.filter((l) => {
              const today = new Date();
              const logDate = new Date(l.created_at);
              return logDate.toDateString() === today.toDateString();
            }).length}
          </div>
        </div>
      </div>

      {/* Logs Timeline */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : logs.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-2xl border border-border">
          <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">No activity yet</h3>
          <p className="text-muted-foreground">Admin actions will be logged here automatically.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log, index) => {
            const actionInfo = actionLabels[log.action_type] || {
              label: log.action_type,
              color: "bg-muted text-muted-foreground",
            };
            const icon = entityIcons[log.entity_type] || "📋";

            return (
              <motion.div
                key={log.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.02 }}
                className="bg-card rounded-xl border border-border p-4 flex items-start gap-4"
              >
                <div className="text-2xl shrink-0">{icon}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-medium">{log.admin_name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${actionInfo.color}`}
                    >
                      {actionInfo.label}
                    </span>
                    <span className="text-xs text-muted-foreground capitalize">
                      {log.entity_type}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{log.description}</p>
                </div>
                <div className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                  {format(new Date(log.created_at), "MMM dd, HH:mm")}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <div className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
