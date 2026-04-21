import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Search, Eye, Check, X, Clock, AlertCircle, Image, ExternalLink } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logAdminAction } from "@/hooks/useAdminLog";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

interface Payment {
  id: string;
  user_id: string;
  exam_id: string;
  amount: number;
  status: string;
  screenshot_url: string;
  transaction_reference: string | null;
  admin_notes: string | null;
  created_at: string;
  reviewed_at: string | null;
  user_profile?: {
    full_name: string;
    email: string;
  };
  exam?: {
    title: string;
  };
}

export default function PaymentManagement() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [viewScreenshotOpen, setViewScreenshotOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [adminNotes, setAdminNotes] = useState("");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchPayments();
  }, []);

  const fetchPayments = async () => {
    setLoading(true);
    
    // Fetch payments with related data
    const { data: paymentsData, error: paymentsError } = await supabase
      .from('payments')
      .select(`
        *,
        exams (title)
      `)
      .order('created_at', { ascending: false });

    if (paymentsError) {
      console.error('Error fetching payments:', paymentsError);
      toast.error('Failed to load payments');
      setLoading(false);
      return;
    }

    // Fetch user profiles separately
    const userIds = [...new Set((paymentsData || []).map(p => p.user_id))];
    
    if (userIds.length > 0) {
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('user_id, full_name, email')
        .in('user_id', userIds);

      const profilesMap = (profilesData || []).reduce((acc, profile) => {
        acc[profile.user_id] = profile;
        return acc;
      }, {} as Record<string, { full_name: string; email: string }>);

      const enrichedPayments = (paymentsData || []).map(payment => ({
        ...payment,
        user_profile: profilesMap[payment.user_id],
        exam: payment.exams,
      }));

      setPayments(enrichedPayments);
    } else {
      setPayments([]);
    }
    
    setLoading(false);
  };

  const getSignedUrl = async (path: string) => {
    const { data, error } = await supabase
      .storage
      .from('payment-screenshots')
      .createSignedUrl(path, 300); // 5 minutes expiry

    if (error) {
      console.error('Error getting signed URL:', error);
      return null;
    }
    return data.signedUrl;
  };

  const handleViewScreenshot = async (payment: Payment) => {
    setSelectedPayment(payment);
    
    // Extract path from full URL or use as-is if it's just a path
    let path = payment.screenshot_url;
    if (path.includes('payment-screenshots/')) {
      path = path.split('payment-screenshots/').pop() || path;
    }
    
    const url = await getSignedUrl(path);
    if (url) {
      setScreenshotUrl(url);
      setViewScreenshotOpen(true);
    } else {
      toast.error('Failed to load screenshot');
    }
  };

  const handleApprove = async (payment: Payment) => {
    setProcessing(true);
    
    const { error } = await supabase
      .from('payments')
      .update({
        status: 'approved',
        reviewed_at: new Date().toISOString(),
        admin_notes: null,
      })
      .eq('id', payment.id);

    if (error) {
      console.error('Error approving payment:', error);
      toast.error('Failed to approve payment');
    } else {
      toast.success('Payment approved! Exam access granted.');
      logAdminAction({
        actionType: "payment_approved",
        entityType: "payment",
        entityId: payment.id,
        description: `Approved payment from ${payment.user_profile?.full_name || 'Unknown'} for ${payment.exam?.title || 'exam'}`,
        metadata: { amount: payment.amount },
      });
      fetchPayments();
    }
    setProcessing(false);
  };

  const handleRejectClick = (payment: Payment) => {
    setSelectedPayment(payment);
    setAdminNotes(payment.admin_notes || "");
    setRejectDialogOpen(true);
  };

  const handleRejectConfirm = async () => {
    if (!selectedPayment) return;
    
    if (!adminNotes.trim()) {
      toast.error('Please provide a reason for rejection');
      return;
    }

    setProcessing(true);
    
    const { error } = await supabase
      .from('payments')
      .update({
        status: 'rejected',
        reviewed_at: new Date().toISOString(),
        admin_notes: adminNotes.trim(),
      })
      .eq('id', selectedPayment.id);

    if (error) {
      console.error('Error rejecting payment:', error);
      toast.error('Failed to reject payment');
    } else {
      toast.success('Payment rejected');
      logAdminAction({
        actionType: "payment_rejected",
        entityType: "payment",
        entityId: selectedPayment.id,
        description: `Rejected payment from ${selectedPayment.user_profile?.full_name || 'Unknown'}: ${adminNotes.trim()}`,
        metadata: { amount: selectedPayment.amount, reason: adminNotes.trim() },
      });
      fetchPayments();
    }
    
    setProcessing(false);
    setRejectDialogOpen(false);
    setSelectedPayment(null);
    setAdminNotes("");
  };

  const filteredPayments = payments.filter(payment => {
    const matchesSearch = 
      payment.user_profile?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.user_profile?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.exam?.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.transaction_reference?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || payment.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-warning/20 text-warning">
            <Clock className="w-3 h-3" />
            Pending
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-success/20 text-success">
            <Check className="w-3 h-3" />
            Approved
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-destructive/20 text-destructive">
            <X className="w-3 h-3" />
            Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground">
            {status}
          </span>
        );
    }
  };

  const pendingCount = payments.filter(p => p.status === 'pending').length;

  return (
    <AdminLayout title="Payment Management">
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-sm text-muted-foreground mb-1">Total Payments</div>
          <div className="text-2xl font-bold">{payments.length}</div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-sm text-muted-foreground mb-1">Pending Review</div>
          <div className="text-2xl font-bold text-warning">{pendingCount}</div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-sm text-muted-foreground mb-1">Approved</div>
          <div className="text-2xl font-bold text-success">
            {payments.filter(p => p.status === 'approved').length}
          </div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-sm text-muted-foreground mb-1">Rejected</div>
          <div className="text-2xl font-bold text-destructive">
            {payments.filter(p => p.status === 'rejected').length}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search by user, exam, or reference..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2 rounded-xl border border-border bg-background text-sm"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Payments List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredPayments.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-2xl border border-border">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">No payments found</h3>
          <p className="text-muted-foreground">
            {payments.length === 0 
              ? "No payment submissions yet." 
              : "Try adjusting your search or filter."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPayments.map((payment, index) => (
            <motion.div
              key={payment.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.03 }}
              className="bg-card rounded-2xl border border-border p-4 md:p-6"
            >
              <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                {/* Payment Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-semibold text-lg truncate">
                      {payment.user_profile?.full_name || 'Unknown User'}
                    </h3>
                    {getStatusBadge(payment.status)}
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-muted-foreground mb-3">
                    <div>
                      <span className="text-foreground font-medium">Email:</span>{' '}
                      {payment.user_profile?.email || 'N/A'}
                    </div>
                    <div>
                      <span className="text-foreground font-medium">Exam:</span>{' '}
                      {payment.exam?.title || 'Unknown Exam'}
                    </div>
                    <div>
                      <span className="text-foreground font-medium">Amount:</span>{' '}
                      {payment.amount} ETB
                    </div>
                    <div>
                      <span className="text-foreground font-medium">Date:</span>{' '}
                      {format(new Date(payment.created_at), 'MMM dd, yyyy HH:mm')}
                    </div>
                    {payment.transaction_reference && (
                      <div className="sm:col-span-2">
                        <span className="text-foreground font-medium">Reference:</span>{' '}
                        {payment.transaction_reference}
                      </div>
                    )}
                  </div>

                  {payment.admin_notes && (
                    <div className="p-3 bg-destructive/10 rounded-xl text-sm">
                      <span className="font-medium text-destructive">Admin Notes:</span>{' '}
                      <span className="text-muted-foreground">{payment.admin_notes}</span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 lg:flex-col xl:flex-row">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleViewScreenshot(payment)}
                    className="flex-1 lg:flex-none"
                  >
                    <Image className="w-4 h-4 mr-2" />
                    View Screenshot
                  </Button>
                  
                  {payment.status === 'pending' && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => handleApprove(payment)}
                        disabled={processing}
                        className="flex-1 lg:flex-none bg-success hover:bg-success/90"
                      >
                        <Check className="w-4 h-4 mr-2" />
                        Approve
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleRejectClick(payment)}
                        disabled={processing}
                        className="flex-1 lg:flex-none"
                      >
                        <X className="w-4 h-4 mr-2" />
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {payment.reviewed_at && (
                <div className="mt-4 pt-4 border-t border-border text-sm text-muted-foreground">
                  Reviewed: {format(new Date(payment.reviewed_at), 'MMM dd, yyyy HH:mm')}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Screenshot Viewer Dialog */}
      <Dialog open={viewScreenshotOpen} onOpenChange={setViewScreenshotOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Payment Screenshot</DialogTitle>
            <DialogDescription>
              Submitted by {selectedPayment?.user_profile?.full_name || 'Unknown'}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            {screenshotUrl ? (
              <div className="relative">
                <img
                  src={screenshotUrl}
                  alt="Payment screenshot"
                  className="w-full rounded-xl border border-border"
                />
                <a
                  href={screenshotUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute top-2 right-2"
                >
                  <Button size="sm" variant="secondary">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Open Full Size
                  </Button>
                </a>
              </div>
            ) : (
              <div className="flex items-center justify-center py-12 bg-muted rounded-xl">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Reject Confirmation Dialog */}
      <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject Payment</AlertDialogTitle>
            <AlertDialogDescription>
              Please provide a reason for rejecting this payment. This note will be visible to the user.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Textarea
              placeholder="Enter rejection reason (e.g., screenshot is unclear, amount doesn't match, etc.)"
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              rows={4}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRejectConfirm}
              disabled={processing || !adminNotes.trim()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Reject Payment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
