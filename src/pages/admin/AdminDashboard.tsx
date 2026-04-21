import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, BookOpen, CreditCard, TrendingUp, CheckCircle, Clock, XCircle } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { StatsCard } from "@/components/admin/StatsCard";
import { supabase } from "@/integrations/supabase/client";

interface DashboardStats {
  totalUsers: number;
  totalExams: number;
  pendingPayments: number;
  approvedPayments: number;
  rejectedPayments: number;
  totalRevenue: number;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    totalExams: 0,
    pendingPayments: 0,
    approvedPayments: 0,
    rejectedPayments: 0,
    totalRevenue: 0,
  });
  const [recentPayments, setRecentPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        // Fetch user count
        const { count: userCount } = await supabase
          .from('profiles')
          .select('*', { count: 'exact', head: true });

        // Fetch exam count
        const { count: examCount } = await supabase
          .from('exams')
          .select('*', { count: 'exact', head: true });

        // Fetch payment stats
        const { data: payments } = await supabase
          .from('payments')
          .select('status, amount');

        const pendingPayments = payments?.filter(p => p.status === 'pending').length || 0;
        const approvedPayments = payments?.filter(p => p.status === 'approved').length || 0;
        const rejectedPayments = payments?.filter(p => p.status === 'rejected').length || 0;
        const totalRevenue = payments
          ?.filter(p => p.status === 'approved')
          .reduce((sum, p) => sum + Number(p.amount), 0) || 0;

        // Fetch recent payments
        const { data: recent } = await supabase
          .from('payments')
          .select(`
            *,
            exam:exams(title)
          `)
          .order('created_at', { ascending: false })
          .limit(5);

        setStats({
          totalUsers: userCount || 0,
          totalExams: examCount || 0,
          pendingPayments,
          approvedPayments,
          rejectedPayments,
          totalRevenue,
        });
        setRecentPayments(recent || []);
      } catch (error) {
        console.error('Error fetching stats:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
  }, []);

  const statsCards = [
    { label: "Total Students", value: stats.totalUsers, icon: Users, change: "Active users" },
    { label: "Total Exams", value: stats.totalExams, icon: BookOpen, change: "Available" },
    { label: "Pending Payments", value: stats.pendingPayments, icon: Clock, change: "Awaiting review" },
    { label: "Total Revenue", value: `${stats.totalRevenue.toLocaleString()} ETB`, icon: TrendingUp, change: "From approved payments" },
  ];

  return (
    <AdminLayout title="Dashboard">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statsCards.map((stat, index) => (
          <StatsCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            icon={stat.icon}
            change={stat.change}
            delay={index * 0.1}
          />
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Payment Summary */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-card rounded-2xl p-6 border border-border"
        >
          <h2 className="font-display text-xl font-semibold mb-6">Payment Summary</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-xl bg-warning/10">
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-warning" />
                <span className="font-medium">Pending</span>
              </div>
              <span className="font-bold text-lg">{stats.pendingPayments}</span>
            </div>
            <div className="flex items-center justify-between p-4 rounded-xl bg-success/10">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-success" />
                <span className="font-medium">Approved</span>
              </div>
              <span className="font-bold text-lg">{stats.approvedPayments}</span>
            </div>
            <div className="flex items-center justify-between p-4 rounded-xl bg-destructive/10">
              <div className="flex items-center gap-3">
                <XCircle className="w-5 h-5 text-destructive" />
                <span className="font-medium">Rejected</span>
              </div>
              <span className="font-bold text-lg">{stats.rejectedPayments}</span>
            </div>
          </div>
        </motion.div>

        {/* Recent Payments */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-card rounded-2xl p-6 border border-border"
        >
          <h2 className="font-display text-xl font-semibold mb-6">Recent Payments</h2>
          <div className="space-y-3">
            {recentPayments.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No payments yet</p>
            ) : (
              recentPayments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-muted/50"
                >
                  <div>
                    <div className="font-medium truncate max-w-[200px]">
                      {payment.exam?.title || 'Unknown Exam'}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {new Date(payment.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{payment.amount} ETB</span>
                    <span className={`
                      px-2 py-1 rounded-full text-xs font-medium
                      ${payment.status === 'pending' ? 'bg-warning/20 text-warning' : ''}
                      ${payment.status === 'approved' ? 'bg-success/20 text-success' : ''}
                      ${payment.status === 'rejected' ? 'bg-destructive/20 text-destructive' : ''}
                    `}>
                      {payment.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </motion.div>
      </div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="mt-8 rounded-2xl bg-gradient-to-r from-primary via-primary/90 to-accent p-6 md:p-8 text-primary-foreground"
      >
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-xl md:text-2xl font-bold mb-2">
              Admin Quick Actions
            </h3>
            <p className="text-primary-foreground/80 max-w-md">
              {stats.pendingPayments > 0 
                ? `You have ${stats.pendingPayments} pending payment(s) to review.`
                : 'All payments have been reviewed. Great job!'}
            </p>
          </div>
        </div>
      </motion.div>
    </AdminLayout>
  );
}
