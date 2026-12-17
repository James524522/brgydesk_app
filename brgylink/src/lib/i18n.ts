import type {
  AnnouncementCategory,
  AnnouncementPriority,
  DocumentType,
  PaymentMethod,
  PaymentStatus,
  RequestStatus,
} from '../types/barangay';

export type AppLanguage = 'ilo' | 'en';

export const DOC_TYPE_LABELS: Record<AppLanguage, Record<DocumentType, string>> = {
  ilo: {
    'Barangay Clearance': 'Palubos ti Barangay',
    'Certificate of Indigency': 'Sertipiko ti Kinakurapay',
    'Certificate of Residency': 'Sertipiko ti Panagindeg',
    'Blotter / Incident Report': 'Report ti Pasamak',
  },
  en: {
    'Barangay Clearance': 'Barangay Clearance',
    'Certificate of Indigency': 'Certificate of Indigency',
    'Certificate of Residency': 'Certificate of Residency',
    'Blotter / Incident Report': 'Blotter / Incident Report',
  },
};

export const DOC_TYPE_SUBHEADINGS: Record<AppLanguage, Record<DocumentType, string>> = {
  ilo: {
    'Barangay Clearance': 'Barangay Clearance',
    'Certificate of Indigency': 'Certificate of Indigency',
    'Certificate of Residency': 'Certificate of Residency',
    'Blotter / Incident Report': 'Blotter / Incident Report',
  },
  en: {
    'Barangay Clearance': 'Palubos ti Barangay',
    'Certificate of Indigency': 'Sertipiko ti Kinakurapay',
    'Certificate of Residency': 'Sertipiko ti Panagindeg',
    'Blotter / Incident Report': 'Report ti Pasamak',
  },
};

export const PAYMENT_METHOD_LABELS: Record<AppLanguage, Record<PaymentMethod, string>> = {
  ilo: {
    GCash: 'GCash',
    Maya: 'Maya',
    'Cash on Pickup': 'Bayad Inton Alaen (Cash)',
    'Fee Exempt (Indigency)': 'Libre (Awan Bayad)',
  },
  en: {
    GCash: 'GCash',
    Maya: 'Maya',
    'Cash on Pickup': 'Cash on Pickup',
    'Fee Exempt (Indigency)': 'Fee Exempt (Indigency)',
  },
};

export const PAYMENT_STATUS_LABELS: Record<AppLanguage, Record<PaymentStatus, string>> = {
  ilo: {
    Unpaid: 'Saan pay a nabayadan',
    'Pending Verification': 'Ur-urayen ti Beripikasion',
    Paid: 'Nabayadanen',
    Waived: 'Libre',
  },
  en: {
    Unpaid: 'Unpaid',
    'Pending Verification': 'Pending Verification',
    Paid: 'Paid',
    Waived: 'Waived',
  },
};

export const STATUS_LABELS: Record<AppLanguage, Record<RequestStatus, string>> = {
  ilo: {
    Submitted: 'Naipatulod',
    Processing: 'Maar-aramid',
    'Ready for Pickup': 'Nakasaganan a Maala',
    'Approved for Download': 'Naaprobaran a Ma-download',
    Completed: 'Nalpasen',
    Cancelled: 'Nakansela',
  },
  en: {
    Submitted: 'Submitted',
    Processing: 'Processing',
    'Ready for Pickup': 'Ready for Pickup',
    'Approved for Download': 'Approved for Download',
    Completed: 'Completed',
    Cancelled: 'Cancelled',
  },
};

export const CATEGORY_LABELS: Record<AppLanguage, Record<AnnouncementCategory, string>> = {
  ilo: {
    'Water Interruption': 'Pannakaputed ti Danum',
    'Power Advisory': 'Abiso ti Koriente',
    'Sangguniang Barangay': 'Sangguniang Barangay',
    'Clean-Up Drive': 'Panagdalus ti Komunidad',
    'Health & Safety': 'Salun-at ken Kinatalged',
  },
  en: {
    'Water Interruption': 'Water Interruption',
    'Power Advisory': 'Power Advisory',
    'Sangguniang Barangay': 'Sangguniang Barangay',
    'Clean-Up Drive': 'Clean-Up Drive',
    'Health & Safety': 'Health & Safety',
  },
};

export const PRIORITY_LABELS: Record<AppLanguage, Record<AnnouncementPriority, string>> = {
  ilo: {
    Urgent: 'Naganat a Pakaammo',
    Advisory: 'Opisyal nga Abiso',
    Community: 'Programa ti Komunidad',
  },
  en: {
    Urgent: 'Urgent Alert',
    Advisory: 'Official Advisory',
    Community: 'Community Program',
  },
};

export const VALID_ID_OPTIONS: Record<AppLanguage, string[]> = {
  ilo: [
    'PhilSys National ID',
    'Lisensia ti Agmaneho (LTO)',
    'Pasaporte',
    'Voter’s ID / Sertipikasion',
    'UMID / SSS / GSIS Card',
    'Postal ID',
    'Senior Citizen / PWD ID',
    'ID ti Eskuela wenno Trabaho',
  ],
  en: [
    'PhilSys National ID',
    'Driver’s License (LTO)',
    'Passport',
    'Voter’s ID / Certification',
    'UMID / SSS / GSIS Card',
    'Postal ID',
    'Senior Citizen / PWD ID',
    'School / Company ID',
  ],
};

export const DOCUMENT_CATALOG_BY_LANG: Record<
  AppLanguage,
  {
    type: DocumentType;
    label: string;
    sublabel: string;
    fee: number;
    processingTime: string;
    delivery: string;
    description: string;
  }[]
> = {
  ilo: [
    {
      type: 'Barangay Clearance',
      label: 'Palubos ti Barangay',
      sublabel: 'Barangay Clearance',
      fee: 50,
      processingTime: 'Iti met laeng nga aldaw (2–4 oras)',
      delivery: 'Digital a Kopia wenno Maala idiay Hall',
      description:
        'Masapul para iti panagaplay ti trabaho, police clearance, postal ID, ken business permit.',
    },
    {
      type: 'Certificate of Indigency',
      label: 'Sertipiko ti Kinakurapay',
      sublabel: 'Certificate of Indigency',
      fee: 0,
      processingTime: 'Prioridad (1–2 oras)',
      delivery: 'Digital a Download wenno Maala idiay Hall',
      description:
        'Maited nga awan bayadna para iti tulong medikal, DSWD, tulong legal, ken iskolarsip.',
    },
    {
      type: 'Certificate of Residency',
      label: 'Sertipiko ti Panagindeg',
      sublabel: 'Certificate of Residency',
      fee: 50,
      processingTime: 'Iti met laeng nga aldaw (2–4 oras)',
      delivery: 'Digital a Download wenno Maala idiay Hall',
      description:
        'Mangpaneknek iti agdama a panagnaed iti Barangay Santa Rosa, Bangued para iti banko, eskuela, wenno serbisio.',
    },
    {
      type: 'Blotter / Incident Report',
      label: 'Report ti Pasamak',
      sublabel: 'Blotter / Incident Report',
      fee: 0,
      processingTime: 'Dagus a Panagawat ti Opisina',
      delivery: 'Kompidensial a Reperensia ti Lupong',
      description:
        'Agipila ti pormal a report maipapan iti pasamak iti kaarruba, napukaw a banag, wenno pannakikappia iti Lupong.',
    },
  ],
  en: [
    {
      type: 'Barangay Clearance',
      label: 'Barangay Clearance',
      sublabel: 'Palubos ti Barangay',
      fee: 50,
      processingTime: 'Same day (2–4 hrs)',
      delivery: 'Digital PDF/Print or Hall Pickup',
      description:
        'Required for local employment, police clearance, postal ID, and business permit applications.',
    },
    {
      type: 'Certificate of Indigency',
      label: 'Certificate of Indigency',
      sublabel: 'Sertipiko ti Kinakurapay',
      fee: 0,
      processingTime: 'Priority (1–2 hrs)',
      delivery: 'Digital Download or Hall Pickup',
      description:
        'Issued free of charge for medical assistance, DSWD aid, legal assistance, and scholarship grants.',
    },
    {
      type: 'Certificate of Residency',
      label: 'Certificate of Residency',
      sublabel: 'Sertipiko ti Panagindeg',
      fee: 50,
      processingTime: 'Same day (2–4 hrs)',
      delivery: 'Digital Download or Hall Pickup',
      description:
        'Certifies current residency in Barangay Santa Rosa, Bangued for bank, school, or utility applications.',
    },
    {
      type: 'Blotter / Incident Report',
      label: 'Blotter / Incident Report',
      sublabel: 'Report ti Pasamak',
      fee: 0,
      processingTime: 'Immediate Desk Intake',
      delivery: 'Confidential Hall Reference & Lupong Intake',
      description:
        'File a formal neighborhood incident, lost item, or barangay mediation log with Lupong Tagapamayapa.',
    },
  ],
};
