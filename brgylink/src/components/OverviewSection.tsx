import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Building2,
  CreditCard,
  FileCheck2,
  Megaphone,
  Smartphone,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  DOCUMENT_CATALOG_BY_LANG,
  type AppLanguage,
} from '../lib/i18n';
import type {
  AnnouncementRecord,
  BarangayMediaMap,
  BarangaySettingsRecord,
  DocumentRequestRecord,
  DocumentType,
} from '../types/barangay';
import type { ActiveTab } from './TopNav';

interface OverviewSectionProps {
  lang: AppLanguage;
  requests: DocumentRequestRecord[];
  announcements: AnnouncementRecord[];
  isSignedIn: boolean;
  barangaySettings: BarangaySettingsRecord;
  barangayMedia: BarangayMediaMap;
  onStartRequest: (docType?: DocumentType) => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

export function OverviewSection({
  lang,
  requests,
  announcements,
  isSignedIn,
  barangaySettings,
  barangayMedia,
  onStartRequest,
  onNavigateTab,
}: OverviewSectionProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const isIlo = lang === 'ilo';
  const catalog = DOCUMENT_CATALOG_BY_LANG[lang];

  const heroImageUrl = barangayMedia.hero.imageUrl;
  useEffect(() => {
    setHeroImgFailed(false);
  }, [heroImageUrl]);
  const heroCaption =
    barangayMedia.hero.caption ||
    (isIlo
      ? `Sentro ti Serbisio Publiko ti ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince}`
      : `${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince} Public Service Center`);

  const activeCount = requests.filter(
    (r) => r.status === 'Submitted' || r.status === 'Processing'
  ).length;
  const readyCount = requests.filter(
    (r) => r.status === 'Ready for Pickup' || r.status === 'Approved for Download'
  ).length;

  const urgentAnnouncement =
    announcements.find((a) => a.priority === 'Urgent') || announcements[0];

  return (
    <div className="space-y-10">
      {/* Urgent Civic Advisory Strip (only when live announcement exists) */}
      {urgentAnnouncement && (
        <div className="bg-slate-900 text-white rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <Megaphone className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-sm text-slate-100 truncate">
              <span className="font-semibold text-amber-300">
                {CATEGORY_LABELS[lang][urgentAnnouncement.category]}:
              </span>{' '}
              {urgentAnnouncement.title}
              <span className="hidden md:inline text-slate-300">
                {' '}
                · {urgentAnnouncement.scheduleLabel}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('advisories')}
            className="text-xs font-semibold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isIlo ? 'Basaen ti Pakaammo' : 'Read Advisory'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between bg-white/95 border border-slate-200 rounded-2xl p-6 sm:p-10">
          <div className="space-y-5">
            <p className="text-xs font-medium text-slate-500">
              {barangaySettings.heroKicker ||
                (isIlo
                  ? `${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince} · Opisina ti E-Dokumento ken Kiddaw`
                  : `${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince} · Official E-Document & Request Hub`)}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight text-balance">
              {barangaySettings.heroHeadline ||
                (isIlo
                  ? 'Agkiddaw kadagiti dokumento ti barangay nga awan ti panagpila idiay hall.'
                  : 'Request barangay documents without lining up at the hall.')}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              {barangaySettings.heroDescription ||
                (isIlo
                  ? 'Ipila ti Barangay Clearance, Sertipiko ti Kinakurapay, Panagindeg, wenno Blotter Report ditoy selpon wenno kompiuter. Mangipatulod ti balido nga ID, agbayad babaen ti GCash wenno cash inton alaen, ken maawat ti dagus a pakaammo.'
                  : 'File your Barangay Clearance, Certificate of Indigency, Residency, or Blotter Report directly from your phone or computer. Upload a valid ID, settle fees via GCash or cash on pickup, and receive real-time release notifications.')}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onStartRequest()}
                className="px-5 py-3 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
              >
                <span>
                  {isIlo ? 'Mangirugi ti Kiddaw' : 'Start Document Request'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('tracker')}
                className="px-4 py-3 text-sm font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isSignedIn
                  ? isIlo
                    ? `Dagiti Kiddawko (${activeCount} maar-aramid · ${readyCount} nakasaganan)`
                    : `My Requests (${activeCount} active · ${readyCount} ready)`
                  : isIlo
                  ? 'Kitaen ti Kasasaad ti Kiddaw'
                  : 'Track Existing Request'}
              </button>
            </div>
          </div>

          {/* 3-step compact process */}
          <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Smartphone className="w-4 h-4 text-blue-800 shrink-0" />
                <span>{isIlo ? '01. Retrato ti ID' : '01. Upload ID Photo'}</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {isIlo
                  ? 'Mangala ti nalawag a retrato ti 1 a balido nga ID manipud iti kameram.'
                  : 'Snap a clear photo of 1 valid ID right from your smartphone camera.'}
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <CreditCard className="w-4 h-4 text-blue-800 shrink-0" />
                <span>
                  {isIlo ? '02. E-Wallet wenno Cash' : '02. E-Wallet or Cash'}
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {isIlo
                  ? 'Agbayad babaen ti GCash/Maya wenno pilien ti Bayad Inton Alaen.'
                  : 'Drop clearance fees via GCash/Maya or choose Cash on Pickup.'}
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Bell className="w-4 h-4 text-blue-800 shrink-0" />
                <span>
                  {isIlo ? '03. Dagus a Pakaammo' : '03. Live Status Alerts'}
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {isIlo
                  ? 'Maawat ti abiso no nakasaganan idiay Window 1 wenno para ma-download.'
                  : 'Get notified when ready for Window 1 pickup or digital download.'}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 min-h-[300px] lg:min-h-[420px] bg-slate-100">
          {!heroImgFailed && heroImageUrl ? (
            <img
              src={heroImageUrl}
              alt={heroCaption}
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-100 to-slate-200">
              <Building2 className="w-12 h-12 text-blue-900 mb-3" />
              <p className="font-display font-semibold text-slate-900">
                {barangaySettings.hallName}
              </p>
              <p className="text-sm text-slate-600 mt-1">
                {isIlo
                  ? 'Sentro ti Serbisio Publiko ken E-Dokumento'
                  : 'Public Service & E-Document Registry'}
              </p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-6">
            <p className="text-sm font-semibold text-white">{heroCaption}</p>
            <p className="text-xs text-slate-200 mt-0.5 tabular-nums">
              {barangaySettings.officeHours}
              {barangaySettings.pickupWindows
                ? ` · ${barangaySettings.pickupWindows}`
                : ''}
            </p>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Document Catalog & Fee Strip */}
      <section aria-labelledby="catalog-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2
              id="catalog-heading"
              className="font-display text-xl font-bold text-slate-900"
            >
              {isIlo
                ? 'Dagiti Dokumento ti Barangay ken Opisyal a Bayad'
                : 'Standard Barangay Documents & Official Fees'}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              {isIlo
                ? 'Pumili ti dokumento iti baba tapno mapunno a dagus ti pormas ti kiddaw.'
                : 'Select a document below to pre-fill your online request form.'}
            </p>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {barangaySettings.ordinanceLabel ||
              (isIlo
                ? 'Ordenansa ti Rentas ti Barangay Blg. 2026-04'
                : 'Barangay Revenue Ordinance No. 2026-04')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-2xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
          {catalog.map((item) => (
            <div key={item.type} className="p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <FileCheck2 className="w-5 h-5 text-blue-800 shrink-0 mt-0.5" />
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {item.fee === 0
                      ? isIlo
                        ? 'Libre (₱0.00)'
                        : 'Free (₱0.00)'
                      : `₱${item.fee.toFixed(2)}`}
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {item.label}
                  </h3>
                  <p className="text-xs font-medium text-slate-500 mt-0.5">
                    {item.sublabel}
                  </p>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="text-xs text-slate-500 space-y-1">
                  <p>
                    <span className="font-medium text-slate-700">
                      {isIlo ? 'Proseso:' : 'Turnaround:'}
                    </span>{' '}
                    {item.processingTime}
                  </p>
                  <p>
                    <span className="font-medium text-slate-700">
                      {isIlo ? 'Panangited:' : 'Release:'}
                    </span>{' '}
                    {item.delivery}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartRequest(item.type)}
                  className="w-full px-3.5 py-2 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
                >
                  {isIlo ? 'Agkiddaw' : `Request ${item.type.split(' ')[0]}`}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
