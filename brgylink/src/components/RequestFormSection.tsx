import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatLocalPhNumber } from '../lib/firebase';
import { compressIdImage } from '../lib/imageCompression';
import {
  DOC_TYPE_LABELS,
  DOC_TYPE_SUBHEADINGS,
  DOCUMENT_CATALOG_BY_LANG,
  PAYMENT_METHOD_LABELS,
  VALID_ID_OPTIONS,
  type AppLanguage,
} from '../lib/i18n';
import {
  DOCUMENT_TYPES,
  FIELD_LIMITS,
  PUROK_OPTIONS,
  type BarangaySettingsRecord,
  type DocumentRequestRecord,
  type DocumentType,
  type PaymentMethod,
  type UserPrivateInfo,
  type UserPublicProfile,
} from '../types/barangay';
import type { SubmitRequestPayload } from '../hooks/useBrgyLinkData';

interface RequestFormSectionProps {
  lang: AppLanguage;
  user: User | null;
  publicProfile: UserPublicProfile | null;
  privateInfo: UserPrivateInfo | null;
  barangaySettings: BarangaySettingsRecord;
  initialDocType?: DocumentType;
  onSignIn: () => void;
  onSubmitRequest: (payload: SubmitRequestPayload) => Promise<DocumentRequestRecord>;
  onRequestCreated: (record: DocumentRequestRecord) => void;
}

export function RequestFormSection({
  lang,
  user,
  publicProfile,
  privateInfo,
  barangaySettings,
  initialDocType,
  onSignIn,
  onSubmitRequest,
  onRequestCreated,
}: RequestFormSectionProps) {
  const isIlo = lang === 'ilo';
  const catalog = DOCUMENT_CATALOG_BY_LANG[lang];
  const idOptions = VALID_ID_OPTIONS[lang];
  const purokOptions =
    barangaySettings.puroks.length > 0
      ? barangaySettings.puroks
      : [...PUROK_OPTIONS];

  const [documentType, setDocumentType] = useState<DocumentType>(
    initialDocType || 'Barangay Clearance'
  );
  const [residentName, setResidentName] = useState('');
  const [purok, setPurok] = useState<string>(purokOptions[0]);
  const [contactNumber, setContactNumber] = useState('');
  const [purpose, setPurpose] = useState('');
  const [incidentDetails, setIncidentDetails] = useState('');
  const [idType, setIdType] = useState<string>(idOptions[0]);
  const [idNumber, setIdNumber] = useState('');
  const [idImageDataUrl, setIdImageDataUrl] = useState('');
  const [idImageMeta, setIdImageMeta] = useState<{
    kb: number;
    width: number;
    height: number;
  } | null>(null);
  const [compressingId, setCompressingId] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<'GCash' | 'Maya' | 'Cash on Pickup'>(
    'GCash'
  );
  const [paymentReference, setPaymentReference] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialDocType) {
      setDocumentType(initialDocType);
    }
  }, [initialDocType]);

  useEffect(() => {
    if (!idOptions.includes(idType)) {
      setIdType(idOptions[0]);
    }
  }, [lang, idOptions, idType]);

  useEffect(() => {
    if (!purokOptions.includes(purok)) {
      setPurok(purokOptions[0]);
    }
  }, [purokOptions, purok]);

  useEffect(() => {
    const candidateName = publicProfile?.displayName || user?.displayName || '';
    const looksLikePhoneOrGeneric =
      !candidateName ||
      candidateName === 'Umili ti Barangay' ||
      /^\+?\d[\d\s-]{6,}$/.test(candidateName);

    if (!looksLikePhoneOrGeneric && !residentName) {
      setResidentName(candidateName);
    }
    if (publicProfile?.purok) {
      setPurok(publicProfile.purok);
    }
    const knownPhone =
      privateInfo?.phone ||
      (user?.phoneNumber ? formatLocalPhNumber(user.phoneNumber) : '');
    if (knownPhone && !contactNumber) {
      setContactNumber(knownPhone);
    }
  }, [user, publicProfile, privateInfo, residentName, contactNumber]);

  const selectedCatalog = catalog.find((c) => c.type === documentType) || catalog[0];
  const isFreeDocument = selectedCatalog.fee === 0;
  const isBlotter = documentType === 'Blotter / Incident Report';

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setCompressingId(true);
    try {
      const compressed = await compressIdImage(file);
      setIdImageDataUrl(compressed.dataUrl);
      setIdImageMeta({
        kb: Math.max(1, Math.round(compressed.byteLength / 1024)),
        width: compressed.width,
        height: compressed.height,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isIlo
          ? 'Saan a maproseso ti napili a retrato ti ID.'
          : 'Unable to process the selected ID image.'
      );
    } finally {
      setCompressingId(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      onSignIn();
      setErrorMsg(
        isIlo
          ? 'Sumrekka pay babaen ti numero ti selponmo tapno maipatulod ti kiddaw.'
          : 'Please sign in with your mobile number first to submit your request.'
      );
      return;
    }

    if (residentName.trim().length < 2) {
      setErrorMsg(
        isIlo
          ? 'Isurat ti kompleto a nagan ti umili.'
          : 'Please enter the resident full name.'
      );
      return;
    }
    if (contactNumber.trim().length < 7) {
      setErrorMsg(
        isIlo
          ? 'Isurat ti balido a numero ti selpon wenno telepono.'
          : 'Please enter a valid mobile or contact number.'
      );
      return;
    }
    if (purpose.trim().length < 3) {
      setErrorMsg(
        isIlo
          ? 'Isurat ti rason wenno panggep ti kiddawmo.'
          : 'Please state the purpose or reason for your request.'
      );
      return;
    }
    if (isBlotter && incidentDetails.trim().length < 10) {
      setErrorMsg(
        isIlo
          ? 'Ikabil ti petsa, lugar, ken ababa a salaysay ti pasamak.'
          : 'Please provide the date, location, and brief summary of the incident.'
      );
      return;
    }
    if (idNumber.trim().length < 2) {
      setErrorMsg(
        isIlo
          ? 'Isurat ti numero ti balido nga ID.'
          : 'Please enter your valid ID number.'
      );
      return;
    }
    if (!idImageDataUrl) {
      setErrorMsg(
        isIlo
          ? 'Mangikabil wenno mangala ti retrato ti balido nga ID sakbay nga ipatulod.'
          : 'Please upload or take a photo of your valid ID before submitting.'
      );
      return;
    }

    const effectiveMethod: PaymentMethod = isFreeDocument
      ? 'Fee Exempt (Indigency)'
      : paymentMethod;

    setSubmitting(true);
    try {
      const created = await onSubmitRequest({
        residentName,
        purok,
        contactNumber,
        documentType,
        purpose,
        incidentDetails: isBlotter ? incidentDetails : '',
        idType,
        idNumber,
        idImageDataUrl,
        paymentMethod: effectiveMethod,
        paymentReference:
          effectiveMethod === 'GCash' || effectiveMethod === 'Maya'
            ? paymentReference
            : '',
      });
      setPurpose('');
      setIncidentDetails('');
      setPaymentReference('');
      setIdImageDataUrl('');
      setIdImageMeta(null);
      onRequestCreated(created);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isIlo
          ? 'Saan a naipatulod ti kiddaw ti dokumento.'
          : 'Failed to submit document request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {isIlo
              ? 'Online a Kiddaw ti Dokumento ti Barangay'
              : 'Online Barangay Document Request'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isIlo
              ? 'Punnoen ti pormas iti baba, mangikabil ti retrato ti balido nga ID manipud iti selpon, ken pilien ti e-wallet wenno cash inton alaen.'
              : 'Complete the form below, attach a smartphone photo of your valid ID, and choose e-wallet or cash on pickup.'}
          </p>
        </div>
        <p className="text-xs text-slate-500">
          {isIlo
            ? 'Amin a kiddaw ket maikkan ti oras ken bukod a numero ti kontrol.'
            : 'All submissions are timestamped and issued a unique control number.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-8">
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-slate-900">
              {isIlo
                ? '1. Pilien ti Kita ti Dokumento wenno Report'
                : '1. Select Document or Report Type'}
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DOCUMENT_TYPES.map((type) => {
                const active = documentType === type;
                const cat = catalog.find((c) => c.type === type);
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setDocumentType(type)}
                    className={`p-4 text-left rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-900 bg-blue-50/70 text-slate-900'
                        : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {DOC_TYPE_LABELS[lang][type]}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                        {cat && cat.fee === 0
                          ? isIlo
                            ? 'Libre'
                            : 'Free'
                          : `₱${cat?.fee.toFixed(2)}`}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                      {DOC_TYPE_SUBHEADINGS[lang][type]}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {cat?.processingTime}
                    </p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <hr className="border-slate-200" />

          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              {isIlo
                ? '2. Impormasion ti Umili ken Rason'
                : '2. Resident Information & Purpose'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="resident-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo
                    ? 'Kompleto a Nagan (Umuna, Tengnga, Apelyido)'
                    : 'Full Name (First, Middle Initial, Last)'}
                </label>
                <input
                  id="resident-name"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.residentNameMax}
                  value={residentName}
                  onChange={(e) => setResidentName(e.target.value)}
                  placeholder={
                    isIlo
                      ? 'kas koma: Maria Clara D. Reyes'
                      : 'e.g. Maria Clara D. Reyes'
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="resident-purok"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo
                    ? 'Purok / Sona ti Pagtaengan'
                    : 'Purok / Residential Zone'}
                </label>
                <select
                  id="resident-purok"
                  value={purok}
                  onChange={(e) => setPurok(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                >
                  {purokOptions.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="resident-phone"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo
                    ? 'Numero ti Selpon (para iti SMS / Panangala)'
                    : 'Mobile Number (for SMS / Pickup Coordination)'}
                </label>
                <input
                  id="resident-phone"
                  type="tel"
                  required
                  maxLength={FIELD_LIMITS.contactNumberMax}
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  placeholder="0917-000-0000"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="request-purpose"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isBlotter
                    ? isIlo
                      ? 'Tema ti Report'
                      : 'Report Subject'
                    : isIlo
                    ? 'Rason ti Kiddaw'
                    : 'Purpose of Request'}
                </label>
                <input
                  id="request-purpose"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.purposeMax}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder={
                    isBlotter
                      ? isIlo
                        ? 'kas koma: Reklamo ti ariwawa / Napukaw nga ID'
                        : 'e.g. Noise complaint / Lost ID affidavit'
                      : isIlo
                      ? 'kas koma: Panagaplay ti Trabaho / Tulong Medikal ti DSWD'
                      : 'e.g. Local Employment Requirement / DSWD Medical Aid'
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>
            </div>

            {isBlotter && (
              <div className="space-y-1.5">
                <label
                  htmlFor="incident-details"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo
                    ? 'Petsa, Oras, Lugar ken Salaysay ti Pasamak'
                    : 'Incident Date, Time, Location & Narrative'}
                </label>
                <textarea
                  id="incident-details"
                  rows={4}
                  required
                  maxLength={FIELD_LIMITS.incidentDetailsMax}
                  value={incidentDetails}
                  onChange={(e) => setIncidentDetails(e.target.value)}
                  placeholder={
                    isIlo
                      ? 'Isurat ti eksakto a kalsada/purok, oras, nagan dagiti nairaman (no ammo), ken ababa a salaysay ti napasamak.'
                      : 'Include exact street/purok, approximate time, involved parties (if known), and concise description of what happened.'
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>
            )}
          </div>

          <hr className="border-slate-200" />

          <div className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {isIlo
                  ? '3. Panangberipikar ti Balido nga ID (Smartphone Upload)'
                  : '3. Valid ID Verification (Smartphone Upload)'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isIlo
                  ? 'Mangala ti retrato babaen ti kamera ti selpon wenno pumili ti retrato manipud iti galeria. Automatiko a mapabassit ti kadakkelna.'
                  : 'Take a photo directly with your smartphone camera or select an existing photo. Images are automatically resized for fast upload.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="id-type"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Kita ti ID nga Ipakita' : 'Presented ID Type'}
                </label>
                <select
                  id="id-type"
                  value={idType}
                  onChange={(e) => setIdType(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                >
                  {idOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="id-number"
                  className="block text-xs font-medium text-slate-700"
                >
                  {isIlo ? 'Numero ti ID' : 'ID Number'}
                </label>
                <input
                  id="id-number"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.idNumberMax}
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder={
                    isIlo
                      ? 'kas koma: PSN-1234-5678-9012'
                      : 'e.g. PSN-1234-5678-9012'
                  }
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileSelected}
              className="hidden"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelected}
              className="hidden"
            />

            {!idImageDataUrl ? (
              <div className="border border-dashed border-slate-300 rounded-xl p-6 bg-slate-50/70 text-center space-y-4">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-800">
                    {compressingId
                      ? isIlo
                        ? 'Isagsagana ti retrato para iti panangipatulod...'
                        : 'Optimizing photo for upload...'
                      : isIlo
                      ? 'Mangikabil ti nalawag a retrato ti sanguanan ti Balido nga ID'
                      : 'Attach clear front photo of your Valid ID'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {isIlo
                      ? 'JPG, PNG, wenno WEBP · Automatiko a mapabassit iti selponmo'
                      : 'JPG, PNG, or WEBP · Compressed automatically on your device'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={compressingId}
                    onClick={() => cameraInputRef.current?.click()}
                    className="px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {compressingId ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Camera className="w-4 h-4" />
                    )}
                    <span>
                      {isIlo ? 'Mangala ti Retrato ti ID' : 'Take ID Photo'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={compressingId}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-4 h-4" />
                    <span>
                      {isIlo ? 'Pumili iti File' : 'Choose File from Device'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <img
                    src={idImageDataUrl}
                    alt={
                      isIlo
                        ? 'Naipatulod a retrato ti balido nga ID'
                        : 'Uploaded resident valid ID preview'
                    }
                    className="w-24 h-16 object-cover rounded-lg border border-slate-200 bg-white shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-emerald-700 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {isIlo ? 'Naikabil ti Retrato ti ID' : 'ID Photo Attached'}
                      </span>
                    </p>
                    {idImageMeta && (
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {idImageMeta.width}×{idImageMeta.height}px · {idImageMeta.kb} KB
                        JPEG
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    {isIlo ? 'Sukatan' : 'Replace'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIdImageDataUrl('');
                      setIdImageMeta(null);
                    }}
                    aria-label={isIlo ? 'Ikkaten ti retrato ti ID' : 'Remove uploaded ID photo'}
                    className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <hr className="border-slate-200" />

          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              {isIlo
                ? '4. Wagas ti Panagbayad ti Dokumento'
                : '4. Clearance Fee Payment Option'}
            </h2>

            {isFreeDocument ? (
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-sm text-emerald-900 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    {isIlo ? 'Libre / Awan Bayad — ₱0.00' : 'Fee Exempt — ₱0.00'}
                  </p>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    {isIlo
                      ? `Ti ${DOC_TYPE_LABELS[lang][documentType]} ket maited nga awan bayadna babaen ti Ordenansa ti Serbisio Sosial ti ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince}.`
                      : `${DOC_TYPE_LABELS[lang][documentType]} is issued free of charge under ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince} Social Services Ordinance.`}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['GCash', 'Maya', 'Cash on Pickup'] as const).map((method) => {
                    const selected = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`px-4 py-3 text-left rounded-xl border transition-colors cursor-pointer ${
                          selected
                            ? 'border-blue-900 bg-blue-50/70 text-slate-900'
                            : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <p className="text-sm font-semibold">
                          {PAYMENT_METHOD_LABELS[lang][method]}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {method === 'Cash on Pickup'
                            ? isIlo
                              ? 'Agbayad idiay Tesoreria'
                              : 'Pay at Treasury Desk'
                            : isIlo
                            ? 'Dagus a panagbayad iti e-wallet'
                            : 'Instant e-wallet transfer'}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {(paymentMethod === 'GCash' || paymentMethod === 'Maya') && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {isIlo
                            ? `Opisyal a ${paymentMethod} Account ti ${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince}`
                            : `${barangaySettings.barangayName}, ${barangaySettings.municipalityProvince} Official ${paymentMethod} Account`}
                        </p>
                        <p className="font-mono text-slate-700 mt-0.5 tabular-nums">
                          {barangaySettings.treasuryGcashNumber} ·{' '}
                          {barangaySettings.treasuryAccountLabel}
                        </p>
                      </div>
                      <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {isIlo ? 'Bayad' : 'Amount Due'}: ₱
                        {selectedCatalog.fee.toFixed(2)}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="payment-ref"
                        className="block text-xs font-medium text-slate-700"
                      >
                        {isIlo
                          ? `Numero ti Reperensia ti ${paymentMethod} (mabalin nga ikabil ita wenno kalpasanna idiay Dagiti Kiddawko)`
                          : `${paymentMethod} Reference Number (enter now or attach later in My Requests)`}
                      </label>
                      <input
                        id="payment-ref"
                        type="text"
                        maxLength={FIELD_LIMITS.paymentReferenceMax}
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder={
                          isIlo ? 'kas koma: 9012 3456 78901' : 'e.g. 9012 3456 78901'
                        }
                        className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800"
            >
              {errorMsg}
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              {user
                ? isIlo
                  ? `Agipatpatulod kas ${
                      user.phoneNumber
                        ? formatLocalPhNumber(user.phoneNumber)
                        : user.email || 'Umili'
                    }`
                  : `Submitting as ${
                      user.phoneNumber
                        ? formatLocalPhNumber(user.phoneNumber)
                        : user.email || 'Resident'
                    }`
                : isIlo
                ? 'Agkidkiddaw iti panagserrek babaen ti numero ti selpon sakbay a maipatulod.'
                : 'You will be prompted to sign in with your mobile number to submit.'}
            </p>
            <button
              type="submit"
              disabled={submitting || compressingId}
              className="px-6 py-3 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {isIlo ? 'Ipatpatulod ti Kiddaw...' : 'Submitting Request...'}
                  </span>
                </>
              ) : user ? (
                <span>{isIlo ? 'Ipatulod ti Kiddaw' : 'Submit Request'}</span>
              ) : (
                <span>
                  {isIlo
                    ? 'Sumrek ken Ipatulod ti Kiddaw'
                    : 'Sign In & Submit Request'}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Summary & Fee Breakdown Panel */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-blue-900 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                {isIlo ? 'Pakabuklan ti Kiddaw' : 'Request Summary'}
              </h3>
              <p className="text-xs font-medium text-slate-700 mt-0.5">
                {DOC_TYPE_LABELS[lang][documentType]}
              </p>
              <p className="text-xs text-slate-500">
                {DOC_TYPE_SUBHEADINGS[lang][documentType]}
              </p>
            </div>
          </div>

          <dl className="space-y-3 text-sm border-t border-b border-slate-200 py-4">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-600">
                {isIlo ? 'Bayad ti Dokumento' : 'Document Fee'}
              </dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                ₱{selectedCatalog.fee.toFixed(2)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-600">
                {isIlo ? 'Wagas ti Bayad' : 'Payment Mode'}
              </dt>
              <dd className="font-medium text-slate-900 text-right">
                {isFreeDocument
                  ? isIlo
                    ? 'Libre (Awan Bayad)'
                    : 'Fee Exempt'
                  : PAYMENT_METHOD_LABELS[lang][paymentMethod]}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-600">
                {isIlo ? 'Mapattapatta a Proseso' : 'Estimated Processing'}
              </dt>
              <dd className="font-medium text-slate-900 text-right">
                {selectedCatalog.processingTime}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-600">
                {isIlo ? 'Wagas ti Panangala' : 'Release Format'}
              </dt>
              <dd className="font-medium text-slate-900 text-right">
                {selectedCatalog.delivery}
              </dd>
            </div>
          </dl>

          <div className="space-y-2.5 text-xs text-slate-600">
            <p className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
              <Info className="w-4 h-4 text-blue-800" />
              <span>{isIlo ? 'Sakbay nga Ipatulod' : 'Before You Submit'}</span>
            </p>
            <ul className="space-y-1.5 list-disc pl-4">
              {isIlo ? (
                <>
                  <li>
                    Siguraduen a nalawag ti retrato ti ID ken mabasa ti nagan ken
                    direksion.
                  </li>
                  <li>
                    Mabalinmo a kitaen ti kasasaad iti <strong>Dagiti Kiddawko</strong>{' '}
                    ken aktibaren dagiti push notification.
                  </li>
                  <li>
                    No alaen idiay hall, itugot ti orihinal nga ID idiay{' '}
                    {barangaySettings.hallName}.
                  </li>
                </>
              ) : (
                <>
                  <li>
                    Ensure your ID photo is well-lit with readable name and address.
                  </li>
                  <li>
                    You can track progress live in <strong>My Requests</strong> and
                    enable push notifications.
                  </li>
                  <li>
                    For physical claiming, bring the same original ID to{' '}
                    {barangaySettings.hallName}.
                  </li>
                </>
              )}
            </ul>
          </div>
        </aside>
      </form>
    </div>
  );
}
