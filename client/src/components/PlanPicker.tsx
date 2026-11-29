import toast from 'react-hot-toast';
import { ArrowRight, Zap } from 'lucide-react';
import type { Plan } from '../checkout';

// Shows a pop-up asking a non-Pro user to pick Monthly or Annual. Choosing one closes the pop-up
// and calls onChoose with that plan; otherwise it disappears after 15 seconds.
export function showPlanPicker(onChoose: (plan: Plan) => void) {
  toast((t) => (
    <div className="flex flex-col gap-4 p-4 text-left max-w-70">
      <div>
        <b className="text-slate-900 text-lg leading-none">Choose Your Plan</b>
        <p className="text-[11px] text-slate-400 mt-1 uppercase font-bold tracking-widest">Unlock AI & Widget Access</p>
      </div>
      <div className="flex flex-col gap-3">
        <button 
          onClick={() => { 
            toast.dismiss(t.id); 
            onChoose('monthly'); 
          }} 
          className="w-full flex items-center justify-between p-3 bg-white border border-slate-200 rounded-2xl hover:border-blue-600 transition-all group"
        >
          <div className="flex flex-col text-left">
            <span className="text-[10px] font-black text-slate-400 uppercase">Monthly</span>
            <span className="text-sm font-black text-slate-800">Localized Pricing.</span>
          </div>
          <ArrowRight size={16} className="text-slate-300 group-hover:text-blue-600" />
        </button>
        <button 
          onClick={() => { 
            toast.dismiss(t.id); 
            onChoose('annual'); 
          }} 
          className="w-full flex items-center justify-between p-3 bg-blue-600 text-white rounded-2xl shadow-lg shadow-blue-200 active:scale-95 transition-all group"
        >
          <div className="flex flex-col text-left">
            <span className="text-[10px] font-black opacity-70 uppercase text-white">Annual (Best Value)</span>
            <span className="text-sm font-black text-white">Localized Pricing.</span>
          </div>
          <Zap size={16} fill="white" className="text-white" />
        </button>
      </div>
      <p className="text-[9px] text-center text-slate-400 italic">Secure payment via Lemonsqueezy</p>
    </div>
  ), { duration: 15000, position: 'top-center' });
}
