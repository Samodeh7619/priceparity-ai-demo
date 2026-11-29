import { motion } from 'framer-motion';
import { ArrowRight, Zap } from 'lucide-react';
import type { Plan } from '../checkout';
import type { Country } from '../types';

interface OptimizerPanelProps {
  productName: string;
  price: string;
  country: string;
  countries: Country[];
  loading: boolean;
  onProductNameChange: (value: string) => void;
  onPriceChange: (value: string) => void;
  onCountryChange: (code: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onChoosePlan: (plan: Plan) => void;
}

// The dashboard's left column: the product form that generates a strategy, and the two Pro plans.
export const OptimizerPanel = ({
  productName, price, country, countries, loading,
  onProductNameChange, onPriceChange, onCountryChange, onSubmit, onChoosePlan,
}: OptimizerPanelProps) => (
  <motion.div className="lg:col-span-2 bg-white/70 backdrop-blur-xl border border-white p-8 rounded-[2.5rem] shadow-2xl space-y-8 text-left">
    <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2"><Zap size={20} className="text-blue-600"/> Optimizer</h2>
    <form onSubmit={onSubmit} className="space-y-6">
      <input required value={productName} onChange={e => onProductNameChange(e.target.value)} className="w-full p-4 bg-slate-50 rounded-2xl outline-none" placeholder="Product Title..." />
      <div className="grid grid-cols-2 gap-4">
        <input required type="number" value={price} onChange={e => onPriceChange(e.target.value)} className="p-4 bg-slate-50 rounded-2xl outline-none" placeholder="USD Price" />
        <select value={country} onChange={e => onCountryChange(e.target.value)} className="p-4 bg-slate-50 rounded-2xl outline-none">
          {countries.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </div>
      <button disabled={loading} className="w-full bg-blue-600 text-white py-5 rounded-3xl font-black shadow-xl active:scale-95 transition-all">{loading ? "Analysing..." : "Generate Strategy"}</button>
    </form>

    {/* UPGRADE TIERS UI */}
    <div className="pt-8 border-t border-slate-100 flex flex-col gap-4">
        <div className="p-5 bg-white border border-slate-100 rounded-2xl flex justify-between items-center group cursor-pointer hover:border-blue-600" onClick={() => onChoosePlan('monthly')}>
           <div><p className="text-[10px] font-bold text-slate-400 uppercase">Monthly Pro</p><p className="font-black text-slate-800">$12/mo</p></div>
           <ArrowRight size={18} className="text-slate-300 group-hover:text-blue-600"/>
        </div>
        <div className="p-5 bg-blue-600 text-white rounded-2xl flex justify-between items-center group cursor-pointer active:scale-95 transition-all" onClick={() => onChoosePlan('annual')}>
           <div><p className="text-[10px] font-bold opacity-80 uppercase">Annual Savings</p><p className="font-black text-lg">$99/yr</p></div>
           <div className="bg-white/20 p-1.5 rounded-full"><Zap size={14} fill="currentColor"/></div>
        </div>
    </div>
  </motion.div>
);
