import { Component, type ErrorInfo, type ReactNode, useEffect, useState } from 'react';
import { Bell, Globe, X } from 'lucide-react';
import { AdminDeskSection } from './components/AdminDeskSection';
import { AnnouncementBoardSection } from './components/AnnouncementBoardSection';
import { CertificateModal } from './components/CertificateModal';
import { DeveloperDeskSection } from './components/DeveloperDeskSection';
import { ManagerAccessModal } from './components/ManagerAccessModal';
import { OverviewSection } from './components/OverviewSection';
import { PhoneSignInModal } from './components/PhoneSignInModal';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallButton';
import { RequestFormSection } from './components/RequestFormSection';
import { RequestTrackerSection } from './components/RequestTrackerSection';
import { TopNav, type ActiveTab } from './components/TopNav';
import { useBrgyLinkData } from './hooks/useBrgyLinkData';
import { signInWithGoogle, signOutUser } from './lib/firebase';
import type { AppLanguage } from './lib/i18n';
import {
  DEVELOPER_EMAIL,
  type DocumentRequestRecord,
  type DocumentType,
} from './types/barangay';

const LANG_STORAGE_KEY = 'baranggaydesk_lang';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('BaranggayDesk boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full space-y-4 text-center">
            <h1 className="font-display text-lg font-bold text-slate-900">
              Saan a maikarga / Unable to load view
            </h1>
            <p className="text-sm text-slate-600">
              Adda temporario a parikut iti koneksion. Paki-reload ti panid. / A
              temporary connection issue occurred. Please reload the page.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              Reload BaranggayDesk
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function BrgyLinkShell() {
  const {
    user,
    isDeveloper,
    isManager,
    publicProfile,
    privateInfo,
    requests,
    requestsLoading,
    pendingManagerRequestsCount,
    announcements,
    announcementsLoading,
    notifications,
    unreadNotificationsCount,
    liveToast,
    dismissToast,
    browserPushPermission,
    requestPushPermission,
    portalConfig,
    managers,
    managerAccessRequests,
    myManagerAccessRequest,
    devTotalRequestsCount,
    barangaySettings,
    barangayMedia,
    redirectAuthError,
    clearRedirectAuthError,
    submitDocumentRequest,
    submitResidentPaymentReference,
    cancelResidentRequest,
    managerUpdateRequest,
    managerCreateAnnouncement,
    managerDeleteAnnouncement,
    managerSeedInitialAdvisories,
    developerAssignManager,
    developerRemoveManager,
    developerRejectManagerRequest,
    developerSyncAllRequests,
    developerSaveBarangaySettings,
    developerResetBarangaySettings,
    developerSaveBarangayMedia,
    developerResetBarangayMedia,
    submitManagerAccessRequest,
    cancelManagerAccessRequest,
    markNotificationRead,
    markAllNotificationsRead,
  } = useBrgyLinkData();

  const [lang, setLang] = useState<AppLanguage>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'ilo') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'ilo';
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    document.title = `BaranggayDesk — ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince}`;
  }, [barangaySettings.barangayName, barangaySettings.municipalityProvince]);

  const [backdropFailed, setBackdropFailed] = useState(false);
  const backdropUrl = barangayMedia.backdrop.imageUrl.trim();
  useEffect(() => {
    setBackdropFailed(false);
  }, [backdropUrl]);

  const isIlo = lang === 'ilo';

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [preselectedDocType, setPreselectedDocType] = useState<
    DocumentType | undefined
  >(undefined);
  const [adminSubTab, setAdminSubTab] = useState<'queue' | 'publish'>('queue');
  const [certificatePreviewReq, setCertificatePreviewReq] =
    useState<DocumentRequestRecord | null>(null);
  const [signInModalOpen, setSignInModalOpen] = useState(false);
  const [managerAccessOpen, setManagerAccessOpen] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);
  const visibleAuthFeedback = authFeedback || redirectAuthError;

  const handleSignIn = () => {
    setAuthFeedback(null);
    setSignInModalOpen(true);
  };

  const handleStaffGoogleSignIn = async () => {
    setAuthFeedback(null);
    await signInWithGoogle();
  };

  const handleSignOut = async () => {
    await signOutUser();
    if (activeTab === 'admin' || activeTab === 'developer') {
      setActiveTab('overview');
    }
  };

  const handleStartRequest = (docType?: DocumentType) => {
    setPreselectedDocType(docType);
    setActiveTab('request');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTab = (tab: ActiveTab) => {
    if (tab === 'admin' && !isManager) {
      setActiveTab('overview');
      return;
    }
    if (tab === 'developer' && !isDeveloper) {
      setActiveTab('overview');
      return;
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {backdropUrl && !backdropFailed && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
        >
          <img
            src={backdropUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-slate-50/88 backdrop-blur-[1px]" />
        </div>
      )}

      <div className="relative z-10 min-h-screen flex flex-col">
        <TopNav
          lang={lang}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          user={user}
          isManager={isManager}
          isDeveloper={isDeveloper}
          pendingManagerCount={pendingManagerRequestsCount}
          unreadCount={unreadNotificationsCount}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />

        {/* Live Push Alert Banner */}
        {liveToast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 max-w-sm w-full bg-slate-900 text-white border border-slate-700 rounded-xl p-4 shadow-lg flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <Bell className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-semibold text-white">{liveToast.title}</p>
                <p className="text-slate-300 leading-relaxed">{liveToast.body}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissToast}
              aria-label={isIlo ? 'Ikkaten ti pakaammo' : 'Dismiss notification'}
              className="text-slate-400 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {/* Workspace Language & Install Bar (keeps TopBar strictly 3-zone) */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
            <p className="text-xs text-slate-600">
              {isIlo
                ? `${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince} · Pagsasao ti Portal: Ilocano / English`
                : `${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince} · Portal Language: English / Ilocano`}
            </p>
          <div className="inline-flex flex-wrap items-center gap-2.5">
            <PWAInstallButton lang={lang} />
            <div className="inline-flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 text-slate-500" />
              <div
                role="group"
                aria-label="Language switcher"
                className="inline-flex items-center gap-1 p-0.5 bg-slate-200/80 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => setLang('ilo')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    lang === 'ilo'
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Ilocano
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    lang === 'en'
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          </div>
        </div>

        {visibleAuthFeedback && (
          <div
            role="alert"
            className="mb-6 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900 flex items-center justify-between gap-3"
          >
            <span>{visibleAuthFeedback}</span>
            <button
              type="button"
              onClick={() => {
                setAuthFeedback(null);
                clearRedirectAuthError();
              }}
              className="text-amber-800 hover:text-amber-950 font-semibold cursor-pointer"
            >
              {isIlo ? 'Irikep' : 'Dismiss'}
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewSection
            lang={lang}
            requests={requests}
            announcements={announcements}
            isSignedIn={Boolean(user)}
            barangaySettings={barangaySettings}
            barangayMedia={barangayMedia}
            onStartRequest={handleStartRequest}
            onNavigateTab={handleSelectTab}
          />
        )}

        {activeTab === 'request' && (
          <RequestFormSection
            lang={lang}
            user={user}
            publicProfile={publicProfile}
            privateInfo={privateInfo}
            barangaySettings={barangaySettings}
            initialDocType={preselectedDocType}
            onSignIn={handleSignIn}
            onSubmitRequest={submitDocumentRequest}
            onRequestCreated={() => {
              setActiveTab('tracker');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'tracker' && (
          <RequestTrackerSection
            lang={lang}
            user={user}
            requests={requests}
            requestsLoading={requestsLoading}
            notifications={notifications}
            browserPushPermission={browserPushPermission}
            barangaySettings={barangaySettings}
            onRequestPushPermission={requestPushPermission}
            onSignIn={handleSignIn}
            onStartNewRequest={() => handleStartRequest()}
            onSubmitPaymentReference={submitResidentPaymentReference}
            onCancelRequest={cancelResidentRequest}
            onMarkNotificationRead={markNotificationRead}
            onMarkAllNotificationsRead={markAllNotificationsRead}
            onOpenCertificate={(req) => setCertificatePreviewReq(req)}
          />
        )}

        {activeTab === 'advisories' && (
          <AnnouncementBoardSection
            lang={lang}
            announcements={announcements}
            loading={announcementsLoading}
            isAdmin={isManager}
            browserPushPermission={browserPushPermission}
            barangaySettings={barangaySettings}
            barangayMedia={barangayMedia}
            onRequestPushPermission={requestPushPermission}
            onSeedAdvisories={managerSeedInitialAdvisories}
            onGoToAdminPublish={() => {
              setAdminSubTab('publish');
              setActiveTab('admin');
            }}
          />
        )}

        {activeTab === 'admin' && isManager && (
          <AdminDeskSection
            lang={lang}
            requests={requests}
            announcements={announcements}
            barangaySettings={barangaySettings}
            initialSubTab={adminSubTab}
            onUpdateRequest={managerUpdateRequest}
            onCreateAnnouncement={managerCreateAnnouncement}
            onDeleteAnnouncement={managerDeleteAnnouncement}
          />
        )}

        {activeTab === 'developer' && isDeveloper && (
          <DeveloperDeskSection
            lang={lang}
            developerEmail={user?.email || DEVELOPER_EMAIL}
            managers={managers}
            managerAccessRequests={managerAccessRequests}
            portalConfig={portalConfig}
            totalRequestsCount={devTotalRequestsCount}
            barangaySettings={barangaySettings}
            barangayMedia={barangayMedia}
            onAssignManager={developerAssignManager}
            onRemoveManager={developerRemoveManager}
            onRejectManagerRequest={developerRejectManagerRequest}
            onSyncAllRequests={developerSyncAllRequests}
            onSaveBarangaySettings={developerSaveBarangaySettings}
            onResetBarangaySettings={developerResetBarangaySettings}
            onSaveBarangayMedia={developerSaveBarangayMedia}
            onResetBarangayMedia={developerResetBarangayMedia}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white/95 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="font-semibold text-slate-800">
              {isIlo
                ? `BaranggayDesk · Sentro ti E-Dokumento ken Kiddaw ti ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince}`
                : `BaranggayDesk · ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince} E-Document & Request Hub`}
            </p>
            <p>
              {isIlo
                ? `${barangaySettings.hallName} · ${barangaySettings.officeHours} · GCash ti Tesoreria: ${barangaySettings.treasuryGcashNumber}`
                : `${barangaySettings.hallName} · ${barangaySettings.officeHours} · Treasury GCash: ${barangaySettings.treasuryGcashNumber}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleSelectTab('request')}
              className="hover:text-slate-900 cursor-pointer"
            >
              {isIlo ? 'Agkiddaw ti Dokumento' : 'Request Document'}
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('tracker')}
              className="hover:text-slate-900 cursor-pointer"
            >
              {isIlo ? 'Kitaen ti Kasasaad' : 'Track Status'}
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('advisories')}
              className="hover:text-slate-900 cursor-pointer"
            >
              {isIlo ? 'Pakaammo' : 'Advisories'}
            </button>
            <button
              type="button"
              onClick={() => setManagerAccessOpen(true)}
              className="font-medium text-blue-900 hover:underline cursor-pointer"
            >
              {isIlo
                ? 'Akses ti Manager ti Barangay'
                : 'Barangay Manager Access'}
            </button>
          </div>
        </div>
      </footer>

      <CertificateModal
        lang={lang}
        request={certificatePreviewReq}
        barangaySettings={barangaySettings}
        barangayMedia={barangayMedia}
        onClose={() => setCertificatePreviewReq(null)}
      />

      <PhoneSignInModal
        open={signInModalOpen}
        lang={lang}
        onClose={() => setSignInModalOpen(false)}
        onSuccess={() => setAuthFeedback(null)}
        onStaffGoogleSignIn={handleStaffGoogleSignIn}
      />

      <ManagerAccessModal
        open={managerAccessOpen}
        lang={lang}
        user={user}
        isManager={isManager}
        isDeveloper={isDeveloper}
        pendingRequest={myManagerAccessRequest}
        barangaySettings={barangaySettings}
        onClose={() => setManagerAccessOpen(false)}
        onOpenSignIn={handleSignIn}
        onSubmitApplication={submitManagerAccessRequest}
        onCancelApplication={cancelManagerAccessRequest}
      />

      <OfflineIndicator lang={lang} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrgyLinkShell />
    </AppErrorBoundary>
  );
}
