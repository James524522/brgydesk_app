import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  consumeGoogleRedirectResult,
  db,
  formatLocalPhNumber,
  OperationType,
  handleFirestoreError,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  DEFAULT_BARANGAY_MEDIA,
  DEFAULT_BARANGAY_SETTINGS,
  DEVELOPER_EMAIL,
  DOCUMENT_CATALOG,
  FIELD_LIMITS,
  PUROK_OPTIONS,
  type AnnouncementCategory,
  type AnnouncementPriority,
  type AnnouncementRecord,
  type BarangayMediaMap,
  type BarangayMediaRecord,
  type BarangayMediaSlot,
  type BarangaySettingsRecord,
  type DocumentRequestRecord,
  type DocumentType,
  type ManagerAccessRequestRecord,
  type ManagerRecord,
  type ManagerRole,
  type PaymentMethod,
  type PaymentStatus,
  type PortalConfigRecord,
  type RequestStatus,
  type ResidentNotificationRecord,
  type UserPrivateInfo,
  type UserPublicProfile,
} from '../types/barangay';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function makeControlNumber(docType: DocumentType): string {
  const codeMap: Record<DocumentType, string> = {
    'Barangay Clearance': 'CLR',
    'Certificate of Indigency': 'IND',
    'Certificate of Residency': 'RES',
    'Blotter / Incident Report': 'BLT',
  };
  const num = Math.floor(100000 + Math.random() * 900000);
  return `BRGY-${codeMap[docType]}-${num}`;
}

function getTimestampMillis(ts?: { toMillis?: () => number } | null): number {
  if (ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  return Date.now();
}

export interface SubmitRequestPayload {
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
  paymentReference: string;
}

export interface CreateAnnouncementPayload {
  title: string;
  category: AnnouncementCategory;
  summary: string;
  affectedAreas: string;
  scheduleLabel: string;
  priority: AnnouncementPriority;
}

export function useBrgyLinkData() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isDeveloper, setIsDeveloper] = useState(false);
  const [isManager, setIsManager] = useState(false);
  const [managerProfile, setManagerProfile] = useState<ManagerRecord | null>(null);

  const [publicProfile, setPublicProfile] = useState<UserPublicProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);

  const [requests, setRequests] = useState<DocumentRequestRecord[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);

  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(true);

  const [notifications, setNotifications] = useState<ResidentNotificationRecord[]>([]);
  const [liveToast, setLiveToast] = useState<{ title: string; body: string } | null>(null);

  // Developer & Manager assignment states
  const [portalConfig, setPortalConfig] = useState<PortalConfigRecord | null>(null);
  const [managers, setManagers] = useState<ManagerRecord[]>([]);
  const [managerAccessRequests, setManagerAccessRequests] = useState<
    ManagerAccessRequestRecord[]
  >([]);
  const [myManagerAccessRequest, setMyManagerAccessRequest] =
    useState<ManagerAccessRequestRecord | null>(null);
  const [devTotalRequestsCount, setDevTotalRequestsCount] = useState<number>(0);

  // Public Barangay Information & Background Images (editable by Developer)
  const [barangaySettings, setBarangaySettings] = useState<BarangaySettingsRecord>(
    DEFAULT_BARANGAY_SETTINGS
  );
  const [barangayMedia, setBarangayMedia] = useState<BarangayMediaMap>(
    DEFAULT_BARANGAY_MEDIA
  );
  const [redirectAuthError, setRedirectAuthError] = useState<string | null>(null);

  const [browserPushPermission, setBrowserPushPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const initialNotifLoadRef = useRef(true);
  const seenAnnouncementIdsRef = useRef<Set<string>>(new Set());
  const initialAnnouncementLoadRef = useRef(true);
  const seenManagerReqIdsRef = useRef<Set<string>>(new Set());
  const initialManagerReqLoadRef = useRef(true);

  const triggerToastAndBrowserPush = useCallback((title: string, body: string) => {
    setLiveToast({ title, body });
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore browsers that block Notification constructor inside iframes
      }
    }
  }, []);

  useEffect(() => {
    if (!liveToast) return;
    const timer = window.setTimeout(() => setLiveToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [liveToast]);

  const requestPushPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPushPermission('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setBrowserPushPermission(perm);
    if (perm === 'granted') {
      setLiveToast({
        title: 'Aktibo dagiti Push Alert',
        body: 'Maawatmo dagiti dagus a pakaammo para kadagiti kiddawmo ken pakaammo ti barangay.',
      });
    }
  }, []);

  // Boot test connection + Google redirect completion + Auth state listener
  useEffect(() => {
    testFirestoreConnection();
    consumeGoogleRedirectResult().then(({ error }) => {
      if (error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('auth/unauthorized-domain')) {
          const host =
            typeof window !== 'undefined' ? window.location.hostname : 'this domain';
          setRedirectAuthError(
            `Domain "${host}" must be added in Firebase Console → Authentication → Settings → Authorized domains for Google Sign-In.`
          );
        } else {
          setRedirectAuthError(
            `Google redirect sign-in did not complete (${msg}).`
          );
        }
      }
    });

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      seenNotifIdsRef.current.clear();
      initialNotifLoadRef.current = true;
      seenManagerReqIdsRef.current.clear();
      initialManagerReqLoadRef.current = true;

      if (!nextUser) {
        setIsDeveloper(false);
        setIsManager(false);
        setManagerProfile(null);
        setPublicProfile(null);
        setPrivateInfo(null);
        setRequests([]);
        setNotifications([]);
        setManagers([]);
        setManagerAccessRequests([]);
        setMyManagerAccessRequest(null);
        setAuthReady(true);
        return;
      }

      const isVerified =
        nextUser.emailVerified === true || Boolean(nextUser.phoneNumber);

      const devFlag =
        nextUser.email === DEVELOPER_EMAIL && nextUser.emailVerified === true;
      setIsDeveloper(devFlag);
      setAuthReady(true);

      // Ensure resident profile documents exist for verified email or phone users
      if (isVerified) {
        const localPhone = nextUser.phoneNumber
          ? formatLocalPhNumber(nextUser.phoneNumber).slice(0, 32)
          : '';
        try {
          const pubRef = doc(db, 'users', nextUser.uid);
          const pubSnap = await getDoc(pubRef);
          const fallbackName =
            nextUser.displayName || localPhone || 'Umili ti Barangay';
          if (!pubSnap.exists()) {
            await setDoc(pubRef, {
              uid: nextUser.uid,
              displayName: fallbackName.slice(0, FIELD_LIMITS.residentNameMax),
              purok: PUROK_OPTIONS[0],
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          const privRef = doc(db, 'users', nextUser.uid, 'private', 'info');
          const privSnap = await getDoc(privRef);
          if (!privSnap.exists()) {
            await setDoc(privRef, {
              uid: nextUser.uid,
              email: (nextUser.email || '').slice(0, 160),
              phone: localPhone,
              streetAddress: '',
              updatedAt: serverTimestamp(),
            });
          } else if (localPhone && !privSnap.data()?.phone) {
            await updateDoc(privRef, {
              phone: localPhone,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn('Profile bootstrap notice:', err);
        }
      }
    });

    return () => unsub();
  }, []);

  // Listen to public portalConfig/public (non-PII active manager UIDs)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'portalConfig', 'public'),
      (snap) => {
        if (snap.exists()) {
          setPortalConfig(snap.data() as PortalConfigRecord);
        } else {
          setPortalConfig(null);
        }
      },
      () => {
        // Ignore if portalConfig/public has not been created yet
      }
    );
    return () => unsub();
  }, []);

  // Listen to public Barangay Information (/barangaySettings/info) & Background Images (/barangayMedia/{slot})
  useEffect(() => {
    const unsubSettings = onSnapshot(
      doc(db, 'barangaySettings', 'info'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<BarangaySettingsRecord>;
          setBarangaySettings({
            ...DEFAULT_BARANGAY_SETTINGS,
            ...data,
            puroks:
              Array.isArray(data.puroks) && data.puroks.length > 0
                ? data.puroks
                : [...PUROK_OPTIONS],
          });
        } else {
          setBarangaySettings(DEFAULT_BARANGAY_SETTINGS);
        }
      },
      () => {
        // Ignore if settings doc has not been customized yet
      }
    );

    const slots: BarangayMediaSlot[] = ['hero', 'cleanup', 'seal', 'backdrop'];
    const mediaUnsubs = slots.map((slot) =>
      onSnapshot(
        doc(db, 'barangayMedia', slot),
        (snap) => {
          setBarangayMedia((prev) => {
            if (snap.exists()) {
              const data = snap.data() as BarangayMediaRecord;
              const rawUrl = (data.imageUrl || '').trim();
              const resolvedUrl =
                !rawUrl || rawUrl.startsWith('/src/assets/images/')
                  ? DEFAULT_BARANGAY_MEDIA[slot].imageUrl
                  : rawUrl;
              return {
                ...prev,
                [slot]: {
                  imageUrl: resolvedUrl,
                  caption: data.caption || DEFAULT_BARANGAY_MEDIA[slot].caption,
                },
              };
            }
            return {
              ...prev,
              [slot]: DEFAULT_BARANGAY_MEDIA[slot],
            };
          });
        },
        () => {
          // Ignore if slot has not been customized yet
        }
      )
    );

    return () => {
      unsubSettings();
      mediaUnsubs.forEach((u) => u());
    };
  }, []);

  // Live listener for current user's Manager status (/admins/{uid}) and pending manager application
  useEffect(() => {
    if (!authReady || !user) {
      setIsManager(false);
      setManagerProfile(null);
      setMyManagerAccessRequest(null);
      return;
    }

    const adminDocPath = `admins/${user.uid}`;
    const unsubAdmin = onSnapshot(
      doc(db, 'admins', user.uid),
      (snap) => {
        if (snap.exists()) {
          setIsManager(true);
          setManagerProfile(snap.data() as ManagerRecord);
        } else {
          setIsManager(false);
          setManagerProfile(null);
        }
      },
      (error) => {
        setIsManager(false);
        setManagerProfile(null);
        if (!error.message.includes('permission')) {
          handleFirestoreError(error, OperationType.GET, adminDocPath);
        }
      }
    );

    const reqDocPath = `managerRequests/${user.uid}`;
    const unsubReq = onSnapshot(
      doc(db, 'managerRequests', user.uid),
      (snap) => {
        if (snap.exists()) {
          setMyManagerAccessRequest(snap.data() as ManagerAccessRequestRecord);
        } else {
          setMyManagerAccessRequest(null);
        }
      },
      (error) => {
        if (!error.message.includes('permission')) {
          handleFirestoreError(error, OperationType.GET, reqDocPath);
        }
      }
    );

    return () => {
      unsubAdmin();
      unsubReq();
    };
  }, [authReady, user]);

  // Developer listeners: active managers list, pending manager access requests, total request count
  useEffect(() => {
    if (!authReady || !user || !isDeveloper) {
      setManagers([]);
      setManagerAccessRequests([]);
      setDevTotalRequestsCount(0);
      return;
    }

    const unsubManagers = onSnapshot(
      collection(db, 'admins'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ManagerRecord);
        list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setManagers(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'admins')
    );

    const unsubApplications = onSnapshot(
      collection(db, 'managerRequests'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ManagerAccessRequestRecord);
        list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setManagerAccessRequests(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'managerRequests')
    );

    const unsubAllCount = onSnapshot(
      collection(db, 'documentRequests'),
      (snap) => {
        setDevTotalRequestsCount(snap.size);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'documentRequests')
    );

    return () => {
      unsubManagers();
      unsubApplications();
      unsubAllCount();
    };
  }, [authReady, user, isDeveloper]);

  // Listen to user's own public & private profile
  useEffect(() => {
    if (!authReady || !user) return;
    const pubPath = `users/${user.uid}`;
    const privPath = `users/${user.uid}/private/info`;

    const unsubPub = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          setPublicProfile(snap.data() as UserPublicProfile);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, pubPath)
    );

    const unsubPriv = onSnapshot(
      doc(db, 'users', user.uid, 'private', 'info'),
      (snap) => {
        if (snap.exists()) {
          setPrivateInfo(snap.data() as UserPrivateInfo);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, privPath)
    );

    return () => {
      unsubPub();
      unsubPriv();
    };
  }, [authReady, user]);

  // Listen to Public Announcements
  useEffect(() => {
    setAnnouncementsLoading(true);
    const annQuery = query(collection(db, 'announcements'), orderBy('publishedAt', 'desc'));
    const unsub = onSnapshot(
      annQuery,
      (snapshot) => {
        const items: AnnouncementRecord[] = snapshot.docs.map(
          (d) => d.data() as AnnouncementRecord
        );
        setAnnouncements(items);
        setAnnouncementsLoading(false);

        if (initialAnnouncementLoadRef.current) {
          items.forEach((item) => seenAnnouncementIdsRef.current.add(item.announcementId));
          initialAnnouncementLoadRef.current = false;
        } else {
          items.forEach((item) => {
            if (!seenAnnouncementIdsRef.current.has(item.announcementId)) {
              seenAnnouncementIdsRef.current.add(item.announcementId);
              triggerToastAndBrowserPush(
                `Pakaammo ti Barangay: ${item.category}`,
                item.title
              );
            }
          });
        }
      },
      (error) => {
        setAnnouncementsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'announcements');
      }
    );

    return () => unsub();
  }, [triggerToastAndBrowserPush]);

  // Listen to Document Requests (Manager sees all routed requests, Resident sees own)
  useEffect(() => {
    if (!authReady || !user) {
      setRequests([]);
      setRequestsLoading(false);
      return;
    }
    setRequestsLoading(true);
    seenManagerReqIdsRef.current.clear();
    initialManagerReqLoadRef.current = true;

    const reqQuery = isManager
      ? query(
          collection(db, 'documentRequests'),
          where('managerUids', 'array-contains', user.uid)
        )
      : query(
          collection(db, 'documentRequests'),
          where('residentUid', '==', user.uid)
        );

    const unsub = onSnapshot(
      reqQuery,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => d.data() as DocumentRequestRecord);
        rows.sort(
          (a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
        );
        setRequests(rows);
        setRequestsLoading(false);

        if (isManager) {
          if (initialManagerReqLoadRef.current) {
            rows.forEach((r) => seenManagerReqIdsRef.current.add(r.requestId));
            initialManagerReqLoadRef.current = false;
          } else {
            rows.forEach((r) => {
              if (!seenManagerReqIdsRef.current.has(r.requestId)) {
                seenManagerReqIdsRef.current.add(r.requestId);
                triggerToastAndBrowserPush(
                  `Baro a Kiddaw: ${r.documentType}`,
                  `${r.residentName} (${r.purok}) · ${r.contactNumber}`
                );
              }
            });
          }
        }
      },
      (error) => {
        setRequestsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'documentRequests');
      }
    );

    return () => unsub();
  }, [authReady, user, isManager, triggerToastAndBrowserPush]);

  // Listen to Resident Notifications
  useEffect(() => {
    if (!authReady || !user) {
      setNotifications([]);
      return;
    }

    const notifQuery = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', user.uid)
    );

    const unsub = onSnapshot(
      notifQuery,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as ResidentNotificationRecord);
        items.sort(
          (a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
        );
        setNotifications(items);

        if (initialNotifLoadRef.current) {
          items.forEach((n) => seenNotifIdsRef.current.add(n.notificationId));
          initialNotifLoadRef.current = false;
        } else {
          items.forEach((n) => {
            if (!seenNotifIdsRef.current.has(n.notificationId)) {
              seenNotifIdsRef.current.add(n.notificationId);
              if (!n.isRead) {
                triggerToastAndBrowserPush(n.title, n.body);
              }
            }
          });
        }
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
    );

    return () => unsub();
  }, [authReady, user, triggerToastAndBrowserPush]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const pendingManagerRequestsCount = useMemo(
    () =>
      isManager
        ? requests.filter(
            (r) =>
              r.status === 'Submitted' || r.paymentStatus === 'Pending Verification'
          ).length
        : 0,
    [isManager, requests]
  );

  const submitDocumentRequest = useCallback(
    async (payload: SubmitRequestPayload): Promise<DocumentRequestRecord> => {
      if (!user) {
        throw new Error('Sumrekka pay tapno maipatulod ti kiddaw.');
      }

      // Fetch live portalConfig/public so managerUids exactly matches Firestore rules check
      let activeManagerUids: string[] = [];
      try {
        const cfgSnap = await getDoc(doc(db, 'portalConfig', 'public'));
        if (cfgSnap.exists()) {
          const cfgData = cfgSnap.data() as PortalConfigRecord;
          if (Array.isArray(cfgData.managerUids)) {
            activeManagerUids = cfgData.managerUids.slice(0, 10);
          }
        }
      } catch {
        activeManagerUids = portalConfig?.managerUids?.slice(0, 10) || [];
      }

      const catalogItem = DOCUMENT_CATALOG.find((c) => c.type === payload.documentType);
      const feeAmount = catalogItem ? catalogItem.fee : 0;

      const resolvedMethod: PaymentMethod =
        feeAmount === 0 ? 'Fee Exempt (Indigency)' : payload.paymentMethod;

      let resolvedPaymentStatus: PaymentStatus = 'Unpaid';
      if (feeAmount === 0) {
        resolvedPaymentStatus = 'Waived';
      } else if (
        (resolvedMethod === 'GCash' || resolvedMethod === 'Maya') &&
        payload.paymentReference.trim().length > 0
      ) {
        resolvedPaymentStatus = 'Pending Verification';
      }

      const requestId = makeSafeId('req');
      const controlNumber = makeControlNumber(payload.documentType);
      const path = `documentRequests/${requestId}`;

      const record = {
        requestId,
        residentUid: user.uid,
        residentName: payload.residentName.trim().slice(0, FIELD_LIMITS.residentNameMax),
        purok: payload.purok.trim().slice(0, FIELD_LIMITS.purokMax),
        contactNumber: payload.contactNumber.trim().slice(0, FIELD_LIMITS.contactNumberMax),
        documentType: payload.documentType,
        purpose: payload.purpose.trim().slice(0, FIELD_LIMITS.purposeMax),
        incidentDetails: payload.incidentDetails
          .trim()
          .slice(0, FIELD_LIMITS.incidentDetailsMax),
        idType: payload.idType.trim().slice(0, FIELD_LIMITS.idTypeMax),
        idNumber: payload.idNumber.trim().slice(0, FIELD_LIMITS.idNumberMax),
        idImageDataUrl: payload.idImageDataUrl.slice(0, FIELD_LIMITS.idImageDataUrlMax),
        paymentMethod: resolvedMethod,
        paymentStatus: resolvedPaymentStatus,
        paymentReference: payload.paymentReference
          .trim()
          .slice(0, FIELD_LIMITS.paymentReferenceMax),
        feeAmount,
        status: 'Submitted' as RequestStatus,
        staffRemarks: '',
        controlNumber,
        managerUids: activeManagerUids,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'documentRequests', requestId), record);
        return record as unknown as DocumentRequestRecord;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, portalConfig]
  );

  const submitResidentPaymentReference = useCallback(
    async (
      req: DocumentRequestRecord,
      paymentMethod: 'GCash' | 'Maya' | 'Cash on Pickup',
      paymentReference: string
    ) => {
      if (!user) throw new Error('Masapul a sumrekka pay.');
      const trimmedRef = paymentReference.trim().slice(0, FIELD_LIMITS.paymentReferenceMax);
      const nextPayStatus: PaymentStatus =
        paymentMethod === 'Cash on Pickup' || trimmedRef.length === 0
          ? 'Unpaid'
          : 'Pending Verification';
      const path = `documentRequests/${req.requestId}`;

      try {
        await updateDoc(doc(db, 'documentRequests', req.requestId), {
          paymentMethod,
          paymentReference: trimmedRef,
          paymentStatus: nextPayStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const cancelResidentRequest = useCallback(
    async (req: DocumentRequestRecord) => {
      if (!user) throw new Error('Masapul a sumrekka pay.');
      const path = `documentRequests/${req.requestId}`;
      try {
        await updateDoc(doc(db, 'documentRequests', req.requestId), {
          status: 'Cancelled',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const managerUpdateRequest = useCallback(
    async (
      req: DocumentRequestRecord,
      updates: {
        status: RequestStatus;
        paymentStatus: PaymentStatus;
        staffRemarks: string;
      }
    ) => {
      if (!user || !isManager) {
        throw new Error('Masapul ti pammalubos ti Manager ti Barangay.');
      }

      const cleanRemarks = updates.staffRemarks
        .trim()
        .slice(0, FIELD_LIMITS.staffRemarksMax);
      const path = `documentRequests/${req.requestId}`;

      try {
        await updateDoc(doc(db, 'documentRequests', req.requestId), {
          status: updates.status,
          paymentStatus: updates.paymentStatus,
          staffRemarks: cleanRemarks,
          updatedAt: serverTimestamp(),
        });

        const statusChanged = updates.status !== req.status;
        const paymentVerified =
          updates.paymentStatus === 'Paid' && req.paymentStatus !== 'Paid';

        if (statusChanged || paymentVerified) {
          const notificationId = makeSafeId('notif');
          const statusLabelMap: Record<RequestStatus, string> = {
            Submitted: 'Naipatulod',
            Processing: 'Maar-aramid',
            'Ready for Pickup': 'Nakasaganan a Maala',
            'Approved for Download': 'Naaprobaran a Ma-download',
            Completed: 'Nalpasen',
            Cancelled: 'Nakansela',
          };
          const notifTitle = statusChanged
            ? `${req.documentType}: ${statusLabelMap[updates.status]}`
            : `Naiberipika ti Bayad (${req.controlNumber})`;
          const notifBody = statusChanged
            ? `Ti kiddawmo a ${req.controlNumber} ket "${statusLabelMap[updates.status]}" itan.${
                cleanRemarks ? ` Palagip: ${cleanRemarks}` : ''
              }`
            : `Naiberipika ti Tesorero ti Barangay ti bayadmo babaen ti ${req.paymentMethod} para iti ${req.controlNumber}.`;

          await setDoc(doc(db, 'notifications', notificationId), {
            notificationId,
            recipientUid: req.residentUid,
            title: notifTitle.slice(0, 140),
            body: notifBody.slice(0, 400),
            type: statusChanged ? 'status_update' : 'payment_verified',
            relatedRequestId: req.requestId,
            isRead: false,
            createdAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, isManager]
  );

  const managerCreateAnnouncement = useCallback(
    async (payload: CreateAnnouncementPayload) => {
      if (!user || !isManager) {
        throw new Error('Masapul ti pammalubos ti Manager ti Barangay.');
      }
      const announcementId = makeSafeId('ann');
      const path = `announcements/${announcementId}`;
      try {
        await setDoc(doc(db, 'announcements', announcementId), {
          announcementId,
          title: payload.title.trim().slice(0, FIELD_LIMITS.announcementTitleMax),
          category: payload.category,
          summary: payload.summary.trim().slice(0, FIELD_LIMITS.announcementSummaryMax),
          affectedAreas: payload.affectedAreas
            .trim()
            .slice(0, FIELD_LIMITS.affectedAreasMax),
          scheduleLabel: payload.scheduleLabel
            .trim()
            .slice(0, FIELD_LIMITS.scheduleLabelMax),
          priority: payload.priority,
          authorUid: user.uid,
          authorName: (
            managerProfile?.displayName ||
            user.displayName ||
            'Manager ti Barangay'
          ).slice(0, 100),
          publishedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, isManager, managerProfile]
  );

  const managerDeleteAnnouncement = useCallback(
    async (announcementId: string) => {
      if (!user || !isManager) {
        throw new Error('Masapul ti pammalubos ti Manager ti Barangay.');
      }
      const path = `announcements/${announcementId}`;
      try {
        await deleteDoc(doc(db, 'announcements', announcementId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, isManager]
  );

  const managerSeedInitialAdvisories = useCallback(async () => {
    if (!user || !isManager) return;
    const samples: CreateAnnouncementPayload[] = [
      {
        title: 'Nakaeskediul a Panagdalus: Tapat Ko, Linis Ko',
        category: 'Clean-Up Drive',
        summary:
          'Maawis amin a pagtaengan a makipagpaset iti linawas a panagwalis ken panagilas ti basura. Maurnong dagiti recyclable idiay estasion ti MRF iti tunggal Purok.',
        affectedAreas: 'Purok 1 agingga Purok 7 · Dagiti Kalsada',
        scheduleLabel: 'Sabado · 6:00 AM – 9:00 AM',
        priority: 'Community',
      },
      {
        title: 'Panagtarimaan ti Tubo ken Nakapsut a Danum',
        category: 'Water Interruption',
        summary:
          'Temporario a maputed ti danum gapu iti pannakasukat ti balbula iti kalsada ti Purok 1 ken Purok 2. Agurnong ti umdas a danum sakbay ti oras.',
        affectedAreas: 'Purok 1, Purok 2 ken Purok 4',
        scheduleLabel: 'Huebes · 10:00 PM – 4:00 AM',
        priority: 'Urgent',
      },
      {
        title: 'Regular a Sesion Publiko ti Sangguniang Barangay',
        category: 'Sangguniang Barangay',
        summary:
          'Silulukat a sesion maipapan iti panagpasayaat ti silaw ti kalsada, panagdalus ti kanal, ken panagpalista para iti programa dagiti senior citizen.',
        affectedAreas: 'Barangay Santa Rosa Session Hall, Bangued',
        scheduleLabel: 'Martes · 2:00 PM – 4:30 PM',
        priority: 'Advisory',
      },
    ];

    for (const item of samples) {
      await managerCreateAnnouncement(item);
    }
  }, [user, isManager, managerCreateAnnouncement]);

  // Developer-only: sync active managerUids across all documentRequests
  const syncRequestsManagerRouting = useCallback(async (managerUids: string[]) => {
    const snap = await getDocs(collection(db, 'documentRequests'));
    await Promise.all(
      snap.docs.map((d) =>
        updateDoc(doc(db, 'documentRequests', d.id), {
          managerUids,
          updatedAt: serverTimestamp(),
        }).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, `documentRequests/${d.id}`)
        )
      )
    );
  }, []);

  const developerAssignManager = useCallback(
    async (payload: {
      uid: string;
      displayName: string;
      role: ManagerRole;
      contactLabel: string;
    }) => {
      if (!user || !isDeveloper) {
        throw new Error('Developer access required.');
      }
      const cleanUid = payload.uid.trim();
      if (!/^[a-zA-Z0-9_-]+$/.test(cleanUid)) {
        throw new Error('Invalid User ID (UID) format.');
      }

      try {
        await setDoc(doc(db, 'admins', cleanUid), {
          uid: cleanUid,
          role: payload.role,
          displayName: payload.displayName.trim().slice(0, 120) || 'Barangay Manager',
          contactLabel: payload.contactLabel.trim().slice(0, 120),
          createdAt: serverTimestamp(),
        });

        const cfgSnap = await getDoc(doc(db, 'portalConfig', 'public'));
        const existingUids =
          cfgSnap.exists() && Array.isArray(cfgSnap.data()?.managerUids)
            ? (cfgSnap.data().managerUids as string[])
            : [];
        const nextUids = Array.from(new Set([...existingUids, cleanUid])).slice(0, 10);

        await setDoc(doc(db, 'portalConfig', 'public'), {
          configId: 'public',
          managerUids: nextUids,
          updatedAt: serverTimestamp(),
        });

        // Clean up any pending application for this UID
        try {
          await deleteDoc(doc(db, 'managerRequests', cleanUid));
        } catch {
          // Ignore if no pending application exists
        }

        // Route existing resident requests so the new Manager sees everything inside the app
        await syncRequestsManagerRouting(nextUids);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `admins/${cleanUid}`);
      }
    },
    [user, isDeveloper, syncRequestsManagerRouting]
  );

  const developerRemoveManager = useCallback(
    async (targetUid: string) => {
      if (!user || !isDeveloper) {
        throw new Error('Developer access required.');
      }
      try {
        await deleteDoc(doc(db, 'admins', targetUid));
        const cfgSnap = await getDoc(doc(db, 'portalConfig', 'public'));
        const existingUids =
          cfgSnap.exists() && Array.isArray(cfgSnap.data()?.managerUids)
            ? (cfgSnap.data().managerUids as string[])
            : [];
        const nextUids = existingUids.filter((id) => id !== targetUid);

        await setDoc(doc(db, 'portalConfig', 'public'), {
          configId: 'public',
          managerUids: nextUids,
          updatedAt: serverTimestamp(),
        });

        await syncRequestsManagerRouting(nextUids);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `admins/${targetUid}`);
      }
    },
    [user, isDeveloper, syncRequestsManagerRouting]
  );

  const developerRejectManagerRequest = useCallback(
    async (targetUid: string) => {
      if (!user || !isDeveloper) {
        throw new Error('Developer access required.');
      }
      try {
        await deleteDoc(doc(db, 'managerRequests', targetUid));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `managerRequests/${targetUid}`);
      }
    },
    [user, isDeveloper]
  );

  const developerSyncAllRequests = useCallback(async () => {
    if (!user || !isDeveloper) {
      throw new Error('Developer access required.');
    }
    try {
      const cfgSnap = await getDoc(doc(db, 'portalConfig', 'public'));
      const uids =
        cfgSnap.exists() && Array.isArray(cfgSnap.data()?.managerUids)
          ? (cfgSnap.data().managerUids as string[])
          : [];
      await syncRequestsManagerRouting(uids);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'documentRequests');
    }
  }, [user, isDeveloper, syncRequestsManagerRouting]);

  const developerSaveBarangaySettings = useCallback(
    async (
      payload: Omit<
        BarangaySettingsRecord,
        'settingId' | 'updatedByUid' | 'updatedAt'
      >
    ) => {
      if (!user || !isDeveloper) {
        throw new Error('Developer access required.');
      }
      const cleanPuroks = payload.puroks
        .map((p) => p.trim().slice(0, 80))
        .filter((p) => p.length > 0)
        .slice(0, 20);
      if (cleanPuroks.length === 0) {
        cleanPuroks.push(...PUROK_OPTIONS);
      }

      const path = 'barangaySettings/info';
      try {
        await setDoc(doc(db, 'barangaySettings', 'info'), {
          settingId: 'info',
          barangayName:
            payload.barangayName.trim().slice(0, 120) ||
            DEFAULT_BARANGAY_SETTINGS.barangayName,
          municipalityProvince:
            payload.municipalityProvince.trim().slice(0, 120) ||
            DEFAULT_BARANGAY_SETTINGS.municipalityProvince,
          hallName:
            payload.hallName.trim().slice(0, 160) || DEFAULT_BARANGAY_SETTINGS.hallName,
          officeHours:
            payload.officeHours.trim().slice(0, 120) ||
            DEFAULT_BARANGAY_SETTINGS.officeHours,
          pickupWindows: payload.pickupWindows.trim().slice(0, 160),
          treasuryGcashNumber: payload.treasuryGcashNumber.trim().slice(0, 40),
          treasuryAccountLabel: payload.treasuryAccountLabel.trim().slice(0, 120),
          emergencyHotline: payload.emergencyHotline.trim().slice(0, 40),
          punongBarangayName:
            payload.punongBarangayName.trim().slice(0, 120) ||
            DEFAULT_BARANGAY_SETTINGS.punongBarangayName,
          ordinanceLabel: payload.ordinanceLabel.trim().slice(0, 140),
          sessionSchedule: payload.sessionSchedule.trim().slice(0, 120),
          mediationSchedule: payload.mediationSchedule.trim().slice(0, 120),
          heroKicker: payload.heroKicker.trim().slice(0, 160),
          heroHeadline: payload.heroHeadline.trim().slice(0, 200),
          heroDescription: payload.heroDescription.trim().slice(0, 400),
          cleanupTitle: payload.cleanupTitle.trim().slice(0, 140),
          cleanupSchedule: payload.cleanupSchedule.trim().slice(0, 120),
          cleanupDescription: payload.cleanupDescription.trim().slice(0, 400),
          puroks: cleanPuroks,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user, isDeveloper]
  );

  const developerResetBarangaySettings = useCallback(async () => {
    if (!user || !isDeveloper) {
      throw new Error('Developer access required.');
    }
    const path = 'barangaySettings/info';
    try {
      await deleteDoc(doc(db, 'barangaySettings', 'info'));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, [user, isDeveloper]);

  const developerSaveBarangayMedia = useCallback(
    async (slot: BarangayMediaSlot, imageUrl: string, caption: string) => {
      if (!user || !isDeveloper) {
        throw new Error('Developer access required.');
      }
      const cleanUrl = imageUrl.trim();
      if (cleanUrl.length > 350000) {
        throw new Error('Image exceeds the 350KB Firestore document limit.');
      }
      const path = `barangayMedia/${slot}`;
      try {
        await setDoc(doc(db, 'barangayMedia', slot), {
          mediaId: slot,
          imageUrl: cleanUrl,
          caption: caption.trim().slice(0, 160),
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user, isDeveloper]
  );

  const developerResetBarangayMedia = useCallback(
    async (slot: BarangayMediaSlot) => {
      if (!user || !isDeveloper) {
        throw new Error('Developer access required.');
      }
      const path = `barangayMedia/${slot}`;
      try {
        await deleteDoc(doc(db, 'barangayMedia', slot));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, isDeveloper]
  );

  const submitManagerAccessRequest = useCallback(
    async (payload: {
      applicantName: string;
      roleTitle: string;
      contactInfo: string;
    }) => {
      if (!user) throw new Error('Masapul a sumrekka pay.');
      const path = `managerRequests/${user.uid}`;
      try {
        await setDoc(doc(db, 'managerRequests', user.uid), {
          uid: user.uid,
          applicantName: payload.applicantName.trim().slice(0, 120),
          roleTitle: payload.roleTitle.trim().slice(0, 80),
          contactInfo: payload.contactInfo.trim().slice(0, 120),
          status: 'pending',
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user]
  );

  const cancelManagerAccessRequest = useCallback(async () => {
    if (!user) return;
    const path = `managerRequests/${user.uid}`;
    try {
      await deleteDoc(doc(db, 'managerRequests', user.uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, [user]);

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (!user) return;
      const path = `notifications/${notificationId}`;
      try {
        await updateDoc(doc(db, 'notifications', notificationId), {
          isRead: true,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    const unread = notifications.filter((n) => !n.isRead);
    await Promise.all(
      unread.map((n) =>
        updateDoc(doc(db, 'notifications', n.notificationId), { isRead: true }).catch(
          (err) =>
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `notifications/${n.notificationId}`
            )
        )
      )
    );
  }, [user, notifications]);

  const updateResidentProfile = useCallback(
    async (updates: {
      displayName: string;
      purok: string;
      phone: string;
      streetAddress: string;
    }) => {
      if (!user) throw new Error('Authentication required.');
      const pubPath = `users/${user.uid}`;
      const privPath = `users/${user.uid}/private/info`;

      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: updates.displayName.trim().slice(0, FIELD_LIMITS.residentNameMax),
          purok: updates.purok.trim().slice(0, FIELD_LIMITS.purokMax),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, pubPath);
      }

      try {
        await updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
          email: (user.email || '').slice(0, 160),
          phone: updates.phone.trim().slice(0, 32),
          streetAddress: updates.streetAddress.trim().slice(0, 240),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, privPath);
      }
    },
    [user]
  );

  return {
    user,
    authReady,
    isDeveloper,
    isManager,
    managerProfile,
    publicProfile,
    privateInfo,
    requests,
    requestsLoading,
    pendingManagerRequestsCount,
    announcements,
    announcementsLoading,
    notifications,
    unreadNotificationsCount,
    liveToast,
    dismissToast: () => setLiveToast(null),
    browserPushPermission,
    requestPushPermission,
    portalConfig,
    managers,
    managerAccessRequests,
    myManagerAccessRequest,
    devTotalRequestsCount,
    barangaySettings,
    barangayMedia,
    redirectAuthError,
    clearRedirectAuthError: () => setRedirectAuthError(null),
    submitDocumentRequest,
    submitResidentPaymentReference,
    cancelResidentRequest,
    managerUpdateRequest,
    managerCreateAnnouncement,
    managerDeleteAnnouncement,
    managerSeedInitialAdvisories,
    developerAssignManager,
    developerRemoveManager,
    developerRejectManagerRequest,
    developerSyncAllRequests,
    developerSaveBarangaySettings,
    developerResetBarangaySettings,
    developerSaveBarangayMedia,
    developerResetBarangayMedia,
    submitManagerAccessRequest,
    cancelManagerAccessRequest,
    markNotificationRead,
    markAllNotificationsRead,
    updateResidentProfile,
  };
}
