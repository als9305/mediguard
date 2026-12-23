import React, { useState, useRef, useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";
import { useSeniorMode } from "../context/SeniorModeContext";
import {
  Shield,
  Pill,
  Clock,
  Activity,
  HeartHandshake,
  FileScan,
  Mic,
  Sun,
  Eye,
  Lock,
  FileText,
  Bell,
  Settings,
  ClipboardList,
  Package,
  Stethoscope,
  User,
  Globe,
  ChevronDown,
  Menu,
  X,
  Check,
  LogOut
} from "lucide-react";

export const Navbar = ({
  activeTab,
  setActiveTab,
  onOpenVoice,
  onOpenNotifications,
  unreadCount = 0,
  currentUser,
  onOpenAuth
}) => {
  const { language, setLanguage, t, supportedLanguages } = useLanguage();
  const { seniorMode, toggleSeniorMode } = useSeniorMode();

  const [openDropdown, setOpenDropdown] = useState(null); // 'medications' | 'monitoring' | 'care' | 'lang' | 'account' | null
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navRef = useRef(null);

  // Close dropdowns on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpenDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleSelectPage = (tabId) => {
    setActiveTab(tabId);
    setOpenDropdown(null);
    setMobileMenuOpen(false);
  };

  const toggleMenu = (menuName) => {
    setOpenDropdown((prev) => (prev === menuName ? null : menuName));
  };

  // Grouped Navigation Architecture
  const medicationGroupItems = [
    { id: "medicines", label: t("nav.medications"), icon: Pill, desc: language === "hi" ? "सत्यापित ब्रांड और खुराक" : language === "mr" ? "सत्यापित ब्रँड आणि डोस" : language === "ta" ? "சரிபார்க்கப்பட்ட மருந்துப் பட்டியல்" : "Verified brand & generic list" },
    { id: "schedule", label: t("nav.schedule"), icon: Clock, desc: language === "hi" ? "आज की खुराक और समय" : language === "mr" ? "आजचे डोस आणि वेळ" : language === "ta" ? "தினசரி மருந்து நேரங்கள்" : "Daily dosing & confirmation" },
    { id: "inventory", label: t("nav.stock"), icon: Package, desc: language === "hi" ? "उपलब्ध गोलियां और रिफिल" : language === "mr" ? "उपलब्ध गोळ्या आणि रिफिल" : language === "ta" ? "மீதமுள்ள மாத்திரைகள் மற்றும் நிரப்பல்" : "Remaining tablets & refills" },
    { id: "scanner", label: t("nav.prescriptions"), icon: FileScan, desc: language === "hi" ? "ओसीआर पर्चा स्कैनर" : language === "mr" ? "ओसीआर प्रिस्क्रिप्शन स्कॅनर" : language === "ta" ? "மருந்துச் சீட்டை வாசித்து சரிபார்" : "OCR scan & plan verification" }
  ];

  const monitoringGroupItems = [
    { id: "adherence", label: t("nav.adherence"), icon: Sun, desc: language === "hi" ? "7 और 30 दिन का नियम पालन" : language === "mr" ? "७ आणि ३० दिवसांचे पालन" : language === "ta" ? "7 மற்றும் 30 நாள் மருந்து ஒழுங்கு" : "7-day & 30-day analytics" },
    { id: "symptoms", label: t("nav.symptoms"), icon: Activity, desc: language === "hi" ? "लक्षण और दुष्प्रभाव लॉग" : language === "mr" ? "लक्षणे आणि त्रास नोंदवही" : language === "ta" ? "அறிகுறிகள் மற்றும் பக்கவிளைவுகள்" : "Side-effect & symptom journal" },
    { id: "safety", label: t("nav.safety"), icon: Shield, desc: language === "hi" ? "ड्रग इंटरैक्शन और एलर्जी जांच" : language === "mr" ? "औषध परस्पर परिणाम व सुरक्षा" : language === "ta" ? "மருந்து தொடர்புகள் மற்றும் ஒவ்வாமை ஆய்வு" : "Interactions & allergy screening" }
  ];

  const careGroupItems = [
    { id: "caregiver", label: t("nav.careNetwork"), icon: HeartHandshake, desc: language === "hi" ? "देखभालकर्ता और सहमति नियंत्रण" : language === "mr" ? "काळजीवाहक आणि संमती नियंत्रण" : language === "ta" ? "பராமரிப்பாளர் அனுமதி மற்றும் ஒப்புதல்" : "Caregiver coordination & consent" },
    { id: "doctor", label: t("nav.clinicianPortal"), icon: Stethoscope, desc: language === "hi" ? "डॉक्टर समीक्षा और परामर्श" : language === "mr" ? "डॉक्टर पुनरावलोकन आणि सल्ला" : language === "ta" ? "மருத்துவர் ஆய்வு மற்றும் ஆலோசனை" : "Physician review & clinical view" }
  ];

  const accountMenuItems = [
    { id: "settings", label: t("nav.settings"), icon: Settings },
    { id: "privacy", label: t("nav.privacy"), icon: Lock },
    { id: "card", label: t("nav.emergencyCard"), icon: FileText }
  ];

  const isMedGroupActive = medicationGroupItems.some((i) => i.id === activeTab);
  const isMonGroupActive = monitoringGroupItems.some((i) => i.id === activeTab);
  const isCareGroupActive = careGroupItems.some((i) => i.id === activeTab);

  const activeMedItem = medicationGroupItems.find((i) => i.id === activeTab);
  const activeMonItem = monitoringGroupItems.find((i) => i.id === activeTab);
  const activeCareItem = careGroupItems.find((i) => i.id === activeTab);

  const currentLangObj = supportedLanguages.find((l) => l.code === language) || supportedLanguages[0];

  const renderGroupDropdown = (groupKey, groupLabel, GroupIcon, items, isActiveGroup, activeChild) => {
    const isOpen = openDropdown === groupKey;
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => toggleMenu(groupKey)}
          aria-expanded={isOpen}
          title={activeChild ? `${groupLabel}: ${activeChild.label}` : groupLabel}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-bold whitespace-nowrap transition-all cursor-pointer select-none ${
            isActiveGroup
              ? "bg-teal-50 text-teal-900 border border-teal-300 shadow-2xs"
              : isOpen
              ? "bg-slate-100 text-slate-900 border border-slate-200"
              : "text-slate-700 hover:text-slate-950 hover:bg-slate-100/80 border border-transparent"
          }`}
        >
          <GroupIcon className={`w-4 h-4 shrink-0 ${isActiveGroup ? "text-teal-700" : "text-slate-500"}`} />
          <span>{groupLabel}</span>
          {activeChild && (
            <span className="hidden 2xl:inline-block text-[11px] font-extrabold text-teal-700 bg-teal-100/90 px-2 py-0.5 rounded-md">
              {activeChild.label}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
              isOpen ? "rotate-180 text-teal-700" : "text-slate-400"
            }`}
          />
        </button>

        {isOpen && (
          <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-xl py-2 z-50 animate-fadeIn">
            <div className="px-3.5 py-1.5 border-b border-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-400">
              {groupLabel}
            </div>
            <div className="p-1.5 space-y-1">
              {items.map((item) => {
                const Icon = item.icon;
                const isItemActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPage(item.id)}
                    className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition cursor-pointer ${
                      isItemActive
                        ? "bg-teal-50/90 text-teal-950 border border-teal-200/80 font-bold"
                        : "text-slate-700 hover:bg-slate-50 hover:text-slate-950"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isItemActive ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs sm:text-sm font-bold truncate">{item.label}</span>
                        {isItemActive && <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" />}
                      </div>
                      {item.desc && (
                        <p className="text-[11px] text-slate-500 font-medium leading-tight mt-0.5 line-clamp-1">
                          {item.desc}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-40 w-full max-w-[100vw] bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs"
    >
      <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between flex-nowrap h-16 sm:h-[68px] gap-2 lg:gap-4">
          {/* LEFT: Mobile Hamburger (< md) + Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-2 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-slate-100 border border-slate-200/80 transition cursor-pointer"
              aria-label={t("nav.menu")}
              title={t("nav.menu")}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div
              onClick={() => handleSelectPage("home")}
              className="flex items-center gap-2.5 cursor-pointer select-none group"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-teal-700 to-teal-500 flex items-center justify-center text-white shadow-sm shadow-teal-500/20 shrink-0 group-hover:scale-102 transition">
                <Shield className="w-5 h-5 sm:w-5.5 sm:h-5.5 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <span className="font-extrabold text-base sm:text-lg text-slate-900 tracking-tight flex items-center whitespace-nowrap leading-none">
                  MEDIGUARD <span className="text-teal-600 ml-1 font-black">AI</span>
                  {import.meta.env.VITE_APP_MODE === "demo" && (
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-black tracking-wider">
                      DEMO DATA
                    </span>
                  )}
                </span>
                <p className="text-[10px] text-slate-500 font-semibold hidden xl:block leading-none tracking-wide mt-1 truncate max-w-[200px]">
                  {t("common.subtitle")}
                </p>
              </div>
            </div>
          </div>

          {/* CENTER: Primary Grouped Navigation (Desktop >= 1024px) */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-1.5 flex-nowrap" aria-label="Main Navigation">
            {/* 1. Overview */}
            <button
              type="button"
              onClick={() => handleSelectPage("home")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                activeTab === "home"
                  ? "bg-teal-50 text-teal-900 border border-teal-300 shadow-2xs"
                  : "text-slate-700 hover:text-slate-950 hover:bg-slate-100/80 border border-transparent"
              }`}
            >
              <Shield className={`w-4 h-4 shrink-0 ${activeTab === "home" ? "text-teal-700" : "text-slate-500"}`} />
              <span>{t("nav.overview")}</span>
            </button>

            {/* 2. Medications ▾ (Medications, Today's Schedule, Stock & Refills, Prescriptions) */}
            {renderGroupDropdown(
              "medications",
              t("nav.medicationsGroup"),
              Pill,
              medicationGroupItems,
              isMedGroupActive,
              activeMedItem
            )}

            {/* 3. Monitoring ▾ (Adherence, Symptoms, Safety) */}
            {renderGroupDropdown(
              "monitoring",
              t("nav.monitoringGroup"),
              Activity,
              monitoringGroupItems,
              isMonGroupActive,
              activeMonItem
            )}

            {/* 4. Care ▾ (Care Network, Clinician Portal) */}
            {renderGroupDropdown(
              "care",
              t("nav.careGroup"),
              HeartHandshake,
              careGroupItems,
              isCareGroupActive,
              activeCareItem
            )}

            {/* 5. Reports */}
            <button
              type="button"
              onClick={() => handleSelectPage("reports")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                activeTab === "reports"
                  ? "bg-teal-50 text-teal-900 border border-teal-300 shadow-2xs"
                  : "text-slate-700 hover:text-slate-950 hover:bg-slate-100/80 border border-transparent"
              }`}
            >
              <ClipboardList
                className={`w-4 h-4 shrink-0 ${activeTab === "reports" ? "text-teal-700" : "text-slate-500"}`}
              />
              <span>{t("nav.reports")}</span>
            </button>
          </nav>

          {/* RIGHT: Compact Secondary & User Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Voice Companion Button */}
            <button
              type="button"
              onClick={onOpenVoice}
              title={t("nav.voice")}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-2xs transition active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Mic className="w-3.5 h-3.5 animate-pulse shrink-0" />
              <span className="hidden sm:inline">{t("common.talk")}</span>
            </button>

            {/* Senior Mode Toggle (Desktop/Tablet) */}
            <button
              type="button"
              onClick={toggleSeniorMode}
              title={t("senior_mode_toggle")}
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition border whitespace-nowrap cursor-pointer ${
                seniorMode
                  ? "bg-amber-100 text-amber-950 border-amber-300"
                  : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/80"
              }`}
            >
              <Eye className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="hidden xl:inline">{seniorMode ? t("nav.seniorOn") : t("nav.seniorMode")}</span>
            </button>

            {/* Notifications Bell 🔔 */}
            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative p-2 rounded-xl text-slate-600 hover:text-slate-950 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition cursor-pointer"
              title={t("nav.notifications")}
              aria-label={t("nav.notifications")}
            >
              <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-2xs">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Compact Language Dropdown: 🌐 EN ▾ */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu("lang")}
                aria-expanded={openDropdown === "lang"}
                title={t("select_language")}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-800 text-xs font-extrabold transition cursor-pointer whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span>{currentLangObj.shortLabel}</span>
                <ChevronDown className="w-3 h-3 text-slate-500 shrink-0" />
              </button>

              {openDropdown === "lang" && (
                <div className="absolute right-0 mt-2 w-44 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-50 animate-fadeIn">
                  <div className="px-3 py-1 border-b border-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    {t("nav.language")}
                  </div>
                  {supportedLanguages.map((lang) => {
                    const isSelected = language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          setLanguage(lang.code);
                          setOpenDropdown(null);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                          isSelected ? "bg-teal-50 text-teal-900 font-black" : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-6 text-left font-black text-teal-700">{lang.shortLabel}</span>
                          <span>{lang.nativeLabel}</span>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-teal-700" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Compact User Account Dropdown: [Avatar] [Name] ▾ */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu("account")}
                aria-expanded={openDropdown === "account"}
                title={t("nav.profile")}
                className="flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-xl hover:bg-slate-100 border border-slate-200/90 transition cursor-pointer whitespace-nowrap"
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                    currentUser?.role === "doctor"
                      ? "bg-indigo-100 text-indigo-800 border border-indigo-300"
                      : currentUser?.role === "caregiver"
                      ? "bg-blue-100 text-blue-800 border border-blue-300"
                      : currentUser?.role === "admin"
                      ? "bg-purple-100 text-purple-800 border border-purple-300"
                      : "bg-teal-100 text-teal-800 border border-teal-300"
                  }`}
                >
                  {currentUser?.role === "doctor" ? (
                    <Stethoscope className="w-3.5 h-3.5" />
                  ) : (
                    currentUser?.full_name?.[0] || "S"
                  )}
                </div>
                <span className="hidden sm:inline text-xs font-extrabold text-slate-800 max-w-[96px] truncate">
                  {currentUser?.full_name?.split(" ")[0] || "Account"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {openDropdown === "account" && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl py-2 z-50 animate-fadeIn">
                  {/* Active User Info */}
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <p className="text-xs font-black text-slate-900 truncate">
                      {currentUser?.full_name || "Account"}
                    </p>
                    <p className="text-[11px] font-bold text-teal-700 uppercase tracking-wider mt-0.5">
                      {t(currentUser?.role ? currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1) : "Patient")}
                    </p>
                  </div>

                  {/* Account Pages */}
                  <div className="p-1.5 space-y-0.5">
                    {accountMenuItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectPage(item.id)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                            isActive
                              ? "bg-teal-50 text-teal-900 font-black"
                              : "text-slate-700 hover:bg-slate-50 hover:text-slate-950"
                          }`}
                        >
                          <Icon className="w-4 h-4 text-slate-500 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        toggleSeniorMode();
                        setOpenDropdown(null);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Eye className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>{t("nav.seniorMode")}</span>
                      </span>
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        {seniorMode ? "ON" : "OFF"}
                      </span>
                    </button>
                  </div>

                  {/* Role / Account Switcher */}
                  <div className="p-1.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenDropdown(null);
                        onOpenAuth();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold text-teal-800 bg-teal-50/70 hover:bg-teal-100/80 transition cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-teal-700 shrink-0" />
                      <span>{t("nav.switchRole")}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RESPONSIVE DRAWER MENU (< 1024px Tablet & Mobile) */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 py-4 space-y-4 max-h-[calc(100vh-4.5rem)] overflow-y-auto animate-fadeIn">
            {/* Overview & Reports Quick Row */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSelectPage("home")}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-extrabold border transition ${
                  activeTab === "home"
                    ? "bg-teal-700 text-white border-teal-800"
                    : "bg-slate-50 text-slate-800 border-slate-200"
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>{t("nav.overview")}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectPage("reports")}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-extrabold border transition ${
                  activeTab === "reports"
                    ? "bg-teal-700 text-white border-teal-800"
                    : "bg-slate-50 text-slate-800 border-slate-200"
                }`}
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span>{t("nav.reports")}</span>
              </button>
            </div>

            {/* Group 1: Medications */}
            <div className="space-y-1.5">
              <span className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                {t("nav.medicationsGroup")}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {medicationGroupItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectPage(item.id)}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border text-left transition ${
                        isActive
                          ? "bg-teal-50 text-teal-950 border-teal-300 font-black"
                          : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50"
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-teal-700" : "text-slate-500"}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Group 2: Monitoring */}
            <div className="space-y-1.5">
              <span className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                {t("nav.monitoringGroup")}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {monitoringGroupItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectPage(item.id)}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border text-left transition ${
                        isActive
                          ? "bg-teal-50 text-teal-950 border-teal-300 font-black"
                          : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50"
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-teal-700" : "text-slate-500"}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Group 3: Care & Account */}
            <div className="space-y-1.5">
              <span className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                {t("nav.careGroup")} & {t("nav.profile")}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {[...careGroupItems, ...accountMenuItems].map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectPage(item.id)}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border text-left transition ${
                        isActive
                          ? "bg-teal-50 text-teal-950 border-teal-300 font-black"
                          : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50"
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-teal-700" : "text-slate-500"}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
