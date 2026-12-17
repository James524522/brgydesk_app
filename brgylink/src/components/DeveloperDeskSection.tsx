import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  Code2,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatFirestoreDate } from '../lib/certificateDownload';
import type { AppLanguage } from '../lib/i18n';
import { compressMediaImage } from '../lib/imageCompression';
import {
  DEFAULT_BARANGAY_MEDIA,
  DEFAULT_BARANGAY_SETTINGS,
  type BarangayMediaMap,
  type BarangayMediaSlot,
  type BarangaySettingsRecord,
  type ManagerAccessRequestRecord,
  type ManagerRecord,
  type ManagerRole,
  type PortalConfigRecord,
} from '../types/barangay';

type DevSubTab = 'managers' | 'info' | 'media';

interface DeveloperDeskSectionProps {
  lang: AppLanguage;
  developerEmail: string;
  managers: ManagerRecord[];
  managerAccessRequests: ManagerAccessRequestRecord[];
  portalConfig: PortalConfigRecord | null;
  totalRequestsCount: number;
  barangaySettings: BarangaySettingsRecord;
  barangayMedia: BarangayMediaMap;
  onAssignManager: (payload: {
    uid: string;
    displayName: string;
    role: ManagerRole;
    contactLabel: string;
  }) => Promise<void>;
  onRemoveManager: (uid: string) => Promise<void>;
  onRejectManagerRequest: (uid: string) => Promise<void>;
  onSyncAllRequests: () => Promise<void>;
  onSaveBarangaySettings: (
    payload: Omit<BarangaySettingsRecord, 'settingId' | 'updatedByUid' | 'updatedAt'>
  ) => Promise<void>;
  onResetBarangaySettings: () => Promise<void>;
  onSaveBarangayMedia: (
    slot: BarangayMediaSlot,
    imageUrl: string,
    caption: string
  ) => Promise<void>;
  onResetBarangayMedia: (slot: BarangayMediaSlot) => Promise<void>;
}

const ROLE_LABELS: Record<AppLanguage, Record<ManagerRole, string>> = {
  ilo: {
    manager: 'Manager ti Barangay',
    secretary: 'Sekretario ti Barangay',
    captain: 'Punong Barangay',
    staff: 'Staff ti Hall',
  },
  en: {
    manager: 'Barangay Manager',
    secretary: 'Barangay Secretary',
    captain: 'Punong Barangay',
    staff: 'Hall Staff',
  },
};

const MEDIA_SLOT_META: Record<
  BarangayMediaSlot,
  {
    titleEn: string;
    titleIlo: string;
    descEn: string;
    descIlo: string;
    aspectClass: string;
    maxEdge: number;
  }
> = {
  hero: {
    titleEn: 'Overview Hero Background Photo',
    titleIlo: 'Pangserrek a Ladawan ti Barangay (Hero)',
    descEn: 'Displayed prominently on the right side of the Overview landing split.',
    descIlo: 'Makita iti sangoanan a benneg ti Pakabuklan (Overview).',
    aspectClass: 'aspect-[16/10]',
    maxEdge: 1280,
  },
  backdrop: {
    titleEn: 'Full Portal Page Background',
    titleIlo: 'Ladawan iti Likud ti Entero a Portal',
    descEn: 'Subtle ambient wallpaper rendered behind the portal canvas with a readability scrim.',
    descIlo: 'Maikabil kas naulimek a ladawan iti likud ti portal nga addaan nalawag a scrim.',
    aspectClass: 'aspect-[16/10]',
    maxEdge: 1440,
  },
  cleanup: {
    titleEn: 'Community Program Card Image',
    titleIlo: 'Ladawan ti Programa ti Komunidad',
    descEn: 'Shown beside the Barangay Announcement Board (Clean-up Drive card).',
    descIlo: 'Makita iti abay ti Pisarra ti Pakaammo (Tapat Ko, Linis Ko).',
    aspectClass: 'aspect-[4/3]',
    maxEdge: 1080,
  },
  seal: {
    titleEn: 'Official Barangay Seal',
    titleIlo: 'Opisyal a Selyo ti Barangay',
    descEn: 'Printed at the top-left of issued digital clearances and certificates.',
    descIlo: 'Mai-print kadagiti opisyal a digital a sertipiko ken palubos.',
    aspectClass: 'aspect-square max-w-[160px]',
    maxEdge: 640,
  },
};

export function DeveloperDeskSection({
  lang,
  developerEmail,
  managers,
  managerAccessRequests,
  portalConfig,
  totalRequestsCount,
  barangaySettings,
  barangayMedia,
  onAssignManager,
  onRemoveManager,
  onRejectManagerRequest,
  onSyncAllRequests,
  onSaveBarangaySettings,
  onResetBarangaySettings,
  onSaveBarangayMedia,
  onResetBarangayMedia,
}: DeveloperDeskSectionProps) {
  const isIlo = lang === 'ilo';
  const [subTab, setSubTab] = useState<DevSubTab>('managers');

  // Manager assignment states
  const [manualUid, setManualUid] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualRole, setManualRole] = useState<ManagerRole>('manager');
  const [manualContact, setManualContact] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [submittingManual, setSubmittingManual] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Barangay Info editor states
  const [infoForm, setInfoForm] = useState({
    barangayName: barangaySettings.barangayName,
    municipalityProvince: barangaySettings.municipalityProvince,
    hallName: barangaySettings.hallName,
    officeHours: barangaySettings.officeHours,
    pickupWindows: barangaySettings.pickupWindows,
    treasuryGcashNumber: barangaySettings.treasuryGcashNumber,
    treasuryAccountLabel: barangaySettings.treasuryAccountLabel,
    emergencyHotline: barangaySettings.emergencyHotline,
    punongBarangayName: barangaySettings.punongBarangayName,
    ordinanceLabel: barangaySettings.ordinanceLabel,
    sessionSchedule: barangaySettings.sessionSchedule,
    mediationSchedule: barangaySettings.mediationSchedule,
    heroKicker: barangaySettings.heroKicker,
    heroHeadline: barangaySettings.heroHeadline,
    heroDescription: barangaySettings.heroDescription,
    cleanupTitle: barangaySettings.cleanupTitle,
    cleanupSchedule: barangaySettings.cleanupSchedule,
    cleanupDescription: barangaySettings.cleanupDescription,
    puroksText: barangaySettings.puroks.join('\n'),
  });
  const [savingInfo, setSavingInfo] = useState(false);

  // Media slot editor states
  const [mediaDrafts, setMediaDrafts] = useState<BarangayMediaMap>(barangayMedia);
  const [busyMediaSlot, setBusyMediaSlot] = useState<BarangayMediaSlot | null>(null);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setInfoForm({
      barangayName: barangaySettings.barangayName,
      municipalityProvince: barangaySettings.municipalityProvince,
      hallName: barangaySettings.hallName,
      officeHours: barangaySettings.officeHours,
      pickupWindows: barangaySettings.pickupWindows,
      treasuryGcashNumber: barangaySettings.treasuryGcashNumber,
      treasuryAccountLabel: barangaySettings.treasuryAccountLabel,
      emergencyHotline: barangaySettings.emergencyHotline,
      punongBarangayName: barangaySettings.punongBarangayName,
      ordinanceLabel: barangaySettings.ordinanceLabel,
      sessionSchedule: barangaySettings.sessionSchedule,
      mediationSchedule: barangaySettings.mediationSchedule,
      heroKicker: barangaySettings.heroKicker,
      heroHeadline: barangaySettings.heroHeadline,
      heroDescription: barangaySettings.heroDescription,
      cleanupTitle: barangaySettings.cleanupTitle,
      cleanupSchedule: barangaySettings.cleanupSchedule,
      cleanupDescription: barangaySettings.cleanupDescription,
      puroksText: barangaySettings.puroks.join('\n'),
    });
  }, [barangaySettings]);

  useEffect(() => {
    setMediaDrafts(barangayMedia);
  }, [barangayMedia]);

  const handleApprovePending = async (req: ManagerAccessRequestRecord) => {
    setFeedback(null);
    setBusyUid(req.uid);
    try {
      await onAssignManager({
        uid: req.uid,
        displayName: req.applicantName,
        role: 'manager',
        contactLabel: req.contactInfo || req.roleTitle,
      });
      setFeedback({
        type: 'success',
        text: isIlo
          ? `Naaprobaran ni ${req.applicantName} kas Manager ti Barangay ket makitanan amin a kiddaw.`
          : `Approved ${req.applicantName} as Barangay Manager. All requests are now routed to them.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : isIlo
            ? 'Saan a naaprobaran ti aplikasion.'
            : 'Unable to approve manager request.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleRejectPending = async (req: ManagerAccessRequestRecord) => {
    setFeedback(null);
    setBusyUid(req.uid);
    try {
      await onRejectManagerRequest(req.uid);
    } finally {
      setBusyUid(null);
    }
  };

  const handleRemoveManager = async (mgr: ManagerRecord) => {
    setFeedback(null);
    setBusyUid(mgr.uid);
    try {
      await onRemoveManager(mgr.uid);
      setFeedback({
        type: 'success',
        text: isIlo
          ? `Naikkat ti pammalubos ni ${mgr.displayName} kas Manager.`
          : `Removed Manager access for ${mgr.displayName}.`,
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleManualAssign = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!manualUid.trim() || !manualName.trim()) {
      setFeedback({
        type: 'error',
        text: isIlo
          ? 'Ikabil ti User ID (UID) ken Nagan ti Manager.'
          : 'Please enter both the User ID (UID) and Manager Name.',
      });
      return;
    }

    setSubmittingManual(true);
    try {
      await onAssignManager({
        uid: manualUid,
        displayName: manualName,
        role: manualRole,
        contactLabel: manualContact,
      });
      setManualUid('');
      setManualName('');
      setManualContact('');
      setFeedback({
        type: 'success',
        text: isIlo
          ? 'Naidulin ti baro a Manager ken naited ti aksesna kadagiti kiddaw.'
          : 'New Barangay Manager assigned and synced to all resident requests.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : isIlo
            ? 'Saan a naidulin ti Manager.'
            : 'Failed to assign Manager.',
      });
    } finally {
      setSubmittingManual(false);
    }
  };

  const handleSyncRequests = async () => {
    setFeedback(null);
    setSyncing(true);
    try {
      await onSyncAllRequests();
      setFeedback({
        type: 'success',
        text: isIlo
          ? 'Na-sync amin a kiddaw kadagiti aktibo a Manager.'
          : 'All document requests synced with active Manager accounts.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveInfo = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSavingInfo(true);
    try {
      const puroks = infoForm.puroksText
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      await onSaveBarangaySettings({
        barangayName: infoForm.barangayName,
        municipalityProvince: infoForm.municipalityProvince,
        hallName: infoForm.hallName,
        officeHours: infoForm.officeHours,
        pickupWindows: infoForm.pickupWindows,
        treasuryGcashNumber: infoForm.treasuryGcashNumber,
        treasuryAccountLabel: infoForm.treasuryAccountLabel,
        emergencyHotline: infoForm.emergencyHotline,
        punongBarangayName: infoForm.punongBarangayName,
        ordinanceLabel: infoForm.ordinanceLabel,
        sessionSchedule: infoForm.sessionSchedule,
        mediationSchedule: infoForm.mediationSchedule,
        heroKicker: infoForm.heroKicker,
        heroHeadline: infoForm.heroHeadline,
        heroDescription: infoForm.heroDescription,
        cleanupTitle: infoForm.cleanupTitle,
        cleanupSchedule: infoForm.cleanupSchedule,
        cleanupDescription: infoForm.cleanupDescription,
        puroks: puroks.length > 0 ? puroks : DEFAULT_BARANGAY_SETTINGS.puroks,
      });
      setFeedback({
        type: 'success',
        text: isIlo
          ? 'Naidulin ken naipablaak a dagus ti baro nga impormasion ti barangay.'
          : 'Barangay information saved and updated live across the portal.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : isIlo
            ? 'Saan a naidulin ti impormasion ti barangay.'
            : 'Unable to save barangay information.',
      });
    } finally {
      setSavingInfo(false);
    }
  };

  const handleResetInfo = async () => {
    setFeedback(null);
    setSavingInfo(true);
    try {
      await onResetBarangaySettings();
      setFeedback({
        type: 'success',
        text: isIlo
          ? 'Naisubli ti orihinal nga impormasion ti Barangay Santa Rosa, Bangued.'
          : 'Restored default Barangay Santa Rosa, Bangued information.',
      });
    } finally {
      setSavingInfo(false);
    }
  };

  const handleUploadSlotFile = async (
    slot: BarangayMediaSlot,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedback(null);
    setBusyMediaSlot(slot);
    try {
      const meta = MEDIA_SLOT_META[slot];
      const compressed = await compressMediaImage(file, meta.maxEdge, 325000);
      setMediaDrafts((prev) => ({
        ...prev,
        [slot]: {
          ...prev[slot],
          imageUrl: compressed.dataUrl,
        },
      }));
      await onSaveBarangayMedia(slot, compressed.dataUrl, mediaDrafts[slot].caption);
      setFeedback({
        type: 'success',
        text: isIlo
          ? `Naipablaak ti baro a ladawan para iti "${meta.titleIlo}".`
          : `Uploaded and saved "${meta.titleEn}" live across the app.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : isIlo
            ? 'Saan a naipablaak ti ladawan.'
            : 'Failed to process or upload image.',
      });
    } finally {
      setBusyMediaSlot(null);
    }
  };

  const handleSaveSlot = async (slot: BarangayMediaSlot) => {
    setFeedback(null);
    setBusyMediaSlot(slot);
    try {
      await onSaveBarangayMedia(
        slot,
        mediaDrafts[slot].imageUrl,
        mediaDrafts[slot].caption
      );
      setFeedback({
        type: 'success',
        text: isIlo
          ? `Naidulin ti ladawan ken kapsion ti "${MEDIA_SLOT_META[slot].titleIlo}".`
          : `Saved image and caption for "${MEDIA_SLOT_META[slot].titleEn}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : isIlo
            ? 'Saan a naidulin ti ladawan.'
            : 'Unable to save media slot.',
      });
    } finally {
      setBusyMediaSlot(null);
    }
  };

  const handleResetSlot = async (slot: BarangayMediaSlot) => {
    setFeedback(null);
    setBusyMediaSlot(slot);
    try {
      await onResetBarangayMedia(slot);
      setMediaDrafts((prev) => ({
        ...prev,
        [slot]: DEFAULT_BARANGAY_MEDIA[slot],
      }));
      setFeedback({
        type: 'success',
        text: isIlo
          ? `Naisubli ti orihinal a ladawan para iti "${MEDIA_SLOT_META[slot].titleIlo}".`
          : `Restored default image for "${MEDIA_SLOT_META[slot].titleEn}".`,
      });
    } finally {
      setBusyMediaSlot(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-900 inline-flex items-center gap-1.5">
            <Code2 className="w-3.5 h-3.5" />
            <span>
              {isIlo ? 'Panel ti Debeloper' : 'App Developer Console'} ·{' '}
              {developerEmail}
            </span>
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 mt-1">
            {isIlo
              ? 'Panangimanehar ti Debeloper · Akses, Impormasion ken Ladawan'
              : 'Developer Controls · Managers, Barangay Info & Images'}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            {isIlo
              ? 'Sika ti debeloper ti app. Mabalinmo ditoy ti agdutok kadagiti Manager, mangbalbaliw kadagiti detalye ti barangay, ken mangsukat kadagiti ladawan ti likud.'
              : 'Manage Barangay Manager access, edit official Barangay details, and customize background images and seals live across the portal.'}
          </p>
        </div>

        <button
          type="button"
          disabled={syncing}
          onClick={handleSyncRequests}
          className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          <span>
            {syncing
              ? isIlo
                ? 'Isin-sync...'
                : 'Syncing...'
              : isIlo
              ? 'I-sync ti Akses dagiti Kiddaw'
              : 'Sync Requests Routing'}
          </span>
        </button>
      </div>

      {/* Non-PII summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-2xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5 space-y-1">
          <p className="text-xs text-slate-500">
            {isIlo ? 'Aktibo a Manager' : 'Active Barangay Managers'}
          </p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {managers.length}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-slate-500">
            {isIlo ? 'Agur-uray nga Aplikasion' : 'Pending Manager Requests'}
          </p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {managerAccessRequests.length}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-slate-500">
            {isIlo ? 'Amin a Kiddaw iti Sistema' : 'Total Requests in System'}
          </p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {totalRequestsCount}
          </p>
        </div>
      </div>

      {/* Developer Console Sub-navigation */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto w-fit max-w-full">
        <button
          type="button"
          onClick={() => {
            setSubTab('managers');
            setFeedback(null);
          }}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'managers'
              ? 'bg-white text-slate-900 shadow-xs font-semibold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>{isIlo ? 'Dagiti Manager' : 'Managers & Access'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSubTab('info');
            setFeedback(null);
          }}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'info'
              ? 'bg-white text-slate-900 shadow-xs font-semibold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>{isIlo ? 'Impormasion ti Barangay' : 'Barangay Info'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSubTab('media');
            setFeedback(null);
          }}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
            subTab === 'media'
              ? 'bg-white text-slate-900 shadow-xs font-semibold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>{isIlo ? 'Dagiti Ladawan ti Likud' : 'Background Images'}</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: MANAGERS & ACCESS */}
      {subTab === 'managers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* Pending Manager Access Requests */}
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-slate-900">
                  {isIlo
                    ? 'Dagiti Agkidkiddaw ti Akses a Manager'
                    : 'Pending Manager Access Requests'}
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {managerAccessRequests.length}
                </span>
              </div>

              {managerAccessRequests.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 leading-relaxed">
                  {isIlo
                    ? 'Awan pay ti nag-apply nga agbalin a Manager. Ibaga iti opisial ti barangay a sumrek iti app ket pindutenna ti "Akses ti Manager ti Barangay" iti baba ti panid.'
                    : 'No pending applications yet. Ask your Barangay Secretary or Manager to sign in and tap "Barangay Manager Access" in the footer to request access.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {managerAccessRequests.map((req) => (
                    <div
                      key={req.uid}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="text-sm font-bold text-slate-900">
                          {req.applicantName}
                        </p>
                        <p className="text-xs text-slate-600">
                          {req.roleTitle}
                          {req.contactInfo ? ` · ${req.contactInfo}` : ''}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 truncate">
                          UID: {req.uid}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyUid === req.uid}
                          onClick={() => handleApprovePending(req)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {busyUid === req.uid ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>{isIlo ? 'Aprobaran' : 'Approve'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === req.uid}
                          onClick={() => handleRejectPending(req)}
                          className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {isIlo ? 'Paglikudan' : 'Decline'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Active Managers List */}
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-slate-900">
                  {isIlo
                    ? 'Dagiti Aktibo a Manager ti Barangay'
                    : 'Authorized Barangay Managers'}
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {portalConfig?.managerUids?.length ?? managers.length} / 10
                </span>
              </div>

              {managers.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 leading-relaxed">
                  {isIlo
                    ? `Awan pay ti nadutokan a Manager ti ${barangaySettings.barangayName}. Agdutok ti maysa iti kannawan wenno aprobaran ti aplikasion iti ngato.`
                    : `No Barangay Manager is assigned yet for ${barangaySettings.barangayName}. Approve an application above or add a Manager UID on the right.`}
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {managers.map((mgr) => (
                    <div
                      key={mgr.uid}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {mgr.displayName}
                          </p>
                        </div>
                        <p className="text-xs text-slate-600">
                          {ROLE_LABELS[lang][mgr.role] || mgr.role}
                          {mgr.contactLabel ? ` · ${mgr.contactLabel}` : ''}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 truncate">
                          UID: {mgr.uid} ·{' '}
                          {formatFirestoreDate(mgr.createdAt, lang)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={busyUid === mgr.uid}
                        onClick={() => handleRemoveManager(mgr)}
                        className="px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-lg inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isIlo ? 'Ikkaten' : 'Revoke'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Assign Manager Manually + How-To Guide */}
          <div className="lg:col-span-5 space-y-6">
            <form
              onSubmit={handleManualAssign}
              className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
            >
              <h2 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-blue-900" />
                <span>
                  {isIlo
                    ? 'Mangidutok ti Manager Babaen ti UID'
                    : 'Assign Manager by User ID (UID)'}
                </span>
              </h2>

              <div className="space-y-1.5">
                <label
                  htmlFor="manual-mgr-uid"
                  className="block text-xs font-medium text-slate-700"
                >
                  Firebase User ID (UID)
                </label>
                <input
                  id="manual-mgr-uid"
                  type="text"
                  required
                  value={manualUid}
                  onChange={(e) => setManualUid(e.target.value)}
                  placeholder="e.g. aBcDeFg12345..."
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="manual-mgr-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Nagan ti Manager' : 'Manager Name'}
                </label>
                <input
                  id="manual-mgr-name"
                  type="text"
                  required
                  maxLength={120}
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder={
                    isIlo ? 'kas koma: Sec. Elena D. Cruz' : 'e.g. Sec. Elena D. Cruz'
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-mgr-role"
                    className="block text-xs font-medium text-slate-700"
                  >
                    {isIlo ? 'Takem' : 'Role'}
                  </label>
                  <select
                    id="manual-mgr-role"
                    value={manualRole}
                    onChange={(e) => setManualRole(e.target.value as ManagerRole)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="manager">{ROLE_LABELS[lang].manager}</option>
                    <option value="secretary">{ROLE_LABELS[lang].secretary}</option>
                    <option value="captain">{ROLE_LABELS[lang].captain}</option>
                    <option value="staff">{ROLE_LABELS[lang].staff}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-mgr-contact"
                    className="block text-xs font-medium text-slate-700"
                  >
                    {isIlo ? 'Selpon wenno Email' : 'Mobile or Email'}
                  </label>
                  <input
                    id="manual-mgr-contact"
                    type="text"
                    maxLength={120}
                    value={manualContact}
                    onChange={(e) => setManualContact(e.target.value)}
                    placeholder="0917..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingManual}
                className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {submittingManual ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserPlus className="w-3.5 h-3.5" />
                )}
                <span>
                  {isIlo ? 'Idutok kas Manager' : 'Assign as Barangay Manager'}
                </span>
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 text-xs text-slate-600">
              <h3 className="font-display text-sm font-bold text-slate-900">
                {isIlo
                  ? 'Kasano nga Umakar ti Akses iti Pudno a Manager'
                  : 'How to Hand Off Management to the Barangay Manager'}
              </h3>
              <ol className="space-y-2 list-decimal pl-4 leading-relaxed">
                {isIlo ? (
                  <>
                    <li>
                      Lukatan ti Manager ti BaranggayDesk ken sumrek babaen ti numero
                      ti selponna wenno Google.
                    </li>
                    <li>
                      Pindutenna ti <strong>Akses ti Manager ti Barangay</strong> iti
                      baba ti panid ket ipatulodna ti naganna.
                    </li>
                    <li>
                      Agparang ti kiddawna ditoy panelmo—pindutem laeng ti{' '}
                      <strong>Aprobaran</strong> tapno makitana a dagus amin a
                      kiddaw dagiti umili.
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      The Barangay Manager opens BaranggayDesk and signs in using
                      their mobile number or Google.
                    </li>
                    <li>
                      They tap <strong>Barangay Manager Access</strong> in the footer
                      and submit their name and position.
                    </li>
                    <li>
                      Their request appears here—tap <strong>Approve</strong> and
                      they immediately gain the Manager Desk tab to see all resident
                      requests.
                    </li>
                  </>
                )}
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BARANGAY INFO EDITOR */}
      {subTab === 'info' && (
        <form
          onSubmit={handleSaveInfo}
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {isIlo
                  ? 'Opisyal nga Impormasion ti Barangay'
                  : 'Official Barangay Information'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {isIlo
                  ? 'Aniaman a balbaliwam ditoy ket maipablaak a dagus iti Pakabuklan, Pormas ti Kiddaw, Pakaammo, ken Digital a Sertipiko.'
                  : 'Updates here reflect live across the Overview, Request Form, Advisories, Footer, and Issued Digital Certificates.'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingInfo}
                onClick={handleResetInfo}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isIlo ? 'Isubli ti Orihinal' : 'Reset Defaults'}</span>
              </button>
              <button
                type="submit"
                disabled={savingInfo}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {savingInfo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>
                  {isIlo ? 'Idulin ti Impormasion' : 'Save Barangay Info'}
                </span>
              </button>
            </div>
          </div>

          {/* Identity & Signatory */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              {isIlo
                ? '1. Nagan ti Barangay, Hall ken Signatorio'
                : '1. Barangay Identity & Certificate Signatory'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Nagan ti Barangay' : 'Barangay Name'}
                </label>
                <input
                  id="brgy-name"
                  type="text"
                  required
                  maxLength={120}
                  value={infoForm.barangayName}
                  onChange={(e) =>
                    setInfoForm((prev) => ({ ...prev, barangayName: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-muni"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Ili ken Probinsia' : 'Municipality & Province'}
                </label>
                <input
                  id="brgy-muni"
                  type="text"
                  required
                  maxLength={120}
                  value={infoForm.municipalityProvince}
                  onChange={(e) =>
                    setInfoForm((prev) => ({
                      ...prev,
                      municipalityProvince: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-hall"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Nagan ti Barangay Hall' : 'Barangay Hall Name / Address'}
                </label>
                <input
                  id="brgy-hall"
                  type="text"
                  required
                  maxLength={160}
                  value={infoForm.hallName}
                  onChange={(e) =>
                    setInfoForm((prev) => ({ ...prev, hallName: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-captain"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo
                    ? 'Nagan ti Punong Barangay (iti Sertipiko)'
                    : 'Punong Barangay Name (on Certificates)'}
                </label>
                <input
                  id="brgy-captain"
                  type="text"
                  required
                  maxLength={120}
                  value={infoForm.punongBarangayName}
                  onChange={(e) =>
                    setInfoForm((prev) => ({
                      ...prev,
                      punongBarangayName: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Treasury, Contact & Schedules */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              {isIlo
                ? '2. Tesoreria, Emerhensia ken Oras ti Opisina'
                : '2. Treasury E-Wallet, Hotline & Office Hours'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-gcash"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo
                    ? 'Numero ti GCash / Maya ti Tesoreria'
                    : 'Treasury GCash / Maya Number'}
                </label>
                <input
                  id="brgy-gcash"
                  type="text"
                  maxLength={40}
                  value={infoForm.treasuryGcashNumber}
                  onChange={(e) =>
                    setInfoForm((prev) => ({
                      ...prev,
                      treasuryGcashNumber: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-treasury-label"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Nagan ti Account ti Tesoreria' : 'Treasury Account Label'}
                </label>
                <input
                  id="brgy-treasury-label"
                  type="text"
                  maxLength={120}
                  value={infoForm.treasuryAccountLabel}
                  onChange={(e) =>
                    setInfoForm((prev) => ({
                      ...prev,
                      treasuryAccountLabel: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-hotline"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Linia ti Emerhensia' : 'Emergency Desk Hotline'}
                </label>
                <input
                  id="brgy-hotline"
                  type="text"
                  maxLength={40}
                  value={infoForm.emergencyHotline}
                  onChange={(e) =>
                    setInfoForm((prev) => ({
                      ...prev,
                      emergencyHotline: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-hours"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Oras ti Opisina / Panangala' : 'Office / Pickup Hours'}
                </label>
                <input
                  id="brgy-hours"
                  type="text"
                  required
                  maxLength={120}
                  value={infoForm.officeHours}
                  onChange={(e) =>
                    setInfoForm((prev) => ({ ...prev, officeHours: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-windows"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Dagiti Window ti Serbisio' : 'Service Windows Label'}
                </label>
                <input
                  id="brgy-windows"
                  type="text"
                  maxLength={160}
                  value={infoForm.pickupWindows}
                  onChange={(e) =>
                    setInfoForm((prev) => ({ ...prev, pickupWindows: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-ordinance"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Ordenansa ti Bayad' : 'Revenue Ordinance Label'}
                </label>
                <input
                  id="brgy-ordinance"
                  type="text"
                  maxLength={140}
                  value={infoForm.ordinanceLabel}
                  onChange={(e) =>
                    setInfoForm((prev) => ({ ...prev, ordinanceLabel: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-session"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Eskediul ti Sanggunian' : 'Sangguniang Session Schedule'}
                </label>
                <input
                  id="brgy-session"
                  type="text"
                  maxLength={120}
                  value={infoForm.sessionSchedule}
                  onChange={(e) =>
                    setInfoForm((prev) => ({ ...prev, sessionSchedule: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="brgy-mediation"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Eskediul ti Lupong' : 'Lupong Mediation Schedule'}
                </label>
                <input
                  id="brgy-mediation"
                  type="text"
                  maxLength={120}
                  value={infoForm.mediationSchedule}
                  onChange={(e) =>
                    setInfoForm((prev) => ({
                      ...prev,
                      mediationSchedule: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Puroks & Custom Portal Texts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">
                {isIlo
                  ? '3. Dagiti Purok / Sona (1 kada linia)'
                  : '3. Puroks / Zones List (1 per line)'}
              </h3>
              <textarea
                rows={7}
                value={infoForm.puroksText}
                onChange={(e) =>
                  setInfoForm((prev) => ({ ...prev, puroksText: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              />
              <p className="text-xs text-slate-500">
                {isIlo
                  ? 'Agparang dagitoy iti listaan ti Purok no agkiddaw dagiti umili.'
                  : 'Residents select from this list when filing a document request.'}
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">
                {isIlo
                  ? '4. Mensahe iti Pakabuklan ken Programa ti Komunidad (Opsyonal)'
                  : '4. Custom Portal Headlines & Community Program (Optional)'}
              </h3>

              <div className="space-y-1.5">
                <label
                  htmlFor="hero-headline"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo
                    ? 'Paulo ti Pakabuklan (bay-an a blanko para iti orihinal a teksto)'
                    : 'Hero Headline Override (leave blank for bilingual default)'}
                </label>
                <input
                  id="hero-headline"
                  type="text"
                  maxLength={200}
                  value={infoForm.heroHeadline}
                  onChange={(e) =>
                    setInfoForm((prev) => ({ ...prev, heroHeadline: e.target.value }))
                  }
                  placeholder={
                    isIlo
                      ? 'kas koma: Napardas a Serbisio iti Barangay Santa Rosa'
                      : 'e.g. Fast & Transparent Service for Barangay Santa Rosa'
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="hero-desc"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo
                    ? 'Ababa a Deskripsion iti Sangoanan (Opsyonal)'
                    : 'Hero Description Override (Optional)'}
                </label>
                <textarea
                  id="hero-desc"
                  rows={2}
                  maxLength={400}
                  value={infoForm.heroDescription}
                  onChange={(e) =>
                    setInfoForm((prev) => ({ ...prev, heroDescription: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="cleanup-title"
                    className="block text-xs font-medium text-slate-700"
                  >
                    {isIlo ? 'Titulo ti Programa' : 'Community Program Title'}
                  </label>
                  <input
                    id="cleanup-title"
                    type="text"
                    maxLength={140}
                    value={infoForm.cleanupTitle}
                    onChange={(e) =>
                      setInfoForm((prev) => ({ ...prev, cleanupTitle: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="cleanup-schedule"
                    className="block text-xs font-medium text-slate-700"
                  >
                    {isIlo ? 'Eskediul ti Programa' : 'Program Schedule'}
                  </label>
                  <input
                    id="cleanup-schedule"
                    type="text"
                    maxLength={120}
                    value={infoForm.cleanupSchedule}
                    onChange={(e) =>
                      setInfoForm((prev) => ({
                        ...prev,
                        cleanupSchedule: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: BACKGROUND IMAGES & SEAL EDITOR */}
      {subTab === 'media' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {(['hero', 'backdrop', 'cleanup', 'seal'] as BarangayMediaSlot[]).map((slot) => {
            const meta = MEDIA_SLOT_META[slot];
            const draft = mediaDrafts[slot];
            const isBusy = busyMediaSlot === slot;
            const inputId = `upload-media-${slot}`;

            return (
              <div
                key={slot}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900">
                        {isIlo ? meta.titleIlo : meta.titleEn}
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {isIlo ? meta.descIlo : meta.descEn}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleResetSlot(slot)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{isIlo ? 'Orihinal' : 'Default'}</span>
                    </button>
                  </div>

                  {/* Preview Area */}
                  <div
                    className={`${meta.aspectClass} w-full rounded-xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center`}
                  >
                    {draft.imageUrl ? (
                      <img
                        src={draft.imageUrl}
                        alt={draft.caption || meta.titleEn}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full ${
                          slot === 'seal' ? 'object-contain p-2 bg-white' : 'object-cover'
                        }`}
                      />
                    ) : (
                      <div className="p-6 text-center space-y-1.5 text-slate-500">
                        <ImageIcon className="w-8 h-8 mx-auto text-slate-400" />
                        <p className="text-xs font-medium">
                          {isIlo
                            ? 'Awan pay ti naisaad a ladawan iti likud'
                            : 'No background wallpaper set (clean light canvas)'}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Upload File or Paste URL */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id={inputId}
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUploadSlotFile(slot, e)}
                        className="hidden"
                      />
                      <label
                        htmlFor={inputId}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isIlo ? 'Ag-upload ti Baro a Ladawan' : 'Upload Photo'}
                        </span>
                      </label>
                      <span className="text-[11px] text-slate-500">
                        {isIlo
                          ? 'Automatiko a mapabassit & maipablaak'
                          : 'Auto-compressed & saved live'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`url-${slot}`}
                        className="block text-xs font-medium text-slate-700"
                      >
                        {isIlo ? 'Wenno Ikabil ti Image URL' : 'Or Paste Image URL'}
                      </label>
                      <input
                        id={`url-${slot}`}
                        type="text"
                        value={
                          draft.imageUrl.startsWith('data:')
                            ? ''
                            : draft.imageUrl
                        }
                        onChange={(e) =>
                          setMediaDrafts((prev) => ({
                            ...prev,
                            [slot]: { ...prev[slot], imageUrl: e.target.value },
                          }))
                        }
                        placeholder={
                          draft.imageUrl.startsWith('data:')
                            ? isIlo
                              ? 'Naka-upload a file (mangikabil ti URL no kayat a sukatan)'
                              : 'Custom uploaded photo active (paste URL to replace)'
                            : 'https://...'
                        }
                        className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`caption-${slot}`}
                        className="block text-xs font-medium text-slate-700"
                      >
                        {isIlo ? 'Kapsion / Deskripsion' : 'Caption / Alt Description'}
                      </label>
                      <input
                        id={`caption-${slot}`}
                        type="text"
                        maxLength={160}
                        value={draft.caption}
                        onChange={(e) =>
                          setMediaDrafts((prev) => ({
                            ...prev,
                            [slot]: { ...prev[slot], caption: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSaveSlot(slot)}
                  className="w-full px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  {isBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isIlo ? 'Idulin daytoy a Ladawan' : 'Save Image Settings'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
