import React, { useState } from 'react';
import {
  LayoutDashboard,
  Database,
  BrainCircuit,
  TrendingUp,
  Scale,
  Map as MapIcon,
  FlaskConical,
  FileDown,
  Bell,
  Shield,
  Menu,
  X,
  LogOut,
  LogIn,
  Globe,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { NAV_ITEMS, ROLE_LABELS, TIER_INFO, tr, type NavSectionId } from '../i18n/translations.ts';
import type { OperatingTier } from '../types/index.ts';

const ICON_MAP: Record<NavSectionId, React.ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  data: Database,
  ml: BrainCircuit,
  forecast: TrendingUp,
  competition: Scale,
  geography: MapIcon,
  research: FlaskConical,
  reports: FileDown,
  alerts: Bell,
  admin: Shield,
};

interface LayoutProps {
  activeNav: NavSectionId;
  onSelectNav: (id: NavSectionId) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ activeNav, onSelectNav, children }) => {
  const {
    language,
    setLanguage,
    tier,
    setTier,
    firebaseUser,
    userProfile,
    setAuthModalOpen,
    signOutUser,
    alerts,
    toast,
    clearToast,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const unresolvedAlerts = alerts.filter((a) => !a.resolved).length;
  const currentNavItem = NAV_ITEMS.find((n) => n.id === activeNav);

  const tierOptions: OperatingTier[] = ['tier1_demo', 'tier2_research', 'tier3_enterprise'];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0b1e2d] text-slate-200">
      <div className="px-5 py-5 border-b border-white/10">
        <div className="text-lg font-semibold tracking-tight text-white whitespace-nowrap">
          WISAM ENERGY AI
        </div>
        <div className="text-[11px] text-slate-400 mt-1 leading-snug">
          {tr(language, 'نتنبأ باستهلاك الطاقة غداً بذكاء اليوم', "Predicting Tomorrow's Energy Demand")}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = ICON_MAP[item.id];
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectNav(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-[13px] transition-colors cursor-pointer ${
                active
                  ? 'bg-teal-600/20 text-teal-200 font-medium'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-300' : 'text-slate-400'}`} />
                <span className="truncate whitespace-nowrap">{tr(language, item.ar, item.en)}</span>
              </span>
              {item.id === 'alerts' && unresolvedAlerts > 0 && (
                <span className="font-mono text-[11px] text-amber-300 tabular-nums shrink-0">
                  {unresolvedAlerts}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 text-xs space-y-3">
        {firebaseUser ? (
          <div className="space-y-2">
            <div className="min-w-0">
              <div className="text-white font-medium truncate">
                {userProfile?.displayName ?? firebaseUser.email}
              </div>
              <div className="text-slate-400 truncate">
                {userProfile ? ROLE_LABELS[userProfile.role][language] : ''}
              </div>
            </div>
            <button
              onClick={signOutUser}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{tr(language, 'تسجيل الخروج', 'Sign Out')}</span>
            </button>
          </div>
        ) : (
          <button
            onClick={() => setAuthModalOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-medium transition-colors cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{tr(language, 'تسجيل الدخول', 'Sign In')}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-[260px] h-full relative z-10">{renderSidebarContent()}</div>
          <button
            aria-label="Close menu"
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <button
            aria-label="Close"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute top-3 end-3 z-20 p-2 bg-white rounded-lg text-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar: Clean 3-zone structure */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ms-2 text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-semibold text-slate-900 truncate whitespace-nowrap">
              {currentNavItem ? tr(language, currentNavItem.ar, currentNavItem.en) : 'WISAM ENERGY AI'}
            </h1>
          </div>

          {/* 3-Tier Operating Switcher (Segmented functional buttons) */}
          <div className="hidden md:flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {tierOptions.map((t) => {
              const active = tier === t;
              return (
                <button
                  key={t}
                  onClick={() => setTier(t)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'bg-white text-[#0b1e2d] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tr(language, TIER_INFO[t].shortAr, TIER_INFO[t].shortEn)}
                </button>
              );
            })}
          </div>

          {/* Language Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
          </div>
        </header>

        {/* Mobile Tier Switcher */}
        <div className="md:hidden px-4 pt-3 no-print">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {tierOptions.map((t) => (
              <button
                key={t}
                onClick={() => setTier(t)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tier === t ? 'bg-white text-[#0b1e2d] shadow-sm' : 'text-slate-600'
                }`}
              >
                {tr(language, TIER_INFO[t].shortAr, TIER_INFO[t].shortEn)}
              </button>
            ))}
          </div>
        </div>

        {/* Active Tier Notice Strip (unboxed clean typography) */}
        <div className="px-4 lg:px-6 py-2.5 bg-white border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">
              {tr(language, TIER_INFO[tier].titleAr, TIER_INFO[tier].titleEn)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{tr(language, TIER_INFO[tier].descAr, TIER_INFO[tier].descEn)}</span>
          </div>
          {tier === 'tier1_demo' && (
            <span className="text-amber-700 font-medium">
              {tr(language, 'بيانات تجريبية (ليست قياسات رسمية)', 'Demo Data (Not Official Readings)')}
            </span>
          )}
          {tier !== 'tier1_demo' && !firebaseUser && (
            <button
              onClick={() => setAuthModalOpen(true)}
              className="text-teal-700 font-medium hover:underline cursor-pointer"
            >
              {tr(language, 'سجّل الدخول لحفظ البيانات سحابياً', 'Sign in to persist to cloud')}
            </button>
          )}
        </div>

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 end-5 z-50 max-w-sm no-print">
            <div
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg border text-sm shadow-sm ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : toast.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-slate-900 border-slate-800 text-white'
              }`}
            >
              <span>{toast.message}</span>
              <button onClick={clearToast} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">{children}</main>

        <footer className="px-4 lg:px-6 py-4 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 no-print">
          <span>WISAM ENERGY AI · {tr(language, 'منصة ذكاء الطاقة العراقية', 'Iraqi Energy Intelligence Platform')}</span>
          <span>{tr(language, 'نتنبأ باستهلاك الطاقة غداً بذكاء اليوم', "Predicting Tomorrow's Energy Demand with AI")}</span>
        </footer>
      </div>
    </div>
  );
};
