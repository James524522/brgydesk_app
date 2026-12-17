import { useEffect, useState, type FormEvent } from 'react';
import {
  BellRing,
  CheckCircle2,
  Eye,
  Loader2,
  Megaphone,
  Phone,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { formatFirestoreDate } from '../lib/certificateDownload';
import {
  CATEGORY_LABELS,
  DOC_TYPE_LABELS,
  DOC_TYPE_SUBHEADINGS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type AppLanguage,
} from '../lib/i18n';
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_PRIORITIES,
  FIELD_LIMITS,
  PAYMENT_STATUSES,
  REQUEST_STATUSES,
  type AnnouncementCategory,
  type AnnouncementPriority,
  type AnnouncementRecord,
  type BarangaySettingsRecord,
  type DocumentRequestRecord,
  type PaymentStatus,
  type RequestStatus,
} from '../types/barangay';
import type { CreateAnnouncementPayload } from '../hooks/useBrgyLinkData';

interface AdminDeskSectionProps {
  lang: AppLanguage;
  requests: DocumentRequestRecord[];
  announcements: AnnouncementRecord[];
  barangaySettings: BarangaySettingsRecord;
  initialSubTab?: 'queue' | 'publish';
  onUpdateRequest: (
    req: DocumentRequestRecord,
    updates: {
      status: RequestStatus;
      paymentStatus: PaymentStatus;
      staffRemarks: string;
    }
  ) => Promise<void>;
  onCreateAnnouncement: (payload: CreateAnnouncementPayload) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
}

export function AdminDeskSection({
  lang,
  requests,
  announcements,
  barangaySettings,
  initialSubTab = 'queue',
  onUpdateRequest,
  onCreateAnnouncement,
  onDeleteAnnouncement,
}: AdminDeskSectionProps) {
  const isIlo = lang === 'ilo';
  const [subTab, setSubTab] = useState<'queue' | 'publish'>(initialSubTab);
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'waiting' | 'ready' | 'closed'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);

  const [editStatus, setEditStatus] = useState<RequestStatus>('Processing');
  const [editPayStatus, setEditPayStatus] = useState<PaymentStatus>('Unpaid');
  const [editRemarks, setEditRemarks] = useState('');
  const [savingUpdate, setSavingUpdate] = useState(false);
  const [updateSavedNotice, setUpdateSavedNotice] = useState(false);

  const [annTitle, setAnnTitle] = useState('');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>(
    'Water Interruption'
  );
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>('Urgent');
  const [annAreas, setAnnAreas] = useState('');
  const [annSchedule, setAnnSchedule] = useState('');
  const [annSummary, setAnnSummary] = useState('');
  const [publishingAnn, setPublishingAnn] = useState(false);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const waitingCount = requests.filter(
    (r) => r.status === 'Submitted' || r.paymentStatus === 'Pending Verification'
  ).length;

  const filteredRequests = requests.filter((r) => {
    if (statusFilter === 'waiting') {
      if (
        r.status !== 'Submitted' &&
        r.status !== 'Processing' &&
        r.paymentStatus !== 'Pending Verification'
      ) {
        return false;
      }
    } else if (statusFilter === 'ready') {
      if (
        r.status !== 'Ready for Pickup' &&
        r.status !== 'Approved for Download'
      ) {
        return false;
      }
    } else if (statusFilter === 'closed') {
      if (r.status !== 'Completed' && r.status !== 'Cancelled') {
        return false;
      }
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.controlNumber.toLowerCase().includes(q) ||
      r.residentName.toLowerCase().includes(q) ||
      r.contactNumber.toLowerCase().includes(q) ||
      r.documentType.toLowerCase().includes(q) ||
      DOC_TYPE_LABELS[lang][r.documentType].toLowerCase().includes(q)
    );
  });

  const selectedRequest =
    filteredRequests.find((r) => r.requestId === selectedReqId) ||
    filteredRequests[0] ||
    null;

  useEffect(() => {
    if (selectedRequest) {
      setEditStatus(selectedRequest.status);
      setEditPayStatus(selectedRequest.paymentStatus);
      setEditRemarks(selectedRequest.staffRemarks || '');
      setUpdateSavedNotice(false);
    }
  }, [selectedRequest?.requestId]);

  const handleSaveRequestUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    setSavingUpdate(true);
    setUpdateSavedNotice(false);
    try {
      await onUpdateRequest(selectedRequest, {
        status: editStatus,
        paymentStatus: editPayStatus,
        staffRemarks: editRemarks,
      });
      setUpdateSavedNotice(true);
    } finally {
      setSavingUpdate(false);
    }
  };

  const handlePublishAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annSummary.trim()) return;
    setPublishingAnn(true);
    try {
      await onCreateAnnouncement({
        title: annTitle,
        category: annCategory,
        summary: annSummary,
        affectedAreas: annAreas || (isIlo ? 'Amin a Purok' : 'All Puroks'),
        scheduleLabel:
          annSchedule || (isIlo ? 'Epektibo a Dagus' : 'Effective Immediately'),
        priority: annPriority,
      });
      setAnnTitle('');
      setAnnAreas('');
      setAnnSchedule('');
      setAnnSummary('');
    } finally {
      setPublishingAnn(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {isIlo
              ? `Opisina ti Manager ti ${barangaySettings.barangayName}`
              : `${barangaySettings.barangayName} Manager Desk`}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isIlo
              ? 'Kitaen a dagus no adda baro a kiddaw dagiti umili, beripikaren dagiti ID ken numero ti selpon, ken i-update ti kasasaad.'
              : 'Monitor incoming resident requests, view all requests with contact numbers and IDs, and update processing statuses.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('queue')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'queue'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isIlo ? 'Amin a Kiddaw' : 'All Requests'} ({requests.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('publish')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'publish'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isIlo ? 'Mangipablaak ti Pakaammo' : 'Broadcast Advisory'} (
            {announcements.length})
          </button>
        </div>
      </div>

      {waitingCount > 0 && (
        <div
          role="status"
          className="bg-blue-950 text-white rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <BellRing className="w-4 h-4 text-amber-400 shrink-0" />
            <p className="text-xs sm:text-sm font-medium tabular-nums">
              {isIlo
                ? `Adda ${waitingCount} a kiddaw ti umili nga agur-uray iti aksion wenno beripikasion ti bayad.`
                : `${waitingCount} incoming resident request${
                    waitingCount === 1 ? ' is' : 's are'
                  } waiting for review or payment verification.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubTab('queue');
              setStatusFilter('waiting');
            }}
            className="text-xs font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            {isIlo ? 'Kitaen dagiti Agur-uray →' : 'Filter Waiting Requests →'}
          </button>
        </div>
      )}

      {subTab === 'queue' ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
              {(
                [
                  { id: 'all', label: isIlo ? 'Amin' : 'All' },
                  { id: 'waiting', label: isIlo ? 'Baro / Agur-uray' : 'Waiting / New' },
                  { id: 'ready', label: isIlo ? 'Nakasaganan' : 'Ready' },
                  { id: 'closed', label: isIlo ? 'Nalpasen' : 'Completed' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === f.id
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isIlo
                    ? 'Biroken ti nagan, selpon, wenno control no...'
                    : 'Search name, phone, or control no...'
                }
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              />
            </div>
          </div>

          {filteredRequests.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-600">
              {isIlo
                ? 'Awan ti kiddaw a masarakan iti pila.'
                : 'No resident requests found in the queue.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Control No.</th>
                        <th className="py-3 px-4">
                          {isIlo ? 'Umili' : 'Resident'}
                        </th>
                        <th className="py-3 px-4">
                          {isIlo ? 'Kasasaad' : 'Status'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {filteredRequests.map((req) => {
                        const selected = selectedRequest?.requestId === req.requestId;
                        return (
                          <tr
                            key={req.requestId}
                            onClick={() => setSelectedReqId(req.requestId)}
                            className={`cursor-pointer transition-colors ${
                              selected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3 px-4 font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                              {req.controlNumber}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-slate-900">
                                {req.residentName}
                              </p>
                              <p className="text-slate-600">
                                {DOC_TYPE_LABELS[lang][req.documentType]} ·{' '}
                                {DOC_TYPE_SUBHEADINGS[lang][req.documentType]}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-medium text-slate-700 whitespace-nowrap">
                              {STATUS_LABELS[lang][req.status]}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {selectedRequest && (
                <form
                  onSubmit={handleSaveRequestUpdate}
                  className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
                >
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
                    <div>
                      <p className="font-mono text-xs text-slate-500 tabular-nums">
                        {selectedRequest.controlNumber} ·{' '}
                        {formatFirestoreDate(selectedRequest.createdAt, lang)}
                      </p>
                      <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                        {selectedRequest.residentName}
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-2">
                        <span>{selectedRequest.purok}</span>
                        <span aria-hidden="true">·</span>
                        <a
                          href={`tel:${selectedRequest.contactNumber}`}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-blue-900 hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{selectedRequest.contactNumber}</span>
                        </a>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <p className="font-semibold text-slate-800">
                      {DOC_TYPE_LABELS[lang][selectedRequest.documentType]} (
                      {DOC_TYPE_SUBHEADINGS[lang][selectedRequest.documentType]}) —{' '}
                      {isIlo ? 'Rason:' : 'Purpose:'}
                    </p>
                    <p className="text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      {selectedRequest.purpose}
                    </p>
                    {selectedRequest.incidentDetails && (
                      <p className="text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
                        <strong>
                          {isIlo ? 'Salaysay ti Pasamak:' : 'Incident Narrative:'}
                        </strong>{' '}
                        {selectedRequest.incidentDetails}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-slate-600" />
                      <span>
                        {isIlo ? 'Naipatulod nga ID' : 'Uploaded ID'}:{' '}
                        {selectedRequest.idType} ({selectedRequest.idNumber})
                      </span>
                    </p>
                    <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100 max-h-56 flex items-center justify-center">
                      <img
                        src={selectedRequest.idImageDataUrl}
                        alt={
                          isIlo
                            ? `ID nga impatulod ni ${selectedRequest.residentName}`
                            : `ID submitted by ${selectedRequest.residentName}`
                        }
                        className="max-h-56 w-auto object-contain"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="admin-req-status"
                        className="block text-xs font-medium text-slate-700"
                      >
                        {isIlo ? 'Kasasaad ti Kiddaw' : 'Request Status'}
                      </label>
                      <select
                        id="admin-req-status"
                        value={editStatus}
                        onChange={(e) =>
                          setEditStatus(e.target.value as RequestStatus)
                        }
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        {REQUEST_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_LABELS[lang][s]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="admin-pay-status"
                        className="block text-xs font-medium text-slate-700"
                      >
                        {isIlo ? 'Bayad' : 'Payment'} (
                        {PAYMENT_METHOD_LABELS[lang][selectedRequest.paymentMethod]}
                        {selectedRequest.paymentReference
                          ? ` · Ref: ${selectedRequest.paymentReference}`
                          : ''}
                        )
                      </label>
                      <select
                        id="admin-pay-status"
                        value={editPayStatus}
                        onChange={(e) =>
                          setEditPayStatus(e.target.value as PaymentStatus)
                        }
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        {PAYMENT_STATUSES.map((p) => (
                          <option key={p} value={p}>
                            {PAYMENT_STATUS_LABELS[lang][p]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-remarks"
                      className="block text-xs font-medium text-slate-700"
                    >
                      {isIlo
                        ? 'Palagip para iti Umili (mairaman iti push notification)'
                        : 'Remarks for Resident (included in push notification)'}
                    </label>
                    <input
                      id="admin-remarks"
                      type="text"
                      maxLength={FIELD_LIMITS.staffRemarksMax}
                      value={editRemarks}
                      onChange={(e) => setEditRemarks(e.target.value)}
                      placeholder={
                        isIlo
                          ? 'kas koma: Naiberipika ti bayad. Nakasaganan idiay Window 1.'
                          : 'e.g. Verified GCash payment. Ready at Window 1 or download copy.'
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    {updateSavedNotice ? (
                      <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {isIlo
                            ? 'Naidulin ken napakaammuan ti umili'
                            : 'Updated & resident notified'}
                        </span>
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      disabled={savingUpdate}
                      className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {savingUpdate ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isIlo
                          ? 'Idulin ken Pakaammuan ti Umili'
                          : 'Save & Notify Resident'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePublishAnnouncement}
            className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-blue-900" />
              <span>
                {isIlo
                  ? 'Mangipablaak ti Dagus a Pakaammo'
                  : 'Publish Real-Time Advisory'}
              </span>
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="ann-title"
                className="block text-xs font-medium text-slate-700"
              >
                {isIlo ? 'Paulo ti Pakaammo' : 'Headline'}
              </label>
              <input
                id="ann-title"
                type="text"
                required
                maxLength={FIELD_LIMITS.announcementTitleMax}
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder={
                  isIlo
                    ? 'kas koma: Nakaeskediul a Pannakaputed ti Danum iti Purok 2'
                    : 'e.g. Scheduled Water Interruption along Purok 2 & 3'
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="ann-cat"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Kategoria' : 'Category'}
                </label>
                <select
                  id="ann-cat"
                  value={annCategory}
                  onChange={(e) =>
                    setAnnCategory(e.target.value as AnnouncementCategory)
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  {ANNOUNCEMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[lang][c]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ann-prio"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Lebel ti Prioridad' : 'Priority Level'}
                </label>
                <select
                  id="ann-prio"
                  value={annPriority}
                  onChange={(e) =>
                    setAnnPriority(e.target.value as AnnouncementPriority)
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  {ANNOUNCEMENT_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_LABELS[lang][p]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="ann-areas"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo
                    ? 'Maapektaran a Lugar / Pakaangayan'
                    : 'Affected Areas / Venue'}
                </label>
                <input
                  id="ann-areas"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.affectedAreasMax}
                  value={annAreas}
                  onChange={(e) => setAnnAreas(e.target.value)}
                  placeholder={
                    isIlo
                      ? 'kas koma: Purok 1, Purok 2 ken Plasa'
                      : 'e.g. Purok 1, Purok 2 & Plaza'
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ann-schedule"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Petsa ken Oras' : 'Date & Time Schedule'}
                </label>
                <input
                  id="ann-schedule"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.scheduleLabelMax}
                  value={annSchedule}
                  onChange={(e) => setAnnSchedule(e.target.value)}
                  placeholder={
                    isIlo
                      ? 'kas koma: Biernes · 9:00 AM – 2:00 PM'
                      : 'e.g. Friday · 9:00 AM – 2:00 PM'
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ann-summary"
                className="block text-xs font-medium text-slate-700"
              >
                {isIlo ? 'Detalye ti Pakaammo' : 'Advisory Details'}
              </label>
              <textarea
                id="ann-summary"
                rows={4}
                required
                minLength={10}
                maxLength={FIELD_LIMITS.announcementSummaryMax}
                value={annSummary}
                onChange={(e) => setAnnSummary(e.target.value)}
                placeholder={
                  isIlo
                    ? 'Isurat dagiti nalawag a bilin para kadagiti maapektaran nga umili...'
                    : 'Provide clear instructions for affected residents...'
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={publishingAnn}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {publishingAnn ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>
                {isIlo ? 'Ipablaak ti Pakaammo' : 'Broadcast Advisory'}
              </span>
            </button>
          </form>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl divide-y divide-slate-200">
            <div className="p-4 bg-slate-50 rounded-t-2xl">
              <h3 className="font-display text-sm font-bold text-slate-900">
                {isIlo
                  ? 'Dagiti Naipablaak a Pakaammo Ita'
                  : 'Active Published Advisories'}
              </h3>
            </div>
            {announcements.length === 0 ? (
              <p className="p-6 text-xs text-slate-500">
                {isIlo
                  ? 'Awan pay ti naipablaak a pakaammo.'
                  : 'No advisories published yet.'}
              </p>
            ) : (
              announcements.map((a) => (
                <div
                  key={a.announcementId}
                  className="p-4 flex items-start justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-900">{a.title}</p>
                    <p className="text-slate-500">
                      {CATEGORY_LABELS[lang][a.category]} · {a.scheduleLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteAnnouncement(a.announcementId)}
                    aria-label={
                      isIlo
                        ? `Ikkaten ti pakaammo a ${a.title}`
                        : `Delete advisory ${a.title}`
                    }
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
