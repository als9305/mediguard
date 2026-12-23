import React, { useState, useEffect } from "react";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";
import { SeniorModeProvider, useSeniorMode } from "./context/SeniorModeContext";
import { DemoProvider, useDemo } from "./context/DemoContext";
import { api } from "./services/api";

import { DemoBanner } from "./components/DemoBanner";
import { Navbar } from "./components/Navbar";
import { SeniorNavbar } from "./components/SeniorNavbar";
import { VoiceAssistantModal } from "./components/VoiceAssistantModal";
import { NotificationCenter } from "./components/NotificationCenter";
import { MedicineExplainerModal } from "./components/MedicineExplainerModal";
import { MedicalDisclaimerBanner, MedicalDisclaimerModal } from "./components/MedicalDisclaimerModal";
import { CaregiverNudgeAlertModal } from "./components/CaregiverNudgeAlertModal";

import { WelcomePage } from "./pages/WelcomePage";
import { DashboardPage } from "./pages/DashboardPage";
import { CaregiverDashboardPage } from "./pages/CaregiverDashboardPage";
import { SeniorDashboardPage } from "./pages/SeniorDashboardPage";
import { MedicationsPage } from "./pages/MedicationsPage";
import { SchedulePage } from "./pages/SchedulePage";
import { SafetyPage } from "./pages/SafetyPage";
import { AdherencePage } from "./pages/AdherencePage";
import { CaregiverPage } from "./pages/CaregiverPage";
import { PrescriptionPage } from "./pages/PrescriptionPage";
import { ReportsPage } from "./pages/ReportsPage";
import { EmergencyCardPage } from "./pages/EmergencyCardPage";
import { PrivacyPage } from "./pages/PrivacyPage";
import { SettingsPage } from "./pages/SettingsPage";
import { InventoryPage } from "./pages/InventoryPage";
import { SymptomsPage } from "./pages/SymptomsPage";
import { DoctorPage } from "./pages/DoctorPage";
import { AuthModal } from "./components/AuthModal";

function MediGuardContent() {
  const [activeTab, setActiveTab] = useState("home");
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [isNotifsOpen, setIsNotifsOpen] = useState(false);
  const [isDisclaimerOpen, setIsDisclaimerOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(() => !localStorage.getItem("mediguard_token"));
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      if (!localStorage.getItem("mediguard_token")) return null;
      const stored = localStorage.getItem("mediguard_user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [explainerMed, setExplainerMed] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeNudge, setActiveNudge] = useState(null);

  const { seniorMode } = useSeniorMode();
  const { t } = useLanguage();
  const { refreshKey } = useDemo();

  useEffect(() => {
    if (!localStorage.getItem("mediguard_token")) {
      setCurrentUser(null);
      return;
    }
    api.getCurrentUser()
      .then((user) => {
        setCurrentUser(user);
        localStorage.setItem("mediguard_user", JSON.stringify(user));
      })
      .catch(() => {
        localStorage.removeItem("mediguard_token");
        localStorage.removeItem("mediguard_user");
        setCurrentUser(null);
      });
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    let isMounted = true;
    const fetchUnread = async () => {
      try {
        const data = await api.getNotifications("unread");
        if (!isMounted) return;
        const list = Array.isArray(data) ? data : [];
        setUnreadCount(list.length);

        // If current user is a patient, check for caregiver nudge notifications
        if (currentUser.role !== "caregiver") {
          const nudge = list.find(
            (n) =>
              n.type === "REMINDER_SENT" ||
              (n.title && n.title.toLowerCase().includes("caregiver"))
          );
          if (nudge) {
            const dismissedKey = `dismissed_nudge_${nudge.id}`;
            if (!sessionStorage.getItem(dismissedKey)) {
              setActiveNudge(nudge);
            }
          }
        }
      } catch {
        if (isMounted) setUnreadCount(0);
      }
    };

    fetchUnread();
    const interval = setInterval(fetchUnread, 4000);

    // Cross-tab and window event listener for instant responsiveness
    const handleStorage = (e) => {
      if (e.key === "mediguard_caregiver_nudge_event" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (currentUser.role !== "caregiver") {
            setActiveNudge({
              id: `local_${parsed.timestamp}`,
              title: parsed.title,
              message: parsed.message,
              sender_name: parsed.sender_name,
              created_at: new Date(parsed.timestamp).toISOString(),
            });
            fetchUnread();
          }
        } catch {}
      }
    };

    const handleCustomNudge = (e) => {
      if (currentUser.role !== "caregiver" && e.detail) {
        setActiveNudge({
          id: `local_${e.detail.timestamp}`,
          title: e.detail.title,
          message: e.detail.message,
          sender_name: e.detail.sender_name,
          created_at: new Date(e.detail.timestamp).toISOString(),
        });
        fetchUnread();
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("mediguard:caregiver_nudge", handleCustomNudge);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("mediguard:caregiver_nudge", handleCustomNudge);
    };
  }, [currentUser, refreshKey, isNotifsOpen]);

  const handleDismissNudge = async () => {
    if (activeNudge) {
      if (activeNudge.id && !activeNudge.id.startsWith("local_")) {
        try {
          await api.markNotificationRead(activeNudge.id);
          setUnreadCount((prev) => Math.max(0, prev - 1));
        } catch {}
      }
      sessionStorage.setItem(`dismissed_nudge_${activeNudge.id}`, "true");
      setActiveNudge(null);
    }
  };

  const handleGoToSchedule = async () => {
    if (activeNudge) {
      if (activeNudge.id && !activeNudge.id.startsWith("local_")) {
        try {
          await api.markNotificationRead(activeNudge.id);
          setUnreadCount((prev) => Math.max(0, prev - 1));
        } catch {}
      }
      sessionStorage.setItem(`dismissed_nudge_${activeNudge.id}`, "true");
      setActiveNudge(null);
      setActiveTab("schedule");
    }
  };

  if (!currentUser) {
    return (
      <div>
        <WelcomePage onContinue={() => setIsAuthOpen(true)} />
        <AuthModal
          isOpen={isAuthOpen}
          onClose={() => setIsAuthOpen(false)}
          onAuthSuccess={(user) => {
            setCurrentUser(user);
            setActiveTab("home");
          }}
        />
      </div>
    );
  }

  if (activeTab === "welcome") {
    return <WelcomePage onContinue={() => setActiveTab("home")} />;
  }

  return (
    <div className={`min-h-screen flex flex-col justify-between ${seniorMode ? "bg-amber-50/20" : "bg-slate-50"}`}>
      {/* Top Developer Simulation Banner (Only visible if Developer Mode is active) */}
      <DemoBanner />

      {/* Dynamic Navbar based on Senior Mode */}
      {seniorMode ? (
        <SeniorNavbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenVoice={() => setIsVoiceOpen(true)}
          onOpenHelp={() => setIsDisclaimerOpen(true)}
          currentUser={currentUser}
          onOpenAuth={() => setIsAuthOpen(true)}
        />
      ) : (
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenVoice={() => setIsVoiceOpen(true)}
          onOpenNotifications={() => setIsNotifsOpen(true)}
          unreadCount={unreadCount}
          currentUser={currentUser}
          onOpenAuth={() => setIsAuthOpen(true)}
        />
      )}

      {/* Main Page Content */}
      <main className="flex-1">
        {seniorMode && activeTab === "home" ? (
          <SeniorDashboardPage
            onOpenVoice={() => setIsVoiceOpen(true)}
            onOpenHelp={() => setIsDisclaimerOpen(true)}
            currentUser={currentUser}
            setActiveTab={setActiveTab}
          />
        ) : activeTab === "home" && currentUser?.role === "caregiver" ? (
          <CaregiverDashboardPage
            currentUser={currentUser}
            setActiveTab={setActiveTab}
          />
        ) : activeTab === "home" && currentUser?.role === "doctor" ? (
          <DoctorPage
            currentUser={currentUser}
            onNavigate={setActiveTab}
          />
        ) : activeTab === "home" ? (
          <DashboardPage
            onOpenVoice={() => setIsVoiceOpen(true)}
            setActiveTab={setActiveTab}
            onSelectMedicationForExplainer={(med) => setExplainerMed(med)}
            currentUser={currentUser}
          />
        ) : activeTab === "medicines" ? (
          <MedicationsPage onOpenExplainer={(med) => setExplainerMed(med)} onNavigate={setActiveTab} />
        ) : activeTab === "inventory" ? (
          <InventoryPage />
        ) : activeTab === "schedule" ? (
          <SchedulePage />
        ) : activeTab === "symptoms" ? (
          <SymptomsPage onNavigateToReview={() => setActiveTab("reports")} />
        ) : activeTab === "safety" ? (
          <SafetyPage />
        ) : activeTab === "adherence" ? (
          <AdherencePage onNavigate={setActiveTab} />
        ) : activeTab === "caregiver" ? (
          <CaregiverPage onNavigate={setActiveTab} />
        ) : activeTab === "doctor" ? (
          <DoctorPage onNavigate={setActiveTab} />
        ) : activeTab === "scanner" ? (
          <PrescriptionPage onPlanUpdated={() => setActiveTab("medicines")} onNavigate={setActiveTab} />
        ) : activeTab === "reports" ? (
          <ReportsPage currentUser={currentUser} />
        ) : activeTab === "card" ? (
          <EmergencyCardPage />
        ) : activeTab === "privacy" ? (
          <PrivacyPage />
        ) : activeTab === "settings" ? (
          <SettingsPage />
        ) : null}
      </main>

      {/* Medical Safety Disclaimer Footer */}
      <MedicalDisclaimerBanner />

      {/* Modals & Overlays */}
      <VoiceAssistantModal
        isOpen={isVoiceOpen}
        onClose={() => setIsVoiceOpen(false)}
      />

      <NotificationCenter
        isOpen={isNotifsOpen}
        onClose={() => setIsNotifsOpen(false)}
      />

      <MedicineExplainerModal
        isOpen={Boolean(explainerMed)}
        onClose={() => setExplainerMed(null)}
        medication={explainerMed}
      />

      <MedicalDisclaimerModal
        isOpen={isDisclaimerOpen}
        onClose={() => setIsDisclaimerOpen(false)}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={(user) => {
          setCurrentUser(user);
          if (user.role === "doctor") setActiveTab("doctor");
          else if (user.role === "caregiver") setActiveTab("caregiver");
          else setActiveTab("home");
        }}
        currentRole={currentUser?.role}
      />

      {/* Real-time Caregiver Dose Nudge Alert Modal */}
      <CaregiverNudgeAlertModal
        isOpen={Boolean(activeNudge)}
        nudge={activeNudge}
        onClose={handleDismissNudge}
        onGoToSchedule={handleGoToSchedule}
      />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <SeniorModeProvider>
        <DemoProvider>
          <MediGuardContent />
        </DemoProvider>
      </SeniorModeProvider>
    </LanguageProvider>
  );
}
