import { collection, doc, getDocs, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../utils/firebase';

const COLLECTION = 'counselors';
const AVAILABILITY_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const normalizeSlot = (slot) => {
  if (typeof slot === 'string') {
    const [start = '', end = ''] = slot.split('-').map((part) => part.trim());
    return start && end ? { start, end } : null;
  }
  if (!slot || typeof slot !== 'object') return null;
  const start = slot.start || slot.from || slot.startTime || '';
  const end = slot.end || slot.to || slot.endTime || '';
  return start && end ? { start, end } : null;
};

const normalizeAvailabilitySchedule = (schedule = {}, weeklySchedule = [], timeSlots = []) => {
  const normalized = Object.fromEntries(AVAILABILITY_DAYS.map((day) => [day, []]));
  AVAILABILITY_DAYS.forEach((day) => {
    const daySlots = schedule?.[day] || schedule?.[day.charAt(0).toUpperCase() + day.slice(1)] || [];
    normalized[day] = (Array.isArray(daySlots) ? daySlots : [])
      .map(normalizeSlot)
      .filter(Boolean);
  });
  if (Object.values(normalized).some((slots) => slots.length > 0)) return normalized;

  const legacyDays = Array.isArray(weeklySchedule) ? weeklySchedule : [];
  const legacySlots = Array.isArray(timeSlots) ? timeSlots : [];
  legacyDays.forEach((day) => {
    const key = String(day).toLowerCase();
    if (normalized[key]) normalized[key] = legacySlots.map(normalizeSlot).filter(Boolean);
  });
  return normalized;
};

const LEGACY_APP_COUNSELORS = [
  {
    id: 'c1',
    name: 'Dan Casimero',
    fullName: 'Dan Casimero',
    displayName: 'Dan Casimero',
    specialty: 'Academic Advisor',
    specialization: 'Academic Advisor',
    counselorRole: 'Academic Advisor',
    availability: 'Offline',
    status: 'active',
    status: 'Available',
    rating: 4.9,
    nextAvailable: 'Next: Today 3PM',
    avatar: 'https://randomuser.me/api/portraits/men/32.jpg',
    profileImage: 'https://randomuser.me/api/portraits/men/32.jpg',
    email: '',
    department: 'Guidance Office',
    seedSource: 'student_app_legacy',
  },
  {
    id: 'c2',
    name: 'JAY LEANDRO A. BORELA',
    fullName: 'JAY LEANDRO A. BORELA',
    displayName: 'JAY LEANDRO A. BORELA',
    specialty: 'Academic Advisor',
    specialization: 'Academic Advisor',
    counselorRole: 'Academic Advisor',
    availability: 'Offline',
    status: 'active',
    status: 'Busy',
    rating: 4.8,
    nextAvailable: 'Next: Tomorrow 10AM',
    avatar: 'https://randomuser.me/api/portraits/men/44.jpg',
    profileImage: 'https://randomuser.me/api/portraits/men/44.jpg',
    email: '',
    department: 'Guidance Office',
    seedSource: 'student_app_legacy',
  },
];

const avatarFor = (name) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'Counselor')}&background=16A34A&color=fff&size=80`;

export const normalizeCounselor = (raw = {}) => {
  const name = raw.counselorName || raw.name || raw.fullName || raw.displayName || 'Guidance Office';
  const specialty = raw.counselorSpecialty || raw.specialty || raw.specialization || raw.counselorRole || 'Guidance Counselor';
  const availabilitySchedule = normalizeAvailabilitySchedule(raw.availabilitySchedule, raw.weeklySchedule, raw.timeSlots);
  return {
    ...raw,
    id: raw.id || raw.uid || '',
    uid: raw.uid || raw.id || '',
    name,
    fullName: raw.fullName || name,
    displayName: raw.displayName || name,
    email: raw.email || raw.counselorEmail || '',
    specialty,
    specialization: raw.specialization || specialty,
    counselorRole: raw.counselorRole || specialty,
    department: raw.department || raw.course || raw.program || 'Guidance Office',
    availability: raw.availability || raw.availabilityStatus || 'Offline',
    rating: Number(raw.rating || raw.averageRating) || 0,
    nextAvailable: raw.nextAppointment || raw.nextAvailable || 'Schedule available in app',
    avatar: raw.avatar || raw.profileImage || avatarFor(name),
    availabilitySchedule,
  };
};

export const seedLegacyAppCounselors = async () => {
  await Promise.all(
    LEGACY_APP_COUNSELORS.map((counselor) => setDoc(
      doc(db, COLLECTION, counselor.id),
      {
        ...counselor,
        uid: counselor.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    )),
  );
};

export const subscribeCounselors = (callback, onError) => {
  try {
    return onSnapshot(
      collection(db, COLLECTION),
      (snapshot) => {
        if (snapshot.empty) {
          callback([]);
          seedLegacyAppCounselors().catch((error) => {
            console.warn('legacy counselor seed failed:', error?.message);
            onError?.(error);
          });
          return;
        }
        const counselors = snapshot.docs
          .map((docSnap) => normalizeCounselor({ id: docSnap.id, ...docSnap.data() }))
          .sort((a, b) => a.name.localeCompare(b.name));
        callback(counselors);
      },
      (error) => {
        console.warn('counselors listener failed:', error?.message);
        callback([]);
        onError?.(error);
      },
    );
  } catch (error) {
    callback([]);
    onError?.(error);
    return () => {};
  }
};

export const getDefaultCounselor = async () => {
  const snapshot = await getDocs(collection(db, COLLECTION));
  if (snapshot.empty) {
    await seedLegacyAppCounselors();
    const seededSnapshot = await getDocs(collection(db, COLLECTION));
    const seededCounselors = seededSnapshot.docs
      .map((docSnap) => normalizeCounselor({ id: docSnap.id, ...docSnap.data() }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return seededCounselors[0] || null;
  }
  const counselors = snapshot.docs
    .map((docSnap) => normalizeCounselor({ id: docSnap.id, ...docSnap.data() }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return counselors[0] || null;
};
