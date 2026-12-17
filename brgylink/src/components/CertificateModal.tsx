import { useEffect, useState } from 'react';
import { Download, Printer, ShieldCheck, X } from 'lucide-react';
import {
  downloadDigitalCertificateHtml,
  formatDateOnly,
} from '../lib/certificateDownload';
import {
  DOC_TYPE_LABELS,
  DOC_TYPE_SUBHEADINGS,
  PAYMENT_STATUS_LABELS,
  type AppLanguage,
} from '../lib/i18n';
import {
  DEFAULT_BARANGAY_MEDIA,
  type BarangayMediaMap,
  type BarangaySettingsRecord,
  type DocumentRequestRecord,
} from '../types/barangay';

interface CertificateModalProps {
  lang: AppLanguage;
  request: DocumentRequestRecord | null;
  barangaySettings: BarangaySettingsRecord;
  barangayMedia: BarangayMediaMap;
  onClose: () => void;
}

export function CertificateModal({
  lang,
  request,
  barangaySettings,
  barangayMedia,
  onClose,
}: CertificateModalProps) {
  const [sealFailed, setSealFailed] = useState(false);

  const sealImageUrl =
    barangayMedia.seal.imageUrl || DEFAULT_BARANGAY_MEDIA.seal.imageUrl;

  useEffect(() => {
    setSealFailed(false);
  }, [sealImageUrl]);

  if (!request) return null;

  const isIlo = lang === 'ilo';
  const issueDate = formatDateOnly(request.updatedAt ?? request.createdAt);
  const docLabel = DOC_TYPE_LABELS[lang][request.documentType] || request.documentType;
  const payLabel =
    PAYMENT_STATUS_LABELS[lang][request.paymentStatus] || request.paymentStatus;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cert-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
          <div className="min-w-0">
            <h2
              id="cert-modal-title"
              className="font-display text-base font-bold text-slate-900 truncate"
            >
              {isIlo ? 'Opisyal a Digital a Dokumento' : 'Official Digital Document'} ·{' '}
              {request.controlNumber}
            </h2>
            <p className="text-xs text-slate-500">
              {isIlo
                ? `Pinasingkedan ti Opisina ti Punong Barangay ti ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince}`
                : `Verified by ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince} Office of the Punong Barangay`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isIlo ? 'I-print' : 'Print'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadDigitalCertificateHtml(
                  request,
                  lang,
                  barangaySettings,
                  sealImageUrl
                )
              }
              className="px-3 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isIlo ? 'I-download ti Kopia' : 'Download Copy'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isIlo ? 'Irikep ti sertipiko' : 'Close certificate preview'}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Official Certificate Sheet */}
        <div className="p-6 sm:p-10 bg-slate-100 max-h-[75vh] overflow-y-auto">
          <div
            id="printable-certificate"
            className="bg-white border-2 border-blue-950 p-6 sm:p-10 max-w-2xl mx-auto text-slate-900 space-y-6"
          >
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-5 border-b-2 border-blue-950 text-center sm:text-left">
              <div className="w-16 h-16 shrink-0 flex items-center justify-center">
                {!sealFailed ? (
                  <img
                    src={sealImageUrl}
                    alt={
                      barangayMedia.seal.caption ||
                      (isIlo
                        ? `Opisyal a Selyo ti ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince}`
                        : `Official Seal of ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince}`)
                    }
                    referrerPolicy="no-referrer"
                    onError={() => setSealFailed(true)}
                    className="w-16 h-16 object-contain"
                  />
                ) : (
                  <ShieldCheck className="w-12 h-12 text-blue-900" />
                )}
              </div>
              <div className="flex-1 text-center">
                <p className="text-[11px] font-semibold tracking-widest uppercase text-slate-600">
                  {isIlo
                    ? `Republika ti Pilipinas · ${barangaySettings.municipalityProvince}`
                    : `Republic of the Philippines · ${barangaySettings.municipalityProvince}`}
                </p>
                <p className="font-display text-xl font-extrabold text-blue-950 mt-0.5 uppercase">
                  {barangaySettings.barangayName}
                </p>
                <p className="text-xs text-slate-600">
                  {isIlo
                    ? `Opisina ti Punong Barangay · ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince}`
                    : `Office of the Punong Barangay · ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince}`}
                </p>
              </div>
              <div className="hidden sm:block w-16 shrink-0" />
            </div>

            <div className="text-center py-2">
              <h3 className="font-display text-xl font-bold tracking-wide uppercase text-slate-900">
                {docLabel}
              </h3>
              <p className="text-xs font-medium tracking-wide text-slate-600 mt-1">
                {DOC_TYPE_SUBHEADINGS[lang][request.documentType]}
              </p>
            </div>

            <div className="space-y-4 text-sm leading-relaxed text-slate-800">
              <p className="font-semibold">
                {isIlo ? 'PARA ITI AMIN A MAKAAMMO:' : 'TO WHOM IT MAY CONCERN:'}
              </p>
              {isIlo ? (
                <>
                  <p>
                    Daytoy ket mangpaneknek a ni{' '}
                    <strong className="text-slate-950 underline decoration-slate-300 underline-offset-4">
                      {request.residentName}
                    </strong>
                    , addaan iti husto nga edad, Pilipino, ken pudno a residente iti{' '}
                    <strong>
                      {request.purok}, {barangaySettings.barangayName},{' '}
                      {barangaySettings.municipalityProvince}
                    </strong>
                    , ket nangipakita ti balido nga identifikasion ({request.idType}, ID Blg.{' '}
                    <span className="font-mono">{request.idNumber}</span>) a
                    naiberipika babaen ti BaranggayDesk Registry.
                  </p>
                  {request.documentType === 'Blotter / Incident Report' &&
                  request.incidentDetails ? (
                    <p>
                      Nailista a Salaysay ti Pasamak:{' '}
                      <span className="italic">{request.incidentDetails}</span>
                    </p>
                  ) : null}
                  <p>
                    Daytoy a dokumento ket naited kas kiddaw ti nainaganan a residente
                    para iti rason a: <strong>{request.purpose}</strong>.
                  </p>
                  <p>
                    Naited ita nga aldaw ti <strong>{issueDate}</strong> idiay{' '}
                    {barangaySettings.hallName}. Balido iti innem (6) a bulan
                    manipud iti petsa a pannakaitedna.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    This is to certify that{' '}
                    <strong className="text-slate-950 underline decoration-slate-300 underline-offset-4">
                      {request.residentName}
                    </strong>
                    , of legal age, Filipino, and a bonafide resident of{' '}
                    <strong>
                      {request.purok}, {barangaySettings.barangayName},{' '}
                      {barangaySettings.municipalityProvince}
                    </strong>
                    , has presented valid identification ({request.idType}, ID No.{' '}
                    <span className="font-mono">{request.idNumber}</span>) verified
                    through the BaranggayDesk Registry.
                  </p>
                  {request.documentType === 'Blotter / Incident Report' &&
                  request.incidentDetails ? (
                    <p>
                      Logged Incident Summary:{' '}
                      <span className="italic">{request.incidentDetails}</span>
                    </p>
                  ) : null}
                  <p>
                    This document is issued upon the request of the named resident for
                    the purpose of: <strong>{request.purpose}</strong>.
                  </p>
                  <p>
                    Issued this <strong>{issueDate}</strong> at{' '}
                    {barangaySettings.hallName}. Valid for six (6) months from the date
                    of issuance.
                  </p>
                </>
              )}
            </div>

            <div className="pt-8 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
              <div className="text-xs font-mono text-slate-500 space-y-1">
                <p>
                  {isIlo ? 'Numero ti Kontrol' : 'Control No'}:{' '}
                  {request.controlNumber}
                </p>
                <p>
                  {isIlo ? 'Kasasaad ti Bayad' : 'Fee Status'}: {payLabel} (PHP{' '}
                  {request.feeAmount.toFixed(2)})
                </p>
                {request.paymentReference && (
                  <p>
                    {isIlo ? 'Reperensia Blg.' : 'Ref No'}: {request.paymentReference}
                  </p>
                )}
              </div>

              <div className="text-center min-w-[220px]">
                <div className="border-t border-slate-900 pt-2">
                  <p className="font-display text-sm font-bold text-slate-900">
                    {barangaySettings.punongBarangayName}
                  </p>
                  <p className="text-xs text-slate-600">
                    Punong Barangay · {barangaySettings.barangayName},{' '}
                    {barangaySettings.municipalityProvince}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
