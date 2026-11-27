import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { 
  GraduationCap, Mail, ShieldCheck, KeyRound, Lock, 
  User, CheckCircle2, ArrowRight, ArrowLeft, RefreshCw, 
  Sparkles, Camera, AlertCircle, Eye, EyeOff, Upload, 
  X, Check, ChevronDown, LogIn
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import OtpInput from '../components/auth/OtpInput';
import { PageReveal } from '../components/common/MotionPrimitives';

export default function OnboardingPage({ isLoginDefault = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading, login, refreshUser } = useAuth();
  const fileInputRef = useRef(null);

  // Mode: Sign Up (onboarding) vs Sign In vs Forgot Password
  const [isLoginMode, setIsLoginMode] = useState(isLoginDefault);
  const [isForgotMode, setIsForgotMode] = useState(
    new URLSearchParams(location.search).get('forgot') === '1'
  );
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Forgot Password State (1 = Email, 2 = Verify OTP, 3 = New Password, 4 = Done)
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState(['', '', '', '', '', '']);
  const [forgotResetToken, setForgotResetToken] = useState('');
  const [forgotPassword, setForgotPassword] = useState('');
  const [forgotPasswordConfirm, setForgotPasswordConfirm] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotCooldown, setForgotCooldown] = useState(0);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotInfo, setForgotInfo] = useState('');

  // Automatically redirect if already logged in
  useEffect(() => {
    if (!authLoading && user) {
      navigate('/', { replace: true });
    }
  }, [user, authLoading, navigate]);

  // Keep mode in sync if prop changes
  useEffect(() => {
    setIsLoginMode(isLoginDefault);
  }, [isLoginDefault]);

  // Multi-step: 1 = Email, 2 = Verify OTP, 3 = Password, 4 = Student Profile Setup, 5 = Account Ready
  const [step, setStep] = useState(1);

  // Step 1 State
  const [email, setEmail] = useState('');
  const [extractedRollNo, setExtractedRollNo] = useState('');
  const [emailError, setEmailError] = useState('');
  const [stepInfo, setStepInfo] = useState('');
  const [loading, setLoading] = useState(false);

  // Step 2 State
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [verificationToken, setVerificationToken] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Step 3 State
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authToken, setAuthToken] = useState('');

  // Step 4: Academic Hierarchy State (School -> Degree -> Branch -> Specialization -> Batch)
  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  
  const [school, setSchool] = useState('SOICT');
  const [degree, setDegree] = useState('B.Tech');
  const [branch, setBranch] = useState('CSE');
  const [specialization, setSpecialization] = useState('Data Science (DS)');
  const [batch, setBatch] = useState('2023–2027');

  // Final summary state
  const [createdProfile, setCreatedProfile] = useState(null);

  // Academic Hierarchy Options
  const SCHOOL_OPTIONS = [
    { code: 'SOICT', name: 'SOICT (School of ICT)' },
    { code: 'SOM', name: 'SOM (School of Management)' },
    { code: 'SOE', name: 'SOE (School of Engineering)' },
    { code: 'SOBT', name: 'SOBT (School of Biotechnology)' },
    { code: 'SOBAS', name: 'SOBAS (School of Applied Sciences)' },
    { code: 'SOLJG', name: 'SOLJG (School of Law & Justice)' },
    { code: 'SOHSS', name: 'SOHSS (School of Humanities)' },
    { code: 'SOBVS', name: 'SOBVS (School of Buddhist Studies)' },
  ];

  const DEGREES_BY_SCHOOL = {
    SOICT: ['B.Tech', 'Integrated B.Tech - M.Tech', 'M.Tech', 'BCA', 'MCA', 'Ph.D'],
    SOM: ['MBA', 'Integrated BBA - MBA', 'B.Com (Hons)', 'Ph.D'],
    SOE: ['B.Tech', 'M.Tech', 'Ph.D'],
    SOBT: ['B.Tech', 'Integrated B.Tech - M.Tech', 'M.Tech', 'B.Sc', 'M.Sc', 'Ph.D'],
    SOBAS: ['B.Sc (Hons)', 'M.Sc', 'Ph.D'],
    SOLJG: ['BA LLB', 'BBA LLB', 'LLM', 'Ph.D'],
    SOHSS: ['BA (Hons)', 'MA', 'MSW', 'Ph.D'],
    SOBVS: ['BA', 'MA', 'Ph.D'],
  };

  const BRANCHES_BY_SCHOOL = {
    SOICT: [
      { code: 'CSE', label: 'CSE (Computer Science)' },
      { code: 'IT', label: 'IT (Information Technology)' },
      { code: 'AI & DS', label: 'AI & DS (AI & Data Science)' },
      { code: 'ECE', label: 'ECE (Electronics & Comm)' },
      { code: 'Software Engineering', label: 'Software Engineering' },
    ],
    SOE: [
      { code: 'ME', label: 'ME (Mechanical)' },
      { code: 'Civil', label: 'Civil Engineering' },
      { code: 'EE', label: 'EE (Electrical)' },
    ],
    SOM: [
      { code: 'Finance', label: 'Finance' },
      { code: 'Marketing', label: 'Marketing' },
      { code: 'HR', label: 'Human Resource' },
      { code: 'Business Analytics', label: 'Business Analytics' },
      { code: 'Operations', label: 'Operations & IT' },
    ],
    SOBT: [
      { code: 'Biotechnology', label: 'Biotechnology' },
      { code: 'Bioinformatics', label: 'Bioinformatics' },
    ],
    SOBAS: [
      { code: 'Applied Physics', label: 'Applied Physics' },
      { code: 'Applied Mathematics', label: 'Applied Mathematics' },
      { code: 'Applied Chemistry', label: 'Applied Chemistry' },
    ],
    SOLJG: [
      { code: 'Corporate Law', label: 'Corporate Law' },
      { code: 'Criminal Law', label: 'Criminal Law' },
    ],
    SOHSS: [
      { code: 'Psychology', label: 'Applied Psychology' },
      { code: 'Economics', label: 'Economics' },
      { code: 'English', label: 'English & Linguistics' },
    ],
    SOBVS: [
      { code: 'Buddhist Studies', label: 'Buddhist Studies' },
    ],
  };

  const SPECIALIZATIONS_BY_BRANCH = {
    CSE: [
      'Data Science (DS)',
      'Artificial Intelligence & Machine Learning (AI/ML)',
      'Cyber Security',
      'Cloud Computing & DevOps',
      'Internet of Things (IoT)',
      'Full Stack Web Development',
      'Core / None',
    ],
    IT: [
      'Data Science (DS)',
      'Cloud Computing',
      'Information Security',
      'Core / None',
    ],
    'AI & DS': [
      'Data Science (DS)',
      'Machine Learning & Deep Learning',
      'Big Data Analytics',
      'Computer Vision & NLP',
      'Core / None',
    ],
    ECE: [
      'VLSI Design',
      'Embedded Systems & IoT',
      '5G & Wireless Communication',
      'Core / None',
    ],
    ME: [
      'Robotics & Automation',
      'Automobile Engineering',
      'Thermal & Fluid Systems',
      'Core / None',
    ],
    Civil: [
      'Structural Engineering',
      'Environmental Engineering',
      'Geotechnical Engineering',
      'Core / None',
    ],
    EE: [
      'Power Systems',
      'Renewable Energy',
      'Control & Automation',
      'Core / None',
    ],
    Biotechnology: [
      'Genetic Engineering',
      'Computational Biology',
      'Bioprocess Technology',
      'Core / None',
    ],
    Finance: ['FinTech & Analytics', 'Investment Banking', 'Corporate Finance', 'Core / None'],
    Marketing: ['Digital Marketing', 'Brand Management', 'Consumer Insights', 'Core / None'],
  };

  const BATCH_OPTIONS = [
    '2024–2028',
    '2023–2027',
    '2022–2026',
    '2021–2025',
    '2025–2029',
    '2024–2026',
    '2023–2025',
  ];

  const handleSchoolChange = (newSchool) => {
    setSchool(newSchool);
    const degrees = DEGREES_BY_SCHOOL[newSchool] || ['B.Tech'];
    const newDegree = degrees[0];
    setDegree(newDegree);

    const branches = BRANCHES_BY_SCHOOL[newSchool] || [{ code: 'General', label: 'General' }];
    const newBranch = branches[0].code;
    setBranch(newBranch);

    const specs = SPECIALIZATIONS_BY_BRANCH[newBranch] || ['Core / None'];
    setSpecialization(specs[0]);
  };

  const handleBranchChange = (newBranch) => {
    setBranch(newBranch);
    const specs = SPECIALIZATIONS_BY_BRANCH[newBranch] || ['Core / None'];
    setSpecialization(specs[0] || 'Core / None');
  };

  // Extract roll number as user types email
  useEffect(() => {
    const trimmed = email.trim();
    if (trimmed.includes('@')) {
      const prefix = trimmed.split('@')[0].toUpperCase();
      setExtractedRollNo(prefix);
    } else if (trimmed) {
      setExtractedRollNo(trimmed.toUpperCase());
    } else {
      setExtractedRollNo('');
    }
  }, [email]);

  // Resend cooldown timers
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  useEffect(() => {
    if (forgotCooldown > 0) {
      const timer = setTimeout(() => setForgotCooldown(forgotCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [forgotCooldown]);

  // Handle Photo Upload
  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setEmailError('Please select a valid image file (JPG, PNG, WebP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setEmailError('Image file is too large. Please select a photo under 5MB.');
      return;
    }

    setEmailError('');
    const reader = new FileReader();
    reader.onload = (event) => {
      setAvatarUrl(event.target.result);
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setAvatarUrl('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const isValidUniversityEmail = (val) => {
    const clean = (val || '').trim().toLowerCase();
    const domain = clean.includes('@') ? clean.split('@').pop() : '';
    return (
      domain === 'gbu.ac.in' ||
      domain.endsWith('.gbu.ac.in') ||
      domain === 'mygbu.in' ||
      domain.endsWith('.mygbu.in')
    );
  };

  // ----------------------------------------------------
  // STEP 1: University Email Validation
  // ----------------------------------------------------
  const handleStep1EmailSubmit = async (e) => {
    e.preventDefault();
    setEmailError('');
    setStepInfo('');

    const cleanEmail = email.trim().toLowerCase();
    if (!isValidUniversityEmail(cleanEmail)) {
      setEmailError('Access is strictly restricted to official @gbu.ac.in university emails.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/step1-email/', { email: cleanEmail });
      setExtractedRollNo(res.data.roll_number);
      setOtp(['', '', '', '', '', '']);
      setResendCooldown(res.data.cooldown_seconds || 60);
      setStepInfo(res.data.message || `Verification code sent to ${cleanEmail}.`);
      setStep(2);
    } catch (err) {
      if (err.response?.data?.retry_after) {
        setResendCooldown(err.response.data.retry_after);
      }
      setEmailError(
        err.response?.data?.email?.[0] ||
        err.response?.data?.detail ||
        err.response?.data?.error ||
        'Unable to send verification code. Please check your university email.'
      );
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------
  // STEP 2: Email Verification (OTP)
  // ----------------------------------------------------
  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setLoading(true);
    setEmailError('');
    setStepInfo('');
    try {
      const res = await api.post('/auth/step2-resend-otp/', { email: email.trim().toLowerCase() });
      setOtp(['', '', '', '', '', '']);
      setResendCooldown(res.data.cooldown_seconds || 60);
      setStepInfo(res.data.message || 'A new verification code has been sent to your email.');
    } catch (err) {
      if (err.response?.data?.retry_after) {
        setResendCooldown(err.response.data.retry_after);
      }
      setEmailError(
        err.response?.data?.email?.[0] ||
        err.response?.data?.detail ||
        err.response?.data?.error ||
        'Could not resend OTP. Please try again shortly.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleStep2VerifySubmit = async (e) => {
    e.preventDefault();
    setEmailError('');
    setStepInfo('');
    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      setEmailError('Please enter all 6 digits of your verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/step2-verify-otp/', {
        email: email.trim().toLowerCase(),
        otp_code: otpCode,
      });
      setVerificationToken(res.data.verification_token);
      setStep(3);
    } catch (err) {
      setEmailError(
        err.response?.data?.otp_code?.[0] ||
        err.response?.data?.non_field_errors?.[0] ||
        err.response?.data?.detail ||
        err.response?.data?.error ||
        'Invalid or expired verification code.'
      );
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------
  // FORGOT PASSWORD & RESET FLOW
  // ----------------------------------------------------
  const handleForgotEmailSubmit = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotInfo('');
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!isValidUniversityEmail(cleanEmail)) {
      setForgotError('Please enter an official @gbu.ac.in university email.');
      return;
    }

    setForgotLoading(true);
    try {
      const res = await api.post('/auth/forgot-password/', { email: cleanEmail });
      setForgotOtp(['', '', '', '', '', '']);
      setForgotCooldown(res.data.cooldown_seconds || 60);
      setForgotInfo(res.data.message || 'If an account exists, a 6-digit code has been sent.');
      setForgotStep(2);
    } catch (err) {
      if (err.response?.data?.retry_after) {
        setForgotCooldown(err.response.data.retry_after);
      }
      setForgotError(
        err.response?.data?.email?.[0] ||
        err.response?.data?.detail ||
        err.response?.data?.error ||
        'Unable to process password reset request.'
      );
    } finally {
      setForgotLoading(false);
    }
  };

  const handleForgotResendOtp = async () => {
    if (forgotCooldown > 0) return;
    setForgotLoading(true);
    setForgotError('');
    setForgotInfo('');
    try {
      const res = await api.post('/auth/forgot-password/resend-otp/', { email: forgotEmail.trim().toLowerCase() });
      setForgotOtp(['', '', '', '', '', '']);
      setForgotCooldown(res.data.cooldown_seconds || 60);
      setForgotInfo(res.data.message || 'A new verification code has been sent if the account exists.');
    } catch (err) {
      if (err.response?.data?.retry_after) {
        setForgotCooldown(err.response.data.retry_after);
      }
      setForgotError(
        err.response?.data?.detail ||
        err.response?.data?.error ||
        'Could not resend verification code.'
      );
    } finally {
      setForgotLoading(false);
    }
  };

  const handleForgotVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotInfo('');
    const otpCode = forgotOtp.join('');
    if (otpCode.length !== 6) {
      setForgotError('Please enter all 6 digits of your verification code.');
      return;
    }

    setForgotLoading(true);
    try {
      const res = await api.post('/auth/forgot-password/verify-otp/', {
        email: forgotEmail.trim().toLowerCase(),
        otp_code: otpCode,
      });
      setForgotResetToken(res.data.reset_token);
      setForgotStep(3);
    } catch (err) {
      setForgotError(
        err.response?.data?.otp_code?.[0] ||
        err.response?.data?.non_field_errors?.[0] ||
        err.response?.data?.detail ||
        err.response?.data?.error ||
        'Invalid or expired verification code.'
      );
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setForgotError('');

    if (forgotPassword.length < 6) {
      setForgotError('Password must be at least 6 characters long.');
      return;
    }
    if (forgotPassword !== forgotPasswordConfirm) {
      setForgotError('Passwords do not match.');
      return;
    }

    setForgotLoading(true);
    try {
      await api.post('/auth/reset-password/', {
        email: forgotEmail.trim().toLowerCase(),
        reset_token: forgotResetToken,
        new_password: forgotPassword,
        new_password_confirm: forgotPasswordConfirm,
      });
      setForgotStep(4);
    } catch (err) {
      setForgotError(
        err.response?.data?.new_password?.[0] ||
        err.response?.data?.new_password_confirm?.[0] ||
        err.response?.data?.reset_token?.[0] ||
        err.response?.data?.detail ||
        err.response?.data?.error ||
        'Could not reset password. Please request a new code.'
      );
    } finally {
      setForgotLoading(false);
    }
  };

  // ----------------------------------------------------
  // STEP 3: Password Creation
  // ----------------------------------------------------
  const handleStep3PasswordSubmit = async (e) => {
    e.preventDefault();
    setEmailError('');

    if (password.length < 6) {
      setEmailError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== passwordConfirm) {
      setEmailError('Passwords do not match. Please re-enter.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/step3-create-password/', {
        email: email.trim().toLowerCase(),
        verification_token: verificationToken,
        password,
        password_confirm: passwordConfirm,
      });

      const freshToken = res.data.token;
      setAuthToken(freshToken);
      localStorage.setItem('gbu_token', freshToken);
      localStorage.setItem('gbu_social_token', freshToken);
      localStorage.setItem('gbu_social_user', JSON.stringify(res.data.user));

      setStep(4);
    } catch (err) {
      setEmailError(
        err.response?.data?.password?.[0] ||
        err.response?.data?.password_confirm?.[0] ||
        err.response?.data?.verification_token?.[0] ||
        err.response?.data?.email?.[0] ||
        err.response?.data?.detail ||
        err.response?.data?.error ||
        'Account creation failed. Please check your inputs.'
      );
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------
  // STEP 4: Student Profile Setup
  // ----------------------------------------------------
  const handleStep4ProfileSubmit = async (e) => {
    e.preventDefault();
    setEmailError('');

    if (!fullName.trim()) {
      setEmailError('Please enter your full name.');
      return;
    }
    if (!school) {
      setEmailError('Please select your School.');
      return;
    }
    if (!degree) {
      setEmailError('Please select your Degree.');
      return;
    }
    if (!branch) {
      setEmailError('Please select your Branch (e.g. CSE).');
      return;
    }
    if (!specialization) {
      setEmailError('Please select your Specialization.');
      return;
    }
    if (!batch) {
      setEmailError('Please select your Batch.');
      return;
    }

    setLoading(true);
    try {
      const defaultAvatar = `https://api.dicebear.com/7.x/notionists/svg?seed=${extractedRollNo || 'Aman'}`;
      const token = authToken || localStorage.getItem('gbu_token') || localStorage.getItem('gbu_social_token');
      const res = await api.post(
        '/auth/step4-profile-setup/',
        {
          full_name: fullName.trim(),
          bio: bio.trim(),
          avatar: avatarUrl || defaultAvatar,
          school,
          department: school,
          course: degree,
          branch,
          specialization,
          batch,
          roll_number: extractedRollNo,
          email: email.trim().toLowerCase(),
        },
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );

      if (res.data.token) {
        setAuthToken(res.data.token);
        localStorage.setItem('gbu_token', res.data.token);
        localStorage.setItem('gbu_social_token', res.data.token);
      }
      if (res.data.user) {
        localStorage.setItem('gbu_social_user', JSON.stringify(res.data.user));
      }
      setCreatedProfile(res.data.profile);
      await refreshUser();
      setStep(5);
    } catch (err) {
      setEmailError(err.response?.data?.error || 'Could not save student profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e) => {
    if (e) e.preventDefault();
    setLoginError('');
    if (!loginIdentifier.trim() || !loginPassword) {
      setLoginError('Please enter both your university email / roll number and password.');
      return;
    }

    setLoginLoading(true);
    const res = await login(loginIdentifier.trim(), loginPassword);
    setLoginLoading(false);
    if (res.success) {
      navigate('/', { replace: true });
    } else {
      setLoginError(res.error || 'Invalid credentials.');
    }
  };

  const handleQuickLogin = async (identifier, pass = 'admin123') => {
    setLoginIdentifier(identifier);
    setLoginPassword(pass);
    setLoginError('');
    setLoginLoading(true);
    const res = await login(identifier, pass);
    setLoginLoading(false);
    if (res.success) {
      navigate('/', { replace: true });
    } else {
      setLoginError(res.error || 'Invalid credentials.');
    }
  };

  const stepsList = [
    { num: 1, label: 'Email' },
    { num: 2, label: 'Verify' },
    { num: 3, label: 'Password' },
    { num: 4, label: 'Profile' },
    { num: 5, label: 'Ready' },
  ];

  return (
    <div className="min-h-screen bg-[#fafafa] text-slate-900 flex flex-col justify-between selection:bg-slate-900 selection:text-white">
      
      {/* Minimalist Header */}
      <header className="px-6 py-5 border-b border-slate-100 bg-white">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center text-white">
              <GraduationCap className="w-4 h-4 text-emerald-400" />
            </div>
            <span className="font-bold text-base tracking-tight text-slate-900">
              GBUverse
            </span>
          </Link>

          <div className="text-xs text-slate-500">
            {isForgotMode || isLoginMode ? "Don't have an account? " : "Already registered? "}
            <button
              type="button"
              onClick={() => {
                if (isForgotMode) {
                  setIsForgotMode(false);
                  setIsLoginMode(false);
                } else {
                  setIsLoginMode(!isLoginMode);
                }
                setEmailError('');
                setLoginError('');
                setForgotError('');
              }}
              className="text-slate-900 font-semibold hover:underline cursor-pointer ml-1"
            >
              {isForgotMode || isLoginMode ? 'Sign Up' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Minimalist Container */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16">
        <PageReveal className="w-full max-w-lg bg-white rounded-2xl border border-slate-200/80 p-7 sm:p-9 shadow-xs">
          {isForgotMode ? (
            /* ==================================================== */
            /* FORGOT PASSWORD & RESET FLOW                         */
            /* ==================================================== */
            <div className="space-y-6 animate-fade-in">
              <div>
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center mb-3 shadow-xs">
                  <KeyRound className="w-5 h-5 text-[#ee6963]" />
                </div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  {forgotStep === 1 && 'Reset Password'}
                  {forgotStep === 2 && 'Enter Verification Code'}
                  {forgotStep === 3 && 'Set New Password'}
                  {forgotStep === 4 && 'Password Updated'}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  {forgotStep === 1 && 'Enter your verified @gbu.ac.in email to receive a 6-digit reset OTP.'}
                  {forgotStep === 2 && `Enter the 6-digit code sent to ${forgotEmail}. Code expires in 5 minutes.`}
                  {forgotStep === 3 && 'Create a strong new password for your GBUverse account.'}
                  {forgotStep === 4 && 'Your password has been updated. All previous sessions have been signed out.'}
                </p>
              </div>

              {forgotError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-100 text-xs text-rose-700 flex items-start gap-2.5 animate-fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <div className="leading-relaxed font-medium">{forgotError}</div>
                </div>
              )}

              {forgotInfo && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-100 text-xs text-emerald-700 flex items-start gap-2.5 animate-fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="leading-relaxed font-medium">{forgotInfo}</div>
                </div>
              )}

              {forgotStep === 1 && (
                <form onSubmit={handleForgotEmailSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      University Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="235UCD010@gbu.ac.in"
                        className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/5 transition-all text-slate-900"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={forgotLoading || !forgotEmail.trim()}
                    className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <span>{forgotLoading ? 'Sending Code...' : 'Send Reset Code'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}

              {forgotStep === 2 && (
                <form onSubmit={handleForgotVerifyOtpSubmit} className="space-y-5">
                  <OtpInput
                    value={forgotOtp}
                    onChange={setForgotOtp}
                    disabled={forgotLoading}
                    idPrefix="forgot-otp-input"
                  />

                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep(1);
                        setForgotError('');
                        setForgotInfo('');
                      }}
                      className="text-slate-500 hover:text-slate-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Change email
                    </button>

                    <button
                      type="button"
                      disabled={forgotCooldown > 0 || forgotLoading}
                      onClick={handleForgotResendOtp}
                      className="text-slate-900 font-semibold hover:underline disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {forgotCooldown > 0 ? `Resend in ${forgotCooldown}s` : 'Resend code'}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={forgotLoading || forgotOtp.join('').length !== 6}
                    className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <span>{forgotLoading ? 'Verifying...' : 'Verify Reset Code'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}

              {forgotStep === 3 && (
                <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showForgotPassword ? 'text' : 'password'}
                        required
                        value={forgotPassword}
                        onChange={(e) => setForgotPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 transition-all text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => setShowForgotPassword(!showForgotPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showForgotPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showForgotPassword ? 'text' : 'password'}
                        required
                        value={forgotPasswordConfirm}
                        onChange={(e) => setForgotPasswordConfirm(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 transition-all text-slate-900"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={forgotLoading || forgotPassword.length < 6 || forgotPassword !== forgotPasswordConfirm}
                    className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <span>{forgotLoading ? 'Updating Password...' : 'Reset Password'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}

              {forgotStep === 4 && (
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotMode(false);
                    setIsLoginMode(true);
                    setLoginIdentifier(forgotEmail);
                    setForgotStep(1);
                    setForgotPassword('');
                    setForgotPasswordConfirm('');
                    setForgotResetToken('');
                    setForgotError('');
                    setForgotInfo('');
                  }}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Back to Sign In</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}

              {forgotStep !== 4 && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotMode(false);
                      setIsLoginMode(true);
                      setForgotError('');
                      setForgotInfo('');
                    }}
                    className="text-xs text-slate-500 hover:text-slate-900 font-medium cursor-pointer"
                  >
                    Remembered your password? <span className="font-bold underline text-slate-800">Sign In</span>
                  </button>
                </div>
              )}
            </div>
          ) : isLoginMode ? (
            /* ==================================================== */
            /* SIGN IN FORM                                         */
            /* ==================================================== */
            <div className="space-y-6 animate-fade-in">
              <div>
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center mb-3 shadow-xs">
                  <LogIn className="w-5 h-5 text-emerald-400" />
                </div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  Sign In to GBUverse
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your official university email or roll number to access your campus account.
                </p>
              </div>

              {loginError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-100 text-xs text-rose-700 flex items-start gap-2.5 animate-fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <div className="leading-relaxed font-medium">{loginError}</div>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    University Email / Roll Number
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="e.g. 235ucd010@gbu.ac.in or 235UCD010"
                      className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/5 transition-all text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotMode(true);
                        setForgotStep(1);
                        setForgotError('');
                        setForgotInfo('');
                        if (loginIdentifier.includes('@')) setForgotEmail(loginIdentifier);
                      }}
                      className="text-[11px] font-semibold text-[#ee6963] hover:text-[#db4d46] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/5 transition-all text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                    >
                      {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loginLoading || !loginIdentifier.trim() || !loginPassword}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <span>{loginLoading ? 'Signing In...' : 'Sign In to Campus'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>

              {/* Quick 1-Click Demo Profiles */}
              <div className="pt-3 border-t border-slate-100">
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Quick Demo Access
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('235ucd010@gbu.ac.in', 'kazi2004')}
                    className="p-2.5 rounded-xl border border-slate-200 hover:border-slate-400 hover:bg-slate-50 text-left transition-all cursor-pointer flex items-center gap-2"
                  >
                    <img
                      src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"
                      alt="Aman Rai"
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 truncate">Aman Rai</div>
                      <div className="text-[10px] text-slate-400 font-mono truncate">235UCD010</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickLogin('jane.cooper@student.gbu.ac.in', 'password123')}
                    className="p-2.5 rounded-xl border border-slate-200 hover:border-slate-400 hover:bg-slate-50 text-left transition-all cursor-pointer flex items-center gap-2"
                  >
                    <img
                      src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80"
                      alt="Jane Cooper"
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 truncate">Jane Cooper</div>
                      <div className="text-[10px] text-slate-400 font-mono truncate">235UCD001</div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsLoginMode(false);
                    setLoginError('');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 font-medium cursor-pointer"
                >
                  Need to create an account? <span className="font-bold underline text-slate-800">Sign Up here</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Sleek Minimalist Segmented Progress Bar */}
          <div className="mb-8">
            <div className="flex items-center justify-between text-xs mb-2.5">
              <span className="font-semibold text-slate-900">
                {step === 1 && 'Step 1 of 4 • University Email'}
                {step === 2 && 'Step 2 of 4 • Verification Code'}
                {step === 3 && 'Step 3 of 4 • Set Password'}
                {step === 4 && 'Step 4 of 4 • Profile Setup'}
                {step === 5 && 'Account Verified'}
              </span>
              <span className="text-[11px] font-mono text-slate-400 font-medium">
                {step === 5 ? '100%' : `${Math.round(((step - 1) / 4) * 100)}%`}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((s) => (
                <div
                  key={s}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    step > s 
                      ? 'bg-emerald-600' 
                      : step === s 
                      ? 'bg-slate-900' 
                      : 'bg-slate-100'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Error Message Alert */}
          {emailError && (
            <div className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-100 text-xs text-rose-700 flex items-start gap-2.5 animate-fade-in">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <div className="leading-relaxed font-medium">{emailError}</div>
            </div>
          )}

          {/* ==================================================== */}
          {/* STEP 1: UNIVERSITY EMAIL                             */}
          {/* ==================================================== */}
          {step === 1 && (
            <div className="space-y-6 animate-fade-in">
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  University Email
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your official Gautam Buddha University email address to begin.
                </p>
              </div>

              <form onSubmit={handleStep1EmailSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="235UCD010@gbu.ac.in"
                      className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/5 transition-all text-slate-900"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Must use your official <span className="font-mono text-slate-600 font-semibold">@gbu.ac.in</span> domain.
                  </p>
                </div>

                {/* Quick autofill sample */}
                <button
                  type="button"
                  onClick={() => setEmail('235UCD010@gbu.ac.in')}
                  className="text-xs text-slate-500 hover:text-slate-900 font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Use sample student (235UCD010@gbu.ac.in)</span>
                </button>

                <button
                  type="submit"
                  disabled={loading || !email.trim()}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <span>{loading ? 'Verifying...' : 'Continue'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}

          {/* ==================================================== */}
          {/* STEP 2: EMAIL VERIFICATION (OTP)                     */}
          {/* ==================================================== */}
          {step === 2 && (
            <div className="space-y-6 animate-fade-in">
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  Verify Email
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Enter the 6-digit verification code sent to <strong className="text-slate-800">{email}</strong>. Expires in 5 minutes.
                </p>
              </div>

              {stepInfo && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-100 text-xs text-emerald-700 flex items-start gap-2.5 animate-fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="leading-relaxed font-medium">{stepInfo}</div>
                </div>
              )}

              <form onSubmit={handleStep2VerifySubmit} className="space-y-5">
                <OtpInput
                  value={otp}
                  onChange={setOtp}
                  disabled={loading}
                  idPrefix="otp-input"
                />

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      setEmailError('');
                      setStepInfo('');
                    }}
                    className="text-slate-500 hover:text-slate-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>

                  <button
                    type="button"
                    disabled={resendCooldown > 0 || loading}
                    onClick={handleResendOtp}
                    className="text-slate-900 font-semibold hover:underline disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading || otp.join('').length !== 6}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <span>{loading ? 'Verifying...' : 'Verify Code'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}

          {/* ==================================================== */}
          {/* STEP 3: PASSWORD CREATION                            */}
          {/* ==================================================== */}
          {step === 3 && (
            <div className="space-y-6 animate-fade-in">
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  Create Password
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Set a password for your roll number <strong className="font-mono text-slate-800">{extractedRollNo}</strong>
                </p>
              </div>

              <form onSubmit={handleStep3PasswordSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 transition-all text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 transition-all text-slate-900"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || password.length < 6 || password !== passwordConfirm}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer mt-2"
                >
                  <span>{loading ? 'Saving...' : 'Set Password & Continue'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}

          {/* ==================================================== */}
          {/* STEP 4: STUDENT PROFILE SETUP (BRANCH & PHOTO UPLOAD)*/}
          {/* ==================================================== */}
          {step === 4 && (
            <div className="space-y-6 animate-fade-in">
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  Student Profile
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Upload your photo and select your branch and academic details.
                </p>
              </div>

              <form onSubmit={handleStep4ProfileSubmit} className="space-y-4">
                
                {/* PHOTO UPLOAD FEATURE */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Profile Photo
                  </label>
                  <div className="flex items-center gap-4 p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
                    <div className="relative group shrink-0">
                      <img
                        src={avatarUrl || `https://api.dicebear.com/7.x/notionists/svg?seed=${extractedRollNo || 'Aman'}`}
                        alt="Profile preview"
                        className="w-16 h-16 rounded-full object-cover border-2 border-white shadow-xs bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute inset-0 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        title="Upload Photo"
                      >
                        <Camera className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex-1 text-xs">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 bg-white text-slate-800 font-semibold rounded-lg border border-slate-200 hover:bg-slate-100 transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                        >
                          <Upload className="w-3.5 h-3.5 text-slate-600" />
                          <span>{avatarUrl ? 'Change Photo' : 'Upload Photo'}</span>
                        </button>
                        {avatarUrl && (
                          <button
                            type="button"
                            onClick={handleRemovePhoto}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Remove Photo"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">
                        PNG, JPG, WebP up to 5MB. Or use default avatar.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Roll Number (Read-only) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Roll Number
                    </label>
                    <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                      <Check className="w-3 h-3 stroke-[3]" /> Verified
                    </span>
                  </div>
                  <input
                    type="text"
                    disabled
                    readOnly
                    value={extractedRollNo}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-100 border border-slate-200 text-slate-600 font-mono font-semibold cursor-not-allowed select-none"
                  />
                </div>

                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aman Rai"
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 transition-all text-slate-900 font-medium"
                  />
                </div>

                {/* 1. School */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    School <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={school}
                    onChange={(e) => handleSchoolChange(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 transition-all text-slate-900 font-semibold cursor-pointer"
                  >
                    {SCHOOL_OPTIONS.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Degree */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Degree <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={degree}
                    onChange={(e) => setDegree(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 transition-all text-slate-900 font-medium cursor-pointer"
                  >
                    {(DEGREES_BY_SCHOOL[school] || ['B.Tech']).map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Branch */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Branch <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={branch}
                    onChange={(e) => handleBranchChange(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 transition-all text-slate-900 font-semibold cursor-pointer"
                  >
                    {(BRANCHES_BY_SCHOOL[school] || [{ code: 'CSE', label: 'CSE' }]).map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 4. Specialization */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Specialization <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 transition-all text-slate-900 font-medium cursor-pointer"
                  >
                    {(SPECIALIZATIONS_BY_BRANCH[branch] || ['Core / None']).map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 5. Batch */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Batch <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={batch}
                    onChange={(e) => setBatch(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 transition-all font-mono text-slate-900 font-medium cursor-pointer"
                  >
                    {BATCH_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Bio / Interests */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bio (Optional)
                  </label>
                  <textarea
                    rows="2"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Short bio or technical interests..."
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-slate-900 transition-all resize-none text-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !fullName.trim()}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer mt-3"
                >
                  <span>{loading ? 'Finalizing Profile...' : 'Complete Setup'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}

          {/* ==================================================== */}
          {/* STEP 5: CELEBRATION & READY                          */}
          {/* ==================================================== */}
          {step === 5 && (
            <div className="text-center space-y-5 py-4 animate-fade-in">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  Welcome to GBUverse!
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Your campus profile has been verified and created.
                </p>
              </div>

              {/* Minimal ID Summary Card */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-left flex items-center gap-3.5">
                <img
                  src={createdProfile?.avatar || avatarUrl || `https://api.dicebear.com/7.x/notionists/svg?seed=${extractedRollNo}`}
                  alt="Profile"
                  className="w-12 h-12 rounded-full object-cover border border-slate-200 bg-white"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-slate-900 truncate">
                      {createdProfile?.display_name || fullName}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      {createdProfile?.branch || branch}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    Roll No: {extractedRollNo || createdProfile?.roll_number} • {createdProfile?.school || school}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {createdProfile?.course || degree} • {createdProfile?.branch || branch} ({createdProfile?.specialization || specialization}) • {createdProfile?.batch || batch}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Enter Campus Feed</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
            </>
          )}

        </PageReveal>
      </main>

      {/* Minimal Footer */}
      <footer className="py-4 text-center text-[11px] text-slate-400 border-t border-slate-100 bg-white">
        Gautam Buddha University Official Digital Campus • Greater Noida
      </footer>

    </div>
  );
}
