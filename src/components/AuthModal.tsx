import React from 'react';
import { X, ShieldCheck, LogIn } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { tr } from '../i18n/translations.ts';

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, signInGoogle, language } = useApp();

  if (!authModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 relative">
        <button
          onClick={() => setAuthModalOpen(false)}
          aria-label="Close"
          className="absolute top-4 end-4 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-6">
          <div className="flex items-center gap-2 text-xs text-teal-700 font-medium mb-2">
            <ShieldCheck className="w-4 h-4" />
            <span>WISAM ENERGY AI</span>
          </div>
          <h2 className="text-xl font-semibold text-slate-900">
            {tr(language, 'تسجيل الدخول الآمن للمنصة', 'Secure Platform Sign-In')}
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            {tr(
              language,
              'سجّل الدخول عبر حساب Google لحفظ البيانات الفعلية ونتائج التجارب البحثية وإدارة المؤسسات في قاعدة البيانات السحابية.',
              'Sign in with Google to persist real datasets, research experiments, and enterprise organizations to the cloud database.'
            )}
          </p>
        </div>

        <button
          onClick={signInGoogle}
          className="w-full flex items-center justify-center gap-2.5 py-3 px-4 bg-[#0b1e2d] hover:bg-[#132d42] text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>{tr(language, 'المتابعة باستخدام Google', 'Continue with Google')}</span>
        </button>

        <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500 leading-relaxed space-y-1.5">
          <p>
            {tr(
              language,
              'لتفعيل الدخول بالبريد وكلمة المرور لاحقاً، يمكنك تمكين موفر Email/Password من لوحة تحكم Firebase Authentication.',
              'To enable Email/Password login as well, activate the Email/Password provider inside Firebase Authentication Console.'
            )}
          </p>
          <p>
            {tr(
              language,
              'يمكنك دائماً استخدام المستوى الأول (التشغيل التجريبي) بدون تسجيل دخول لاختبار كافة المزايا.',
              'You can always use Tier 1 (Trial Mode) without signing in to verify every platform capability.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
