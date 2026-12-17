import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  Calendar,
  Droplets,
  Leaf,
  Megaphone,
  ShieldAlert,
  Users,
  Zap,
} from 'lucide-react';
import { formatFirestoreDate } from '../lib/certificateDownload';
import { CATEGORY_LABELS, PRIORITY_LABELS, type AppLanguage } from '../lib/i18n';
import {
  ANNOUNCEMENT_CATEGORIES,
  type AnnouncementCategory,
  type AnnouncementPriority,
  type AnnouncementRecord,
  type BarangayMediaMap,
  type BarangaySettingsRecord,
} from '../types/barangay';

interface AnnouncementBoardSectionProps {
  lang: AppLanguage;
  announcements: AnnouncementRecord[];
  loading: boolean;
  isAdmin: boolean;
  browserPushPermission: NotificationPermission | 'unsupported';
  barangaySettings: BarangaySettingsRecord;
  barangayMedia: BarangayMediaMap;
  onRequestPushPermission: () => void;
  onSeedAdvisories: () => Promise<void>;
  onGoToAdminPublish: () => void;
}

function getCategoryIcon(category: AnnouncementCategory) {
  switch (category) {
    case 'Water Interruption':
      return <Droplets className="w-4 h-4 text-blue-700 shrink-0" />;
    case 'Power Advisory':
      return <Zap className="w-4 h-4 text-amber-600 shrink-0" />;
    case 'Sangguniang Barangay':
      return <Users className="w-4 h-4 text-slate-700 shrink-0" />;
    case 'Clean-Up Drive':
      return <Leaf className="w-4 h-4 text-emerald-700 shrink-0" />;
    case 'Health & Safety':
      return <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" />;
  }
}

function getPriorityLabel(priority: AnnouncementPriority, lang: AppLanguage) {
  const label = PRIORITY_LABELS[lang][priority];
  switch (priority) {
    case 'Urgent':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>{label}</span>
        </span>
      );
    case 'Advisory':
      return <span className="text-xs font-semibold text-amber-700">{label}</span>;
    case 'Community':
      return <span className="text-xs font-semibold text-emerald-700">{label}</span>;
  }
}

export function AnnouncementBoardSection({
  lang,
  announcements,
  loading,
  isAdmin,
  browserPushPermission,
  barangaySettings,
  barangayMedia,
  onRequestPushPermission,
  onSeedAdvisories,
  onGoToAdminPublish,
}: AnnouncementBoardSectionProps) {
  const isIlo = lang === 'ilo';
  const cleanupImageUrl = barangayMedia.cleanup.imageUrl;
  const cleanupCaption =
    barangayMedia.cleanup.caption ||
    (isIlo
      ? 'Dagiti umili nga agwalwalis iti kalsada bayat ti programa ti komunidad'
      : 'Residents sweeping neighborhood streets during community clean-up drive');
  const [categoryFilter, setCategoryFilter] = useState<'All' | AnnouncementCategory>(
    'All'
  );
  const [cleanupImgFailed, setCleanupImgFailed] = useState(false);
  useEffect(() => {
    setCleanupImgFailed(false);
  }, [cleanupImageUrl]);
  const [seeding, setSeeding] = useState(false);

  const filtered = useMemo(() => {
    if (categoryFilter === 'All') return announcements;
    return announcements.filter((a) => a.category === categoryFilter);
  }, [announcements, categoryFilter]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedAdvisories();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {isIlo
              ? 'Pisarra ti Pakaammo ti Barangay'
              : 'Barangay Announcement Board'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isIlo
              ? 'Dagus a pakaammo maipapan iti pannakaputed ti danum wenno koriente, miting ti Sangguniang Barangay, ken panagdalus iti komunidad.'
              : 'Real-time advisories for water and power interruptions, Sangguniang Barangay sessions, and neighborhood clean-up drives.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {browserPushPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={onRequestPushPermission}
              disabled={browserPushPermission === 'granted'}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                browserPushPermission === 'granted'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 cursor-default'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {browserPushPermission === 'granted' ? (
                <>
                  <Bell className="w-3.5 h-3.5 text-emerald-700" />
                  <span>
                    {isIlo ? 'Aktibo dagiti Live Alert' : 'Live Alerts Enabled'}
                  </span>
                </>
              ) : (
                <>
                  <BellOff className="w-3.5 h-3.5 text-slate-500" />
                  <span>
                    {isIlo
                      ? 'Umawat ti Push Alert'
                      : 'Subscribe to Push Alerts'}
                  </span>
                </>
              )}
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={onGoToAdminPublish}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg whitespace-nowrap cursor-pointer"
            >
              {isIlo ? 'Agipablaak ti Pakaammo' : 'Post Advisory'}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
        {(['All', ...ANNOUNCEMENT_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              categoryFilter === cat
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat === 'All'
              ? isIlo
                ? 'Amin'
                : 'All'
              : CATEGORY_LABELS[lang][cat]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl divide-y divide-slate-200">
          {loading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="h-24 bg-slate-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Megaphone className="w-9 h-9 text-slate-400 mx-auto" />
              <h2 className="font-display text-base font-bold text-slate-900">
                {announcements.length === 0
                  ? isIlo
                    ? 'Awan pay ti Naipablaak a Pakaammo'
                    : 'No Active Bulletins Posted Yet'
                  : isIlo
                  ? `Awan ti Pakaammo iti "${
                      categoryFilter === 'All'
                        ? 'Amin'
                        : CATEGORY_LABELS[lang][categoryFilter]
                    }"`
                  : `No Advisories Under "${categoryFilter}"`}
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {announcements.length === 0
                  ? isIlo
                    ? 'Dagiti opisyal nga abiso ti danum/koriente, miting ti Sangguniang Barangay, ken eskediul ti panagdalus nga ipablaak ti Sekretario ket agparang ditoy a dagus.'
                    : 'Official water/power advisories, Sangguniang Barangay notices, and clean-up schedules published by the Barangay Secretary appear here immediately.'
                  : isIlo
                  ? 'Padasen ti agsubli iti Amin a kategoria tapno makita dagiti dadduma a pakaammo.'
                  : 'Try switching back to All categories to view other community notices.'}
              </p>
              {isAdmin && announcements.length === 0 && (
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeed}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {seeding
                      ? isIlo
                        ? 'Ipabpablaak dagiti Pakaammo...'
                        : 'Publishing Advisories...'
                      : isIlo
                      ? 'Ipablaak dagiti Umuna a Pakaammo ti Barangay'
                      : 'Publish Initial Barangay Advisories'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            filtered.map((item) => (
              <article key={item.announcementId} className="p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-600">
                    {getCategoryIcon(item.category)}
                    <span className="font-semibold text-slate-900">
                      {CATEGORY_LABELS[lang][item.category]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.affectedAreas}</span>
                  </div>
                  {getPriorityLabel(item.priority, lang)}
                </div>

                <h2 className="font-display text-lg font-bold text-slate-900">
                  {item.title}
                </h2>

                <p className="text-sm text-slate-600 leading-relaxed">
                  {item.summary}
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{item.scheduleLabel}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {isIlo ? 'Impablaak ni ' : 'Posted by '}
                    {item.authorName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatFirestoreDate(item.publishedAt, lang)}
                  </span>
                </div>
              </article>
            ))
          )}
        </div>

        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
              {!cleanupImgFailed && cleanupImageUrl ? (
                <img
                  src={cleanupImageUrl}
                  alt={cleanupCaption}
                  referrerPolicy="no-referrer"
                  onError={() => setCleanupImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-100">
                  <Leaf className="w-10 h-10 text-emerald-700 mb-2" />
                  <p className="text-sm font-semibold text-slate-900">
                    {barangaySettings.cleanupTitle || 'Tapat Ko, Linis Ko'}
                  </p>
                </div>
              )}
            </div>
            <div className="p-5 space-y-2">
              <p className="text-xs font-semibold text-emerald-700">
                {barangaySettings.cleanupSchedule ||
                  (isIlo
                    ? 'Linawas a Panagdalus · Sabado 6:00 AM'
                    : 'Recurring Civic Drive · Saturdays 6:00 AM')}
              </p>
              <h3 className="font-display text-base font-bold text-slate-900">
                {barangaySettings.cleanupTitle ||
                  (isIlo
                    ? 'Programa a Tapat Ko, Linis Ko'
                    : 'Tapat Ko, Linis Ko Program')}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {barangaySettings.cleanupDescription ||
                  (isIlo
                    ? 'Pagtalinaeden a nadalus ti sangoanan ti balay ken ilasen dagiti recyclable sakbay a lumabas ti trak ti MRF iti alas-8 ti bigat.'
                    : 'Keep frontages clean and segregate recyclables before the 8:00 AM MRF collection truck passes each Purok.')}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900">
              {isIlo
                ? `Regular nga Eskediul ti ${barangaySettings.barangayName}`
                : `${barangaySettings.barangayName} Standing Schedules`}
            </h3>
            <dl className="divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-slate-600">
                  {isIlo ? 'Sesion ti Sanggunian' : 'Sangguniang Session'}
                </dt>
                <dd className="font-medium text-slate-900 text-right">
                  {barangaySettings.sessionSchedule || '1st & 3rd Tue, 2:00 PM'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-slate-600">
                  {isIlo ? 'Panangala ti Dokumento' : 'Document Claiming'}
                </dt>
                <dd className="font-medium text-slate-900 text-right">
                  {barangaySettings.officeHours}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-slate-600">
                  {isIlo ? 'Panagkappia ti Lupong' : 'Lupong Mediation'}
                </dt>
                <dd className="font-medium text-slate-900 text-right">
                  {barangaySettings.mediationSchedule || 'Wed & Fri, 9:00 AM – 4:00 PM'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-slate-600">
                  {isIlo ? 'Linia ti Emerhensia' : 'Barangay Emergency Desk'}
                </dt>
                <dd className="font-mono font-medium text-slate-900 text-right tabular-nums">
                  {barangaySettings.emergencyHotline || '(02) 8555-0199'}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
