import type { Timestamp } from 'firebase/firestore';
import barangayCivicSealImg from '../assets/images/barangay_civic_seal_1794549781249.jpg';
import communityCleanupDriveImg from '../assets/images/community_cleanup_drive_1794549783860.jpg';
import heroBarangayHallImg from '../assets/images/hero_barangay_hall_1794549782752.jpg';

export const DEVELOPER_EMAIL = 'tandinganjrj@gmail.com';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export const DOCUMENT_TYPES = [
  'Barangay Clearance',
  'Certificate of Indigency',
  'Certificate of Residency',
  'Blotter / Incident Report',
] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOC_TYPE_LABELS_ILO: Record<DocumentType, string> = {
  'Barangay Clearance': 'Barangay Clearance',
  'Certificate of Indigency': 'Sertipiko ti Kinakurapay (Indigency)',
  'Certificate of Residency': 'Sertipiko ti Panagindeg (Residency)',
  'Blotter / Incident Report': 'Blotter / Report ti Pasamak',
};

export const PAYMENT_METHODS = [
  'GCash',
  'Maya',
  'Cash on Pickup',
  'Fee Exempt (Indigency)',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS_ILO: Record<PaymentMethod, string> = {
  GCash: 'GCash',
  Maya: 'Maya',
  'Cash on Pickup': 'Bayad Inton Alaen (Cash)',
  'Fee Exempt (Indigency)': 'Libre (Awan Bayad)',
};

export const PAYMENT_STATUSES = [
  'Unpaid',
  'Pending Verification',
  'Paid',
  'Waived',
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_LABELS_ILO: Record<PaymentStatus, string> = {
  Unpaid: 'Saan pay a nabayadan',
  'Pending Verification': 'Ur-urayen ti Beripikasion',
  Paid: 'Nabayadanen',
  Waived: 'Libre',
};

export const REQUEST_STATUSES = [
  'Submitted',
  'Processing',
  'Ready for Pickup',
  'Approved for Download',
  'Completed',
  'Cancelled',
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const STATUS_LABELS_ILO: Record<RequestStatus, string> = {
  Submitted: 'Naipatulod',
  Processing: 'Maar-aramid',
  'Ready for Pickup': 'Nakasaganan a Maala',
  'Approved for Download': 'Naaprobaran a Ma-download',
  Completed: 'Nalpasen',
  Cancelled: 'Nakansela',
};

export const ANNOUNCEMENT_CATEGORIES = [
  'Water Interruption',
  'Power Advisory',
  'Sangguniang Barangay',
  'Clean-Up Drive',
  'Health & Safety',
] as const;

export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];

export const CATEGORY_LABELS_ILO: Record<AnnouncementCategory, string> = {
  'Water Interruption': 'Pannakaputed ti Danum',
  'Power Advisory': 'Abiso ti Koriente',
  'Sangguniang Barangay': 'Sangguniang Barangay',
  'Clean-Up Drive': 'Panagdalus ti Komunidad',
  'Health & Safety': 'Salun-at ken Kinatalged',
};

export const ANNOUNCEMENT_PRIORITIES = [
  'Urgent',
  'Advisory',
  'Community',
] as const;

export type AnnouncementPriority = (typeof ANNOUNCEMENT_PRIORITIES)[number];

export const PRIORITY_LABELS_ILO: Record<AnnouncementPriority, string> = {
  Urgent: 'Naganat a Pakaammo',
  Advisory: 'Opisyal nga Abiso',
  Community: 'Programa ti Komunidad',
};

export const PUROK_OPTIONS = [
  'Purok 1 — Mabini',
  'Purok 2 — Bonifacio',
  'Purok 3 — Rizal',
  'Purok 4 — Del Pilar',
  'Purok 5 — Luna',
  'Purok 6 — Silang',
  'Purok 7 — Aguinaldo',
] as const;

export const VALID_ID_TYPES = [
  'PhilSys National ID',
  'Lisensia ti Agmaneho (LTO)',
  'Pasaporte',
  'Voter’s ID / Sertipikasion',
  'UMID / SSS / GSIS Card',
  'Postal ID',
  'Senior Citizen / PWD ID',
  'ID ti Eskuela wenno Trabaho',
] as const;

export interface DocumentCatalogItem {
  type: DocumentType;
  label: string;
  fee: number;
  processingTime: string;
  requirements: string;
  delivery: string;
  description: string;
}

export const DOCUMENT_CATALOG: DocumentCatalogItem[] = [
  {
    type: 'Barangay Clearance',
    label: 'Barangay Clearance',
    fee: 50,
    processingTime: 'Iti met laeng nga aldaw (2–4 oras)',
    requirements: '1 a Balido nga ID ti Gobierno',
    delivery: 'Digital a Kopia wenno Maala idiay Hall',
    description:
      'Masapul para iti panagaplay ti trabaho, police clearance, postal ID, ken business permit.',
  },
  {
    type: 'Certificate of Indigency',
    label: 'Sertipiko ti Kinakurapay',
    fee: 0,
    processingTime: 'Prioridad (1–2 oras)',
    requirements: '1 a Balido nga ID + Rason',
    delivery: 'Digital a Download wenno Maala idiay Hall',
    description:
      'Maited nga awan bayadna para iti tulong medikal, DSWD, tulong legal, ken iskolarsip.',
  },
  {
    type: 'Certificate of Residency',
    label: 'Sertipiko ti Panagindeg',
    fee: 50,
    processingTime: 'Iti met laeng nga aldaw (2–4 oras)',
    requirements: '1 a Balido nga ID nga addaan Direksion',
    delivery: 'Digital a Download wenno Maala idiay Hall',
    description:
      'Mangpaneknek iti agdama a panagnaed iti Barangay Santa Rosa, Bangued para iti banko, eskuela, wenno serbisio.',
  },
  {
    type: 'Blotter / Incident Report',
    label: 'Blotter / Report ti Pasamak',
    fee: 0,
    processingTime: 'Dagus a Panagawat ti Opisina',
    requirements: '1 a Balido nga ID + Salaysay',
    delivery: 'Kompidensial a Reperensia ti Lupong',
    description:
      'Agipila ti pormal a report maipapan iti pasamak iti kaarruba, napukaw a banag, wenno pannakikappia iti Lupong.',
  },
];

export const FIELD_LIMITS = {
  residentNameMax: 120,
  purokMax: 80,
  contactNumberMax: 32,
  purposeMax: 500,
  incidentDetailsMax: 1500,
  idTypeMax: 60,
  idNumberMax: 60,
  idImageDataUrlMax: 350000,
  paymentReferenceMax: 80,
  staffRemarksMax: 400,
  announcementTitleMax: 140,
  announcementSummaryMax: 600,
  affectedAreasMax: 200,
  scheduleLabelMax: 120,
} as const;

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  purok: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone: string;
  streetAddress: string;
  updatedAt?: Timestamp;
}

export interface DocumentRequestRecord {
  requestId: string;
  residentUid: string;
  residentName: string;
  purok: string;
  contactNumber: string;
  documentType: DocumentType;
  purpose: string;
  incidentDetails: string;
  idType: string;
  idNumber: string;
  idImageDataUrl: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference: string;
  feeAmount: number;
  status: RequestStatus;
  staffRemarks: string;
  controlNumber: string;
  managerUids?: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AnnouncementRecord {
  announcementId: string;
  title: string;
  category: AnnouncementCategory;
  summary: string;
  affectedAreas: string;
  scheduleLabel: string;
  priority: AnnouncementPriority;
  authorUid: string;
  authorName: string;
  publishedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ResidentNotificationRecord {
  notificationId: string;
  recipientUid: string;
  title: string;
  body: string;
  type: 'status_update' | 'payment_verified' | 'announcement';
  relatedRequestId: string;
  isRead: boolean;
  createdAt?: Timestamp;
}

export type ManagerRole = 'manager' | 'secretary' | 'captain' | 'staff';

export interface ManagerRecord {
  uid: string;
  role: ManagerRole;
  displayName: string;
  contactLabel: string;
  createdAt?: Timestamp;
}

export interface PortalConfigRecord {
  configId: string;
  managerUids: string[];
  updatedAt?: Timestamp;
}

export interface ManagerAccessRequestRecord {
  uid: string;
  applicantName: string;
  roleTitle: string;
  contactInfo: string;
  status: 'pending';
  createdAt?: Timestamp;
}

export type BarangayMediaSlot = 'hero' | 'cleanup' | 'seal' | 'backdrop';

export interface BarangayMediaRecord {
  mediaId: BarangayMediaSlot;
  imageUrl: string;
  caption: string;
  updatedByUid?: string;
  updatedAt?: Timestamp;
}

export type BarangayMediaMap = Record<
  BarangayMediaSlot,
  { imageUrl: string; caption: string }
>;

export const DEFAULT_BARANGAY_MEDIA: BarangayMediaMap = {
  hero: {
    imageUrl: heroBarangayHallImg,
    caption: 'Barangay Santa Rosa, Bangued Public Service Center',
  },
  cleanup: {
    imageUrl: communityCleanupDriveImg,
    caption: 'Tapat Ko, Linis Ko Community Clean-Up Drive',
  },
  seal: {
    imageUrl: barangayCivicSealImg,
    caption: 'Official Seal of Barangay Santa Rosa, Bangued',
  },
  backdrop: {
    imageUrl: '',
    caption: 'Portal Background Image',
  },
};

export interface BarangaySettingsRecord {
  settingId: 'info';
  barangayName: string;
  municipalityProvince: string;
  hallName: string;
  officeHours: string;
  pickupWindows: string;
  treasuryGcashNumber: string;
  treasuryAccountLabel: string;
  emergencyHotline: string;
  punongBarangayName: string;
  ordinanceLabel: string;
  sessionSchedule: string;
  mediationSchedule: string;
  heroKicker: string;
  heroHeadline: string;
  heroDescription: string;
  cleanupTitle: string;
  cleanupSchedule: string;
  cleanupDescription: string;
  puroks: string[];
  updatedByUid?: string;
  updatedAt?: Timestamp;
}

export const DEFAULT_BARANGAY_SETTINGS: BarangaySettingsRecord = {
  settingId: 'info',
  barangayName: 'Barangay Santa Rosa',
  municipalityProvince: 'Bangued, Abra',
  hallName: 'Barangay Santa Rosa Hall, Bangued',
  officeHours: 'Mon–Sat, 8:00 AM – 5:00 PM',
  pickupWindows: 'Window 1 (Clearances) & Window 2 (Treasury)',
  treasuryGcashNumber: '0917 555 0123',
  treasuryAccountLabel: 'Brgy. Santa Rosa, Bangued Treasury',
  emergencyHotline: '(02) 8555-0199',
  punongBarangayName: 'HON. ROBERTO M. SANTOS',
  ordinanceLabel: 'Barangay Revenue Ordinance No. 2026-04',
  sessionSchedule: '1st & 3rd Tue, 2:00 PM',
  mediationSchedule: 'Wed & Fri, 9:00 AM – 4:00 PM',
  heroKicker: '',
  heroHeadline: '',
  heroDescription: '',
  cleanupTitle: 'Tapat Ko, Linis Ko Program',
  cleanupSchedule: 'Saturdays · 6:00 AM',
  cleanupDescription: '',
  puroks: [...PUROK_OPTIONS],
};

