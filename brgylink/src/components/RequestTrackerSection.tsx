import { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  PackageCheck,
  Search,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatFirestoreDate } from '../lib/certificateDownload';
import {
  DOC_TYPE_LABELS,
  DOC_TYPE_SUBHEADINGS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  STATUS_LABELS,
  type AppLanguage,
} from '../lib/i18n';
import {
  FIELD_LIMITS,
  type BarangaySettingsRecord,
  type DocumentRequestRecord,
  type RequestStatus,
  type ResidentNotificationRecord,
} from '../types/barangay';

interface RequestTrackerSectionProps {
  lang: AppLanguage;
  user: User | null;
  requests: DocumentRequestRecord[];
  requestsLoading: boolean;
  notifications: ResidentNotificationRecord[];
  browserPushPermission: NotificationPermission | 'unsupported';
  barangaySettings: BarangaySettingsRecord;
  onRequestPushPermission: () => void;
  onSignIn: () => void;
  onStartNewRequest: () => void;
  onSubmitPaymentReference: (
    req: DocumentRequestRecord,
    method: 'GCash' | 'Maya' | 'Cash on Pickup',
    reference: string
  ) => Promise<void>;
  onCancelRequest: (req: DocumentRequestRecord) => Promise<void>;
  onMarkNotificationRead: (id: string) => Promise<void>;
  onMarkAllNotificationsRead: () => Promise<void>;
  onOpenCertificate: (req: DocumentRequestRecord) => void;
}

type FilterBucket = 'all' | 'active' | 'ready' | 'closed';

function renderStatusText(status: RequestStatus, lang: AppLanguage) {
  const label = STATUS_LABELS[lang][status] || status;
  switch (status) {
    case 'Submitted':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span>{label}</span>
        </span>
      );
    case 'Processing':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <Clock className="w-3.5 h-3.5 text-amber-600" />
          <span>{label}</span>
        </span>
      );
    case 'Ready for Pickup':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800">
          <PackageCheck className="w-3.5 h-3.5 text-blue-700" />
          <span>{label}</span>
        </span>
      );
    case 'Approved for Download':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>{label}</span>
        </span>
      );
    case 'Completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
          <span>{label}</span>
        </span>
      );
    case 'Cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <XCircle className="w-3.5 h-3.5 text-slate-400" />
          <span>{label}</span>
        </span>
      );
  }
}

export function RequestTrackerSection({
  lang,
  user,
  requests,
  requestsLoading,
  notifications,
  browserPushPermission,
  barangaySettings,
  onRequestPushPermission,
  onSignIn,
  onStartNewRequest,
  onSubmitPaymentReference,
  onCancelRequest,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenCertificate,
}: RequestTrackerSectionProps) {
  const isIlo = lang === 'ilo';
  const [filter, setFilter] = useState<FilterBucket>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [payMethodInput, setPayMethodInput] = useState<'GCash' | 'Maya'>('GCash');
  const [payRefInput, setPayRefInput] = useState('');
  const [updatingPayment, setUpdatingPayment] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (filter === 'active') {
        if (req.status !== 'Submitted' && req.status !== 'Processing') return false;
      } else if (filter === 'ready') {
        if (
          req.status !== 'Ready for Pickup' &&
          req.status !== 'Approved for Download'
        )
          return false;
      } else if (filter === 'closed') {
        if (req.status !== 'Completed' && req.status !== 'Cancelled') return false;
      }

      if (!q) return true;
      return (
        req.controlNumber.toLowerCase().includes(q) ||
        req.documentType.toLowerCase().includes(q) ||
        DOC_TYPE_LABELS[lang][req.documentType].toLowerCase().includes(q) ||
        req.purpose.toLowerCase().includes(q)
      );
    });
  }, [requests, filter, searchQuery, lang]);

  const selectedRequest = useMemo(() => {
    if (!filteredRequests.length) return null;
    if (selectedId) {
      const found = filteredRequests.find((r) => r.requestId === selectedId);
      if (found) return found;
    }
    return filteredRequests[0];
  }, [filteredRequests, selectedId]);

  const unreadNotifications = notifications.filter((n) => !n.isRead);

  if (!user) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center max-w-xl mx-auto space-y-4">
        <FileCheck2 className="w-10 h-10 text-blue-900 mx-auto" />
        <h1 className="font-display text-xl font-bold text-slate-900">
          {isIlo
            ? 'Sumrek Tapno Makitam dagiti Kiddawmo'
            : 'Sign in to Track Your Barangay Requests'}
        </h1>
        <p className="text-sm text-slate-600">
          {isIlo
            ? 'Kitaen dagiti dagus a pakaammo ti panagproseso, mangikabil ti numero ti reperensia ti GCash wenno Maya, ken ag-download kadagiti naaprobaran a digital a sertipiko.'
            : 'View live processing updates, attach GCash or Maya reference numbers, and download approved digital certificates.'}
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            {isIlo
              ? 'Sumrek babaen ti Numero ti Selpon'
              : 'Sign In with Mobile Number'}
          </button>
        </div>
      </div>
    );
  }

  const handleSavePaymentRef = async (req: DocumentRequestRecord) => {
    if (!payRefInput.trim()) return;
    setUpdatingPayment(true);
    try {
      await onSubmitPaymentReference(req, payMethodInput, payRefInput);
      setPayRefInput('');
    } finally {
      setUpdatingPayment(false);
    }
  };

  const handleCancel = async (req: DocumentRequestRecord) => {
    setCancellingId(req.requestId);
    try {
      await onCancelRequest(req);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {isIlo
              ? 'Dagiti Kiddawko ken Kasasaad Ita'
              : 'My Document Requests & Live Status'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isIlo
              ? 'Suroten ti progreso ti panagproseso ti barangay, mangipatulod ti reperensia ti e-wallet, ken ag-download kadagiti naaprobaran a sertipiko.'
              : 'Track barangay processing stages, submit e-wallet references, and download approved certificates.'}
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
                    {isIlo ? 'Aktibo dagiti Push Alert' : 'Push Alerts Active'}
                  </span>
                </>
              ) : (
                <>
                  <BellOff className="w-3.5 h-3.5 text-slate-500" />
                  <span>
                    {isIlo
                      ? 'Aktibaren dagiti Push Notification'
                      : 'Enable Push Notifications'}
                  </span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onStartNewRequest}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg whitespace-nowrap cursor-pointer"
          >
            {isIlo ? 'Baro a Kiddaw' : 'New Document Request'}
          </button>
        </div>
      </div>

      {unreadNotifications.length > 0 && (
        <section
          aria-label={
            isIlo ? 'Dagiti baro a pakaammo ti kasasaad' : 'Recent status alerts'
          }
          className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-blue-950 inline-flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-blue-800" />
              <span>
                {isIlo
                  ? `Saan pay a Nabasa a Pakaammo (${unreadNotifications.length})`
                  : `Unread Status Updates (${unreadNotifications.length})`}
              </span>
            </p>
            <button
              type="button"
              onClick={onMarkAllNotificationsRead}
              className="text-xs font-medium text-blue-800 hover:underline cursor-pointer"
            >
              {isIlo ? 'Markaan amin a nabasan' : 'Mark all read'}
            </button>
          </div>

          <div className="divide-y divide-blue-200/70">
            {unreadNotifications.slice(0, 4).map((notif) => (
              <div
                key={notif.notificationId}
                className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-900">{notif.title}</p>
                  <p className="text-slate-600">{notif.body}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-slate-500 tabular-nums">
                    {formatFirestoreDate(notif.createdAt, lang)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onMarkNotificationRead(notif.notificationId)}
                    className="font-medium text-blue-800 hover:underline cursor-pointer"
                  >
                    {isIlo ? 'Ikkaten' : 'Dismiss'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {(
            [
              { id: 'all', label: isIlo ? 'Amin' : 'All' },
              { id: 'active', label: isIlo ? 'Maar-aramid' : 'Processing' },
              {
                id: 'ready',
                label: isIlo ? 'Nakasaganan / Naaprobaran' : 'Ready / Approved',
              },
              { id: 'closed', label: isIlo ? 'Nalpasen' : 'Completed' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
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
                ? 'Biroken ti control no. wenno dokumento...'
                : 'Search control no. or document...'
            }
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
          />
        </div>
      </div>

      {requestsLoading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <FileCheck2 className="w-9 h-9 text-slate-400 mx-auto" />
          <h2 className="font-display text-base font-bold text-slate-900">
            {isIlo
              ? 'Awan pay ti Kiddaw a Dokumento'
              : 'No Barangay Document Requests Yet'}
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {isIlo
              ? 'Dagiti naipatulodmo a clearance, sertipiko ti kinakurapay, ken blotter report ket agparang ditoy tapno makitam ti kasasaadda.'
              : 'Your submitted clearances, indigency certificates, and blotter reports will appear here with live status tracking.'}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onStartNewRequest}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              {isIlo ? 'Ipatulod ti Umuna a Kiddaw' : 'Submit First Request'}
            </button>
          </div>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600">
          {isIlo
            ? 'Awan ti kiddaw a maitunos iti pilter wenno sapulmo ita.'
            : 'No requests match your current filter or search query.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Control No.</th>
                    <th className="py-3 px-4">
                      {isIlo ? 'Dokumento' : 'Document'}
                    </th>
                    <th className="py-3 px-4">
                      {isIlo ? 'Kasasaad' : 'Status'}
                    </th>
                    <th className="py-3 px-4 text-right">
                      {isIlo ? 'Bayad' : 'Fee'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredRequests.map((req) => {
                    const isSelected = selectedRequest?.requestId === req.requestId;
                    return (
                      <tr
                        key={req.requestId}
                        onClick={() => setSelectedId(req.requestId)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                          {req.controlNumber}
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-xs font-semibold text-slate-900">
                            {DOC_TYPE_LABELS[lang][req.documentType] || req.documentType}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {DOC_TYPE_SUBHEADINGS[lang][req.documentType]}
                          </p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {renderStatusText(req.status, lang)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {req.feeAmount === 0
                            ? isIlo
                              ? 'Libre'
                              : 'Free'
                            : `₱${req.feeAmount.toFixed(2)}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {selectedRequest && (
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <p className="font-mono text-xs text-slate-500 tabular-nums">
                    {selectedRequest.controlNumber}
                  </p>
                  <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                    {DOC_TYPE_LABELS[lang][selectedRequest.documentType] ||
                      selectedRequest.documentType}
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    {DOC_TYPE_SUBHEADINGS[lang][selectedRequest.documentType]}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {isIlo ? 'Naipatulod idi ' : 'Submitted '}
                    {formatFirestoreDate(selectedRequest.createdAt, lang)}
                  </p>
                </div>
                {renderStatusText(selectedRequest.status, lang)}
              </div>

              {selectedRequest.status !== 'Cancelled' && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    {isIlo ? 'Progreso ti Panagproseso' : 'Processing Progress'}
                  </p>
                  <div className="grid grid-cols-4 gap-2 text-[11px]">
                    {[
                      { label: isIlo ? 'Naipatulod' : 'Submitted', step: 1 },
                      { label: isIlo ? 'Maar-aramid' : 'Processing', step: 2 },
                      {
                        label: isIlo ? 'Nakasaganan' : 'Ready / Digital',
                        step: 3,
                      },
                      { label: isIlo ? 'Nalpasen' : 'Completed', step: 4 },
                    ].map((s) => {
                      const currentStep =
                        selectedRequest.status === 'Submitted'
                          ? 1
                          : selectedRequest.status === 'Processing'
                          ? 2
                          : selectedRequest.status === 'Ready for Pickup' ||
                            selectedRequest.status === 'Approved for Download'
                          ? 3
                          : 4;
                      const reached = currentStep >= s.step;
                      return (
                        <div key={s.label} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full ${
                              reached ? 'bg-blue-800' : 'bg-slate-200'
                            }`}
                          />
                          <p
                            className={`font-medium ${
                              reached ? 'text-slate-900' : 'text-slate-400'
                            }`}
                          >
                            {s.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedRequest.staffRemarks && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <p className="font-semibold text-slate-900">
                    {isIlo
                      ? 'Palagip ti Sekretario ti Barangay'
                      : 'Barangay Secretary Note'}
                  </p>
                  <p className="text-slate-700">{selectedRequest.staffRemarks}</p>
                </div>
              )}

              {(selectedRequest.status === 'Approved for Download' ||
                selectedRequest.status === 'Completed') && (
                <button
                  type="button"
                  onClick={() => onOpenCertificate(selectedRequest)}
                  className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {isIlo
                      ? 'Lukatan ken I-download ti Opisyal a Kopia'
                      : 'Open & Download Official Digital Copy'}
                  </span>
                </button>
              )}

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-slate-600" />
                    <span>
                      {isIlo ? 'Bayad' : 'Payment'} (
                      {PAYMENT_METHOD_LABELS[lang][selectedRequest.paymentMethod]})
                    </span>
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {PAYMENT_STATUS_LABELS[lang][selectedRequest.paymentStatus]} · ₱
                    {selectedRequest.feeAmount.toFixed(2)}
                  </span>
                </div>

                {selectedRequest.paymentReference && (
                  <p className="text-xs text-slate-600 font-mono">
                    {isIlo ? 'Reperensia' : 'Ref'}: {selectedRequest.paymentReference}
                  </p>
                )}

                {selectedRequest.feeAmount > 0 &&
                  selectedRequest.paymentStatus !== 'Paid' &&
                  selectedRequest.status !== 'Completed' &&
                  selectedRequest.status !== 'Cancelled' && (
                    <div className="pt-2 border-t border-slate-200 space-y-2">
                      <p className="text-xs text-slate-600">
                        {isIlo
                          ? `Nagbayadkan babaen ti GCash wenno Maya (${barangaySettings.treasuryGcashNumber})? Ikabil ti numero ti reperensia para iti beripikasion:`
                          : `Paid via GCash or Maya (${barangaySettings.treasuryGcashNumber})? Submit your reference number for verification:`}
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <select
                          aria-label="E-wallet provider"
                          value={payMethodInput}
                          onChange={(e) =>
                            setPayMethodInput(e.target.value as 'GCash' | 'Maya')
                          }
                          className="px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        >
                          <option value="GCash">GCash</option>
                          <option value="Maya">Maya</option>
                        </select>
                        <input
                          type="text"
                          maxLength={FIELD_LIMITS.paymentReferenceMax}
                          value={payRefInput}
                          onChange={(e) => setPayRefInput(e.target.value)}
                          placeholder={
                            isIlo
                              ? 'Isurat ti reference no.'
                              : 'Enter reference no.'
                          }
                          className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          disabled={updatingPayment || !payRefInput.trim()}
                          onClick={() => handleSavePaymentRef(selectedRequest)}
                          className="px-3 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          {updatingPayment
                            ? isIlo
                              ? 'Iduldulin...'
                              : 'Saving...'
                            : isIlo
                            ? 'Ipatulod ti Ref'
                            : 'Submit Ref'}
                        </button>
                      </div>
                    </div>
                  )}
              </div>

              <dl className="text-xs space-y-2 border-t border-slate-200 pt-4">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{isIlo ? 'Umili' : 'Resident'}</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {selectedRequest.residentName}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">
                    {isIlo ? 'Sona / Purok' : 'Zone / Purok'}
                  </dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {selectedRequest.purok}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">
                    {isIlo ? 'Naipakita nga ID' : 'ID Presented'}
                  </dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {selectedRequest.idType} ({selectedRequest.idNumber})
                  </dd>
                </div>
                <div className="pt-1">
                  <dt className="text-slate-500 mb-1">
                    {isIlo ? 'Rason' : 'Purpose'}
                  </dt>
                  <dd className="text-slate-800 leading-relaxed">
                    {selectedRequest.purpose}
                  </dd>
                </div>
              </dl>

              {selectedRequest.status === 'Submitted' && (
                <div className="pt-2 border-t border-slate-200 flex justify-end">
                  <button
                    type="button"
                    disabled={cancellingId === selectedRequest.requestId}
                    onClick={() => handleCancel(selectedRequest)}
                    className="px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    {cancellingId === selectedRequest.requestId
                      ? isIlo
                        ? 'Kankanselaen...'
                        : 'Cancelling...'
                      : isIlo
                      ? 'Kanselaen ti Kiddaw'
                      : 'Cancel Request'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
