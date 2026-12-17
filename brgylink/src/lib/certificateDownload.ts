import {
  DOC_TYPE_LABELS,
  DOC_TYPE_SUBHEADINGS,
  PAYMENT_STATUS_LABELS,
  type AppLanguage,
} from './i18n';
import {
  DEFAULT_BARANGAY_SETTINGS,
  type BarangaySettingsRecord,
  type DocumentRequestRecord,
} from '../types/barangay';

export function formatFirestoreDate(
  timestamp?: { toDate: () => Date } | null,
  lang: AppLanguage = 'ilo'
): string {
  if (!timestamp || typeof timestamp.toDate !== 'function') {
    return lang === 'ilo' ? 'Ita laeng' : 'Just now';
  }
  const date = timestamp.toDate();
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatDateOnly(timestamp?: { toDate: () => Date } | null): string {
  const date =
    timestamp && typeof timestamp.toDate === 'function' ? timestamp.toDate() : new Date();
  return new Intl.DateTimeFormat('en-PH', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function downloadDigitalCertificateHtml(
  req: DocumentRequestRecord,
  lang: AppLanguage = 'ilo',
  settings: BarangaySettingsRecord = DEFAULT_BARANGAY_SETTINGS,
  sealUrl?: string
): void {
  const issueDate = formatDateOnly(req.updatedAt ?? req.createdAt);
  const safeName = escapeHtml(req.residentName);
  const safePurok = escapeHtml(req.purok);
  const safePurpose = escapeHtml(req.purpose);
  const safeDocType = escapeHtml(
    DOC_TYPE_LABELS[lang][req.documentType] || req.documentType
  );
  const safeSubDocType = escapeHtml(
    DOC_TYPE_SUBHEADINGS[lang][req.documentType] || ''
  );
  const safeControl = escapeHtml(req.controlNumber);
  const safeIdType = escapeHtml(req.idType);
  const safePayStatus = escapeHtml(
    PAYMENT_STATUS_LABELS[lang][req.paymentStatus] || req.paymentStatus
  );

  const safeBarangayName = escapeHtml(settings.barangayName);
  const safeBarangayUpper = escapeHtml(settings.barangayName.toUpperCase());
  const safeMunicipality = escapeHtml(settings.municipalityProvince);
  const safeHallName = escapeHtml(settings.hallName);
  const safePunongBarangay = escapeHtml(settings.punongBarangayName);

  const isEmbeddableSeal =
    typeof sealUrl === 'string' &&
    (sealUrl.startsWith('data:image/') ||
      sealUrl.startsWith('https://') ||
      sealUrl.startsWith('http://'));
  const sealMarkup = isEmbeddableSeal
    ? `<img src="${escapeHtml(sealUrl)}" alt="${safeBarangayName}" style="width:64px;height:64px;object-fit:contain;margin:0 auto 10px;display:block;" />`
    : '';

  const isIlo = lang === 'ilo';

  const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${safeDocType} — ${safeControl}</title>
  <style>
    body { font-family: Georgia, "Times New Roman", serif; margin: 0; padding: 40px; color: #0f172a; background: #f8fafc; }
    .sheet { max-width: 760px; margin: 0 auto; background: #ffffff; border: 2px solid #1e3a8a; padding: 48px 56px; }
    .header { text-align: center; border-bottom: 2px solid #1e3a8a; padding-bottom: 20px; margin-bottom: 28px; }
    .republic { font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; color: #334155; }
    .brgy { font-size: 22px; font-weight: bold; color: #1e3a8a; margin: 6px 0; }
    .office { font-size: 13px; color: #475569; }
    .title { text-align: center; font-size: 24px; letter-spacing: 0.06em; font-weight: bold; margin: 24px 0 28px; text-transform: uppercase; color: #0f172a; }
    .body { font-size: 16px; line-height: 1.85; text-align: justify; }
    .meta { margin-top: 32px; padding-top: 16px; border-top: 1px solid #cbd5e1; font-family: monospace; font-size: 12px; color: #475569; display: flex; justify-content: space-between; }
    .sig { margin-top: 56px; display: flex; justify-content: flex-end; }
    .sig-box { text-align: center; min-width: 240px; }
    .sig-line { border-top: 1px solid #0f172a; padding-top: 8px; font-weight: bold; font-size: 15px; }
    .sig-role { font-size: 13px; color: #475569; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: 2px solid #1e3a8a; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      ${sealMarkup}
      <div class="republic">${
        isIlo
          ? `Republika ti Pilipinas · ${safeMunicipality}`
          : `Republic of the Philippines · ${safeMunicipality}`
      }</div>
      <div class="brgy">${safeBarangayUpper}</div>
      <div class="office">${
        isIlo
          ? `Opisina ti Punong Barangay · ${safeBarangayName}, ${safeMunicipality}`
          : `Office of the Punong Barangay · ${safeBarangayName}, ${safeMunicipality}`
      }</div>
    </div>
    <div class="title">
      ${safeDocType}
      <div style="font-size: 13px; font-weight: normal; letter-spacing: 0.04em; color: #475569; margin-top: 6px; text-transform: none;">${safeSubDocType}</div>
    </div>
    <div class="body">
      <p>${isIlo ? 'PARA ITI AMIN A MAKAAMMO:' : 'TO WHOM IT MAY CONCERN:'}</p>
      <p>
        ${
          isIlo
            ? `Daytoy ket mangpaneknek a ni <strong>${safeName}</strong>, addaan iti husto nga edad, Pilipino, ken pudno a residente iti <strong>${safePurok}, ${safeBarangayName}, ${safeMunicipality}</strong>, ket nangipakita ti balido nga identifikasion (${safeIdType}) a naiberipika babaen ti BaranggayDesk E-Document Registry.`
            : `This is to certify that <strong>${safeName}</strong>, of legal age, Filipino, and a bonafide resident of <strong>${safePurok}, ${safeBarangayName}, ${safeMunicipality}</strong>, has submitted valid identification (${safeIdType}) verified through the BaranggayDesk E-Document Registry.`
        }
      </p>
      <p>
        ${
          isIlo
            ? `Daytoy a sertipikasion ket naited kas kiddaw ti nainaganan a residente para iti rason a: <strong>${safePurpose}</strong>.`
            : `This certification is issued upon the request of the above-named resident for the purpose of: <strong>${safePurpose}</strong>.`
        }
      </p>
      <p>
        ${
          isIlo
            ? `Naited ita nga aldaw ti <strong>${issueDate}</strong> idiay ${safeHallName}. Balido iti innem (6) a bulan manipud iti petsa a pannakaitedna.`
            : `Issued this <strong>${issueDate}</strong> at ${safeHallName}. Valid for 6 months from the date of issuance.`
        }
      </p>
    </div>
    <div class="sig">
      <div class="sig-box">
        <div class="sig-line">${safePunongBarangay}</div>
        <div class="sig-role">Punong Barangay · ${safeBarangayName}, ${safeMunicipality}</div>
      </div>
    </div>
    <div class="meta">
      <span>${isIlo ? 'Numero ti Kontrol' : 'Control No'}: ${safeControl}</span>
      <span>${isIlo ? 'Kasasaad ti Bayad' : 'Fee Status'}: ${safePayStatus} (PHP ${req.feeAmount.toFixed(2)})</span>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${req.controlNumber}-${req.documentType.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
