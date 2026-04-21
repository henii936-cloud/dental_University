import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { GraduationCap, ArrowRight, ArrowLeft, CheckCircle, Mail, Lock, User, Loader2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// Generate a simple device fingerprint from browser properties
const generateDeviceFingerprint = (): string => {
  const nav = window.navigator;
  const screen = window.screen;
  const parts = [
    nav.userAgent,
    nav.language,
    screen.width + 'x' + screen.height,
    screen.colorDepth,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    nav.hardwareConcurrency || '',
  ];
  // Simple hash
  let hash = 0;
  const str = parts.join('|');
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
};

const Register = () => {
  const [searchParams] = useSearchParams();
  const refCode = searchParams.get('ref');
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [clientIp, setClientIp] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    educationType: "university",
    stream: "",
    department: "",
    academicYear: "1",
  });
  const navigate = useNavigate();

  const naturalScienceDepartments = [
    "Biology",
    "Chemistry", 
    "Physics",
    "Mathematics",
    "Computer Science",
    "Civil Engineering",
    "Electrical Engineering",
    "Mechanical Engineering",
  ];

  const socialScienceDepartments = [
    "Economics",
    "Accounting",
    "Management",
    "Law",
    "Psychology",
    "Sociology",
    "Political Science",
    "History",
  ];

  // Fetch client IP on mount
  useEffect(() => {
    fetch('https://api.ipify.org?format=json')
      .then(res => res.json())
      .then(data => setClientIp(data.ip))
      .catch(() => setClientIp(null));
  }, []);

  const departments = formData.stream === "natural_science"
    ? naturalScienceDepartments 
    : formData.stream === "social_science"
    ? socialScienceDepartments
    : [];

  const steps = [
    { number: 1, title: "Account Details" },
    { number: 2, title: "Academic Info" },
    { number: 3, title: "Complete" },
  ];

  const validateStep1 = () => {
    if (!formData.fullName.trim()) {
      toast.error("Please enter your full name");
      return false;
    }
    if (!formData.email.trim()) {
      toast.error("Please enter your email");
      return false;
    }
    if (formData.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      toast.error("Passwords do not match");
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (!formData.educationType) {
      toast.error("Please select your education type");
      return false;
    }
    if (!formData.stream) {
      toast.error("Please select your stream");
      return false;
    }
    if (formData.educationType === 'university' && !formData.department) {
      toast.error("Please select your department");
      return false;
    }
    return true;
  };

  const handleRegister = async () => {
    if (!validateStep2()) return;

    setLoading(true);

    try {
      const { data: signUpData, error } = await supabase.auth.signUp({
        email: formData.email.trim(),
        password: formData.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            full_name: formData.fullName.trim(),
            education_type: formData.educationType,
            stream: formData.stream,
            department: formData.educationType === 'high_school' ? 'High School' : formData.department,
            academic_year: parseInt(formData.academicYear),
          },
        },
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      // Handle referral tracking with fraud detection
      if (refCode && signUpData.user) {
        const deviceFingerprint = generateDeviceFingerprint();

        // Save registration IP to profile
        if (clientIp) {
          await supabase
            .from('profiles')
            .update({ registration_ip: clientIp } as any)
            .eq('user_id', signUpData.user.id);
        }

        // Look up referrer by referral code
        const { data: referrerProfile } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('referral_code', refCode)
          .maybeSingle();

        if (referrerProfile && referrerProfile.user_id !== signUpData.user.id) {
          // Run fraud check
          const { data: fraudFlags } = await supabase.rpc('check_referral_fraud', {
            p_referrer_id: referrerProfile.user_id,
            p_referred_user_id: signUpData.user.id,
            p_ip_address: clientIp || '',
            p_device_fingerprint: deviceFingerprint,
          });

          const flags = (fraudFlags && Array.isArray(fraudFlags) && fraudFlags.length > 0) ? fraudFlags : [];

          // Insert referral with fraud metadata
          await supabase.from('referrals').insert({
            referrer_id: referrerProfile.user_id,
            referred_user_id: signUpData.user.id,
            ip_address: clientIp,
            device_fingerprint: deviceFingerprint,
            fraud_flags: flags.length > 0 ? flags : [],
          } as any);

          if (flags.length > 0) {
            console.warn('Referral fraud flags detected:', flags);
          }
        }
      }

      setStep(3);
      toast.success("Account created successfully!");
    } catch (error) {
      toast.error("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left Side - Form */}
      <div className="flex-1 flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 mb-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-primary-foreground" />
            </div>
            <span className="font-display font-bold text-xl text-foreground">
              MockPrep
            </span>
          </Link>

          {/* Progress Steps */}
          <div className="flex items-center justify-between mb-8">
            {steps.map((s, index) => (
              <div key={s.number} className="flex items-center">
                <div className={`
                  w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-all
                  ${step >= s.number 
                    ? "bg-accent text-accent-foreground" 
                    : "bg-muted text-muted-foreground"
                  }
                `}>
                  {step > s.number ? <CheckCircle className="w-5 h-5" /> : s.number}
                </div>
                {index < steps.length - 1 && (
                  <div className={`w-16 md:w-24 h-1 mx-2 rounded-full transition-all ${
                    step > s.number ? "bg-accent" : "bg-muted"
                  }`} />
                )}
              </div>
            ))}
          </div>

          {/* Step 1: Account Details */}
          {step === 1 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <div>
                <h2 className="font-display text-2xl font-bold mb-2">Create your account</h2>
                <p className="text-muted-foreground">Enter your details to get started</p>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      id="fullName"
                      placeholder="Enter your full name"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="Enter your email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      id="password"
                      type="password"
                      placeholder="Create a password (min 6 chars)"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      id="confirmPassword"
                      type="password"
                      placeholder="Confirm your password"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      className="pl-10"
                    />
                  </div>
                </div>
              </div>

              <Button 
                variant="hero" 
                className="w-full group"
                onClick={() => validateStep1() && setStep(2)}
              >
                Continue
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Button>

              <p className="text-center text-muted-foreground">
                Already have an account?{" "}
                <Link to="/login" className="text-accent font-semibold hover:underline">
                  Log in
                </Link>
              </p>
            </motion.div>
          )}

          {/* Step 2: Academic Info */}
          {step === 2 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <div>
                <h2 className="font-display text-2xl font-bold mb-2">Academic Information</h2>
                <p className="text-muted-foreground">Select your stream and department</p>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Education Type</Label>
                  <Select 
                    value={formData.educationType}
                    onValueChange={(value) => setFormData({ ...formData, educationType: value, stream: "", department: "", academicYear: value === "high_school" ? "9" : "1" })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Are you in University or High School?" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="university">University</SelectItem>
                      <SelectItem value="high_school">High School</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {formData.educationType && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2"
                  >
                    <Label>Select Your Stream</Label>
                    <Select 
                      value={formData.stream}
                      onValueChange={(value) => setFormData({ ...formData, stream: value, department: "" })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose your stream" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="natural_science">Natural Science</SelectItem>
                        <SelectItem value="social_science">Social Science</SelectItem>
                      </SelectContent>
                    </Select>
                  </motion.div>
                )}

                {formData.educationType === 'university' && formData.stream && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2"
                  >
                    <Label>Select Your Department</Label>
                    <Select 
                      value={formData.department}
                      onValueChange={(value) => setFormData({ ...formData, department: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose your department" />
                      </SelectTrigger>
                      <SelectContent>
                        {departments.map((dept) => (
                          <SelectItem key={dept} value={dept.toLowerCase().replace(' ', '_')}>
                            {dept}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </motion.div>
                )}

                {formData.educationType === 'high_school' && formData.stream && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2"
                  >
                    <Label>Select Your Grade</Label>
                    <Select 
                      value={formData.academicYear}
                      onValueChange={(value) => setFormData({ ...formData, academicYear: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose your grade" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="9">Grade 9</SelectItem>
                        <SelectItem value="10">Grade 10</SelectItem>
                        <SelectItem value="11">Grade 11</SelectItem>
                        <SelectItem value="12">Grade 12</SelectItem>
                      </SelectContent>
                    </Select>
                  </motion.div>
                )}

                {formData.educationType === 'university' && formData.department && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2"
                  >
                    <Label>Academic Year</Label>
                    <Select 
                      value={formData.academicYear}
                      onValueChange={(value) => setFormData({ ...formData, academicYear: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose your year" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1st Year</SelectItem>
                        <SelectItem value="2">2nd Year</SelectItem>
                        <SelectItem value="3">3rd Year</SelectItem>
                        <SelectItem value="4">4th Year</SelectItem>
                      </SelectContent>
                    </Select>
                  </motion.div>
                )}
              </div>

              <div className="flex gap-3">
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => setStep(1)}
                  disabled={loading}
                >
                  <ArrowLeft className="w-5 h-5" />
                  Back
                </Button>
                <Button 
                  variant="hero" 
                  className="flex-1 group"
                  onClick={handleRegister}
                  disabled={!formData.stream || (formData.educationType === 'university' && !formData.department) || loading}
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      Create Account
                      <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 3: Success */}
          {step === 3 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <div className="text-center">
                <div className="w-20 h-20 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-10 h-10 text-success" />
                </div>
                <h2 className="font-display text-2xl font-bold mb-2">Account Created!</h2>
                <p className="text-muted-foreground">
                  Welcome to MockPrep! You can now start practicing for your exams.
                </p>
              </div>

              <Button 
                variant="hero" 
                className="w-full"
                onClick={() => navigate("/dashboard")}
              >
                Go to Dashboard
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </motion.div>
          )}
        </div>
      </div>

      {/* Right Side - Decorative */}
      <div className="hidden lg:flex flex-1 relative bg-gradient-to-br from-primary via-primary/90 to-accent overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg%20width%3D%2260%22%20height%3D%2260%22%20viewBox%3D%220%200%2060%2060%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20fill%3D%22none%22%20fill-rule%3D%22evenodd%22%3E%3Cg%20fill%3D%22%23ffffff%22%20fill-opacity%3D%220.05%22%3E%3Cpath%20d%3D%22M36%2034v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6%2034v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6%204V0H4v4H0v2h4v4h2V6h4V4H6z%22%2F%3E%3C%2Fg%3E%3C%2Fg%3E%3C%2Fsvg%3E')] opacity-50" />
        
        <div className="relative flex flex-col justify-center items-center p-12 text-primary-foreground">
          <div className="max-w-md text-center">
            <h2 className="font-display text-4xl font-bold mb-6">
              Join 50,000+ Students
            </h2>
            <p className="text-lg text-primary-foreground/80 mb-8">
              Start your journey to exam success today. Access thousands of mock tests, track your progress, and improve your scores.
            </p>
            
            <div className="grid grid-cols-2 gap-4">
              {[
                { value: "2,500+", label: "Mock Exams" },
                { value: "95%", label: "Pass Rate" },
                { value: "10K+", label: "Questions" },
                { value: "24/7", label: "Access" },
              ].map((stat) => (
                <div key={stat.label} className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
                  <div className="font-display text-2xl font-bold">{stat.value}</div>
                  <div className="text-sm text-primary-foreground/70">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
