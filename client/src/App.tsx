import axios from 'axios';
import { ShieldCheck, LifeBuoy, Mail } from 'lucide-react';
import { useCallback, useEffect, useState } from "react";
import toast, { Toaster } from 'react-hot-toast';
import { Auth } from "./components/Auth";
import type { PricingResult, Strategy, User } from "./types";
import { ChatWidget } from './components/ChatWidget';
import { SupportModal } from './components/SupportModal';
import { LandingPage } from './components/LandingPage';
import { StrategyHistory } from './components/StrategyHistory';
import { WebsiteSetup } from './components/WebsiteSetup';
import { OptimizerPanel } from './components/OptimizerPanel';
import { ResultCard } from './components/ResultCard';
import { WidgetSnippet } from './components/WidgetSnippet';
import { showPlanPicker } from './components/PlanPicker';
import { startCheckout, type Plan } from './checkout';
import { API_BASE } from './config';
import { useIdleSignOut } from './hooks/useIdleSignOut';
import { useCountries } from './hooks/useCountries';

function App() {
  const [productName, setProductName] = useState('');
  const [price, setPrice] = useState('');
  const [country, setCountry] = useState('NG');
  const [result, setResult] = useState<PricingResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('parity_token'));
  const [history, setHistory] = useState<Strategy[]>([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const availableCountries = useCountries();

  // --- HANDLERS ---
  const handleOptimize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return setIsAuthOpen(true);
    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/calculate`, {
        productName, price: parseFloat(price), country
      }, { headers: { 'x-auth-token': token } });
      setResult(res.data);
      setUser((prev) => (prev ? { ...prev, isPro: res.data.isPro } : prev));
      toast.success("Strategy generated!");
      fetchHistory();
    } catch { toast.error("Generation failed"); } 
    finally { setLoading(false); }
  };
  const handleUpgrade = (plan: Plan = 'monthly') =>
    startCheckout(plan, token, user?.email, () => setIsAuthOpen(true));

  const handleImplement = () => {
    if (!user?.isPro) {
      showPlanPicker(handleUpgrade);
    } else {
      document.getElementById('widget-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const syncProfile = async (currentToken: string) => {
    try {
      const res = await axios.get(`${API_BASE}/auth/me`, { headers: { 'x-auth-token': currentToken } });
      if (res.data) setUser(res.data);
    } catch (err) {
      if ((err as { response?: { status?: number } }).response?.status === 401) handleLogout();
    } 
    finally { setAuthLoading(false); }
  };

  const fetchHistory = useCallback(async () => {
    if (!token) return;
    try {
      const res = await axios.get(`${API_BASE}/strategies`, { headers: { 'x-auth-token': token } });
      setHistory(res.data);
    } catch { console.error("Error loading strategy history"); }
  }, [token]);

  const handleEmailClick = (e: React.MouseEvent) => {
    e.preventDefault(); 
    navigator.clipboard.writeText("support@example.com");
    toast.success("Opening mailbox & email copied!", { icon: '', duration: 3000 });
    setTimeout(() => { window.location.href = "mailto:support@example.com"; }, 100);
  };

  const handleLogout = () => {
    localStorage.removeItem('parity_token');
    setToken(null);
    setUser(null);
    window.location.href = "/";
  };

  const handleLoginSuccess = (newToken: string, userData: User) => {
    setToken(newToken);
    setUser(userData);
    localStorage.setItem('parity_token', newToken);
    setIsAuthOpen(false);
    setAuthLoading(false);
  };

  // --- UPDATED: LEMON SQUEEZY SUCCESS REDIRECT ---
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    // When returning from Lemon Squeezy, our redirect URL included ?success=true
    if (query.get('success')) {
      const verifySession = async () => {
        const load = toast.loading("Finalizing your Pro upgrade...");
        try {
          // Force a profile sync to see the new 'isPro' status from the database
          if (token) await syncProfile(token);
          toast.dismiss(load);
          toast.success("Subscription Active! Welcome to Pro.");
        } catch { 
          toast.dismiss(load); 
        }
      };
      verifySession();
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [token]);

  useEffect(() => {
    if (token) { syncProfile(token); fetchHistory(); } 
    else { setAuthLoading(false); }
  }, [token, fetchHistory]);

  useIdleSignOut(Boolean(token), handleLogout);

  // --- WIDGET INJECTION EFFECT ---
  useEffect(() => {
    if (!token) {
      const urlParams = new URLSearchParams(window.location.search);
      const testCountry = urlParams.get('test_country') || '';
      const script = document.createElement("script");
      script.src = `${API_BASE}/widget${testCountry ? '?test_country=' + testCountry : ''}`; 
      script.async = true;
      document.body.appendChild(script);
      return () => { if (document.body.contains(script)) document.body.removeChild(script); };
    }
  }, [token]);

  if (token && authLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-white"><div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div></div>;
  }

  // --- VIEW: LANDING PAGE ---
  if (!token) {
    return (
      <LandingPage onSignIn={() => setIsAuthOpen(true)} onOpenHelp={() => setIsHelpOpen(true)} onEmailClick={handleEmailClick}>
        <Toaster />
        <ChatWidget user={user} />
        <Auth isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} onLogin={handleLoginSuccess} />
        <SupportModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} onEmailClick={handleEmailClick} />
      </LandingPage>
    );
  }

  // --- VIEW: DASHBOARD (IF LOGGED IN) ---
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-100 overflow-x-hidden">
      <Toaster />
      <ChatWidget user={user} />
      <Auth isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} onLogin={handleLoginSuccess} />
      <SupportModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} onEmailClick={handleEmailClick} />

      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-100/30 rounded-full blur-[120px] animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-100/20 rounded-full blur-[100px]"></div>
      </div>
      
      <nav className="py-4 px-6 max-w-7xl mx-auto flex justify-between items-center sticky top-0 z-40 bg-white/60 backdrop-blur-md">
        <div className="flex items-center gap-2 font-black text-2xl tracking-tighter uppercase italic">
          <img src="/logo.png" alt="PriceParity Logo" className="w-10 h-10 object-contain drop-shadow-sm" />
        </div>
        <div className="flex items-center gap-4">
          {!user?.isPro && (
            <button onClick={() => handleImplement()} className="text-xs font-black text-blue-600 uppercase tracking-widest hover:underline transition-all">Upgrade Pro</button>
          )}

          {user?.isPro && user?.proExpiry && (
            <p className="text-[10px] text-green-600 font-bold uppercase mt-2 mr-4">
              Active until: {new Date(user.proExpiry).toLocaleDateString()}
            </p>
          )}
          <div className="flex items-center gap-4 bg-white/80 p-1.5 rounded-full border border-slate-200 shadow-sm">
             <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
              Hi, {user?.username ? user.username.split(' ')[0] : 'Member'}
            </span>
            <button onClick={handleLogout} className="bg-slate-900 text-white px-4 py-1.5 rounded-full text-[10px] font-bold hover:bg-red-500 transition-all uppercase tracking-widest">Logout</button>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-10">
        <div className="grid lg:grid-cols-5 gap-12 items-start mb-24">
          <OptimizerPanel
            productName={productName}
            price={price}
            country={country}
            countries={availableCountries}
            loading={loading}
            onProductNameChange={setProductName}
            onPriceChange={setPrice}
            onCountryChange={setCountry}
            onSubmit={handleOptimize}
            onChoosePlan={handleUpgrade}
          />

          <div className="lg:col-span-3">
            <ResultCard
              result={result}
              country={country}
              isPro={Boolean(user?.isPro)}
              onUnlock={() => handleUpgrade('monthly')}
              onGetWidget={handleImplement}
            />
          </div>
        </div>

        {result && user?.isPro && <WidgetSnippet price={price} />}

        {token && user?.isPro && <WebsiteSetup />}

        <StrategyHistory strategies={history} />
      </main>

      <footer className="py-12 text-center border-t border-slate-200 bg-white">
        <div className="flex justify-center gap-8 mb-6">
           <button onClick={() => setIsHelpOpen(true)} className="flex items-center gap-2 text-[10px] font-black text-slate-400 hover:text-blue-600 transition-all uppercase tracking-widest"><LifeBuoy size={14} /> Help Center</button>
           <a href="mailto:support@example.com" onClick={handleEmailClick} className="flex items-center gap-2 text-[10px] font-black text-slate-400 hover:text-blue-600 transition-all uppercase tracking-widest"><Mail size={14} /> Contact</a>
           <a href="/privacy.html" className="flex items-center gap-2 text-[10px] font-black text-slate-400 hover:text-blue-600 transition-all uppercase tracking-widest"><ShieldCheck size={14} /> Privacy</a>
        </div>
        <p className="text-slate-300 text-[10px] font-black uppercase tracking-[0.4em]">© 2026 PriceParity AI Demo</p>
      </footer>
    </div>
  );
}

export default App;