import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, Lock, Mail, Phone, Calendar, X, Sparkles, UserPlus, ShieldAlert, CheckCircle2, ChevronRight, Activity, ExternalLink } from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';

interface AuthModalProps {
  isOpen: boolean;
  mode: 'login' | 'signup' | 'edit-profile';
  onClose: () => void;
  currentUserProfile?: {
    name: string;
    age: number;
    dob: string;
    phone: string;
  } | null;
  onProfileUpdated?: (profile: any) => void;
}

export default function AuthModal({
  isOpen,
  mode: initialMode,
  onClose,
  currentUserProfile,
  onProfileUpdated
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'edit-profile'>(initialMode);
  
  // Form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(currentUserProfile?.name || '');
  const [age, setAge] = useState<number | string>(currentUserProfile?.age || '');
  const [dob, setDob] = useState(currentUserProfile?.dob || '');
  const [phone, setPhone] = useState(currentUserProfile?.phone || '');
  
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Synchronize profile details when opening for editing
  React.useEffect(() => {
    if (currentUserProfile) {
      setName(currentUserProfile.name);
      setAge(currentUserProfile.age);
      setDob(currentUserProfile.dob);
      setPhone(currentUserProfile.phone);
    }
  }, [currentUserProfile]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setErrorCode(null);
    setSuccess(false);

    try {
      if (mode === 'login') {
        if (!email || !password) throw new Error('Please fill in all security credentials.');
        await signInWithEmailAndPassword(auth, email, password);
        setSuccess(true);
        setTimeout(() => {
          setLoading(false);
          onClose();
        }, 1000);
      } else if (mode === 'signup') {
        if (!email || !password || !name || !age || !dob || !phone) {
          throw new Error('All registration fields are strictly required.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters long.');
        }
        if (isNaN(Number(age)) || Number(age) <= 0) {
          throw new Error('Please input a valid age.');
        }

        // 1. Create Auth User
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        // 2. Save Custom Profile to Firestore
        const profileData = {
          name,
          age: Number(age),
          dob,
          phone,
          createdAt: new Date().toISOString()
        };
        await setDoc(doc(db, 'users', user.uid), profileData);

        if (onProfileUpdated) {
          onProfileUpdated(profileData);
        }

        setSuccess(true);
        setTimeout(() => {
          setLoading(false);
          onClose();
        }, 1200);
      } else if (mode === 'edit-profile') {
        if (!name || !age || !dob || !phone) {
          throw new Error('Profile fields cannot be left empty.');
        }
        if (isNaN(Number(age)) || Number(age) <= 0) {
          throw new Error('Please input a valid age.');
        }

        const user = auth.currentUser;
        if (!user) throw new Error('No authenticated session found.');

        const profileData = {
          name,
          age: Number(age),
          dob,
          phone,
          updatedAt: new Date().toISOString()
        };

        await setDoc(doc(db, 'users', user.uid), profileData, { merge: true });

        if (onProfileUpdated) {
          onProfileUpdated(profileData);
        }

        setSuccess(true);
        setTimeout(() => {
          setLoading(false);
          onClose();
        }, 1000);
      }
    } catch (err: any) {
      console.error(err);
      let errMsg = err.message || 'An unexpected authentication error occurred.';
      if (err.code === 'auth/weak-password') {
        errMsg = 'Password must be at least 6 characters long.';
      } else if (err.code === 'auth/email-already-in-use') {
        errMsg = 'This email is already linked to an existing profile.';
      } else if (err.code === 'auth/invalid-email') {
        errMsg = 'The format of the email is invalid.';
      } else if (err.code === 'auth/invalid-credential') {
        errMsg = 'Incorrect email or password combination.';
      }
      setErrorCode(err.code || null);
      setError(errMsg);
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    setErrorCode(null);
    setSuccess(false);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // Check if Firestore document already exists
      const userDocRef = doc(db, 'users', user.uid);
      const docSnap = await getDoc(userDocRef);
      
      let profileData;
      if (!docSnap.exists()) {
        // If profile doesn't exist, register with defaults based on Google auth details
        profileData = {
          name: user.displayName || 'Google Operator',
          age: 28, // Default age
          dob: '1998-01-01', // Default DOB
          phone: user.phoneNumber || '+1 555-019-9999', // Default phone
          createdAt: new Date().toISOString()
        };
        await setDoc(userDocRef, profileData);
      } else {
        profileData = docSnap.data();
      }

      if (onProfileUpdated) {
        onProfileUpdated(profileData);
      }

      setSuccess(true);
      setTimeout(() => {
        setLoading(false);
        onClose();
      }, 1000);
    } catch (err: any) {
      console.error(err);
      let errMsg = err.message || 'Google Auth sequence failed.';
      if (err.code === 'auth/popup-closed-by-user') {
        errMsg = 'Google authentication popup was dismissed before completion.';
      } else if (err.code === 'auth/cancelled-popup-request') {
        errMsg = 'Google authentication request was cancelled.';
      } else if (err.code === 'auth/popup-blocked') {
        errMsg = 'The registration popup was blocked by your browser or the preview environment. Please enable popups for this site, or open this application in a separate browser tab using the external link icon in the top-right corner of AI Studio to sign in.';
      }
      setErrorCode(err.code || null);
      setError(errMsg);
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/85 backdrop-blur-md" />

      {/* Modal Card wrapper */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-lg bg-[#0e0f12] border border-white/10 rounded-xl overflow-hidden shadow-2xl flex flex-col"
      >
        {/* Banner/Header graphic container */}
        <div className="p-6 border-b border-white/5 bg-gradient-to-r from-orange-600/10 to-transparent flex justify-between items-center bg-black/40">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-500/10 rounded-lg border border-orange-500/20">
              <Activity className="w-5 h-5 text-orange-500 animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-wide text-white uppercase font-mono">
                {mode === 'login' && 'Terminal Ingress Authorization'}
                {mode === 'signup' && 'Register Quantitative Operator ID'}
                {mode === 'edit-profile' && 'Configure Operator Profile'}
              </h2>
              <p className="text-[10px] text-white/40 font-mono">
                {mode === 'login' && 'Authentication credential verification'}
                {mode === 'signup' && 'Establish persistent user metrics'}
                {mode === 'edit-profile' && 'Modify secured operational records'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="text-white/40 hover:text-white p-1.5 rounded-lg border border-white/5 bg-white/5 cursor-pointer hover:bg-white/10 transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dynamic form content */}
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4 overflow-y-auto max-h-[75vh]">
          {error && (
            <div className="flex flex-col gap-3">
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-3">
                <ShieldAlert className="w-4.5 h-4.5 text-red-400 shrink-0 mt-0.5" />
                <p className="text-xs text-red-300 leading-normal font-mono">{error}</p>
              </div>
              
              {errorCode === 'auth/popup-blocked' && (
                <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg p-4 flex flex-col gap-3">
                  <div className="text-xs font-semibold text-orange-400 uppercase font-mono tracking-wider">
                    Encountered Nested Sandboxing Security
                  </div>
                  <p className="text-[10px] text-white/60 leading-relaxed font-mono">
                    By default, browsers protect you by blocking popup actions requested from inside a preview iframe. To register or sign in with Google:
                  </p>
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-500 text-white text-xs font-mono font-bold uppercase tracking-wider py-2.5 px-4 rounded-lg border border-orange-400/30 transition-all cursor-pointer shadow-lg w-full text-center"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open in New Operating Tab</span>
                  </a>
                </div>
              )}
            </div>
          )}

          {success && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs text-emerald-300 leading-normal font-mono">
                {mode === 'login' && 'Access Authorized. Logging operator...'}
                {mode === 'signup' && 'Registration Successful. ID cataloged...'}
                {mode === 'edit-profile' && 'Profile information successfully updated.'}
              </p>
            </div>
          )}

          {/* Render inputs depending on state */}
          <div className="space-y-3.5">
            {mode !== 'edit-profile' && (
              <>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-white/55 mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 w-4 h-4 text-white/30" />
                    <input
                      type="email"
                      value={email}
                      required
                      placeholder="e.g. operator@energy.gov"
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-white/[0.03] border border-white/10 focus:border-orange-500 rounded-lg py-2 pl-9 pr-4 text-sm text-white placeholder-white/20 outline-none transition font-sans"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-white/55 mb-1.5">Security Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 w-4 h-4 text-white/30" />
                    <input
                      type="password"
                      value={password}
                      required
                      placeholder="••••••••"
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-white/[0.03] border border-white/10 focus:border-orange-500 rounded-lg py-2 pl-9 pr-4 text-sm text-white placeholder-white/20 outline-none transition font-sans"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Profiles inputs: full Name, age, dob, phone number */}
            {(mode === 'signup' || mode === 'edit-profile') && (
              <div className="border-t border-white/5 pt-4 space-y-3.5">
                <div className="text-[10px] uppercase font-mono tracking-wider text-orange-400 font-bold mb-2">Operator Demographics</div>
                
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-white/55 mb-1.5">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-2.5 w-4 h-4 text-white/30" />
                    <input
                      type="text"
                      value={name}
                      required
                      placeholder="e.g. Rachel Sterling"
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-white/[0.03] border border-white/10 focus:border-orange-500 rounded-lg py-2 pl-9 pr-4 text-sm text-white placeholder-white/20 outline-none transition font-sans"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-white/55 mb-1.5">Age</label>
                    <input
                      type="number"
                      value={age}
                      required
                      placeholder="e.g. 34"
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full bg-white/[0.03] border border-white/10 focus:border-orange-500 rounded-lg py-2 px-3 text-sm text-white placeholder-white/20 outline-none transition font-sans"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-white/55 mb-1.5">Date of Birth</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-2.5 w-4 h-4 text-white/30 pointer-events-none" />
                      <input
                        type="date"
                        value={dob}
                        required
                        onChange={(e) => setDob(e.target.value)}
                        className="w-full bg-white/[0.03] border border-white/10 focus:border-orange-500 rounded-lg py-2 pl-9 pr-3 text-sm text-white placeholder-white/20 outline-none transition font-sans [color-scheme:dark]"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-white/55 mb-1.5">Phone Number</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 w-4 h-4 text-white/30" />
                    <input
                      type="text"
                      value={phone}
                      required
                      placeholder="e.g. +1 555-019-2834"
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-white/[0.03] border border-white/10 focus:border-orange-500 rounded-lg py-2 pl-9 pr-4 text-sm text-white placeholder-white/20 outline-none transition font-sans"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-orange-600 hover:bg-orange-500 text-white font-semibold py-2.5 px-4 rounded-lg text-sm tracking-wide mt-4 cursor-pointer flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <span>
                  {mode === 'login' && 'VERIFY IDENTITY'}
                  {mode === 'signup' && 'CATALOG RECORD'}
                  {mode === 'edit-profile' && 'SAVE CONFIGURATION'}
                </span>
                <ChevronRight className="w-4 h-4 font-bold" />
              </>
            )}
          </button>

          {/* Google Sign-In Option for login & signup modes */}
          {mode !== 'edit-profile' && (
            <>
              <div className="flex items-center my-1.5">
                <div className="flex-grow border-t border-white/[0.06]"></div>
                <span className="px-3 text-[9px] font-mono uppercase text-white/30 tracking-widest shrink-0">or security relay</span>
                <div className="flex-grow border-t border-white/[0.06]"></div>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 text-white font-medium py-2 px-4 rounded-lg text-xs tracking-wider transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer h-10 uppercase font-mono"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
                </svg>
                <span>Continue with Google</span>
              </button>
            </>
          )}

          {/* Dismiss/Cancel Option for non-edit-profile modes */}
          {mode !== 'edit-profile' && (
            <button
              type="button"
              onClick={onClose}
              className="w-full py-1.5 px-4 rounded-lg text-center text-[10px] font-mono text-white/40 hover:text-white/80 tracking-widest hover:bg-white/[0.02] cursor-pointer transition border border-dashed border-white/5 hover:border-white/10"
            >
              [DISMISS SYSTEM ACCESS / BROWSE GUEST]
            </button>
          )}

          {/* Mode Switchers */}
          {mode !== 'edit-profile' && (
            <div className="mt-4 text-center border-t border-white/5 pt-4 text-xs text-white/40">
              {mode === 'login' ? (
                <p>
                  New quantitative terminal operator?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                    }}
                    className="text-orange-400 hover:underline hover:text-orange-300 font-semibold cursor-pointer ml-1"
                  >
                    Create Operator ID
                  </button>
                </p>
              ) : (
                <p>
                  Already possess secure ingress credentials?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className="text-orange-400 hover:underline hover:text-orange-300 font-semibold cursor-pointer ml-1"
                  >
                    Inbound Ingress Verify
                  </button>
                </p>
              )}
            </div>
          )}
        </form>
      </motion.div>
    </div>
  );
}
