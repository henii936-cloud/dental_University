import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import Index from "./pages/Index";
import Register from "./pages/Register";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Exams from "./pages/Exams";
import Payments from "./pages/Payments";
import Performance from "./pages/Performance";
import ExamInterface from "./pages/ExamInterface";
import ExamResults from "./pages/ExamResults";
import SavedQuestions from "./pages/SavedQuestions";
import NotFound from "./pages/NotFound";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminDashboard from "./pages/admin/AdminDashboard";
import UserManagement from "./pages/admin/UserManagement";
import DepartmentManagement from "./pages/admin/DepartmentManagement";
import ExamManagement from "./pages/admin/ExamManagement";
import PaymentManagement from "./pages/admin/PaymentManagement";
import CourseManagement from "./pages/admin/CourseManagement";
import AdminSettings from "./pages/admin/AdminSettings";
import ActivityLog from "./pages/admin/ActivityLog";
import ModeratorManagement from "./pages/admin/ModeratorManagement";
import Settings from "./pages/Settings";
import ModeratorLogin from "./pages/moderator/ModeratorLogin";
import ModeratorDashboard from "./pages/moderator/ModeratorDashboard";
import ModeratorExams from "./pages/moderator/ModeratorExams";
import ModeratorQuestions from "./pages/moderator/ModeratorQuestions";
import ModeratorExamManagement from "./pages/moderator/ModeratorExamManagement";
import Referrals from "./pages/Referrals";
import ReferralManagement from "./pages/admin/ReferralManagement";
import Leaderboard from "./pages/Leaderboard";
import Groups from "./pages/Groups";
import BattleMode from "./pages/battle/BattleMode";
import BattleLobby from "./pages/battle/BattleLobby";
import BattleArena from "./pages/battle/BattleArena";


const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/my-course" element={<Exams />} />
            <Route path="/exams" element={<Exams />} />
            <Route path="/payments" element={<Payments />} />
            <Route path="/performance" element={<Performance />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/saved-questions" element={<SavedQuestions />} />
            <Route path="/referrals" element={<Referrals />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/groups" element={<Groups />} />
            <Route path="/battle" element={<BattleMode />} />
            <Route path="/battle/lobby" element={<BattleLobby />} />
            <Route path="/battle/:id" element={<BattleArena />} />

            <Route path="/exam/:id" element={<ExamInterface />} />
            <Route path="/exam" element={<ExamInterface />} />
            <Route path="/results/:attemptId" element={<ExamResults />} />
            {/* Admin Routes */}
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/users" element={<UserManagement />} />
            <Route path="/admin/departments" element={<DepartmentManagement />} />
            <Route path="/admin/courses" element={<CourseManagement />} />
            <Route path="/admin/exams" element={<ExamManagement />} />
            <Route path="/admin/payments" element={<PaymentManagement />} />
            <Route path="/admin/activity" element={<ActivityLog />} />
            <Route path="/admin/moderators" element={<ModeratorManagement />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
            <Route path="/admin/referrals" element={<ReferralManagement />} />
            {/* Moderator Routes */}
            <Route path="/moderator/login" element={<ModeratorLogin />} />
            <Route path="/moderator" element={<ModeratorDashboard />} />
            <Route path="/moderator/department/:id" element={<ModeratorExams />} />
            <Route path="/moderator/course/:id" element={<ModeratorExams />} />
            <Route path="/moderator/exam/:examId/questions" element={<ModeratorQuestions />} />
            <Route path="/moderator/exams" element={<ModeratorExamManagement />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
