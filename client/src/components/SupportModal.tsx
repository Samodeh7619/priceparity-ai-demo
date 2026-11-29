import toast from 'react-hot-toast';
import { LifeBuoy, Mail, MessageSquare } from 'lucide-react';

interface SupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEmailClick: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}

// Demo help center with placeholder contact details.
export const SupportModal = ({ isOpen, onClose, onEmailClick }: SupportModalProps) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-200 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl relative border border-slate-100">
        <button onClick={onClose} className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 font-bold transition-colors">✕</button>
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <LifeBuoy size={32} />
          </div>
          <h2 className="text-2xl font-black text-slate-900">Customer Support</h2>
          <p className="text-slate-500 mt-2 text-sm leading-relaxed">Need help with your subscription or the engine? We are here for you.</p>
        </div>

        <div className="space-y-4">
          <a href="mailto:support@example.com" onClick={onEmailClick} className="flex items-center gap-4 p-4 border border-slate-100 rounded-2xl hover:bg-slate-50 transition-all group w-full text-left">
            <div className="p-2 bg-blue-100 text-blue-600 rounded-lg group-hover:scale-110 transition"><Mail size={20}/></div>
            <div>
              <p className="text-sm font-bold text-slate-800">Email Support</p>
              <p className="text-xs text-slate-400">support@example.com</p>
            </div>
          </a>

          <button onClick={() => toast("Live chat is disabled in this demo.")} 
            className="flex items-center gap-4 p-4 border border-slate-100 rounded-2xl hover:bg-slate-50 transition-all group w-full text-left">
            <div className="p-2 bg-purple-100 text-purple-600 rounded-lg group-hover:scale-110 transition"><MessageSquare size={20}/></div>
            <div>
              <p className="text-sm font-bold text-slate-800">Demo Support</p>
              <p className="text-xs text-slate-400">External chat is disabled</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
