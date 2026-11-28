import React, { useState, useEffect, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { db } from './firebase';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, getDoc, Timestamp, where } from 'firebase/firestore';
import { 
  GraduationCap, ShieldCheck, MapPin, BookOpen, Video, FileText, 
  Award, ArrowRight, UserCheck, Users, ChevronDown, CheckCircle2, 
  Sparkles, PlusCircle, Trash2, Crown, Lock, Unlock, Settings, Play, Download, CheckSquare, Edit3, Image as ImageIcon, Eye, X, Key, User, Clock, CheckCircle, AlertCircle, FileText as NoteIcon, MessageCircle, Bell, CreditCard, Smartphone, ExternalLink, ArrowUp, ArrowDown, Flame, Send, MessageSquare, Globe, Search, RotateCcw, Unlock as UnlockIcon, Laptop, Upload
} from 'lucide-react';

const MY_TELEGRAM_LINK = 'https://t.me/YourUsername';

// يسمح فقط بتنسيقات المنتدى الآمنة والروابط والصور https.
const sanitizeForumHtml = (html: string) => {
  if (typeof window === 'undefined') return '';
  const parsed = new DOMParser().parseFromString(html || '', 'text/html');
  const allowed = new Set(['B','STRONG','I','EM','U','S','P','BR','DIV','UL','OL','LI','BLOCKQUOTE','SPAN','A','IMG','IFRAME','H2','H3']);
  const clean = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent || '');
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const el = node as HTMLElement;
    if (!allowed.has(el.tagName)) { const fragment = document.createDocumentFragment(); el.childNodes.forEach(child => { const safe = clean(child); if (safe) fragment.appendChild(safe); }); return fragment; }
    const out = document.createElement(el.tagName.toLowerCase());
    if (el.tagName === 'SPAN') { const style = (out as HTMLElement).style; const color = el.style.color; const bg = el.style.backgroundColor; if (color && /^(#[0-9a-f]{3,8}|rgb\([0-9, .%]+\)|rgba\([0-9, .%]+\))$/i.test(color)) style.color = color; if (bg && /^(#[0-9a-f]{3,8}|rgb\([0-9, .%]+\)|rgba\([0-9, .%]+\))$/i.test(bg)) style.backgroundColor = bg; }
    if (el.tagName === 'A') { const href = el.getAttribute('href') || ''; if (/^(https?:|mailto:)/i.test(href)) { out.setAttribute('href', href); out.setAttribute('target','_blank'); out.setAttribute('rel','noopener noreferrer'); } }
    if (el.tagName === 'IFRAME') { const src=el.getAttribute('src')||''; if(!/^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}$/.test(src)) return null; out.setAttribute('src',src); out.setAttribute('title','فيديو يوتيوب'); out.setAttribute('allowfullscreen',''); out.setAttribute('loading','lazy'); out.setAttribute('class','w-full aspect-video rounded-xl my-2'); return out; }
    if (el.tagName === 'IMG') { const src = el.getAttribute('src') || ''; if (!/^https:\/\//i.test(src)) return null; out.setAttribute('src',src); out.setAttribute('alt',el.getAttribute('alt') || 'صورة مرفقة'); out.setAttribute('loading','lazy'); out.setAttribute('class','max-w-full rounded-xl my-2'); return out; }
    el.childNodes.forEach(child => { const safe = clean(child); if (safe) out.appendChild(safe); });
    return out;
  };
  const result = document.createElement('div'); parsed.body.childNodes.forEach(child => { const safe = clean(child); if (safe) result.appendChild(safe); }); return result.innerHTML;
};


// تنسيق آمن لمحتوى مكتبة النابغة المكتوب من محرر الإدارة.
const renderLibraryMarkup = (value: string) => {
  const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\'/g, '&#39;');
  return String(value || '').split('\n').map((line) => {
    let safe = escape(line);
    if (safe.startsWith('### ')) return `<h3>${safe.slice(4)}</h3>`;
    if (safe.startsWith('## ')) return `<h2>${safe.slice(3)}</h2>`;
    if (safe.startsWith('# ')) return `<h1>${safe.slice(2)}</h1>`;
    safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/==(.+?)==/g, '<mark>$1</mark>')
      .replace(/__([^_]+)__/g, '<u>$1</u>')
      .replace(/\{\{blue\}\}([\s\S]+?)\{\{\/blue\}\}/g, '<span class=\"library-blue\">$1</span>')
      .replace(/\{\{green\}\}([\s\S]+?)\{\{\/green\}\}/g, '<span class=\"library-green\">$1</span>')
      .replace(/\{\{red\}\}([\s\S]+?)\{\{\/red\}\}/g, '<span class=\"library-red\">$1</span>')
      .replace(/`(.+?)`/g, '<code>$1</code>');
    if (/^[-•] /.test(safe)) return `<div class="library-bullet">• ${safe.slice(2)}</div>`;
    return safe ? `<p>${safe}</p>` : '<div class="library-spacer"></div>';
  }).join('');
};

const safeLibraryImageUrl = (value: string) => {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; } catch { return ''; }
};
// استخراج اسم الفصل من بيانات الدرس أو عنوانه حتى تظهر الشروحات مجزأة.
const getLessonChapter = (note: any) => {
  const explicit = String(note?.chapterName || note?.chapter || note?.unit || note?.sectionName || '').trim();
  if (explicit) return explicit;
  const title = String(note?.title || '');
  const match = title.match(/الفصل\s*(?:الأول|الاول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|\d+)/i);
  return match ? match[0] : 'شروحات غير مصنفة';
};

// شارة توثيق زرقاء مستوحاة من أسلوب إنستغرام
const VerifiedBadge = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-label="حساب موثّق" role="img" className="inline-block align-middle shrink-0">
    <path fill="#3897F0" d="M12 1.7l2.2 1.4 2.6-.1 1.2 2.3 2.3 1.2-.1 2.6 1.4 2.2-1.4 2.2.1 2.6-2.3 1.2-1.2 2.3-2.6-.1-2.2 1.4-2.2-1.4-2.6.1-1.2-2.3-2.3-1.2.1-2.6L2.4 12l1.4-2.2-.1-2.6L6 6l1.2-2.3 2.6.1z" />
    <path d="M7.8 12.2l2.7 2.7 5.8-6" fill="none" stroke="white" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// مخزن محلي IndexedDB لحفظ المناهج كاملة على الجهاز للعمل دون إنترنت
const OFFLINE_DB_NAME = 'nabigha-offline-v1';
const OFFLINE_STORE_NAME = 'app-cache';
const openOfflineDB = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB غير متاح'));
  const request = indexedDB.open(OFFLINE_DB_NAME, 1);
  request.onupgradeneeded = () => {
    const database = request.result;
    if (!database.objectStoreNames.contains(OFFLINE_STORE_NAME)) database.createObjectStore(OFFLINE_STORE_NAME);
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error || new Error('تعذر فتح التخزين المحلي'));
});
const saveSubjectsOffline = async (subjectsToSave: any[]) => {
  try {
    const database = await openOfflineDB();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(OFFLINE_STORE_NAME, 'readwrite');
      tx.objectStore(OFFLINE_STORE_NAME).put(subjectsToSave, 'subjects');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    database.close();
  } catch (error) { console.warn('تعذر حفظ المناهج دون إنترنت:', error); }
};
const readSubjectsOffline = async (): Promise<any[]> => {
  try {
    const database = await openOfflineDB();
    const value = await new Promise<any>((resolve, reject) => {
      const request = database.transaction(OFFLINE_STORE_NAME, 'readonly').objectStore(OFFLINE_STORE_NAME).get('subjects');
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return Array.isArray(value) ? value : [];
  } catch (error) { return []; }
};

const safeGetStorage = (key: string, fallback: any) => {
  try {
    const item = localStorage.getItem(key);
    if (!item || item === 'undefined' || item === 'null') return fallback;
    const parsed = JSON.parse(item);
    if (Array.isArray(fallback) && !Array.isArray(parsed)) return fallback;
    return parsed;
  } catch (e) {
    return fallback;
  }
};


const AdminAttendancePanel = ({ students }: { students: any[] }) => {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'attendance_records'), snap => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a:any,b:any)=>String(b.date||'').localeCompare(String(a.date||'')));
      setRows(data.slice(0,100));
    }, err => console.warn('تعذر تحميل سجل الحضور الإداري:', err));
    return () => unsub();
  }, []);
  const changeStatus = async (row:any, status:string) => {
    try { await updateDoc(doc(db,'attendance_records',row.id), { status, source:'إداري', updatedAt:serverTimestamp() }); }
    catch(e) { alert('تعذر تعديل حالة الحضور.'); }
  };
  const addManualRecord = async (student:any, status:string) => {
    const date = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Baghdad',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    try { const attendanceId = `${student.id}_${date}`.replace(/[^a-zA-Z0-9_-]/g,'_'); await setDoc(doc(db,'attendance_records',attendanceId), { studentId:student.id, studentName:student.name||'', stage:student.stage||'', subjectName:'حضور اليوم', date, status, source:'إداري', attendedAt:serverTimestamp(), updatedAt:serverTimestamp() }, {merge:true}); }
    catch(e) { alert('تعذر إضافة سجل الحضور اليدوي.'); }
  };
  return <div className="space-y-3"><div className="rounded-xl border p-3 space-y-2"><b className="text-sm">تسجيل حضور يدوي للطلاب</b>{students.slice(0,80).map((student:any)=><div key={student.id} className="flex flex-wrap items-center justify-between gap-2 border-b last:border-0 py-2"><span className="text-xs font-bold">{student.name} <span className="text-slate-400">· {student.stage}</span></span><div className="flex gap-1">{['حاضر','غائب','متأخر'].map(status=><button key={status} onClick={()=>void addManualRecord(student,status)} className="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-700">{status}</button>)}</div></div>)}</div><b className="text-sm">آخر سجلات الحضور</b><div className="space-y-2 max-h-[520px] overflow-y-auto">{rows.length ? rows.map(row=><div key={row.id} className="border rounded-xl p-3 flex flex-wrap items-center justify-between gap-2"><div><b className="text-sm">{row.studentName}</b><p className="text-[10px] text-slate-500">{row.stage} · {row.subjectName} · {row.date}</p></div><div className="flex flex-wrap gap-1">{['حاضر','غائب','متأخر'].map(status=><button key={status} onClick={()=>void changeStatus(row,status)} className={`px-2 py-1 rounded-lg text-[10px] font-bold ${row.status===status?'bg-indigo-600 text-white':'bg-slate-100 text-slate-700'}`}>{status}</button>)}<button onClick={async()=>{if(!confirm('حذف سجل الحضور هذا؟'))return;try{await deleteDoc(doc(db,'attendance_records',row.id));}catch(e){alert('تعذر حذف السجل.');}}} className="px-2 py-1 rounded-lg text-[10px] font-bold bg-rose-50 text-rose-700">حذف</button></div></div>) : <p className="text-xs text-slate-500">لا توجد سجلات حضور حتى الآن.</p>}</div></div>;
};

export function App() {
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean>(() => typeof navigator === 'undefined' ? true : navigator.onLine);

  // إظهار حالة الاتصال فوراً، دون التأثير على عمل المنصة أو بيانات Firebase
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // تهيئة PWA: ملف manifest ثابت + Service Worker
  useEffect(() => {
    let manifestLink = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }
    manifestLink.href = '/manifest.webmanifest';

    let iconLink = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.href = '/icons/icon-192.png';

    // Service Worker يعمل على HTTPS أو localhost فقط
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('/sw.js').catch((err) => console.error('PWA service worker:', err));
    }
  }, []);

  const [isAdmin, setIsAdmin] = useState<boolean> (() => {
    return localStorage.getItem('nabough_is_admin') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('nabough_is_admin', isAdmin ? 'true' : 'false');
  }, [isAdmin]);

  const [showAdminLoginModal, setShowAdminLoginModal] = useState<boolean>(false);
  const [adminPinInput, setAdminPinInput] = useState<string>('');
  const [showStudentAuthModal, setShowStudentAuthModal] = useState<boolean>(false);
  const [viewingStudentAnswers, setViewingStudentAnswers] = useState<any | null>(null);
  const [adminExamStudent, setAdminExamStudent] = useState<any | null>(null);
  const [adminExamAttempts, setAdminExamAttempts] = useState<any[]>([]);
  const [adminExamLoading, setAdminExamLoading] = useState(false);
  const [adminExamError, setAdminExamError] = useState('');

  // نظام الدردشة العامة الفورية
  const [showPublicChatModal, setShowPublicChatModal] = useState<boolean>(false);
  const [publicChatInput, setPublicChatInput] = useState<string>('');
  const [publicChatMessages, setPublicChatMessages] = useState<any[]>([]);

  useEffect(() => {
    try {
      const q = query(collection(db, 'public_chat'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const msgs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        msgs.sort((a: any, b: any) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
        setPublicChatMessages(msgs);
      }, (error) => {});
      return () => unsubscribe();
    } catch (e) {}
  }, []);

  const handleSendPublicMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicChatInput.trim()) return;
    
    const nowDateTime = new Date().toLocaleDateString('ar-IQ', {month: 'numeric', day: 'numeric'}) + ' | ' + new Date().toLocaleTimeString('ar-IQ', {hour: '2-digit', minute:'2-digit'});
    const newMsg = {
      sender: loggedStudent ? `${loggedStudent.name} (${loggedStudent.stage})` : (isAdmin ? 'مدير المنصة 🎓' : 'زائر كريم'),
      text: publicChatInput,
      time: nowDateTime,
      createdAt: serverTimestamp()
    };

    try {
      await addDoc(collection(db, 'public_chat'), newMsg);
      setPublicChatInput('');
    } catch (err) {
      alert('⚠️ تعذر الإرسال لعدم توفر اتصال بالإنترنت.');
    }
  };

  const [showInstallGuideModal, setShowInstallGuideModal] = useState<boolean>(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(() => (window as any).deferredPrompt || null);
  const [showInstallBtn, setShowInstallBtn] = useState<boolean>(() => {
    if (window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone) {
      return false;
    }
    return true;
  });

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      (window as any).deferredPrompt = e;
      setDeferredPrompt(e);
      setShowInstallBtn(true);
    };

    const handleAppInstalled = () => {
      setShowInstallBtn(false);
      (window as any).deferredPrompt = null;
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    const promptEvent = deferredPrompt || (window as any).deferredPrompt;
    if (promptEvent) {
      promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        setShowInstallBtn(false);
      }
      setDeferredPrompt(null);
      (window as any).deferredPrompt = null;
    } else {
      setShowInstallGuideModal(true);
    }
  };

  const [adminStageFilter, setAdminStageFilter] = useState<string>('all');
  const [adminName, setAdminName] = useState<string>('مدير المنصة');
  const [adminUsername, setAdminUsername] = useState<string>('admin');
  const [adminPassword, setAdminPassword] = useState<string>('123456');

  useEffect(() => {
    async function fetchAdminSettings() {
      try {
        const docSnap = await getDoc(doc(db, 'settings', 'admin_config'));
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.password) setAdminPassword(data.password);
          if (data.username) setAdminUsername(data.username);
          if (data.name) setAdminName(data.name);
        }
      } catch (e) {}
    }
    fetchAdminSettings();
  }, []);
  
  const [vipSettings, setVipSettings] = useState(() => {
    return safeGetStorage('nabough_vip_settings', {
      price: '25,000 دينار عراقي / شهرياً',
      mastercard: '9876-5432-1098-7654 (مصرف الرافدين)',
      transferPhone: '07701234567 (زين كاش / آسياسيل)',
      whatsappPhone: '',
      telegram: MY_TELEGRAM_LINK,
      guestAccess: { enabled: true, lessons: true, videos: true, booklets: true, examsPreview: true, answersPreview: true, askEnabled: true, askMode: 'limited', askDailyLimit: 2, signupEnabled: true, loginEnabled: true, forumGuestView: true, welcomeMessage: 'تصفح المناهج والشروحات مجاناً، وأنشئ حساباً للاستفادة من المميزات التفاعلية.' }
    });
  });

  // تبقى نسخة محلية للعرض السريع، مع تحميل الإعدادات المشتركة من Firestore حتى تظهر على كل الأجهزة.
  useEffect(() => {
    localStorage.setItem('nabough_vip_settings', JSON.stringify(vipSettings));
  }, [vipSettings]);

  useEffect(() => {
    const loadVipSettings = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'vip_config'));
        if (snap.exists()) setVipSettings((current: any) => ({ ...current, ...snap.data() }));
      } catch (error) {
        console.warn('تعذر تحميل إعدادات VIP المشتركة:', error);
      }
    };
    loadVipSettings();
  }, []);

  // إعلانات المنصة: قراءة مستقلة لا تغيّر سجلات المواد أو الطلبة.
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'announcements'), (snapshot) => {
      const items = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      items.sort((a: any, b: any) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setAnnouncementItems(items);
    }, (error) => console.warn('تعذر تحميل الإعلانات:', error));
    return () => unsubscribe();
  }, []);

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementText.trim()) return;
    setAnnouncementSaving(true);
    try {
      await addDoc(collection(db, 'announcements'), { text: announcementText.trim(), stage: announcementStage, active: true, createdAt: serverTimestamp() });
      setAnnouncementText('');
      setSuccessMessage('تم نشر الإعلان بنجاح.');
    } catch (error) { alert('تعذر نشر الإعلان. تحقق من اتصال الإنترنت وصلاحيات Firestore.'); }
    finally { setAnnouncementSaving(false); }
  };

  const getWhatsAppUrl = (rawPhone: string, message: string) => {
    let phone = (rawPhone || '').replace(/\D/g, '');
    if (phone.startsWith('00')) phone = phone.slice(2);
    if (phone.startsWith('07')) phone = `964${phone.slice(1)}`;
    else if (phone.startsWith('7') && phone.length === 10) phone = `964${phone}`;
    return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : '';
  };

  const [vipModalItem, setVipModalItem] = useState<any | null>(null);

  const [loggedStudent, setLoggedStudent] = useState<any | null>(() => {
    return safeGetStorage('nabough_logged_student', null);
  });

  useEffect(() => {
    if (loggedStudent) {
      localStorage.setItem('nabough_logged_student', JSON.stringify(loggedStudent));
    } else {
      localStorage.removeItem('nabough_logged_student');
    }
  }, [loggedStudent]);

  // الطالب يشترك فقط برسائله، بينما الأدمن يشاهد سجل الرسائل وحالة القراءة.
  useEffect(() => {
    if (!isAdmin && !loggedStudent?.id) { setNotificationItems([]); return; }
    const notificationsQuery = isAdmin
      ? collection(db, 'notifications')
      : query(collection(db, 'notifications'), where('studentId', '==', loggedStudent.id));
    const unsubscribe = onSnapshot(notificationsQuery, (snapshot) => {
      const items = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      items.sort((a: any, b: any) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setNotificationItems(items);
    }, (error) => console.warn('تعذر تحميل مركز الإشعارات:', error));
    return () => unsubscribe();
  }, [isAdmin, loggedStudent?.id]);




  const [studentsList, setStudentsList] = useState<any[]>(() => {
    return safeGetStorage('nabough_cached_students', []);
  });

  // تحديث قائمة الطلبة لحظياً عند فتح لوحة الإدارة.
  useEffect(() => {
    if (!isAdmin) return;
    const unsubscribe = onSnapshot(collection(db, 'students'), (snapshot) => {
      const liveStudents = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setStudentsList(liveStudents);
      try { localStorage.setItem('nabough_cached_students', JSON.stringify(liveStudents)); } catch {}
    }, (error) => console.warn('تعذر تحديث قائمة الطلبة مباشرة:', error));
    return () => unsubscribe();
  }, [isAdmin]);

  // بحث وتصفية قائمة الطلبة في لوحة الإدارة فقط (بدون تعديل قاعدة البيانات)
  const [studentSearchText, setStudentSearchText] = useState('');
  const [studentStageFilter, setStudentStageFilter] = useState('all');

  // جلب البيانات مع دعم العمل بدون إنترنت
  useEffect(() => {
    let cancelled = false;
    async function loadDataOfflineFirst() {
      // اعرض آخر نسخة محفوظة فوراً، ثم حدّثها من Firebase إذا توفر الإنترنت
      const idbSubjects = await readSubjectsOffline();
      const localSubjects = safeGetStorage('nabough_cached_subjects', []);
      const firstCached = idbSubjects.length ? idbSubjects : localSubjects;
      if (!cancelled && firstCached.length) setSubjects(firstCached);
      try {
        const subsSnap = await getDocs(collection(db, 'subjects'));
        if (!subsSnap.empty) {
          const loadedSubs = subsSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a: any, b: any) => (Number.isFinite(a.displayOrder) ? a.displayOrder : 999999) - (Number.isFinite(b.displayOrder) ? b.displayOrder : 999999));
          if (!cancelled) setSubjects(loadedSubs);
          try { localStorage.setItem('nabough_cached_subjects', JSON.stringify(loadedSubs)); } catch (storageError) { console.warn('Local storage quota; IndexedDB remains available:', storageError); }
          await saveSubjectsOffline(loadedSubs);
        }
        const studsSnap = await getDocs(collection(db, 'students'));
        if (!studsSnap.empty) {
          const loadedStuds = studsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
          if (!cancelled) setStudentsList(loadedStuds);
          try { localStorage.setItem('nabough_cached_students', JSON.stringify(loadedStuds)); } catch (storageError) { console.warn('Students cache quota:', storageError); }
        }
      } catch (e) {
        const cachedSubs = firstCached;
        const cachedStuds = safeGetStorage('nabough_cached_students', []);
        if (!cancelled && cachedSubs.length) setSubjects(cachedSubs);
        if (!cancelled && cachedStuds.length) setStudentsList(cachedStuds);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    loadDataOfflineFirst();
    const refreshWhenOnline = async () => {
      try {
        const fresh = await getDocs(collection(db, 'subjects'));
        if (!fresh.empty && !cancelled) {
          const latest = fresh.docs.map(d => ({ id: d.id, ...d.data() })).sort((a: any, b: any) => (Number.isFinite(a.displayOrder) ? a.displayOrder : 999999) - (Number.isFinite(b.displayOrder) ? b.displayOrder : 999999));
          setSubjects(latest);
          try { localStorage.setItem('nabough_cached_subjects', JSON.stringify(latest)); } catch (storageError) { console.warn('Local storage quota:', storageError); }
          await saveSubjectsOffline(latest);
        }
      } catch (error) { console.warn('تعذر تحديث المحتوى بعد عودة الإنترنت:', error); }
    };
    window.addEventListener('online', refreshWhenOnline);
    const safetyTimer = setTimeout(() => { if (!cancelled) setIsLoading(false); }, 1200);
    return () => { cancelled = true; clearTimeout(safetyTimer); window.removeEventListener('online', refreshWhenOnline); };
  }, []);

  const [subjects, setSubjects] = useState<any[]>(() => {
    return safeGetStorage('nabough_cached_subjects', []);
  });

  const currentLoggedStudentData = loggedStudent ? studentsList?.find((s: any) => s.id === loggedStudent.id) || loggedStudent : null;
  const isVipActive = currentLoggedStudentData?.isVip || false;

  const [studentLoginUser, setStudentLoginUser] = useState('');
  const [studentLoginPass, setStudentLoginPass] = useState('');
  const [isStudentSignup, setIsStudentSignup] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentStage, setNewStudentStage] = useState('الثالث المتوسط');
  const [newStudentGender, setNewStudentGender] = useState<'ذكر' | 'أنثى'>('ذكر');

  const [isChangingStage, setIsChangingStage] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<'curriculum' | 'students' | 'adminPanel' | 'settings' | 'vipSettings' | 'communications' | 'visitors' | 'guestSettings' | 'studentProfile' | 'studentGroups' | 'soundSettings'>('curriculum');

  // ملف الطالب والحضور والكروبات وأصوات النظام - إضافات مستقلة عن بيانات المنهج الحالية.
  const [studentAttendance, setStudentAttendance] = useState<any[]>([]);
  const [lessonSchedule, setLessonSchedule] = useState<any[]>([]);
  const [studentGroups, setStudentGroups] = useState<any[]>([]);
  const [groupMessages, setGroupMessages] = useState<any[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [groupMessageText, setGroupMessageText] = useState('');
  const [forumStage, setForumStage] = useState('');
  const [forumSubject, setForumSubject] = useState('');
  const [forumPosts, setForumPosts] = useState<any[]>([]);
  const [forumText, setForumText] = useState('');
  const forumEditorRef = useRef<HTMLDivElement | null>(null);
  const [forumCommentDrafts, setForumCommentDrafts] = useState<Record<string,string>>({});
  const [forumComments, setForumComments] = useState<Record<string,any[]>>({});
  const [expandedNoteIds, setExpandedNoteIds] = useState<Record<string, boolean>>({});
  const [soundContext, setSoundContext] = useState<any>(null);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupStage, setNewGroupStage] = useState('الثالث المتوسط');
  const [scheduleTitle, setScheduleTitle] = useState('');
  const [scheduleSubject, setScheduleSubject] = useState('');
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => localStorage.getItem('nabigha_sound_enabled') !== 'false');
  const [soundVolume, setSoundVolume] = useState<number>(() => Number(localStorage.getItem('nabigha_sound_volume') || 75));
  const [soundReady, setSoundReady] = useState(false);

  const unlockSystemSound = async () => {
    try {
      const AudioContextClass = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return null;
      let ctx = soundContext;
      if (!ctx || ctx.state === 'closed') { ctx = new AudioContextClass(); setSoundContext(ctx); }
      if (ctx.state === 'suspended') await ctx.resume();
      setSoundReady(true);
      return ctx;
    } catch (error) { console.warn('تعذر تفعيل الصوت:', error); return null; }
  };
  const playSystemSound = async (kind: 'notification' | 'correct' | 'wrong' | 'complete' | 'message' = 'notification') => {
    if (!soundEnabled || typeof window === 'undefined') return;
    try {
      const ctx = await unlockSystemSound(); if (!ctx || ctx.state !== 'running') return;
      const patterns: Record<string, number[]> = { notification: [740, 990], correct: [660, 880, 1100], wrong: [300, 220], complete: [523, 659, 784, 988], message: [820, 1040] };
      let start = ctx.currentTime + 0.015;
      const master = Math.max(0.015, Math.pow(Math.max(0, Math.min(100, soundVolume)) / 100, 1.35) * 0.42);
      (patterns[kind] || patterns.notification).forEach((frequency) => {
        const oscillator = ctx.createOscillator(); const gain = ctx.createGain();
        oscillator.type = 'triangle'; oscillator.frequency.setValueAtTime(frequency, start);
        gain.gain.setValueAtTime(0.0001, start); gain.gain.linearRampToValueAtTime(master, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
        oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(start); oscillator.stop(start + 0.23); start += 0.25;
      });
    } catch (error) { console.warn('تعذر تشغيل صوت النظام:', error); }
  };

  // تحميل سجل الطالب وجدول الدروس عند فتح ملفه الشخصي.
  useEffect(() => {
    if (!loggedStudent?.id || activeTab !== 'studentProfile') return;
    const attendanceQuery = query(collection(db, 'attendance_records'), where('studentId', '==', loggedStudent.id));
    const unsubAttendance = onSnapshot(attendanceQuery, snap => {
      const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      rows.sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || '')));
      setStudentAttendance(rows);
    }, err => console.warn('تعذر تحميل الحضور:', err));
    const scheduleQuery = query(collection(db, 'lesson_schedule'), where('stage', '==', loggedStudent.stage || ''));
    const unsubSchedule = onSnapshot(scheduleQuery, snap => setLessonSchedule(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a: any,b: any) => `${a.date || ''} ${a.time || ''}`.localeCompare(`${b.date || ''} ${b.time || ''}`))), err => console.warn('تعذر تحميل جدول الدروس:', err));
    return () => { unsubAttendance(); unsubSchedule(); };
  }, [loggedStudent?.id, loggedStudent?.stage, activeTab]);

  // رسائل الزوار والمتابعة والرسائل الخاصة للعضو الحالي.
  useEffect(() => {
    if (!loggedStudent?.id || activeTab !== 'studentProfile') return;
    const wallQ = query(collection(db,'profile_wall_messages'), where('profileId','==',loggedStudent.id));
    const unsubWall = onSnapshot(wallQ, snap => setProfileWallMessages(snap.docs.map(d=>({id:d.id,...d.data()})).sort((a:any,b:any)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0))), err=>console.warn(err));
    const followQ = query(collection(db,'student_follows'), where('followerId','==',loggedStudent.id));
    const unsubFollow = onSnapshot(followQ, snap => setFollowingIds(snap.docs.map(d=>String(d.data().followedId))), err=>console.warn(err));
    const reqQ = query(collection(db,'friend_requests'), where('toId','==',loggedStudent.id));
    const unsubReq = onSnapshot(reqQ, snap => setFriendRequests(snap.docs.map(d=>({id:d.id,...d.data()})).filter((x:any)=>x.status==='pending')), err=>console.warn(err));
    const dmQ = query(collection(db,'private_messages'), where('toId','==',loggedStudent.id));
    const unsubDm = onSnapshot(dmQ, snap => setPrivateMessages(snap.docs.map(d=>({id:d.id,...d.data()})).sort((a:any,b:any)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0))), err=>console.warn(err));
    return ()=>{unsubWall();unsubFollow();unsubReq();unsubDm();};
  },[loggedStudent?.id,activeTab]);

  const addVisitorWallMessage = async () => { const target=viewedStudentProfile; if(!loggedStudent?.id||!target?.id||!visitorWallText.trim()||target.profilePrivacy==='private')return; try{await addDoc(collection(db,'profile_wall_messages'),{profileId:target.id,authorId:loggedStudent.id,authorName:loggedStudent.name,text:visitorWallText.trim(),createdAt:serverTimestamp()});setVisitorWallText('');alert('تم إرسال رسالة الزائر.');}catch(e){alert('تعذر إرسال الرسالة.');} };
  const addProfileWallMessage = async () => {
    if(!loggedStudent?.id || !profileWallText.trim()) return;
    try { await addDoc(collection(db,'profile_wall_messages'),{profileId:loggedStudent.id,authorId:loggedStudent.id,authorName:loggedStudent.name,text:profileWallText.trim(),createdAt:serverTimestamp()}); setProfileWallText(''); }
    catch(e){alert('تعذر إضافة رسالة الملف الشخصي.');}
  };
  const toggleFollowStudent = async (target:any) => {
    if(!loggedStudent?.id || target.id===loggedStudent.id) return;
    const existing = followingIds.includes(target.id);
    try { if(existing){const q=query(collection(db,'student_follows'),where('followerId','==',loggedStudent.id),where('followedId','==',target.id));const snap=await getDocs(q);await Promise.all(snap.docs.map(d=>deleteDoc(doc(db,'student_follows',d.id))));}
      else await addDoc(collection(db,'student_follows'),{followerId:loggedStudent.id,followedId:target.id,createdAt:serverTimestamp()});
    } catch(e){alert('تعذر تحديث المتابعة.');}
  };
  const sendFriendRequest = async (target:any) => { if(!loggedStudent?.id||target.id===loggedStudent.id)return; try{await addDoc(collection(db,'friend_requests'),{fromId:loggedStudent.id,fromName:loggedStudent.name,toId:target.id,toName:target.name,status:'pending',createdAt:serverTimestamp()});alert('تم إرسال طلب الصداقة.');}catch(e){alert('تعذر إرسال الطلب.');} };
  const respondFriendRequest = async (req:any,accept:boolean) => { try{await updateDoc(doc(db,'friend_requests',req.id),{status:accept?'accepted':'rejected',respondedAt:serverTimestamp()});}catch(e){alert('تعذر تحديث طلب الصداقة.');} };
  const sendPrivateMessage = async () => { const target=studentsList.find((x:any)=>x.id===messageTargetId); if(!loggedStudent?.id||!target||!privateMessageText.trim())return; try{await addDoc(collection(db,'private_messages'),{fromId:loggedStudent.id,fromName:loggedStudent.name,toId:target.id,toName:target.name,text:privateMessageText.trim(),createdAt:serverTimestamp(),isRead:false});setPrivateMessageText('');alert('تم إرسال الرسالة الخاصة.');}catch(e){alert('تعذر إرسال الرسالة الخاصة.');} };
  const saveProfileSettings = async () => {
    if (!loggedStudent?.id || !profileEditName.trim()) { alert('اكتب الاسم أولاً.'); return; }
    const photo = profilePhotoUrl.trim();
    if (photo && !/^https:\/\//i.test(photo)) { alert('رابط الصورة يجب أن يبدأ بـ https://'); return; }
    setProfileSaving(true);
    try {
      const patch = { name: profileEditName.trim(), photoURL: photo, gender: currentLoggedStudentData?.gender || loggedStudent.gender || 'ذكر', profilePrivacy };
      await updateDoc(doc(db, 'students', loggedStudent.id), patch);
      setLoggedStudent({ ...loggedStudent, name: patch.name });
      const updated = studentsList.map((st:any) => st.id === loggedStudent.id ? { ...st, ...patch } : st);
      setStudentsList(updated);
      localStorage.setItem('nabough_cached_students', JSON.stringify(updated));
      setProfileSettingsOpen(false);
      alert('تم حفظ إعدادات الملف الشخصي.');
    } catch (e) { alert('تعذر حفظ الإعدادات.'); }
    finally { setProfileSaving(false); }
  };


  // تحميل الكروبات؛ الطالب يرى كروبات مرحلته، والإدارة ترى الجميع.
  useEffect(() => {
    if (activeTab !== 'studentGroups') return;
    const unsub = onSnapshot(collection(db, 'student_groups'), snap => {
      const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setStudentGroups(isAdmin ? rows : rows.filter((g: any) => g.stage === loggedStudent?.stage && (g.memberIds?.includes(loggedStudent?.id) || g.openToStage !== false)));
    }, err => console.warn('تعذر تحميل الكروبات:', err));
    return () => unsub();
  }, [activeTab, isAdmin, loggedStudent?.id, loggedStudent?.stage]);

  useEffect(() => {
    if (activeTab !== 'studentGroups' || !selectedGroupId) { setGroupMessages([]); return; }
    const msgsQuery = query(collection(db, 'group_messages'), where('groupId', '==', selectedGroupId));
    const unsub = onSnapshot(msgsQuery, snap => {
      const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      rows.sort((a: any,b: any) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
      setGroupMessages(rows.slice(-100));
    }, err => console.warn('تعذر تحميل رسائل الكروب:', err));
    return () => unsub();
  }, [activeTab, selectedGroupId]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedChapter, setSelectedChapter] = useState(''); // فارغ = لم يختر الطالب فصلاً بعد
  const [activeSubjectSection, setActiveSubjectSection] = useState<'lessons'|'videos'|'booklets'|'library'|'exams'>('lessons');


  // تسجيل وجود المتصفح: لا يجمع اسماً للزائر المجهول، ويحدّث نفس الوثيقة بدلاً من إنشاء زيارات متكررة.
  useEffect(() => {
    if (typeof window === 'undefined' || !isOnline) return;
    let sessionId = '';
    try {
      sessionId = localStorage.getItem('nabough_visitor_session_id') || '';
      if (!sessionId) {
        sessionId = (window.crypto?.randomUUID?.() || `v_${Date.now()}_${Math.random().toString(36).slice(2)}`);
        localStorage.setItem('nabough_visitor_session_id', sessionId);
      }
    } catch {
      sessionId = `v_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    }
    const visitorRef = doc(db, 'visitor_sessions', sessionId);
    const publishPresence = () => {
      const visitorType = isAdmin ? 'admin' : loggedStudent?.id ? 'student' : 'guest';
      const currentSubject = selectedSubjectId ? subjects.find((item: any) => item.id === selectedSubjectId) : null;
      const currentActivity = currentSubject
        ? `داخل مادة ${currentSubject.name || currentSubject.title || 'دراسية'}`
        : activeTab === 'studentGroups' ? 'يتصفح منتدى المرحلة'
        : activeTab === 'studentProfile' ? 'يتصفح الملف الشخصي'
        : activeTab === 'curriculum' ? 'يتصفح صفحة المنهج'
        : activeTab === 'visitors' ? 'لوحة إحصائيات الزوار'
        : 'يتصفح الصفحة الرئيسية';
      const sectionName = currentSubject
        ? activeSubjectSection === 'lessons' ? 'الشروحات'
          : activeSubjectSection === 'videos' ? 'الفيديوات'
          : activeSubjectSection === 'booklets' ? 'الملازم'
          : activeSubjectSection === 'library' ? 'مكتبة النابغة'
          : activeSubjectSection === 'exams' ? 'الامتحانات' : ''
        : '';
      void setDoc(visitorRef, {
        visitorType,
        studentId: loggedStudent?.id || null,
        studentName: loggedStudent?.name || null,
        deviceType: getDeviceType(),
        currentActivity,
        currentSubjectId: currentSubject?.id || null,
        currentSubjectName: currentSubject?.name || currentSubject?.title || null,
        currentSection: sectionName,
        lastSeen: serverTimestamp()
      }, { merge: true }).catch((error) => console.warn('تعذر تحديث تواجد الزائر:', error));
    };
    publishPresence();
    const heartbeat = window.setInterval(publishPresence, 45000);
    const onVisibility = () => { if (document.visibilityState === 'visible') publishPresence(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', publishPresence);
    return () => {
      window.clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', publishPresence);
    };
  }, [isOnline, isAdmin, loggedStudent?.id, loggedStudent?.name, activeTab, selectedSubjectId, activeSubjectSection, subjects]);

  // نبض اتصال الطالب: يحدّث آخر ظهور ومكانه داخل المنصة كل 30 ثانية.
  useEffect(() => {
    if (!loggedStudent?.id || isAdmin || !isOnline) return;
    const publishStudentPresence = async () => {
      const now = new Date();
      const nowFormatted = now.toLocaleDateString('ar-IQ', { year: 'numeric', month: '2-digit', day: '2-digit' }) + ' | ' +
        now.toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
      const currentSubject = selectedSubjectId ? subjects.find((s:any) => s.id === selectedSubjectId) : null;
      const activityLabel = currentSubject
        ? `داخل مادة ${currentSubject.name || currentSubject.title || 'دراسية'}`
        : activeTab === 'studentProfile' ? 'يتصفح الملف الشخصي'
        : activeTab === 'studentGroups' ? 'داخل المنتدى'
        : activeTab === 'soundSettings' ? 'الإعدادات'
        : 'يتصفح المنصة';
      const activityData = {
        status: 'متصل الآن',
        lastSeen: nowFormatted,
        lastSeenAt: serverTimestamp(),
        deviceType: getDeviceType(),
        currentActivity: activityLabel,
        currentSubjectId: currentSubject?.id || '',
        currentSubjectName: currentSubject?.name || currentSubject?.title || '',
        currentSection: currentSubject ? activeSubjectSection : ''
      };
      try {
        await updateDoc(doc(db, 'students', loggedStudent.id), activityData);
        setStudentsList(prev => prev.map(st => st.id === loggedStudent.id ? { ...st, ...activityData, lastSeenAt: { toDate: () => now } } : st));
      } catch (error) {
        console.warn('تعذر تحديث آخر ظهور ومكان الطالب:', error);
      }
    };
    void publishStudentPresence();
    const heartbeat = window.setInterval(() => { void publishStudentPresence(); }, 30000);
    const onVisible = () => { if (document.visibilityState === 'visible') void publishStudentPresence(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      window.clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [loggedStudent?.id, isAdmin, isOnline, activeTab, selectedSubjectId, activeSubjectSection, subjects]);
  const [adminProfileStudent, setAdminProfileStudent] = useState<any | null>(null);
  const [adminProfileAttendance, setAdminProfileAttendance] = useState<any[]>([]);
  const [adminProfileAttempts, setAdminProfileAttempts] = useState<any[]>([]);
  const [adminProfileLoading, setAdminProfileLoading] = useState(false);
  const [profileWallText, setProfileWallText] = useState('');
  const [profileWallMessages, setProfileWallMessages] = useState<any[]>([]);
  const [profilePrivacy, setProfilePrivacy] = useState<'public'|'private'>(() => (currentLoggedStudentData?.profilePrivacy === 'private' ? 'private' : 'public'));
  const [privateMessageText, setPrivateMessageText] = useState('');
  const [privateMessages, setPrivateMessages] = useState<any[]>([]);
  const [messageTargetId, setMessageTargetId] = useState('');
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [friendRequests, setFriendRequests] = useState<any[]>([]);
  const [viewedStudentProfile, setViewedStudentProfile] = useState<any|null>(null);
  const [visitorWallText, setVisitorWallText] = useState('');
  const [profileSettingsOpen, setProfileSettingsOpen] = useState(false);
  const [profileEditName, setProfileEditName] = useState(loggedStudent?.name || '');
  const [profilePhotoUrl, setProfilePhotoUrl] = useState(currentLoggedStudentData?.photoURL || currentLoggedStudentData?.photoUrl || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSection, setProfileSection] = useState<'overview'|'messages'|'friends'|'settings'>('overview');
  const [showProfileAlerts, setShowProfileAlerts] = useState(false);
  const [showProfileVisitors, setShowProfileVisitors] = useState(Boolean(currentLoggedStudentData?.showProfileVisitors));
  const unreadPrivateCount = privateMessages.filter((m:any) => !m.isRead).length;


  // الحضور لا يسجله الطالب تلقائياً؛ التسجيل اليومي يتم من لوحة الإدارة فقط.

  const sendGroupMessage = async () => {
    if (!selectedGroupId || !groupMessageText.trim() || (!loggedStudent && !isAdmin)) return;
    try {
      await addDoc(collection(db, 'group_messages'), {
        groupId: selectedGroupId, senderId: isAdmin ? 'admin' : loggedStudent.id,
        senderName: isAdmin ? 'إدارة النابغة' : loggedStudent.name,
        text: groupMessageText.trim(), createdAt: serverTimestamp()
      });
      setGroupMessageText(''); playSystemSound('message');
    } catch (error) { alert('تعذر إرسال رسالة الكروب. تحقق من صلاحيات Firestore.'); }
  };

  // منتديات مستقلة لكل مرحلة، مع أقسام حسب المادة.
  useEffect(() => {
    if (activeTab !== 'studentGroups') return;
    const stage = isAdmin ? (forumStage || newGroupStage) : (loggedStudent?.stage || forumStage || newGroupStage || '');
    if (!stage) { setForumPosts([]); return; }
    const unsub = onSnapshot(query(collection(db,'forum_posts'), where('stage','==',stage)), snap => {
      const rows = snap.docs.map(d=>({id:d.id,...d.data()}));
      rows.sort((a:any,b:any)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0)); setForumPosts(rows);
    }, err=>console.warn('تعذر تحميل المنتدى:',err));
    return ()=>unsub();
  }, [activeTab,isAdmin,loggedStudent?.stage,forumStage,newGroupStage]);

  const createForumPost = async () => {
    const stage = isAdmin ? (forumStage || newGroupStage) : loggedStudent?.stage;
    const html = forumEditorRef.current?.innerHTML || '';
    const plain = forumEditorRef.current?.innerText?.trim() || '';
    if (!stage || !forumSubject || (!plain && !/<img\b/i.test(html)) || (!loggedStudent && !isAdmin)) return alert('النشر متاح للأعضاء المسجلين فقط. سجّل الدخول أولاً.');
    try {
      await addDoc(collection(db,'forum_posts'), { stage, subjectName:forumSubject, text:plain, html:sanitizeForumHtml(html), authorId:isAdmin?'admin':loggedStudent.id, authorName:isAdmin?'إدارة النابغة':loggedStudent.name, authorVerified:!!currentLoggedStudentData?.isVerified, likes:[], createdAt:serverTimestamp(), updatedAt:serverTimestamp() });
      setForumText(''); if (forumEditorRef.current) forumEditorRef.current.innerHTML = ''; void playSystemSound('message');
    } catch(e) { alert('تعذر نشر الموضوع. تحقق من صلاحيات Firestore.'); }
  };
  const toggleForumLike = async (post:any) => {
    if (!loggedStudent?.id) return alert('سجّل دخولك حتى تتمكن من الإعجاب.');
    const likes = Array.isArray(post.likes)?post.likes:[]; const next = likes.includes(loggedStudent.id)?likes.filter((id:string)=>id!==loggedStudent.id):[...likes,loggedStudent.id];
    try { await updateDoc(doc(db,'forum_posts',post.id),{likes:next}); } catch(e) { alert('تعذر تسجيل الإعجاب.'); }
  };
  const addForumComment = async (post:any) => {
    const text = (forumCommentDrafts[post.id]||'').trim(); if(!text || !loggedStudent?.id) return;
    try { await addDoc(collection(db,'forum_comments'),{postId:post.id,stage:post.stage,text,authorId:loggedStudent.id,authorName:loggedStudent.name,authorVerified:!!currentLoggedStudentData?.isVerified,createdAt:serverTimestamp()}); setForumCommentDrafts(old=>({...old,[post.id]:''})); }
    catch(e) { alert('تعذر إضافة التعليق.'); }
  };
  const canManageForumPost = (post:any) => isAdmin || (!!loggedStudent?.id && post.authorId === loggedStudent.id);
  const removeForumPost = async (post:any) => { if(!canManageForumPost(post) || !confirm('حذف منشورك نهائياً؟')) return; try { await deleteDoc(doc(db,'forum_posts',post.id)); } catch(e) { alert('تعذر حذف المنشور.'); } };
  const updateForumPost = async (post:any) => { if(!canManageForumPost(post)) return; const text=prompt('تعديل نص المنشور',post.text||''); if(text===null || !text.trim()) return; const safeText=text.trim(); const escaped=safeText.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br/>'); try { await updateDoc(doc(db,'forum_posts',post.id),{text:safeText,html:escaped,updatedAt:serverTimestamp(),editedBy:isAdmin?'admin':loggedStudent.id}); } catch(e) { alert('تعذر تعديل المنشور.'); } };
  const moderateForumComment = async (comment:any) => { if(!isAdmin || !confirm('حذف التعليق؟')) return; try { await deleteDoc(doc(db,'forum_comments',comment.id)); } catch(e) { alert('تعذر حذف التعليق.'); } };
  useEffect(() => {
    if(activeTab!=='studentGroups' || !forumPosts.length) return;
    const unsubs = forumPosts.map(post=>onSnapshot(query(collection(db,'forum_comments'),where('postId','==',post.id)),snap=>setForumComments(old=>({...old,[post.id]:snap.docs.map(d=>({id:d.id,...d.data()})).sort((a:any,b:any)=>(a.createdAt?.seconds||0)-(b.createdAt?.seconds||0))})),err=>console.warn(err)));
    return ()=>unsubs.forEach(fn=>fn());
  },[activeTab,forumPosts.map(p=>p.id).join('|')]);

  // لوحة الإحصائيات فقط هي التي تشترك مع الجلسات النشطة؛ يعاد تحديث نافذة الدقيقتين كل دقيقة.
  useEffect(() => {
    if (!isAdmin || activeTab !== 'visitors') return;
    let unsubscribe: (() => void) | null = null;
    const subscribeToActive = () => {
      if (unsubscribe) unsubscribe();
      const cutoff = Timestamp.fromMillis(Date.now() - 120000);
      const activeQuery = query(collection(db, 'visitor_sessions'), where('lastSeen', '>=', cutoff));
      unsubscribe = onSnapshot(activeQuery, (snapshot) => {
        const sessions = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        setActiveVisitorSessions(sessions);
        setVisitorStatsUpdatedAt(new Date());
        setVisitorStatsError('');
      }, (error) => {
        console.warn('تعذر تحميل إحصائيات الزوار:', error);
        setVisitorStatsError('تعذر قراءة إحصائيات الزوار. تحقق من صلاحيات Firestore لمجموعة visitor_sessions.');
      });
    };
    subscribeToActive();
    const refresh = window.setInterval(subscribeToActive, 60000);
    return () => { window.clearInterval(refresh); if (unsubscribe) unsubscribe(); };
  }, [isAdmin, activeTab]);
  const [selectedStage, setSelectedStage] = useState<string>('all'); 
  const [showAskNabigha, setShowAskNabigha] = useState(false);
  const [askSubjectId, setAskSubjectId] = useState('');
  const [askQuestion, setAskQuestion] = useState('');
  const [askImage, setAskImage] = useState<{ data: string; mimeType: string; name: string } | null>(null);
  const [askMessages, setAskMessages] = useState<any[]>([]);
  const [askLoading, setAskLoading] = useState(false);
  const [askError, setAskError] = useState('');
  
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);
  const videoPlayerRef = useRef<HTMLDivElement | null>(null);
  const toggleVideoFullscreen = async () => {
    const player = videoPlayerRef.current;
    if (!player) return;
    try {
      if (!document.fullscreenElement) {
        await player.requestFullscreen();
        try { await (screen.orientation as any)?.lock?.('landscape'); } catch {}
      } else {
        await document.exitFullscreen();
        try { (screen.orientation as any)?.unlock?.(); } catch {}
      }
    } catch (error) {
      console.warn('ملء الشاشة غير مدعوم في هذا المتصفح:', error);
    }
  };

  const [activePdfUrl, setActivePdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfLoadFailed, setPdfLoadFailed] = useState(false);
  const [announcementItems, setAnnouncementItems] = useState<any[]>([]);
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementStage, setAnnouncementStage] = useState('all');
  const [announcementSaving, setAnnouncementSaving] = useState(false);
  // مركز الإشعارات الداخلي: لا يستخدم صلاحيات الهاتف أو Firebase Cloud Messaging.
  const [notificationTitle, setNotificationTitle] = useState('');
  const [notificationBody, setNotificationBody] = useState('');
  const [notificationCategory, setNotificationCategory] = useState('عام');
  const [notificationTarget, setNotificationTarget] = useState('all');
  const [notificationStage, setNotificationStage] = useState('الثالث المتوسط');
  const [notificationStudentIds, setNotificationStudentIds] = useState<string[]>([]);
  const [notificationSaving, setNotificationSaving] = useState(false);
  const [notificationItems, setNotificationItems] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);

  const handleSendInternalNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notificationTitle.trim() || !notificationBody.trim()) { alert('اكتب عنوان الرسالة ونصها أولاً.'); return; }
    let recipients = studentsList;
    let targetLabel = 'جميع الطلاب';
    if (notificationTarget === 'stage') {
      recipients = studentsList.filter((student: any) => student.stage === notificationStage);
      targetLabel = notificationStage;
    } else if (notificationTarget === 'students') {
      if (notificationStudentIds.length === 0) { alert('حدد طالباً واحداً على الأقل.'); return; }
      recipients = studentsList.filter((student: any) => notificationStudentIds.includes(student.id));
      targetLabel = `${recipients.length} طالب محدد`;
    }
    if (recipients.length === 0) { alert('ماكو طلاب ضمن التحديد المختار.'); return; }
    setNotificationSaving(true);
    try {
      // ينشأ سجل مستقل لكل طالب حتى لا يقرأ الطالب رسائل غيره.
      await Promise.all(recipients.map((student: any) => addDoc(collection(db, 'notifications'), {
        studentId: student.id,
        studentName: student.name || '',
        title: notificationTitle.trim(),
        body: notificationBody.trim(),
        category: notificationCategory,
        targetType: notificationTarget,
        targetLabel,
        stage: student.stage || null,
        isRead: false,
        createdAt: serverTimestamp(),
        createdBy: 'admin'
      })));
      setNotificationTitle('');
      setNotificationBody('');
      setNotificationStudentIds([]);
      setSuccessMessage(`تم إرسال الرسالة إلى ${recipients.length} طالب بنجاح.`);
    } catch (error) {
      console.error('تعذر إرسال الإشعار الداخلي:', error);
      alert('تعذر حفظ الرسالة. تحقق من اتصال الإنترنت وصلاحيات مجموعة notifications في Firestore.');
    } finally { setNotificationSaving(false); }
  };

  const studentNotifications = notificationItems;
  useEffect(() => { if (studentNotifications.some((item:any)=>!item.isRead)) playSystemSound('notification'); }, [studentNotifications.length]);
  const unreadNotificationCount = studentNotifications.filter((item: any) => !item.isRead).length;

  const markNotificationAsRead = async (item: any) => {
    if (!loggedStudent?.id || item.studentId !== loggedStudent.id || item.isRead) return;
    try {
      await updateDoc(doc(db, 'notifications', item.id), { isRead: true, readAt: serverTimestamp() });
    } catch (error) {
      console.warn('تعذر تحديث حالة قراءة الإشعار:', error);
      alert('تعذر تحديث حالة القراءة. تحقق من صلاحيات Firestore.');
    }
  };

  const [activeQuiz, setActiveQuiz] = useState<any | null>(null);
  const [showExamHistory, setShowExamHistory] = useState(false);
  const [examHistory, setExamHistory] = useState<any[]>([]);
  const [examHistoryLoading, setExamHistoryLoading] = useState(false);
  const [examHistoryError, setExamHistoryError] = useState('');
  // إحصائيات التواجد: جلسة واحدة لكل متصفح، مع نبضة كل 45 ثانية.
  const [activeVisitorSessions, setActiveVisitorSessions] = useState<any[]>([]);
  const [visitorStatsError, setVisitorStatsError] = useState('');
  const [visitorStatsUpdatedAt, setVisitorStatsUpdatedAt] = useState<Date | null>(null);

  const loadAdminStudentExamHistory = async (student: any) => {
    if (!isAdmin || !student?.id) return;
    setAdminExamStudent(student);
    setAdminExamLoading(true);
    setAdminExamError('');
    setAdminExamAttempts([]);
    try {
      const snap = await getDocs(collection(db, 'exam_attempts'));
      const rows = snap.docs.map((item: any) => ({ id: item.id, ...item.data() }))
        .filter((item: any) => item.studentId === student.id)
        .sort((a: any, b: any) => String(b.attemptedAt || '').localeCompare(String(a.attemptedAt || '')));
      setAdminExamAttempts(rows);
    } catch (error) {
      setAdminExamError('تعذر تحميل سجل هذا الطالب. تحقق من اتصال الإنترنت وصلاحيات قراءة exam_attempts في Firestore.');
    } finally {
      setAdminExamLoading(false);
    }
  };

  const loadStudentExamHistory = async () => {
    if (!loggedStudent?.id) return;
    setExamHistoryLoading(true); setExamHistoryError(''); setShowExamHistory(true);
    try {
      const snap = await getDocs(collection(db, 'exam_attempts'));
      const rows = snap.docs.map((item: any) => ({ id: item.id, ...item.data() }))
        .filter((item: any) => item.studentId === loggedStudent.id)
        .sort((a: any, b: any) => String(b.attemptedAt || '').localeCompare(String(a.attemptedAt || '')));
      setExamHistory(rows);
    } catch (error) {
      setExamHistoryError('تعذر تحميل سجل الامتحانات. تحقق من اتصال الإنترنت وصلاحيات قاعدة البيانات.');
    } finally { setExamHistoryLoading(false); }
  };

  // إدارة ملفات الاختبارات التفاعلية HTML داخل صفحة المادة
  const [htmlQuizTitle, setHtmlQuizTitle] = useState('');
  const [htmlQuizContent, setHtmlQuizContent] = useState('');
  const [htmlQuizVip, setHtmlQuizVip] = useState(false);
  const [htmlQuizFileName, setHtmlQuizFileName] = useState('');
  const [htmlQuizSaving, setHtmlQuizSaving] = useState(false);

  // حالات تعديل الامتحان المتقدمة (تعديل عنوان، تعديل أسئلة، وإضافة أسئلة جديدة ضمن نافذة التعديل)
  const [editingQuizItem, setEditingQuizItem] = useState<{subjectId: string, quiz: any} | null>(null);
  const [editQuizTitle, setEditQuizTitle] = useState('');
  const [editQuizDuration, setEditQuizDuration] = useState(15);
  const [editQuizQuestions, setEditQuizQuestions] = useState<any[]>([]);
  // حقول إضافة سؤال جديد داخل نافذة تعديل الامتحان
  const [editNewQText, setEditNewQText] = useState('');
  const [editNewQCorrect, setEditNewQCorrect] = useState('');
  const [editNewQType, setEditNewQType] = useState<'mcq' | 'fill' | 'true_false'>('fill');
  const [editNewQOptions, setEditNewQOptions] = useState<string[]>(['', '', '', '']);
  const [editImportSearch, setEditImportSearch] = useState('');
  const [editImportSource, setEditImportSource] = useState<'all' | 'lessons' | 'quizzes'>('all');
  const [editImportSelectedKeys, setEditImportSelectedKeys] = useState<string[]>([]);
  const [speakingNoteId, setSpeakingNoteId] = useState<string | null>(null);

  const [editingVideoItem, setEditingVideoItem] = useState<{subjectId: string, video: any} | null>(null);
  const [editVideoTitle, setEditVideoTitle] = useState('');
  const [editVideoUrl, setEditVideoUrl] = useState('');
  const [editVideoVip, setEditVideoVip] = useState(false);

  const [editingBookletItem, setEditingBookletItem] = useState<{subjectId: string, booklet: any} | null>(null);
  const [editBookletTitle, setEditBookletTitle] = useState('');
  const [editBookletUrl, setEditBookletUrl] = useState('');
  const [editBookletVip, setEditBookletVip] = useState(false);

  const [editingInteractiveItem, setEditingInteractiveItem] = useState<{subjectId: string, noteId: string, questionIndex: number, questionObj: any} | null>(null);
  const [editInteractiveQText, setEditInteractiveQText] = useState('');
  const [editInteractiveCorrect, setEditInteractiveCorrect] = useState('');
  const [editInteractiveOptions, setEditInteractiveOptions] = useState<string[]>(['', '', '', '']);

  const parseBulkLessonFile = async (file: File) => {
    setBulkImportMessage(null);
    if (!file.name.toLowerCase().endsWith('.json')) {
      setBulkImportMessage('الرجاء اختيار ملف JSON فقط.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setBulkImportMessage('حجم ملف الاستيراد أكبر من 2 ميغابايت.');
      return;
    }
    try {
      const parsed = JSON.parse(await file.text());
      const lessons = Array.isArray(parsed) ? parsed : parsed.lessons;
      if (!Array.isArray(lessons) || lessons.length === 0) {
        throw new Error('يجب أن يحتوي الملف على قائمة lessons وبداخلها درس واحد على الأقل.');
      }
      const errors: string[] = [];
      lessons.forEach((lesson: any, index: number) => {
        const n = index + 1;
        if (!lesson || typeof lesson.title !== 'string' || !lesson.title.trim()) errors.push(`الدرس ${n}: عنوان الدرس مفقود.`);
        if (typeof lesson.content !== 'string' || !lesson.content.trim()) errors.push(`الدرس ${n}: نص الشرح مفقود.`);
        if (lesson.interactiveQuestions !== undefined && !Array.isArray(lesson.interactiveQuestions)) errors.push(`الدرس ${n}: interactiveQuestions يجب أن تكون قائمة.`);
        (Array.isArray(lesson.interactiveQuestions) ? lesson.interactiveQuestions : []).forEach((q: any, qi: number) => {
          const label = `الدرس ${n}، السؤال ${qi + 1}`;
          if (!q || typeof q.q !== 'string' || !q.q.trim()) errors.push(`${label}: نص السؤال مفقود.`);
          if (!['mcq', 'fill', 'true_false', 'definition', 'enumeration', 'reason', 'compare', 'explain', 'procedure', 'short_answer'].includes(q?.type)) errors.push(`${label}: نوع السؤال غير مدعوم.`);
          if (typeof q?.correct !== 'string' || !q.correct.trim()) errors.push(`${label}: الإجابة الصحيحة مفقودة.`);
          if (q?.type === 'mcq' && (!Array.isArray(q.options) || q.options.length < 2 || !q.options.includes(q.correct))) errors.push(`${label}: الاختيارات يجب أن تتضمن الإجابة الصحيحة.`);
        });
      });
      if (errors.length) {
        setBulkImportData({ lessons, errors });
        setBulkImportFileName(file.name);
        setBulkImportMessage(`تمت قراءة الملف، لكن توجد ${errors.length} مشكلة. صححها ثم أعد رفع الملف.`);
        return;
      }
      setBulkImportData({ lessons, errors: [] });
      setBulkImportFileName(file.name);
      const qCount = lessons.reduce((sum: number, lesson: any) => sum + (lesson.interactiveQuestions?.length || 0), 0);
      setBulkImportMessage(`تمت قراءة الملف بنجاح: ${lessons.length} شرح و${qCount} سؤال تفاعلي. راجع المعاينة قبل الحفظ.`);
    } catch (error: any) {
      setBulkImportData(null);
      setBulkImportFileName(file.name);
      setBulkImportMessage(error?.message || 'تعذرت قراءة ملف JSON.');
    }
  };

  const downloadBulkImportTemplate = () => {
    const template = {
      format: 'nabigha-lessons-v1',
      subject: 'اسم المادة',
      stage: 'اسم المرحلة',
      chapter: 'الفصل الأول',
      lessons: [{
        title: 'عنوان الدرس',
        content: 'اكتب الشرح التفصيلي هنا',
        isVip: false,
        image: '',
        interactiveQuestions: [
          { type: 'mcq', q: 'نص سؤال الاختيار', options: ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع'], correct: 'الخيار الصحيح' },
          { type: 'fill', q: 'أكمل الفراغ: ...', correct: 'الإجابة النموذجية' },
          { type: 'true_false', q: 'العبارة صحيحة أم خاطئة؟', options: ['صح', 'خطأ'], correct: 'صح' }
        ]
      }]
    };
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'قالب-استيراد-النابغة.json'; a.click(); URL.revokeObjectURL(url);
  };

  const saveBulkImport = async (subjectId: string) => {
    if (!isAdmin || !bulkImportData?.lessons?.length || bulkImportData.errors?.length) return;
    if (!window.confirm(`تأكيد استيراد ${bulkImportData.lessons.length} شرح إلى المادة؟ لن يتم حذف أي محتوى موجود.`)) return;
    setBulkImportSaving(true);
    setBulkImportMessage(null);
    try {
      const subjectRef = doc(db, 'subjects', subjectId);
      const freshSnap = await getDoc(subjectRef);
      if (!freshSnap.exists()) throw new Error('لم يتم العثور على المادة في قاعدة البيانات.');
      const freshSubject = freshSnap.data() as any;
      const originalNotes = Array.isArray(freshSubject.notes) ? freshSubject.notes : [];
      const updatedNotes = [...originalNotes];
      let added = 0, updated = 0, skipped = 0;
      bulkImportData.lessons.forEach((lesson: any, index: number) => {
        const title = lesson.title.trim();
        const existingIndex = updatedNotes.findIndex((note: any) => String(note.title || '').trim().toLowerCase() === title.toLowerCase());
        const questions = (lesson.interactiveQuestions || []).map((q: any, qi: number) => ({
          type: q.type,
          q: q.q.trim(),
          options: q.type === 'mcq' ? q.options.map((option: string) => String(option).trim()) : (q.type === 'true_false' ? ['صح', 'خطأ'] : []),
          correct: q.correct.trim(),
          ...(q.explanation ? { explanation: q.explanation } : {}),
          ...(q.hint ? { hint: q.hint } : {}),
          importKey: q.id || `${title}::${qi}::${q.q.trim()}`
        }));
        if (existingIndex >= 0 && bulkImportMode === 'skip') { skipped++; return; }
        if (existingIndex >= 0 && bulkImportMode === 'update') {
          const old = updatedNotes[existingIndex];
          updatedNotes[existingIndex] = {
            ...old,
            title,
            content: lesson.content,
            ...(lesson.image !== undefined ? { image: lesson.image } : {}),
            ...(lesson.isVip !== undefined ? { isVip: !!lesson.isVip } : {}),
            interactiveQuestions: questions
          };
          updated++;
        } else {
          updatedNotes.push({
            id: `bulk_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 7)}`,
            title,
            content: lesson.content,
            fontSize: '17px', textColor: '#334155', titleColor: '#0f172a', titleFontSize: '18px', contentBold: false,
            image: lesson.image || '', isVip: !!lesson.isVip,
            interactiveQuestions: questions,
            importSource: 'bulk-json-v1'
          });
          added++;
        }
      });
      const payload = { notes: updatedNotes };
      const estimatedBytes = new Blob([JSON.stringify({ ...freshSubject, ...payload })]).size;
      if (estimatedBytes > 900 * 1024) throw new Error('المحتوى بعد الاستيراد يقترب من الحد الأقصى لحجم وثيقة Firestore. قسّم الفصل إلى ملفات أصغر (مثلاً 3–5 دروس لكل ملف). لم يتم حفظ أي تغيير.');
      await updateDoc(subjectRef, payload);
      const updatedSubjects = subjects.map((subject: any) => subject.id === subjectId ? { ...subject, notes: updatedNotes } : subject);
      setSubjects(updatedSubjects);
      try { localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubjects)); } catch (storageError) { console.warn('تعذر تحديث التخزين المحلي:', storageError); }
      void saveSubjectsOffline(updatedSubjects);
      setBulkImportMessage(`اكتمل الاستيراد: ${added} شرح جديد، ${updated} شرح محدّث، ${skipped} شرح متروك لأنه موجود مسبقاً.`);
      setBulkImportData(null); setBulkImportFileName('');
    } catch (error: any) {
      console.error('Bulk curriculum import failed:', error);
      setBulkImportMessage(`لم يتم حفظ الاستيراد: ${error?.message || 'حدث خطأ غير معروف'}`);
    } finally {
      setBulkImportSaving(false);
    }
  };

  const getEmbedPdfUrl = (url: string) => {
    if (!url) return '';
    if (url.includes('drive.google.com')) {
      return `https://docs.google.com/gview?url=${encodeURIComponent(url)}&embedded=true`;
    }
    return url;
  };

  useEffect(() => {
    if (!activePdfUrl || !pdfLoading) return;
    const timer = window.setTimeout(() => { setPdfLoading(false); setPdfLoadFailed(true); }, 12000);
    return () => window.clearTimeout(timer);
  }, [activePdfUrl, pdfLoading]);

  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [quizResult, setQuizResult] = useState<{score: number, total: number, details: any[]} | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(900);
  const [timerActive, setTimerActive] = useState<boolean>(false);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editSubName, setEditSubName] = useState('');
  const [editSubImage, setEditSubImage] = useState('');

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteTitle, setEditNoteTitle] = useState('');
  const [editNoteContent, setEditNoteContent] = useState('');
  const editNoteEditorRef = useRef<HTMLDivElement>(null);
  const applyEditorCommand = (command: string, value?: string) => {
    if (!editNoteEditorRef.current) return;
    editNoteEditorRef.current.focus();
    document.execCommand(command, false, value);
    setEditNoteContent(editNoteEditorRef.current.innerHTML);
  };
  const safeLessonHtml = (html: string) => {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    const allowed = new Set(['P','BR','B','STRONG','I','EM','U','UL','OL','LI','SPAN','DIV']);
    const clean = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) return (node.textContent || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      const el = node as HTMLElement; const children = Array.from(el.childNodes).map(clean).join('');
      if (!allowed.has(el.tagName)) return children;
      const styles = (el.getAttribute('style') || '').split(';').map(x => x.trim()).filter(x => /^(color|background-color|font-weight|font-style|text-decoration|font-size|text-align):\s*[#(),.%\w -]+$/i.test(x) && !/url|expression|javascript/i.test(x));
      return `<${el.tagName.toLowerCase()}${styles.length ? ` style="${styles.join(';')}"` : ''}>${children}</${el.tagName.toLowerCase()}>`;
    };
    return Array.from(doc.body.childNodes).map(clean).join('');
  };
  const [editNoteImage, setEditNoteImage] = useState('');
  const [editNoteVip, setEditNoteVip] = useState(false);
  // إعدادات تنسيق الشروحات والأسئلة والأجوبة الجديدة
  const [noteFontSize, setNoteFontSize] = useState('17');
  const [noteTextColor, setNoteTextColor] = useState('#334155');
  const [noteTitleColor, setNoteTitleColor] = useState('#0f172a');
  const [questionFontSize, setQuestionFontSize] = useState('16');
  const [questionTextColor, setQuestionTextColor] = useState('#1e293b');
  const [answerTextColor, setAnswerTextColor] = useState('#047857');
  const [contentBold, setContentBold] = useState(false);

  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editStudentName, setEditStudentName] = useState('');
  const [editStudentUser, setEditStudentUser] = useState('');
  const [editStudentPass, setEditStudentPass] = useState('');
  const [editStudentStage, setEditStudentStage] = useState('');

  const [isMinisterialQuestion, setIsMinisterialQuestion] = useState<boolean>(false);

  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteChapter, setNewNoteChapter] = useState('الفصل الأول');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newNoteImage, setNewNoteImage] = useState('');
  const [newNoteVip, setNewNoteVip] = useState(false);

  const [interactiveType, setInteractiveType] = useState<'mcq' | 'fill' | 'true_false'>('mcq');
  const [interactiveQText, setInteractiveQText] = useState('');
  const [interactiveOptions, setInteractiveOptions] = useState(['', '', '', '']);
  const [interactiveCorrect, setInteractiveCorrect] = useState('');
  const [interactiveFill, setInteractiveFill] = useState('');
  const [interactiveTf, setInteractiveTf] = useState('صح');
  const [interactiveList, setInteractiveList] = useState<any[]>([]);
  // استيراد جماعي آمن للشروحات والأسئلة التفاعلية
  const [bulkImportData, setBulkImportData] = useState<any | null>(null);
  const [bulkImportFileName, setBulkImportFileName] = useState('');
  const [bulkImportMode, setBulkImportMode] = useState<'skip' | 'update'>('skip');
  const [bulkImportSaving, setBulkImportSaving] = useState(false);
  const [bulkImportMessage, setBulkImportMessage] = useState<string | null>(null);
  const [studentInteractiveAnswers, setStudentInteractiveAnswers] = useState<Record<number, string>>({});
  const [interactiveGradedStatus, setInteractiveGradedStatus] = useState<Record<number, boolean>>({});

  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newVideoVip, setNewVideoVip] = useState(false);

  const [newBookletTitle, setNewBookletTitle] = useState('');
  const [newBookletUrl, setNewBookletUrl] = useState('');
  const [newBookletVip, setNewBookletVip] = useState(false);
  // مكتبة النابغة: أوراق شرح ووزاريات مستقلة لكل فصل، محفوظة داخل وثيقة المادة نفسها.
  const [newLibraryTitle, setNewLibraryTitle] = useState('');
  const [newLibraryChapter, setNewLibraryChapter] = useState('الفصل الأول');
  const [newLibraryKind, setNewLibraryKind] = useState<'ministerial'|'worksheet'>('ministerial');
  const [newLibraryYear, setNewLibraryYear] = useState('');
  const [newLibraryRound, setNewLibraryRound] = useState('');
  const [newLibraryContent, setNewLibraryContent] = useState('');
  const [newLibraryImageUrl, setNewLibraryImageUrl] = useState('');
  const libraryContentRef = useRef<HTMLTextAreaElement | null>(null);
  const insertLibraryFormat = (before: string, after = before) => {
    const area = libraryContentRef.current;
    if (!area) return;
    const start = area.selectionStart; const end = area.selectionEnd;
    const selected = newLibraryContent.slice(start, end) || 'النص هنا';
    const next = newLibraryContent.slice(0, start) + before + selected + after + newLibraryContent.slice(end);
    setNewLibraryContent(next);
    requestAnimationFrame(() => { area.focus(); const cursor = start + before.length + selected.length + after.length; area.setSelectionRange(cursor, cursor); });
  };
  const [newLibraryPdfUrl, setNewLibraryPdfUrl] = useState('');
  const [newLibraryVip, setNewLibraryVip] = useState(false);
  const [librarySaving, setLibrarySaving] = useState(false);
  const [editingLibraryId, setEditingLibraryId] = useState<string | null>(null);
  const [readingLibraryItem, setReadingLibraryItem] = useState<any | null>(null);
  const [libraryFontScale, setLibraryFontScale] = useState(1);
  const stopLibraryReading = () => { if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel(); };
  const speakLibraryItem = (item: any) => {
    if (typeof window === 'undefined' || !(('speechSynthesis' in window))) { alert('ميزة القراءة الصوتية غير مدعومة في هذا المتصفح.'); return; }
    window.speechSynthesis.cancel();
    const plainText = `${item.title || ''}. ${String(item.content || '').replace(/[#*_={}]|\{\{\/?.*?\}\}/g, ' ').replace(/\n/g, '. ')}`;
    const utterance = new SpeechSynthesisUtterance(plainText);
    utterance.lang = 'ar-IQ'; utterance.rate = 0.9; utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  };
  const beginEditLibraryItem = (item: any) => {
    setEditingLibraryId(item.id); setNewLibraryTitle(item.title || ''); setNewLibraryChapter(item.chapter || 'غير محدد');
    setNewLibraryKind(item.kind || 'worksheet'); setNewLibraryYear(item.year || ''); setNewLibraryRound(item.round || '');
    setNewLibraryContent(item.content || ''); setNewLibraryImageUrl(item.imageUrl || ''); setNewLibraryPdfUrl(item.pdfUrl || ''); setNewLibraryVip(!!item.isVip);
    document.getElementById('nabigha-library-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const resetLibraryEditor = () => { setEditingLibraryId(null); setNewLibraryTitle(''); setNewLibraryYear(''); setNewLibraryRound(''); setNewLibraryContent(''); setNewLibraryImageUrl(''); setNewLibraryPdfUrl(''); setNewLibraryVip(false); };


  const [quizTitle, setQuizTitle] = useState('');
  const [quizIsVip, setQuizIsVip] = useState(false);
  const [quizDurationMinutes, setQuizDurationMinutes] = useState<number>(15);
  const [questionType, setQuestionType] = useState<'mcq' | 'fill' | 'true_false'>('mcq');
  const [questionText, setQuestionText] = useState('');
  const [mcqOptions, setMcqOptions] = useState(['', '', '', '']);
  const [mcqCorrect, setMcqCorrect] = useState('');
  const [fillCorrect, setFillCorrect] = useState('');
  const [tfCorrect, setTfCorrect] = useState('صح');
  const [currentQuestionsList, setCurrentQuestionsList] = useState<any[]>([]);
  // استيراد بنك الأسئلة الوزارية مباشرة إلى منشئ الامتحانات الحالي
  const [ministerialBankData, setMinisterialBankData] = useState<any[] | null>(null);
  const [ministerialBankFileName, setMinisterialBankFileName] = useState('');
  const [ministerialBankMessage, setMinisterialBankMessage] = useState('');
  const [ministerialBankLoading, setMinisterialBankLoading] = useState(false);

  const [newSubName, setNewSubName] = useState('');
  const [newSubStage, setNewSubStage] = useState('الثالث المتوسط');
  const [newSubImage, setNewSubImage] = useState('');

  const allStagesList = [
    { id: 'first_intermediate', name: 'الأول المتوسط' },
    { id: 'second_intermediate', name: 'الثاني المتوسط' },
    { id: 'third_intermediate', name: 'الثالث المتوسط' },
    { id: 'fourth_sci', name: 'الرابع العلمي' },
    { id: 'fourth_lit', name: 'الرابع الأدبي' },
    { id: 'fifth_sci', name: 'الخامس العلمي' },
    { id: 'fifth_lit', name: 'الخامس الأدبي' },
    { id: 'sixth_sci', name: 'السادس العلمي' },
    { id: 'sixth_lit', name: 'السادس الأدبي' },
  ];

  // دالة التصحيح المرن والذكي للغة العربية
  const normalizeArabic = (str: string) => {
    if (!str) return '';
    return str
      .trim()
      .toLowerCase()
      .replace(/[\u064b-\u0652]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[^\u0600-\u06FF\s0-9a-zA-Z]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const getDeviceType = () => {
    const ua = navigator.userAgent;
    if (/android|iphone|ipad|ipod/i.test(ua)) {
      return '📱 موبايل';
    }
    return '💻 حاسبة';
  };

  useEffect(() => {
    let interval: any;
    if (timerActive && timeLeft > 0 && !quizResult) {
      interval = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    } else if (timeLeft === 0 && timerActive && !quizResult) {
      handleGradeQuiz();
    }
    return () => clearInterval(interval);
  }, [timerActive, timeLeft, quizResult]);

  const formatYouTubeUrl = (url: string) => {
    if (!url) return '';
    if (url.includes('embed/')) return url;
    let videoId = '';
    if (url.includes('youtu.be/')) {
      videoId = url.split('youtu.be/')[1]?.split('?')[0];
    } else if (url.includes('watch?v=')) {
      videoId = url.split('watch?v=')[1]?.split('&')[0];
    }
    return videoId ? `https://www.youtube.com/embed/${videoId}` : url;
  };

  const getYouTubePlayerUrl = (url: string) => {
    const embedUrl = formatYouTubeUrl(url);
    if (!embedUrl) return '';
    try {
      const parsed = new URL(embedUrl);
      if (!/^(www\.)?youtube\.com$/i.test(parsed.hostname) || !parsed.pathname.includes('/embed/')) return embedUrl;
      parsed.searchParams.set('playsinline', '1');
      parsed.searchParams.set('rel', '0');
      parsed.searchParams.set('modestbranding', '1');
      parsed.searchParams.set('controls', '1');
      parsed.searchParams.set('fs', '1');
      return parsed.toString();
    } catch { return embedUrl; }
  };

  const evaluateAnswerSmart = (userAns: string, correctAns: string, qType: string) => {
    if (!userAns) return { isCorrect: false, scoreRatio: 0 };
    const cleanUser = normalizeArabic(userAns);
    const cleanCorrect = normalizeArabic(correctAns);

    if (qType === 'mcq' || qType === 'true_false') {
      return { isCorrect: cleanUser === cleanCorrect, scoreRatio: cleanUser === cleanCorrect ? 1 : 0 };
    }

    if (cleanUser === cleanCorrect) {
      return { isCorrect: true, scoreRatio: 1 };
    }

    const correctWords = cleanCorrect.split(' ').filter(w => w.length > 2);
    if (correctWords.length === 0) {
      return { isCorrect: cleanUser.includes(cleanCorrect) || cleanCorrect.includes(cleanUser), scoreRatio: 0.6 };
    }

    let matchedCount = 0;
    correctWords.forEach(w => {
      if (cleanUser.includes(w)) matchedCount++;
    });

    const ratio = matchedCount / correctWords.length;
    
    if (ratio >= 0.7) {
      return { isCorrect: true, scoreRatio: 1 };
    } else if (ratio >= 0.4) {
      return { isCorrect: false, scoreRatio: 0.75 };
    } else if (ratio >= 0.2) {
      return { isCorrect: false, scoreRatio: 0.5 };
    } else if (cleanCorrect.includes(cleanUser) && cleanUser.length >= 3) {
      return { isCorrect: false, scoreRatio: 0.3 };
    }

    return { isCorrect: false, scoreRatio: 0 };
  };

  const handleAddQuestionToQuiz = () => {
    if (!questionText) return;
    if (questionType === 'mcq') {
      setCurrentQuestionsList([...currentQuestionsList, { type: 'mcq', q: questionText, options: mcqOptions, correct: mcqCorrect, isMinisterial: isMinisterialQuestion }]);
    } else if (questionType === 'fill') {
      setCurrentQuestionsList([...currentQuestionsList, { type: 'fill', q: questionText, correct: fillCorrect, isMinisterial: isMinisterialQuestion }]);
    } else {
      setCurrentQuestionsList([...currentQuestionsList, { type: 'true_false', q: questionText, options: ['صح', 'خطأ'], correct: tfCorrect, isMinisterial: isMinisterialQuestion }]);
    }
    setQuestionText('');
    setMcqOptions(['', '', '', '']);
    setMcqCorrect('');
    setFillCorrect('');
    setIsMinisterialQuestion(false);
    setSuccessMessage('تمت إضافة السؤال بنجاح إلى ورقة الامتحان!');
    setTimeout(() => setSuccessMessage(null), 2500);
  };

  // قراءة بنك الأسئلة الوزارية مع دعم قائمة questions أو التجميع حسب السنة/الدور/الفصل.
  const parseMinisterialBankFile = async (file: File) => {
    setMinisterialBankData(null);
    setMinisterialBankFileName(file.name);
    setMinisterialBankMessage('');
    if (!file.name.toLowerCase().endsWith('.json')) {
      setMinisterialBankMessage('الرجاء اختيار ملف JSON فقط.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMinisterialBankMessage('حجم ملف البنك أكبر من 5 ميغابايت.');
      return;
    }
    setMinisterialBankLoading(true);
    try {
      const parsed = JSON.parse(await file.text());
      const collected: any[] = [];
      const seen = new Set<any>();
      const questionKeys = ['questions', 'items', 'bank', 'questionBank'];
      const groupKeys = ['years', 'rounds', 'roles', 'chapters', 'sections', 'exams', 'groups', 'subjects', 'data', 'bank', 'questionBank'];
      const visit = (node: any, meta: any = {}) => {
        if (Array.isArray(node)) {
          node.forEach((item) => visit(item, meta));
          return;
        }
        if (!node || typeof node !== 'object' || seen.has(node)) return;
        seen.add(node);
        // يدعم بنك النابغة الوزاري (text / correct_answer / choices / solution_steps)
        // إضافةً إلى الصيغ الشائعة الأخرى.
        const text = node.q ?? node.question ?? node.questionText ?? node.text ?? node.prompt;
        const answer = node.correct ?? node.answer ?? node.solution ?? node.modelAnswer ?? node.correctAnswer ?? node.correct_answer ?? node.model_answer;
        if (typeof text === 'string' && text.trim() && answer !== undefined && answer !== null && String(answer).trim()) {
          const rawOptions = Array.isArray(node.options) ? node.options :
            (Array.isArray(node.choices) ? node.choices : []);
          const options = rawOptions.map((v: any) => String(v));
          let correct = String(answer).trim();
          if (options.length && /^\d+$/.test(correct)) {
            const answerIndex = Number(correct);
            if (answerIndex === 0) correct = options[0];
            else if (answerIndex >= 1 && answerIndex <= options.length) correct = options[answerIndex - 1];
          }
          if (options.length && /^[a-d]$/i.test(correct)) {
            const answerIndex = correct.toUpperCase().charCodeAt(0) - 65;
            if (options[answerIndex] !== undefined) correct = options[answerIndex];
          }
          const rawType = String(node.type || node.questionType || node.question_type || '').toLowerCase();
          const type = ['true_false', 'true-false', 'tf'].includes(rawType) ? 'true_false' :
            (['fill', 'blank', 'short_answer', 'short', 'essay'].includes(rawType) ? 'fill' :
              (['mcq', 'multiple_choice', 'multiple-choice', 'multiple choice'].includes(rawType) || options.length ? 'mcq' : 'fill'));
          const solutionSteps = node.solution_steps ?? node.solutionSteps ?? node.modelSolution ?? node.model_solution ?? '';
          const explanation = Array.isArray(solutionSteps) ? solutionSteps.map((step: any) => String(step)).join('\n') : String(node.explanation ?? solutionSteps ?? '');
          collected.push({
            type,
            q: text.trim(),
            options: type === 'mcq' ? options : (type === 'true_false' ? ['صح', 'خطأ'] : []),
            correct,
            isMinisterial: true,
            explanation,
            ministerialYear: node.year ?? node.examYear ?? node.exam_year ?? meta.year ?? '',
            ministerialRound: node.round ?? node.role ?? node.examRound ?? node.exam_round ?? meta.round ?? '',
            ministerialQuestionNumber: node.question_number ?? node.questionNumber ?? '',
            ministerialBranch: node.branch ?? '',
            chapter: node.chapter ?? node.chapterName ?? meta.chapter ?? '',
            subject: node.subject ?? meta.subject ?? '',
            sourceId: node.id ?? node.questionId ?? ''
          });
          return;
        }
        const nextMeta = {
          ...meta,
          year: node.year ?? node.examYear ?? meta.year,
          round: node.round ?? node.role ?? node.examRound ?? meta.round,
          chapter: node.chapter ?? node.chapterName ?? meta.chapter,
          subject: node.subject ?? meta.subject
        };
        questionKeys.forEach((key) => { if (Array.isArray(node[key])) visit(node[key], nextMeta); });
        groupKeys.forEach((key) => {
          if (Array.isArray(node[key])) visit(node[key], nextMeta);
          else if (node[key] && typeof node[key] === 'object') visit(node[key], nextMeta);
        });
      };
      if (Array.isArray(parsed)) visit(parsed);
      else if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.questions)) visit(parsed.questions, {
          year: parsed.year ?? parsed.examYear ?? parsed.exam_year ?? '',
          round: parsed.round ?? parsed.role ?? parsed.exam_round ?? '',
          chapter: parsed.chapter ?? '',
          subject: parsed.subject ?? ''
        });
        else visit(parsed);
      }
      if (!collected.length) {
        throw new Error('لم نعثر على أسئلة قابلة للاستيراد. يجب أن يحتوي الملف على questions، ولكل سؤال نص وإجابة صحيحة (correct أو answer أو solution).');
      }
      setMinisterialBankData(collected);
      setMinisterialBankMessage(`تمت قراءة ${collected.length} سؤالاً وزارياً. راجع العدد ثم أضفها إلى ورقة الامتحان.`);
    } catch (error: any) {
      setMinisterialBankMessage(error?.message || 'تعذرت قراءة ملف بنك الأسئلة.');
    } finally {
      setMinisterialBankLoading(false);
    }
  };

  const addMinisterialBankToCurrentQuiz = () => {
    if (!ministerialBankData?.length) return;
    const existing = new Set(currentQuestionsList.map((q: any) => String(q.q || '').trim().toLowerCase()));
    const fresh = ministerialBankData.filter((q: any) => !existing.has(String(q.q || '').trim().toLowerCase()));
    if (!fresh.length) {
      setMinisterialBankMessage('كل أسئلة هذا الملف موجودة مسبقاً في الامتحان؛ لم تتم إضافة نسخ مكررة.');
      return;
    }
    setCurrentQuestionsList((current: any[]) => [...current, ...fresh]);
    setMinisterialBankMessage(`تمت إضافة ${fresh.length} سؤال وزاري إلى الامتحان${fresh.length < ministerialBankData.length ? `، وتم تجاوز ${ministerialBankData.length - fresh.length} سؤال مكرر` : ''}.`);
    setMinisterialBankData(null);
    setMinisterialBankFileName('');
  };

  // بنك استيراد داخلي للامتحان: يجمع أسئلة الشروحات والامتحانات المحفوظة للمادة نفسها فقط.
  // لا يغيّر المصدر؛ ينسخ السؤال إلى مسودة الامتحان الحالية مع الاحتفاظ بنوعه واختياراته.
  const getEditableQuizQuestionBank = () => {
    if (!editingQuizItem?.subjectId) return [];
    const subject = subjects.find((item: any) => item.id === editingQuizItem.subjectId);
    if (!subject) return [];
    const fromLessons = (subject.notes || []).flatMap((note: any) =>
      (note.interactiveQuestions || []).map((q: any, index: number) => ({
        ...q,
        q: String(q.q || ''),
        correct: String(q.correct || ''),
        options: Array.isArray(q.options) ? q.options : [],
        sourceLabel: `شرح: ${note.title || 'شرح بدون عنوان'}`,
        sourceType: 'lessons',
        sourceKey: `note:${note.id}:${index}`
      }))
    );
    const fromQuizzes = (subject.quizzes || [])
      .filter((quiz: any) => quiz.id !== editingQuizItem.quiz.id && quiz.type !== 'html')
      .flatMap((quiz: any) => (quiz.questions || []).map((q: any, index: number) => ({
        ...q,
        q: String(q.q || ''),
        correct: String(q.correct || ''),
        options: Array.isArray(q.options) ? q.options : [],
        sourceLabel: `امتحان: ${quiz.title || 'امتحان بدون عنوان'}`,
        sourceType: 'quizzes',
        sourceKey: `quiz:${quiz.id}:${index}`
      })));
    return [...fromLessons, ...fromQuizzes].filter((q: any) => q.q.trim() && q.correct.trim());
  };

  const importQuestionsIntoEditedQuiz = () => {
    const bank = getEditableQuizQuestionBank();
    const needle = editImportSearch.trim().toLowerCase();
    const matching = bank.filter((q: any) => (editImportSource === 'all' || q.sourceType === editImportSource) && (!needle || q.q.toLowerCase().includes(needle) || q.sourceLabel.toLowerCase().includes(needle)));
    const existing = new Set(editQuizQuestions.map((q: any) => normalizeArabic(String(q.q || ''))));
    const fresh = matching.filter((q: any) => {
      const key = normalizeArabic(q.q);
      if (existing.has(key)) return false;
      existing.add(key);
      return true;
    });
    if (!fresh.length) {
      alert(matching.length ? 'الأسئلة المطابقة موجودة مسبقاً في الامتحان.' : 'ما لقينا أسئلة مطابقة في الشروحات أو الامتحانات المحفوظة لهذه المادة.');
      return;
    }
    setEditQuizQuestions((current: any[]) => [
      ...current,
      ...fresh.map((q: any) => ({
        type: q.type === 'mcq' ? 'mcq' : (q.type === 'true_false' ? 'true_false' : 'fill'),
        q: q.q,
        options: q.type === 'mcq' ? q.options : (q.type === 'true_false' ? ['صح', 'خطأ'] : []),
        correct: q.correct,
        isMinisterial: !!q.isMinisterial,
        importedFrom: q.sourceLabel
      }))
    ]);
    alert(`تم استيراد ${fresh.length} سؤالاً. المصدر الأصلي لم يتغير، اضغط حفظ التعديلات نهائياً لحفظ الامتحان.`);
  };

  // قراءة الشرح بصوت عربي من محرك النطق الموجود في المتصفح/الجهاز.
  const speakLessonNote = (note: any) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      alert('ميزة القراءة الصوتية غير مدعومة في هذا المتصفح. جرّب Chrome أو Edge.');
      return;
    }
    const textToRead = String(note?.content || '').trim();
    if (!textToRead) { alert('لا يوجد نص لقراءته في هذا الشرح.'); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = 'ar-IQ';
    utterance.rate = 0.9;
    utterance.onstart = () => setSpeakingNoteId(String(note.id));
    utterance.onend = () => setSpeakingNoteId(null);
    utterance.onerror = () => setSpeakingNoteId(null);
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find((voice) => voice.lang.toLowerCase().startsWith('ar-iq')) ||
      voices.find((voice) => voice.lang.toLowerCase().startsWith('ar'));
    if (arabicVoice) utterance.voice = arabicVoice;
    window.speechSynthesis.speak(utterance);
  };

  const stopLessonSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeakingNoteId(null);
  };

  useEffect(() => () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  const handleSaveQuizToSubject = async (subjectId: string) => {
    if (!quizTitle || currentQuestionsList.length === 0) {
      alert('يرجى كتابة عنوان الامتحان وإضافة سؤال واحد على الأقل.');
      return;
    }
    const newQuizObj = { id: Date.now().toString(), title: quizTitle, isVip: quizIsVip, durationMinutes: quizDurationMinutes, questions: currentQuestionsList };
    const targetSub = subjects.find(s => s.id === subjectId);
    if (!targetSub) return;
    const updatedQuizzes = [...(targetSub.quizzes || []), newQuizObj];

    try {
      await updateDoc(doc(db, 'subjects', subjectId), { quizzes: updatedQuizzes });
      const updatedSubs = subjects.map(sub => sub.id === subjectId ? { ...sub, quizzes: updatedQuizzes } : sub);
      setSubjects(updatedSubs);
      localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs);
      setQuizTitle('');
      setQuizIsVip(false);
      setQuizDurationMinutes(15);
      setCurrentQuestionsList([]);
      setSuccessMessage('تم نشر الامتحان بنجاح في قاعدة البيانات!');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (e) {
      alert('⚠️ لا يوجد انترنت لحفظ التعديلات سحابياً.');
    }
  };

  // حفظ ملف HTML ضمن سجل الامتحانات للمادة نفسها دون تغيير بقية بياناتها.
  const handleSaveHtmlQuiz = async (subjectId: string) => {
    if (!htmlQuizTitle.trim() || !htmlQuizContent.trim()) {
      alert('اكتب عنوان الامتحان واختر ملف HTML أولاً.');
      return;
    }
    const htmlBytes = new Blob([htmlQuizContent]).size;
    if (htmlBytes > 500 * 1024) {
      alert('حجم ملف HTML كبير. قلّل حجمه إلى أقل من 500 كيلوبايت ثم أعد المحاولة.');
      return;
    }
    const targetSub = subjects.find((item: any) => item.id === subjectId);
    if (!targetSub) return;
    const newHtmlQuiz = {
      id: `html_${Date.now()}`,
      title: htmlQuizTitle.trim(),
      type: 'html',
      htmlContent: htmlQuizContent,
      fileName: htmlQuizFileName || 'quiz.html',
      isVip: htmlQuizVip,
      isActive: true,
      createdAt: new Date().toISOString()
    };
    const updatedQuizzes = [...(targetSub.quizzes || []), newHtmlQuiz];
    setHtmlQuizSaving(true);
    try {
      await updateDoc(doc(db, 'subjects', subjectId), { quizzes: updatedQuizzes });
      const updatedSubs = subjects.map((sub: any) => sub.id === subjectId ? { ...sub, quizzes: updatedQuizzes } : sub);
      setSubjects(updatedSubs);
      localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs);
      setHtmlQuizTitle('');
      setHtmlQuizContent('');
      setHtmlQuizFileName('');
      setHtmlQuizVip(false);
      setSuccessMessage('تم رفع ونشر ملف HTML داخل المادة بنجاح!');
      setTimeout(() => setSuccessMessage(null), 3500);
    } catch (error) {
      alert('تعذر حفظ ملف HTML. تحقق من الاتصال وحجم بيانات المادة في Firestore.');
    } finally {
      setHtmlQuizSaving(false);
    }
  };

  const handleUpdateHtmlQuiz = async (subjectId: string, quizId: string, changes: any) => {
    const targetSub = subjects.find((item: any) => item.id === subjectId);
    if (!targetSub) return;
    const updatedQuizzes = (targetSub.quizzes || []).map((q: any) => q.id === quizId ? { ...q, ...changes } : q);
    try {
      await updateDoc(doc(db, 'subjects', subjectId), { quizzes: updatedQuizzes });
      const updatedSubs = subjects.map((sub: any) => sub.id === subjectId ? { ...sub, quizzes: updatedQuizzes } : sub);
      setSubjects(updatedSubs);
      localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs);
      setSuccessMessage('تم تحديث الاختبار بنجاح.');
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (error) {
      alert('تعذر تحديث الاختبار. تحقق من الاتصال.');
    }
  };

  const handleGradeQuiz = async () => {
    if (!activeQuiz || !activeQuiz.questions) return;
    setTimerActive(false);
    let totalScoreEarned = 0;
    const maxPossibleScore = activeQuiz.questions.length * 100;

    const details = activeQuiz.questions.map((q: any, idx: number) => {
      const userAns = quizAnswers[idx] || '';
      const evaluation = evaluateAnswerSmart(userAns, q.correct, q.type);
      const questionGrade = Math.round(evaluation.scoreRatio * 100);
      totalScoreEarned += questionGrade;

      return { 
        q: q.q, 
        userAns, 
        correct: q.correct, 
        isCorrect: evaluation.isCorrect || evaluation.scoreRatio >= 0.7,
        partialScore: questionGrade,
        isMinisterial: q.isMinisterial
      };
    });

    const finalScore = Math.round((totalScoreEarned / maxPossibleScore) * 100);
    setQuizResult({ score: finalScore, total: 100, details });

    if (loggedStudent) {
      const nowFormatted = new Date().toLocaleDateString('ar-IQ', {month: 'numeric', day: 'numeric'}) + ' | ' + new Date().toLocaleTimeString('ar-IQ', {hour: '2-digit', minute:'2-digit'});
      const device = getDeviceType();
      const updatedStuds = studentsList.map(st => st.id === loggedStudent.id ? {
        ...st, 
        examScore: `${finalScore}/100`, 
        examDetails: details,
        lastSeen: nowFormatted,
        deviceType: device
      } : st);
      setStudentsList(updatedStuds);
      localStorage.setItem('nabough_cached_students', JSON.stringify(updatedStuds));
      try {
        await updateDoc(doc(db, 'students', loggedStudent.id), {
          examScore: `${finalScore}/100`,
          examDetails: details,
          lastSeen: nowFormatted,
          deviceType: device
        });
        const subjectForAttempt = subjects.find((item: any) => item.id === selectedSubjectId);
        await addDoc(collection(db, 'exam_attempts'), {
          studentId: loggedStudent.id,
          studentName: loggedStudent.name || '',
          studentStage: loggedStudent.stage || '',
          subjectId: selectedSubjectId || '',
          subjectName: subjectForAttempt?.name || subjectForAttempt?.title || 'غير محدد',
          quizId: activeQuiz.id || '',
          quizTitle: activeQuiz.title || 'امتحان',
          score: finalScore,
          total: 100,
          details,
          attemptedAt: new Date().toISOString()
        });
      } catch(e) { console.warn('تعذر حفظ نسخة سجل الامتحان:', e); }
    }
    setSuccessMessage(`أتممت الامتحان بنجاح! درجتك: ${finalScore}/100`);
  };

  const handleRetryIncorrectQuestions = () => {
    if (!quizResult || !quizResult.details) return;
    const incorrectOnly = quizResult.details.filter(d => !d.isCorrect).map(d => ({
      q: d.q,
      correct: d.correct,
      type: 'fill',
      isMinisterial: d.isMinisterial
    }));

    if (incorrectOnly.length === 0) {
      alert('أنت بطل! ليس لديك أخطاء لإعادتها.');
      return;
    }

    const retryQuizObj = {
      title: `إعادة امتحان الأخطاء السابقة (${activeQuiz.title})`,
      durationMinutes: 10,
      questions: incorrectOnly
    };

    setQuizResult(null);
    setQuizAnswers({});
    setActiveQuiz(retryQuizObj);
    setTimeLeft(600);
    setTimerActive(true);
  };

  const handleMoveItem = async (subjectId: string, listKey: 'notes' | 'videos' | 'booklets' | 'quizzes', index: number, direction: 'up' | 'down') => {
    const targetSub = subjects.find(s => s.id === subjectId);
    if (!targetSub) return;
    const list = [...(targetSub[listKey] || [])];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;

    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    try {
      await updateDoc(doc(db, 'subjects', subjectId), { [listKey]: list });
      const updatedSubs = subjects.map(s => s.id === subjectId ? { ...s, [listKey]: list } : s);
      setSubjects(updatedSubs);
      localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs);
    } catch(e) {}
  };

  const handleMoveSubjectGlobal = async (subjectId: string, direction: 'up' | 'down') => {
    const list = [...subjects];
    const index = list.findIndex(s => s.id === subjectId);
    if (index === -1) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;

    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    const orderedList = list.map((sub, orderIndex) => ({ ...sub, displayOrder: orderIndex }));
    try {
      await Promise.all(orderedList.map(sub => updateDoc(doc(db, 'subjects', sub.id), { displayOrder: sub.displayOrder })));
      setSubjects(orderedList);
      localStorage.setItem('nabough_cached_subjects', JSON.stringify(orderedList)); void saveSubjectsOffline(orderedList);
    } catch (e) {
      alert('ما تم حفظ ترتيب المواد. تأكد من الاتصال بالإنترنت ثم حاول مرة ثانية.');
    }
  };

  const sendAskNabighaQuestion = async () => {
    if (!askQuestion.trim() && !askImage) { setAskError('اكتب سؤالك أو أرفق صورة للسؤال.'); return; }
    if (askLoading) return;
    const chosenSubject = subjects.find((s: any) => s.id === askSubjectId) || subjects.find((s: any) => s.id === selectedSubjectId) || null;
    if (!chosenSubject) { setAskError('اختَر المادة حتى أبحث ضمن منهجها.'); return; }
    const stageName = loggedStudent?.stage || chosenSubject.stageName || chosenSubject.stage || selectedStage;
    const noteLines = (chosenSubject.notes || []).flatMap((note: any) => {
      const plain = String(note.content || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
      const questions = (note.interactiveQuestions || []).map((q: any) => `سؤال: ${q.q || ''}\nالإجابة الموجودة: ${q.correct || ''}`).join('\n');
      return [`درس: ${note.title || ''}\n${plain}`, questions].filter(Boolean);
    }).join('\n\n').slice(0, 18000);
    const studentMessage = { role: 'student', text: askQuestion.trim() || 'يرجى حل السؤال الموجود في الصورة', imageName: askImage?.name };
    setAskMessages((prev: any[]) => [...prev, studentMessage]);
    setAskError(''); setAskLoading(true);
    try {
      const response = await fetch('/api/ask', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: `${(currentLoggedStudentData?.gender || loggedStudent?.gender) === 'أنثى' ? 'ملاحظة أسلوبية: خاطب الطالبة بصيغة المؤنث وبأسلوب تربوي لطيف ومحترم، واستخدم (أنتِ/اسألي/حاولي) عند الحاجة، دون افتراضات أو تمييز. لا تغيّر محتوى الحل العلمي.' : 'ملاحظة أسلوبية: خاطب الطالب بصيغة المذكر وبأسلوب تربوي لطيف ومحترم. لا تغيّر محتوى الحل العلمي.'}\n\nسؤال الطالب: ${askQuestion.trim() || 'اشرح وأجب عن السؤال الموجود في الصورة.'}`, studentGender: currentLoggedStudentData?.gender || loggedStudent?.gender || 'ذكر', subject: chosenSubject.name, stage: stageName, curriculumContext: noteLines, image: askImage ? { data: askImage.data, mimeType: askImage.mimeType } : null })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'تعذر الحصول على الإجابة.');
      setAskMessages((prev: any[]) => [...prev, { role: 'tutor', text: data.answer, subject: chosenSubject.name }]);
      setAskQuestion(''); setAskImage(null);
    } catch (error: any) {
      setAskError(error?.message || 'تعذر الاتصال بالمدرّس الذكي.');
    } finally { setAskLoading(false); }
  };

  const filteredSubjects = subjects.filter(s => {
    if (isAdmin) {
      return selectedStage === 'all' || s.stage === selectedStage || s.stageName === selectedStage;
    } else if (loggedStudent) {
      return s.stageName === loggedStudent.stage || s.stage === loggedStudent.stage || s.stageName?.trim() === loggedStudent.stage?.trim();
    } else {
      return selectedStage === 'all' || s.stage === selectedStage || s.stageName === selectedStage;
    }
  });

  // رجوع داخلي آمن: يغلق الطبقة الحالية أو يرجع من المادة/التبويب دون مغادرة المنصة.
  const handleInternalBack = () => {
    if (showAskNabigha) { setShowAskNabigha(false); return; }
    if (showPublicChatModal) { setShowPublicChatModal(false); return; }
    if (showNotifications) { setShowNotifications(false); return; }
    if (showStudentAuthModal) { setShowStudentAuthModal(false); return; }
    if (showAdminLoginModal) { setShowAdminLoginModal(false); return; }
    if (vipModalItem) { setVipModalItem(null); return; }
    if (activePdfUrl) { setActivePdfUrl(null); setPdfLoading(false); setPdfLoadFailed(false); return; }
    if (activeVideoUrl) { setActiveVideoUrl(null); return; }
    if (activeQuiz && !activeQuiz.htmlContent) {
      if (!quizResult && !window.confirm('تريد الرجوع وترك الامتحان؟ إجاباتك الحالية ستبقى محفوظة مؤقتاً.')) return;
      setActiveQuiz(null);
      setTimerActive(false);
      return;
    }
    if (showExamHistory) { setShowExamHistory(false); return; }
    if (selectedSubjectId) { setSelectedSubjectId(null); setSearchQuery(''); return; }
    if (activeTab !== 'curriculum' && (isAdmin || loggedStudent || activeTab === 'studentGroups')) { setActiveTab('curriculum'); return; }
    if (selectedStage !== 'all') { setSelectedStage('all'); return; }
    // في الصفحة الرئيسية نبقى داخل المنصة ولا نسمح بزر الرجوع بإغلاقها.
  };

  const backHandlerRef = useRef<() => void>(() => {});
  backHandlerRef.current = handleInternalBack;

  // يعترض زر الرجوع في أندرويد/المتصفح ويعيد المستخدم إلى طبقة المنصة السابقة.
  useEffect(() => {
    window.history.pushState({ nabighaInternal: true }, '', window.location.href);
    const handlePopState = () => {
      backHandlerRef.current();
      window.history.pushState({ nabighaInternal: true }, '', window.location.href);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-white">
        <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center font-black text-4xl shadow-2xl animate-bounce mb-6">ن</div>
        <h2 className="text-2xl font-black tracking-wide">منصة النابغة التعليمية</h2>
        <p className="text-xs text-slate-400 mt-2">جاري تجهيز المنصة بثبات...</p>
        <div className="w-40 h-1.5 bg-slate-800 rounded-full overflow-hidden mt-6">
          <div className="w-full h-full bg-indigo-500 animate-pulse"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col text-slate-900 font-sans antialiased overflow-x-hidden pt-1 sm:pt-2">
      {!isOnline && (
        <div role="status" className="sticky top-0 z-[60] w-full bg-amber-100 text-amber-900 border-b border-amber-300 px-3 py-2 text-center text-xs sm:text-sm font-bold">
          <span className="inline-flex items-center justify-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
            لا يوجد اتصال بالإنترنت — تعرض المنصة المحتوى المحفوظ على هذا الجهاز، وقد لا تعمل الفيديوهات والدردشة والخدمات المباشرة.
          </span>
        </div>
      )}

      {/* نافذة تعديل الامتحان للأدمن (مع دعم تعديل السؤال، وتعديل النص والإجابة، وإضافة أسئلة جديدة) */}
      {editingQuizItem && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 shadow-2xl relative space-y-4 text-right">
            <button onClick={() => setEditingQuizItem(null)} className="absolute top-4 left-4 w-9 h-9 bg-slate-100 hover:bg-rose-50 text-slate-600 rounded-full flex items-center justify-center font-bold">
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-lg font-black text-slate-900 pb-2 border-b">تعديل الامتحان وتفاصيل الأسئلة</h3>
            
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">عنوان الامتحان</label>
                <input type="text" value={editQuizTitle} onChange={(e) => setEditQuizTitle(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs font-bold" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الوقت (بالدقائق)</label>
                <input type="number" value={editQuizDuration} onChange={(e) => setEditQuizDuration(Number(e.target.value))} className="w-full px-3 py-2 border rounded-xl text-xs font-bold" />
              </div>

              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-black text-indigo-900">أسئلة الامتحان الحالية (تعديل أو حذف):</h4>
                {editQuizQuestions.map((eq: any, eqIdx: number) => (
                  <div key={eqIdx} className="p-3 bg-slate-50 rounded-xl border space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">س{eqIdx+1}:</span>
                      <button onClick={() => {
                        setEditQuizQuestions(editQuizQuestions.filter((_, i) => i !== eqIdx));
                      }} className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg text-xs flex items-center gap-1 font-bold">
                        <Trash2 className="w-3.5 h-3.5" /> حذف السؤال
                      </button>
                    </div>
                    <input 
                      type="text" 
                      value={eq.q} 
                      onChange={(e) => {
                        const newQ = [...editQuizQuestions];
                        newQ[eqIdx].q = e.target.value;
                        setEditQuizQuestions(newQ);
                      }} 
                      placeholder="نص السؤال..." 
                      className="w-full px-3 py-1.5 bg-white border rounded-lg text-xs font-bold" 
                    />
                    {eq.type === 'mcq' && (
                      <div className="grid grid-cols-2 gap-2">
                        {(eq.options || []).map((option: string, optionIndex: number) => (
                          <input key={optionIndex} type="text" value={option} placeholder={`الخيار ${optionIndex + 1}`} onChange={(e) => {
                            const next = [...editQuizQuestions];
                            const nextOptions = [...(next[eqIdx].options || [])];
                            nextOptions[optionIndex] = e.target.value;
                            next[eqIdx] = { ...next[eqIdx], options: nextOptions };
                            setEditQuizQuestions(next);
                          }} className="w-full px-2 py-1.5 bg-white border rounded-lg text-xs" />
                        ))}
                      </div>
                    )}
                    {eq.type === 'true_false' && (
                      <select value={eq.correct} onChange={(e) => {
                        const next = [...editQuizQuestions]; next[eqIdx] = { ...next[eqIdx], correct: e.target.value }; setEditQuizQuestions(next);
                      }} className="w-full px-3 py-2 bg-white border rounded-lg text-xs"><option value="صح">صح</option><option value="خطأ">خطأ</option></select>
                    )}
                    <input 
                      type="text" 
                      value={eq.correct} 
                      onChange={(e) => {
                        const newQ = [...editQuizQuestions];
                        newQ[eqIdx].correct = e.target.value;
                        setEditQuizQuestions(newQ);
                      }} 
                      placeholder="الإجابة الصحيحة..." 
                      className="w-full px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-bold text-emerald-900" 
                    />
                  </div>
                ))}
              </div>

              {/* تحديد عدة أسئلة من الشروحات أو الامتحانات السابقة وإضافتها دفعة واحدة */}
              <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-3">
                <h5 className="text-xs font-black text-emerald-900">⭐ استيراد مجموعة أسئلة من الشروحات أو الامتحانات السابقة</h5>
                <p className="text-[11px] text-slate-600">حدد الأسئلة التي تريد إضافتها، ثم اضغط زر الإضافة مرة واحدة. المصدر الأصلي لا يتغير.</p>
                <select value={editImportSource} onChange={(e) => { setEditImportSource(e.target.value as 'all' | 'lessons' | 'quizzes'); setEditImportSelectedKeys([]); }} className="w-full px-3 py-2 bg-white border rounded-lg text-xs font-bold">
                  <option value="all">كل المصادر</option>
                  <option value="lessons">الشروحات فقط</option>
                  <option value="quizzes">الامتحانات السابقة فقط</option>
                </select>
                <input type="search" value={editImportSearch} onChange={(e) => { setEditImportSearch(e.target.value); setEditImportSelectedKeys([]); }} placeholder="ابحث بنص السؤال أو اسم الشرح/الامتحان..." className="w-full px-3 py-2 bg-white border rounded-lg text-xs" />
                {(() => {
                  const availableQuestions = getEditableQuizQuestionBank().filter((q: any) =>
                    (editImportSource === 'all' || q.sourceType === editImportSource) &&
                    (!editImportSearch.trim() || q.q.toLowerCase().includes(editImportSearch.trim().toLowerCase()) || q.sourceLabel.toLowerCase().includes(editImportSearch.trim().toLowerCase()))
                  );
                  const availableKeys = availableQuestions.map((q: any) => q.sourceKey);
                  const selectedCount = editImportSelectedKeys.filter((key) => availableKeys.includes(key)).length;
                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-700">الأسئلة المتاحة: {availableQuestions.length} — المحددة: {selectedCount}</span>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setEditImportSelectedKeys(availableKeys)} className="px-3 py-1.5 bg-white border border-emerald-300 rounded-lg text-[11px] font-bold text-emerald-800">تحديد الكل</button>
                          <button type="button" onClick={() => setEditImportSelectedKeys([])} className="px-3 py-1.5 bg-white border rounded-lg text-[11px] font-bold text-slate-600">إلغاء التحديد</button>
                        </div>
                      </div>
                      <div className="max-h-64 overflow-y-auto rounded-lg border border-emerald-200 bg-white divide-y divide-slate-100">
                        {availableQuestions.length ? availableQuestions.map((q: any) => {
                          const alreadyAdded = editQuizQuestions.some((item: any) => normalizeArabic(String(item.q || '')) === normalizeArabic(q.q));
                          return (
                            <label key={q.sourceKey} className={`flex items-start gap-2 p-2.5 text-right ${alreadyAdded ? 'bg-slate-50 opacity-60' : 'hover:bg-emerald-50 cursor-pointer'}`}>
                              <input
                                type="checkbox"
                                checked={editImportSelectedKeys.includes(q.sourceKey)}
                                disabled={alreadyAdded}
                                onChange={(e) => setEditImportSelectedKeys((current) => e.target.checked ? [...current, q.sourceKey] : current.filter((key) => key !== q.sourceKey))}
                                className="mt-1 h-4 w-4 accent-emerald-600 shrink-0"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block text-xs font-bold text-slate-800">{q.q}</span>
                                <span className="block mt-1 text-[10px] text-slate-500">{q.sourceLabel}{alreadyAdded ? ' — مضاف مسبقاً' : ''}</span>
                              </span>
                            </label>
                          );
                        }) : <p className="p-3 text-center text-xs text-slate-500">ماكو أسئلة مطابقة للبحث الحالي.</p>}
                      </div>
                      <button
                        type="button"
                        disabled={selectedCount === 0}
                        onClick={() => {
                          const selectedQuestions = availableQuestions.filter((q: any) => editImportSelectedKeys.includes(q.sourceKey));
                          setEditQuizQuestions((current: any[]) => {
                            const existing = new Set(current.map((item: any) => normalizeArabic(String(item.q || ''))));
                            const fresh = selectedQuestions.filter((q: any) => {
                              const key = normalizeArabic(q.q);
                              if (existing.has(key)) return false;
                              existing.add(key);
                              return true;
                            });
                            if (!fresh.length) return current;
                            window.setTimeout(() => setSuccessMessage(`تمت إضافة ${fresh.length} سؤال دفعة واحدة. اضغط حفظ التعديلات نهائياً لإتمام الحفظ.`), 0);
                            return [...current, ...fresh.map((q: any) => ({
                              type: q.type === 'mcq' ? 'mcq' : (q.type === 'true_false' ? 'true_false' : 'fill'),
                              q: q.q,
                              options: q.type === 'mcq' ? q.options : (q.type === 'true_false' ? ['صح', 'خطأ'] : []),
                              correct: q.correct,
                              isMinisterial: !!q.isMinisterial,
                              importedFrom: q.sourceLabel
                            }))];
                          });
                          setEditImportSelectedKeys([]);
                        }}
                        className="w-full px-3 py-2.5 bg-emerald-600 disabled:bg-slate-300 text-white rounded-lg text-xs font-black"
                      >
                        إضافة الأسئلة المحددة ({selectedCount}) إلى الامتحان
                      </button>
                      <p className="text-[10px] text-slate-500">الأسئلة المضافة مسبقاً تتعطل تلقائياً لمنع التكرار. الإضافة تبقى مؤقتة إلى أن تضغط «حفظ التعديلات نهائياً».</p>
                    </>
                  );
                })()}
              </div>

              {/* إضافة سؤال جديد مع تحديد نوعه */}
              <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-200 space-y-2">
                <h5 className="text-xs font-black text-indigo-900">إضافة سؤال جديد لهذا الامتحان:</h5>
                <select value={editNewQType} onChange={(e) => { const type = e.target.value as 'mcq' | 'fill' | 'true_false'; setEditNewQType(type); setEditNewQCorrect(type === 'true_false' ? 'صح' : ''); }} className="w-full px-3 py-2 bg-white border rounded-lg text-xs font-bold">
                  <option value="fill">أكمل الفراغ</option>
                  <option value="mcq">اختيار من متعدد</option>
                  <option value="true_false">صح أو خطأ</option>
                </select>
                <input type="text" value={editNewQText} onChange={(e) => setEditNewQText(e.target.value)} placeholder="نص السؤال الجديد..." className="w-full px-3 py-1.5 bg-white border rounded-lg text-xs font-bold" />
                {editNewQType === 'mcq' && (
                  <div className="grid grid-cols-2 gap-2">
                    {editNewQOptions.map((option, optionIndex) => <input key={optionIndex} value={option} onChange={(e) => setEditNewQOptions((current) => current.map((value, index) => index === optionIndex ? e.target.value : value))} placeholder={`الخيار ${optionIndex + 1}`} className="w-full px-2 py-2 bg-white border rounded-lg text-xs" />)}
                  </div>
                )}
                {editNewQType === 'true_false' ? (
                  <select value={editNewQCorrect} onChange={(e) => setEditNewQCorrect(e.target.value)} className="w-full px-3 py-2 bg-white border rounded-lg text-xs"><option value="صح">صح</option><option value="خطأ">خطأ</option></select>
                ) : (
                  <input type="text" value={editNewQCorrect} onChange={(e) => setEditNewQCorrect(e.target.value)} placeholder="الإجابة الصحيحة..." className="w-full px-3 py-1.5 bg-white border rounded-lg text-xs font-bold text-emerald-900" />
                )}
                <button type="button" onClick={() => {
                  if (!editNewQText.trim() || !editNewQCorrect.trim() || (editNewQType === 'mcq' && (editNewQOptions.filter(Boolean).length < 2 || !editNewQOptions.includes(editNewQCorrect)))) {
                    alert('أكمل نص السؤال والإجابة، وللاختيار من متعدد أدخل خيارين على الأقل واجعل الإجابة الصحيحة مطابقة لأحد الخيارات.');
                    return;
                  }
                  const newQuestion = { type: editNewQType, q: editNewQText.trim(), correct: editNewQCorrect.trim(), options: editNewQType === 'mcq' ? editNewQOptions.filter(Boolean) : (editNewQType === 'true_false' ? ['صح', 'خطأ'] : []), isMinisterial: false };
                  setEditQuizQuestions((current: any[]) => [...current, newQuestion]);
                  setEditNewQText(''); setEditNewQCorrect(''); setEditNewQOptions(['', '', '', '']);
                  alert('تمت إضافة السؤال مؤقتاً. اضغط حفظ التعديلات نهائياً لإتمام الحفظ.');
                }} className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold cursor-pointer">
                  + إرفاق هذا السؤال للامتحان
                </button>
              </div>

            </div>

            <div className="flex gap-2 pt-4 border-t">
              <button onClick={async () => {
                const targetSub = subjects.find(s => s.id === editingQuizItem.subjectId);
                if (!targetSub) return;
                const updatedQuizzes = targetSub.quizzes.map((qz: any) => qz.id === editingQuizItem.quiz.id ? { ...qz, title: editQuizTitle, durationMinutes: editQuizDuration, questions: editQuizQuestions } : qz);
                
                try {
                  await updateDoc(doc(db, 'subjects', editingQuizItem.subjectId), { quizzes: updatedQuizzes });
                  const updatedSubs = subjects.map(s => s.id === editingQuizItem.subjectId ? {...s, quizzes: updatedQuizzes} : s);
                  setSubjects(updatedSubs);
                  localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs);
                  setEditingQuizItem(null);
                  setSuccessMessage('تم تحديث الامتحان وتعديل الأسئلة بنجاح!');
                  setTimeout(() => setSuccessMessage(null), 3000);
                } catch(e) {}
              }} className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer">
                حفظ التعديلات نهائياً
              </button>
              <button onClick={() => setEditingQuizItem(null)} className="flex-1 py-2.5 bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {editingNoteId && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[94vh] overflow-y-auto overscroll-contain p-4 sm:p-5 shadow-2xl relative space-y-3 text-right">
            <button onClick={() => setEditingNoteId(null)} className="absolute top-3 left-3 w-8 h-8 bg-slate-100 rounded-full">✕</button>
            <h3 className="text-lg font-black border-b pb-2">تعديل الشرح أو التعليل</h3>
            <label className="block text-xs font-bold">عنوان الشرح</label><input value={editNoteTitle} onChange={e => setEditNoteTitle(e.target.value)} className="w-full border rounded-xl p-2 text-sm" />
            <label className="block text-xs font-bold">نص الشرح — ظلّل النص ثم اختر التنسيق</label>
            <div className="flex flex-wrap gap-1 rounded-xl border bg-slate-50 p-2">
              <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => applyEditorCommand('bold')} className="px-2 py-1 bg-white border rounded text-xs font-black">عريض</button>
              <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => applyEditorCommand('underline')} className="px-2 py-1 bg-white border rounded text-xs underline">تحته خط</button>
              <label className="px-2 py-1 bg-white border rounded text-xs">لون النص <input aria-label="لون النص المحدد" type="color" onChange={e => applyEditorCommand('foreColor',e.target.value)} /></label>
              <label className="px-2 py-1 bg-white border rounded text-xs">التظليل <input aria-label="تظليل النص المحدد" type="color" defaultValue="#fff2a8" onChange={e => applyEditorCommand('hiliteColor',e.target.value)} /></label>
              <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => applyEditorCommand('insertUnorderedList')} className="px-2 py-1 bg-white border rounded text-xs">تعداد</button>
              <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => applyEditorCommand('removeFormat')} className="px-2 py-1 bg-white border rounded text-xs">إزالة التنسيق</button>
            </div>
            <div ref={editNoteEditorRef} contentEditable suppressContentEditableWarning dir="rtl" onInput={e => setEditNoteContent(e.currentTarget.innerHTML)} className="w-full border rounded-xl p-3 text-sm min-h-36 max-h-80 overflow-y-auto leading-8 text-right focus:outline-none focus:ring-2 focus:ring-indigo-200" />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-xl bg-slate-50 border p-3">
              <label className="text-xs font-bold">حجم النص<select value={noteFontSize} onChange={e => setNoteFontSize(e.target.value)} className="mt-1 w-full border rounded-lg p-2"><option value="15">صغير</option><option value="17">متوسط</option><option value="19">كبير</option><option value="22">كبير جداً</option><option value="25">ضخم</option></select></label>
              <label className="text-xs font-bold">لون النص<input type="color" value={noteTextColor} onChange={e => setNoteTextColor(e.target.value)} className="mt-1 w-full h-9" /></label>
              <label className="text-xs font-bold">لون العنوان<input type="color" value={noteTitleColor} onChange={e => setNoteTitleColor(e.target.value)} className="mt-1 w-full h-9" /></label>
              <label className="col-span-2 sm:col-span-3 flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={contentBold} onChange={e => setContentBold(e.target.checked)} /> نص عريض</label>
            </div>
            <label className="block text-xs font-bold">رابط الصورة (اختياري)</label><input value={editNoteImage} onChange={e => setEditNoteImage(e.target.value)} className="w-full border rounded-xl p-2 text-sm" />
            <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={editNoteVip} onChange={e => setEditNoteVip(e.target.checked)} /> شرح خاص بـ VIP</label>
            <div className="sticky bottom-0 flex gap-2 pt-3 pb-1 bg-white border-t border-slate-200 z-20"><button onClick={async () => { const subjectId = selectedSubjectId; if (!subjectId) { alert('لم يتم تحديد المادة. أغلق النافذة وافتح التعديل من داخل المادة مرة أخرى.'); return; } try { const subjectRef = doc(db, 'subjects', subjectId); const freshSnap = await getDoc(subjectRef); if (!freshSnap.exists()) { alert('لم نعثر على المادة في قاعدة البيانات.'); return; } const freshSubject = freshSnap.data() as any; const freshNotes = Array.isArray(freshSubject.notes) ? freshSubject.notes : []; if (!freshNotes.some((n: any) => n.id === editingNoteId)) { alert('لم نعثر على الشرح المطلوب. حدّث الصفحة وافتح التعديل من جديد.'); return; } const updatedNotes = freshNotes.map((n: any) => n.id === editingNoteId ? { ...n, title: editNoteTitle, content: safeLessonHtml(editNoteEditorRef.current?.innerHTML || editNoteContent), image: editNoteImage, isVip: editNoteVip, fontSize: `${noteFontSize}px`, textColor: noteTextColor, titleColor: noteTitleColor, contentBold } : n); await updateDoc(subjectRef, { notes: updatedNotes }); const updatedSubs = subjects.map(s => s.id === subjectId ? { ...s, notes: updatedNotes } : s); setSubjects(updatedSubs); localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs); setEditingNoteId(null); setSuccessMessage('تم حفظ تعديل الشرح في قاعدة البيانات بنجاح'); setTimeout(() => setSuccessMessage(null), 3000); } catch (e: any) { console.error('Note update failed:', e); alert('فشل حفظ التعديل: ' + (e?.code || e?.message || 'خطأ غير معروف')); } }} className="flex-1 bg-emerald-600 text-white rounded-xl py-2 font-bold text-sm">حفظ التعديل</button><button onClick={() => setEditingNoteId(null)} className="flex-1 bg-slate-200 rounded-xl py-2 font-bold text-sm">إلغاء</button></div>
          </div>
        </div>
      )}

      {/* نافذة تعديل السؤال التفاعلي التابع للشرح */}
      {editingInteractiveItem && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-4 text-right">
            <button onClick={() => setEditingInteractiveItem(null)} className="absolute top-4 left-4 w-9 h-9 bg-slate-100 hover:bg-rose-50 text-slate-600 rounded-full flex items-center justify-center font-bold">
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-lg font-black text-slate-900 pb-2 border-b">تعديل السؤال التفاعلي السريع</h3>
            
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">نص السؤال</label>
                <input type="text" value={editInteractiveQText} onChange={(e) => setEditInteractiveQText(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs font-bold" />
              </div>
              {(editingInteractiveItem.questionObj?.type === 'mcq' || editingInteractiveItem.questionObj?.type === 'true_false') && <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">الاختيارات (تگدر تعدل كل اختيار)</label>
                {editInteractiveOptions.map((opt, idx) => <input key={idx} type="text" value={opt} onChange={(e) => setEditInteractiveOptions(prev => prev.map((v, i) => i === idx ? e.target.value : v))} placeholder={`الخيار ${idx + 1}`} className="w-full px-3 py-2 border rounded-xl text-xs font-bold" />)}
              </div>}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الإجابة الصحيحة</label>
                <input type="text" value={editInteractiveCorrect} onChange={(e) => setEditInteractiveCorrect(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs font-bold text-emerald-900 bg-emerald-50" />
              </div>
            </div>

            <div className="flex gap-2 pt-3 border-t">
              <button onClick={async () => {
                const targetSub = subjects.find(s => s.id === editingInteractiveItem.subjectId);
                if (!targetSub) return;
                const updatedNotes = targetSub.notes.map((n: any) => {
                  if (n.id === editingInteractiveItem.noteId) {
                    const newIqList = [...n.interactiveQuestions];
                    newIqList[editingInteractiveItem.questionIndex] = {
                      ...newIqList[editingInteractiveItem.questionIndex],
                      q: editInteractiveQText,
                      correct: editInteractiveCorrect,
                      ...((editingInteractiveItem.questionObj?.type === 'mcq' || editingInteractiveItem.questionObj?.type === 'true_false') ? { options: editInteractiveOptions } : {})
                    };
                    return { ...n, interactiveQuestions: newIqList };
                  }
                  return n;
                });

                try {
                  await updateDoc(doc(db, 'subjects', editingInteractiveItem.subjectId), { notes: updatedNotes });
                  const updatedSubs = subjects.map(s => s.id === editingInteractiveItem.subjectId ? {...s, notes: updatedNotes} : s);
                  setSubjects(updatedSubs);
                  localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs);
                  setEditingInteractiveItem(null);
                  setSuccessMessage('تم تعديل السؤال التفاعلي بنجاح!');
                  setTimeout(() => setSuccessMessage(null), 3000);
                } catch(e) {}
              }} className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold">
                حفظ التعديل
              </button>
              <button onClick={() => setEditingInteractiveItem(null)} className="flex-1 py-2.5 bg-slate-200 text-slate-700 rounded-xl text-xs font-bold">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة تعديل الفيديو للأدمن */}
      {editingVideoItem && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-4 text-right">
            <button onClick={() => setEditingVideoItem(null)} className="absolute top-4 left-4 w-9 h-9 bg-slate-100 hover:bg-rose-50 text-slate-600 rounded-full flex items-center justify-center font-bold">
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-lg font-black text-slate-900 pb-2 border-b">تعديل الدرس المرئي (الفيديو)</h3>
            
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">عنوان الفيديو</label>
                <input type="text" value={editVideoTitle} onChange={(e) => setEditVideoTitle(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs font-bold" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">رابط يوتيوب</label>
                <input type="text" value={editVideoUrl} onChange={(e) => setEditVideoUrl(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs font-mono font-bold" />
              </div>
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input type="checkbox" checked={editVideoVip} onChange={(e) => setEditVideoVip(e.target.checked)} className="w-4 h-4 text-amber-600" />
                <span>فيديو خاص بـ VIP؟</span>
              </label>
            </div>

            <div className="flex gap-2 pt-3 border-t">
              <button onClick={async () => {
                const targetSub = subjects.find(s => s.id === editingVideoItem.subjectId);
                if (!targetSub) return;
                const formattedUrl = formatYouTubeUrl(editVideoUrl);
                const updatedVideos = targetSub.videos.map((v: any) => v.id === editingVideoItem.video.id ? { ...v, title: editVideoTitle, url: formattedUrl, isVip: editVideoVip } : v);
                
                try {
                  await updateDoc(doc(db, 'subjects', editingVideoItem.subjectId), { videos: updatedVideos });
                  const updatedSubs = subjects.map(s => s.id === editingVideoItem.subjectId ? {...s, videos: updatedVideos} : s);
                  setSubjects(updatedSubs);
                  localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs);
                  setEditingVideoItem(null);
                  setSuccessMessage('تم تعديل الفيديو بنجاح!');
                  setTimeout(() => setSuccessMessage(null), 3000);
                } catch(e) {}
              }} className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold">
                حفظ التعديل
              </button>
              <button onClick={() => setEditingVideoItem(null)} className="flex-1 py-2.5 bg-slate-200 text-slate-700 rounded-xl text-xs font-bold">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة تعديل الملزمة PDF للأدمن */}
      {editingBookletItem && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-4 text-right">
            <button onClick={() => setEditingBookletItem(null)} className="absolute top-4 left-4 w-9 h-9 bg-slate-100 hover:bg-rose-50 text-slate-600 rounded-full flex items-center justify-center font-bold">
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-lg font-black text-slate-900 pb-2 border-b">تعديل الملزمة (PDF)</h3>
            
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">عنوان الملزمة</label>
                <input type="text" value={editBookletTitle} onChange={(e) => setEditBookletTitle(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs font-bold" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">رابط ملف PDF</label>
                <input type="text" value={editBookletUrl} onChange={(e) => setEditBookletUrl(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs font-mono font-bold" />
              </div>
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input type="checkbox" checked={editBookletVip} onChange={(e) => setEditBookletVip(e.target.checked)} className="w-4 h-4 text-amber-600" />
                <span>ملزمة خاصة بـ VIP؟</span>
              </label>
            </div>

            <div className="flex gap-2 pt-3 border-t">
              <button onClick={async () => {
                const targetSub = subjects.find(s => s.id === editingBookletItem.subjectId);
                if (!targetSub) return;
                const updatedBooklets = targetSub.booklets.map((b: any) => b.id === editingBookletItem.booklet.id ? { ...b, title: editBookletTitle, url: editBookletUrl, isVip: editBookletVip } : b);
                
                try {
                  await updateDoc(doc(db, 'subjects', editingBookletItem.subjectId), { booklets: updatedBooklets });
                  const updatedSubs = subjects.map(s => s.id === editingBookletItem.subjectId ? {...s, booklets: updatedBooklets} : s);
                  setSubjects(updatedSubs);
                  localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs);
                  setEditingBookletItem(null);
                  setSuccessMessage('تم تعديل الملزمة بنجاح!');
                  setTimeout(() => setSuccessMessage(null), 3000);
                } catch(e) {}
              }} className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold">
                حفظ التعديل
              </button>
              <button onClick={() => setEditingBookletItem(null)} className="flex-1 py-2.5 bg-slate-200 text-slate-700 rounded-xl text-xs font-bold">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة الدردشة العامة */}
      {showPublicChatModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full h-[85vh] p-4 sm:p-6 shadow-2xl relative flex flex-col text-right">
            <button onClick={() => setShowPublicChatModal(false)} className="absolute top-4 left-4 w-9 h-9 bg-slate-100 hover:bg-rose-50 text-slate-600 rounded-full flex items-center justify-center font-bold">
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-3 pb-4 border-b">
              <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-lg">🌐</div>
              <div>
                <h3 className="font-black text-slate-900 text-base">الدردشة العامة للطلبة (سؤال وجواب ونقاشات)</h3>
                <p className="text-xs text-slate-500">الرسائل تظهر فوراً لجميع الطلبة على الموبايل والحاسبة</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 my-3 bg-slate-50 rounded-2xl border">
              {publicChatMessages.map((msg) => (
                <div key={msg.id} className="p-3.5 bg-white rounded-2xl border border-slate-200/80 shadow-sm relative group space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-indigo-700 border-b pb-1">
                    <span>👤 {msg.sender}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400 font-mono text-[10px]">{msg.time}</span>
                      {isAdmin && (
                        <button 
                          onClick={async () => {
                            if (window.confirm('هل تريد حذف هذه الرسالة؟')) {
                              try {
                                await deleteDoc(doc(db, 'public_chat', msg.id));
                              } catch(e) {}
                            }
                          }}
                          className="text-rose-500 hover:bg-rose-50 p-1 rounded font-bold"
                          title="حذف رسالة مخالفة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs font-bold text-slate-800 leading-relaxed pt-1">{msg.text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendPublicMessage} className="flex gap-2 pt-2 border-t">
              <input 
                type="text" 
                value={publicChatInput} 
                onChange={(e) => setPublicChatInput(e.target.value)} 
                placeholder="اكتب سؤالك أو استفسارك لزملائك هنا..." 
                className="flex-1 px-4 py-3 rounded-xl border text-xs font-bold bg-white" 
                autoFocus
              />
              <button type="submit" className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black shadow flex items-center gap-1">
                <Send className="w-3.5 h-3.5" /> إرسال
              </button>
            </form>
          </div>
        </div>
      )}

      {/* نافذة إرشادات التثبيت الداخلية الأنيقة */}
      {showInstallGuideModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-4 text-right">
            <button onClick={() => setShowInstallGuideModal(false)} className="absolute top-4 left-4 w-8 h-8 bg-slate-100 hover:bg-rose-50 text-slate-600 rounded-full flex items-center justify-center font-bold">
              <X className="w-4 h-4" />
            </button>
            <div className="text-center space-y-1">
              <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto text-xl font-black">📱</div>
              <h3 className="text-lg font-black text-slate-900">تثبيت منصة النابغة على هاتفك</h3>
              <p className="text-xs text-slate-500">اختر متصفحك لتثبيت التطبيق بسهولة:</p>
            </div>
            
            <div className="space-y-3 text-xs font-bold text-slate-700 bg-slate-50 p-4 rounded-2xl border">
              <div>🤖 <b>أندرويد (متصفح كروم):</b> افتح قائمة المتصفح (⋮) بالأعلى، ثم اختر <b>"تثبيت التطبيق"</b> أو <b>"إضافة إلى الشاشة الرئيسية"</b>.</div>
              <div className="border-t pt-2">🍏 <b>آيفون (متصفح سفاري):</b> اضغط على زر المشاركة (📤) بالأسفل، ثم اختر <b>"إضافة إلى الشاشة الرئيسية"</b>.</div>
            </div>

            <button onClick={() => setShowInstallGuideModal(false)} className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs shadow-md">
              حسناً، فهمت 🌟
            </button>
          </div>
        </div>
      )}

      {/* نافذة تسجيل دخول الأدمن عبر القفل السري */}
      {showAdminLoginModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl relative space-y-4 text-right">
            <button onClick={() => setShowAdminLoginModal(false)} className="absolute top-4 left-4 w-8 h-8 bg-slate-100 hover:bg-rose-50 text-slate-600 rounded-full flex items-center justify-center font-bold">
              <X className="w-4 h-4" />
            </button>
            <div className="text-center space-y-1">
              <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto text-xl font-black">🔐</div>
              <h3 className="text-lg font-black text-slate-900">تسجيل دخول المدير العام</h3>
              <p className="text-xs text-slate-500">أدخل كلمة المرور الخاصة بلوحة الإدارة</p>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (adminPinInput === adminPassword) {
                setIsAdmin(true);
                setLoggedStudent(null);
                setShowAdminLoginModal(false);
                setAdminPinInput('');
                setSuccessMessage('تم تفعيل وضع الإدارة بنجاح!');
                setTimeout(() => setSuccessMessage(null), 3000);
              } else {
                alert('كلمة مرور الأدمن غير صحيحة!');
              }
            }} className="space-y-3">
              <input 
                type="password" 
                placeholder="كلمة المرور..." 
                value={adminPinInput} 
                onChange={(e) => setAdminPinInput(e.target.value)} 
                className="w-full px-4 py-2.5 rounded-xl border text-sm font-bold font-mono" 
                autoFocus
              />
              <button type="submit" className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs shadow-md">
                دخول لوحة التحكم
              </button>
            </form>
          </div>
        </div>
      )}

      {/* نافذة عرض إجابات الطالب ونقاط الضعف */}
      {viewingStudentAnswers && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative space-y-6 text-right">
            <button onClick={() => setViewingStudentAnswers(null)} className="absolute top-4 left-4 w-10 h-10 bg-slate-100 hover:bg-rose-50 text-slate-600 rounded-full flex items-center justify-center font-bold">
              <X className="w-5 h-5" />
            </button>
            <div className="text-center space-y-1 pb-3 border-b">
              <h3 className="text-xl font-black text-slate-900">إجابات الطالب ونقاط الضعف: {viewingStudentAnswers.name}</h3>
              <p className="text-xs text-indigo-600 font-bold">المرحلة: {viewingStudentAnswers.stage} | الدرجة الكلية: {viewingStudentAnswers.examScore}</p>
            </div>

            <div className="space-y-4">
              {viewingStudentAnswers.examDetails && viewingStudentAnswers.examDetails.length > 0 ? (
                viewingStudentAnswers.examDetails.map((det: any, dIdx: number) => (
                  <div key={dIdx} className={`p-4 rounded-2xl border ${det.isCorrect ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                    <div className="font-bold text-sm flex items-center gap-2">
                      <span>س{dIdx+1}: {det.q}</span>
                      {det.isMinisterial && <span className="bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded font-black">🔥 وزاري مهم</span>}
                    </div>
                    <div className="text-xs mt-1.5 flex flex-col gap-1">
                      <span>إجابة الطالب: <b>{det.userAns || 'بدون إجابة'}</b></span>
                      <span>الإجابة النموذجية: <b>{det.correct}</b></span>
                      <span className="font-black">درجة السؤال: {det.partialScore}/100 {det.isCorrect ? '✅ صحيحة' : '❌ نقطة ضعف محتملة للتركيز عليها'}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-slate-500 py-6 text-sm font-bold">لم يتقدم هذا الطالب لأي امتحان تفاعلي بعد.</p>
              )}
            </div>

            <button onClick={() => setViewingStudentAnswers(null)} className="w-full py-3 bg-slate-900 text-white font-bold rounded-xl text-xs">
              إغلاق النافذة
            </button>
          </div>
        </div>
      )}

      {/* سجل جميع امتحانات الطالب للأدمن */}
      {adminExamStudent && isAdmin && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[90] flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-6 shadow-2xl relative space-y-4 text-right">
            <button onClick={() => { setAdminExamStudent(null); setAdminExamAttempts([]); }} className="absolute top-3 left-3 w-10 h-10 bg-slate-100 hover:bg-rose-50 text-slate-600 rounded-full flex items-center justify-center"><X className="w-5 h-5" /></button>
            <div className="border-b pb-3 pl-12">
              <h3 className="text-lg font-black text-slate-900">الملف الامتحاني الكامل للطالب</h3>
              <p className="text-xs text-indigo-700 font-bold mt-1">{adminExamStudent.name} · {adminExamStudent.stage}</p>
              <p className="text-xs text-slate-500 mt-1">آخر درجة محفوظة بالنظام القديم: {adminExamStudent.examScore || 'لا توجد درجة'}</p>
            </div>
            {adminExamLoading ? <p className="py-8 text-center text-indigo-700 font-bold">جارٍ تحميل جميع المحاولات...</p> : adminExamError ? <p className="py-6 text-center text-rose-600 text-sm font-bold">{adminExamError}</p> : adminExamAttempts.length === 0 ? <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">لا توجد محاولات في السجل الجديد لهذا الطالب حتى الآن. إذا كان قد امتحن قبل إضافة سجل المحاولات، فستبقى آخر نتيجة قديمة ظاهرة أعلاه ويمكن مراجعة تفاصيلها من زر «عرض آخر إجابات» في قائمة الطلبة.</div> : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-indigo-50 p-3"><p className="text-xs text-indigo-700">عدد المحاولات</p><p className="text-2xl font-black text-indigo-900">{adminExamAttempts.length}</p></div>
                  <div className="rounded-xl bg-emerald-50 p-3"><p className="text-xs text-emerald-700">معدل الدرجات</p><p className="text-2xl font-black text-emerald-900">{Math.round(adminExamAttempts.reduce((sum: number, a: any) => sum + Number(a.score || 0), 0) / adminExamAttempts.length)}%</p></div>
                </div>
                {adminExamAttempts.map((attempt: any) => (
                  <article key={attempt.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2"><div><h4 className="font-black text-sm text-slate-900">{attempt.subjectName || 'مادة غير محددة'} · {attempt.quizTitle || 'امتحان'}</h4><p className="text-[11px] text-slate-500 mt-1">{attempt.attemptedAt ? new Date(attempt.attemptedAt).toLocaleString('ar-IQ') : 'التاريخ غير متوفر'}</p></div><strong className="text-lg text-indigo-700 whitespace-nowrap">{attempt.score ?? 0}/{attempt.total ?? 100}</strong></div>
                    {Array.isArray(attempt.details) && <details className="border-t pt-2"><summary className="cursor-pointer text-xs font-black text-indigo-700">تفاصيل الإجابات ونقاط القوة والضعف ({attempt.details.length} سؤال)</summary><div className="space-y-2 mt-3">{attempt.details.map((det: any, index: number) => <div key={index} className={`rounded-lg p-2 text-xs border ${det.isCorrect ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}><p className="font-bold">س{index+1}: {det.q}</p><p className="mt-1">إجابة الطالب: {det.userAns || 'بدون إجابة'}</p><p>الإجابة النموذجية: {det.correct}</p><p className="font-black mt-1">{det.partialScore ?? 0}/100 · {det.isCorrect ? 'نقطة قوة / إجابة صحيحة' : 'نقطة تحتاج إلى مراجعة'}</p></div>)}</div></details>}
                  </article>
                ))}
              </div>
            )}
            <button onClick={() => { setAdminExamStudent(null); setAdminExamAttempts([]); }} className="w-full py-3 rounded-xl bg-slate-900 text-white text-sm font-bold">إغلاق الملف</button>
          </div>
        </div>
      )}

      {/* نافذة تسجيل دخول أو إنشاء حساب طالب */}
      {showStudentAuthModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl relative space-y-6 text-right">
            <button onClick={() => setShowStudentAuthModal(false)} className="absolute top-4 left-4 w-10 h-10 bg-slate-100 hover:bg-rose-50 text-slate-600 rounded-full flex items-center justify-center font-bold">
              <X className="w-5 h-5" />
            </button>
            <div className="text-center">
              <GraduationCap className="w-14 h-14 text-indigo-600 mx-auto mb-2 animate-bounce" />
              <h2 className="text-2xl font-black text-slate-900">بوابة دخول الطلاب</h2>
              <p className="text-xs text-slate-500 mt-1">سجل دخولك أو أنشئ حساباً جديداً للوصول إلى تفاصيل المواد والامتحانات</p>
            </div>

            {isStudentSignup ? (
              <form onSubmit={async (e) => {
                e.preventDefault();
                if (!newStudentName || !studentLoginUser || !studentLoginPass) return;

                const nameParts = newStudentName.trim().split(/\s+/);
                if (nameParts.length < 3) {
                  alert('⚠️ يرجى إدخال الاسم الثلاثي الصريح صحيحاً.');
                  return;
                }

                const userRegex = /^[a-zA-Z0-9_]{4,}$/;
                if (!userRegex.test(studentLoginUser)) {
                  alert('⚠️ اسم المستخدم يجب أن يكون 4 أحرف إنجليزية أو أرقام على الأقل.');
                  return;
                }

                const passRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*?&]{8,}$/;
                if (!passRegex.test(studentLoginPass)) {
                  alert('⚠️ كلمة المرور يجب أن تكون 8 أحرف على الأقل وتتضمن أحرفاً إنجليزية وأرقاماً.');
                  return;
                }

                if (studentsList.some(st => st.username === studentLoginUser)) {
                  alert('⚠️ اسم المستخدم هذا مستخدم مسبقاً، يرجى اختيار يوزر آخر.');
                  return;
                }

                const nowFormatted = new Date().toLocaleDateString('ar-IQ', {month: 'numeric', day: 'numeric'}) + ' | ' + new Date().toLocaleTimeString('ar-IQ', {hour: '2-digit', minute:'2-digit'});
                const regDateFormatted = new Date().toLocaleDateString('ar-IQ', {year: 'numeric', month: '2-digit', day: '2-digit'});
                const device = getDeviceType();
                const newSt = {
                  name: newStudentName,
                  username: studentLoginUser,
                  pass: studentLoginPass,
                  stage: newStudentStage,
                  gender: newStudentGender,
                  isVip: false,
                  status: 'متصل الآن',
                  lastSeen: nowFormatted,
                  lastSeenAt: serverTimestamp(),
                  regDate: regDateFormatted,
                  deviceType: device,
                  examScore: 'لم يتقدم'
                };

                try {
                  const docRef = await addDoc(collection(db, 'students'), newSt);
                  const savedSt = { id: docRef.id, ...newSt };
                  const updatedStuds = [savedSt, ...studentsList];
                  setStudentsList(updatedStuds);
                  localStorage.setItem('nabough_cached_students', JSON.stringify(updatedStuds));
                  setLoggedStudent(savedSt);
                  setShowStudentAuthModal(false);
                  setSuccessMessage('تم إنشاء الحساب وتسجيل الدخول بنجاح!');
                } catch (err) {
                  console.error(err);
                }
              }} className="space-y-4">
                
                <div className="bg-amber-50 border-2 border-amber-300 p-4 rounded-2xl space-y-2">
                  <label className="block text-xs font-black text-amber-900">⚠️ تنبيه هام: اختر مرحلتك الدراسية بدقة أولاً</label>
                  <select value={newStudentStage} onChange={(e) => setNewStudentStage(e.target.value)} className="w-full px-4 py-3 rounded-xl border-2 border-amber-400 bg-white text-sm font-black text-slate-900 shadow-sm cursor-pointer">
                    {allStagesList.map(st => (
                      <option key={st.id} value={st.name}>{st.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الاسم الثلاثي الصريح</label>
                  <input type="text" required value={newStudentName} onChange={(e) => setNewStudentName(e.target.value)} placeholder="مثال: محمد قاسم كريم" className="w-full px-4 py-2.5 rounded-xl border text-sm font-bold" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الجنس</label>
                  <select value={newStudentGender} onChange={e => setNewStudentGender(e.target.value as 'ذكر' | 'أنثى')} className="w-full px-4 py-2.5 rounded-xl border text-sm font-bold bg-white"><option value="ذكر">ذكر</option><option value="أنثى">أنثى</option></select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">اسم المستخدم (4 أحرف إنجليزية على الأقل)</label>
                  <input type="text" required value={studentLoginUser} onChange={(e) => setStudentLoginUser(e.target.value)} placeholder="مثال: mohamed123" className="w-full px-4 py-2.5 rounded-xl border text-sm font-bold font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">كلمة المرور (8 أحرف تحوي أحرف وأرقام)</label>
                  <input type="password" required value={studentLoginPass} onChange={(e) => setStudentLoginPass(e.target.value)} placeholder="كلمة المرور القوية..." className="w-full px-4 py-2.5 rounded-xl border text-sm font-bold font-mono" />
                </div>

                <button type="submit" className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md">
                  تسجيل حساب جديد ودخول المنصة
                </button>
                <div className="text-center pt-2">
                  <button type="button" onClick={() => setIsStudentSignup(false)} className="text-xs text-indigo-600 font-bold hover:underline">
                    لديك حساب بالفعل؟ تسجيل الدخول
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={async (e) => {
                e.preventDefault();
                const found = studentsList.find(st => st.username === studentLoginUser && st.pass === studentLoginPass);
                if (found) {
                  const nowFormatted = new Date().toLocaleDateString('ar-IQ', {month: 'numeric', day: 'numeric'}) + ' | ' + new Date().toLocaleTimeString('ar-IQ', {hour: '2-digit', minute:'2-digit'});
                  const device = getDeviceType();

                  try {
                    await updateDoc(doc(db, 'students', found.id), { 
                      status: 'متصل الآن', 
                      lastSeen: nowFormatted,
                      lastSeenAt: serverTimestamp(),
                      deviceType: device
                    });
                  } catch(err) {}

                  found.status = 'متصل الآن';
                  found.lastSeen = nowFormatted;
                  found.deviceType = device;
                  setLoggedStudent(found);
                  setShowStudentAuthModal(false);
                  setSuccessMessage(`أهلاً بك يا ${found.name}!`);
                } else {
                  alert('اسم المستخدم أو كلمة المرور غير صحيحة.');
                }
              }} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">اسم المستخدم</label>
                  <input type="text" required value={studentLoginUser} onChange={(e) => setStudentLoginUser(e.target.value)} placeholder="اليوزر الخاص بك..." className="w-full px-4 py-2.5 rounded-xl border text-sm font-bold font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">كلمة المرور</label>
                  <input type="password" required value={studentLoginPass} onChange={(e) => setStudentLoginPass(e.target.value)} placeholder="كلمة المرور..." className="w-full px-4 py-2.5 rounded-xl border text-sm font-bold font-mono" />
                </div>
                <button type="submit" className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md">
                  تسجيل الدخول للمنصة
                </button>
                <div className="text-center pt-2">
                  <button type="button" onClick={() => setIsStudentSignup(true)} className="text-xs text-indigo-600 font-bold hover:underline">
                    ليس لديك حساب؟ إنشاء حساب جديد
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* نافذة تفاصيل الدفع VIP */}
      {vipModalItem && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl relative space-y-6 text-right">
            <button onClick={() => setVipModalItem(null)} className="absolute top-4 left-4 w-10 h-10 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 rounded-full flex items-center justify-center font-bold">
              <X className="w-5 h-5" />
            </button>
            <div className="text-center space-y-2">
              <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto text-3xl shadow-inner">⭐</div>
              <h3 className="text-2xl font-black text-slate-900">محتوى حصري (VIP)</h3>
              <p className="text-xs text-slate-500">هذا المحتوى يتطلب تفعيل اشتراك VIP للوصول إليه.</p>
            </div>

            <div className="bg-slate-50 p-5 rounded-2xl border space-y-3 text-xs font-bold text-slate-800">
              <div className="flex justify-between items-center pb-2 border-b">
                <span>سعر الاشتراك:</span>
                <span className="text-indigo-600 font-black text-sm">{vipSettings.price}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b">
                <span>رقم الماستر كارد / المصرف:</span>
                <span className="font-mono text-slate-900">{vipSettings.mastercard}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b">
                <span>تحويل رصيد:</span>
                <span className="font-mono text-indigo-700">{vipSettings.transferPhone}</span>
              </div>
              {loggedStudent && (
                <div className="bg-indigo-50 p-3 rounded-xl border border-indigo-200 text-indigo-950 space-y-1">
                  <div className="flex items-center gap-1">👤 اسم الطالب: <b>{loggedStudent.name}</b>{currentLoggedStudentData?.isVerified && <VerifiedBadge size={17} />}</div>
                  <div>🔑 اليوزر: <span className="font-mono">{loggedStudent.username}</span></div>
                </div>
              )}
            </div>

            {(() => {
              const studentMessage = `السلام عليكم، أريد تفعيل اشتراك VIP في منصة النابغة التعليمية.%0Aاسم الطالب: ${loggedStudent?.name || 'غير محدد'}%0Aاسم المستخدم: ${loggedStudent?.username || 'غير محدد'}%0Aالمرحلة: ${loggedStudent?.stage || 'غير محددة'}%0Aالمحتوى المطلوب: ${vipModalItem?.title || 'اشتراك VIP'}%0Aالسعر: ${vipSettings.price}%0Aسأرسل صورة إيصال الدفع هنا، يرجى تفعيل الاشتراك بعد التحقق.`;
              const whatsappUrl = getWhatsAppUrl(vipSettings.whatsappPhone, decodeURIComponent(studentMessage));
              return whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setVipModalItem(null)}
                  className="w-full py-3.5 bg-green-600 hover:bg-green-700 text-white font-black rounded-2xl shadow-lg flex items-center justify-center gap-2 text-sm text-center"
                >
                  <MessageCircle className="w-5 h-5" /> مراسلة الإدارة عبر واتساب وإرسال الإيصال
                </a>
              ) : (
                <div className="w-full p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs font-bold text-center">
                  لم يُضف رقم واتساب الإدارة بعد. يرجى التواصل مع إدارة المنصة.
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* مشغل الفيديو */}
      {activeVideoUrl && (
        <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-md z-[100] flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-6xl relative">
            <div className="absolute -top-12 left-0 right-0 flex items-center justify-between gap-3 px-1">
              <button type="button" onClick={() => setActiveVideoUrl(null)} className="w-10 h-10 bg-rose-600 text-white rounded-full flex items-center justify-center font-bold text-lg shadow-lg" aria-label="إغلاق الفيديو">
                <X className="w-5 h-5" />
              </button>
              <button type="button" onClick={() => void toggleVideoFullscreen()} className="inline-flex items-center gap-2 px-4 py-2 bg-white/15 border border-white/30 text-white rounded-xl text-sm font-black" aria-label="ملء الشاشة">
                <span>⛶</span> ملء الشاشة
              </button>
            </div>
            <div
              id="nabigha-video-player"
              ref={videoPlayerRef}
              className="w-full aspect-video overflow-hidden bg-black rounded-2xl sm:rounded-3xl shadow-2xl"
              style={{ background: '#000' }}
            >
              <iframe
                key={activeVideoUrl}
                src={activeVideoUrl}
                title="مشغل فيديو النابغة"
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
            <style>{`
              #nabigha-video-player:fullscreen {
                width: 100vw !important;
                height: 100vh !important;
                max-width: none !important;
                aspect-ratio: auto !important;
                border-radius: 0 !important;
                background: #000 !important;
              }
              #nabigha-video-player:fullscreen iframe {
                width: 100% !important;
                height: 100% !important;
              }
            `}</style>
          </div>
        </div>
      )}

      {/* قارئ PDF */}
      {activePdfUrl && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full h-[85vh] p-4 shadow-2xl relative flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b gap-3 flex-wrap">
              <h3 className="font-black text-base text-slate-900">قارئ الملزمة والملخصات (PDF)</h3>
              <div className="flex items-center gap-2">
                <a 
                  href={activePdfUrl} 
                  target="_blank" 
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> فتح / تحميل خارجي 📥
                </a>
                <button onClick={() => { setActivePdfUrl(null); setPdfLoading(false); setPdfLoadFailed(false); }} className="w-9 h-9 bg-rose-600 text-white rounded-full flex items-center justify-center font-bold">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 w-full rounded-2xl overflow-hidden bg-slate-100 mt-3 relative">
              {pdfLoading && !pdfLoadFailed && <div className="absolute inset-0 z-10 bg-white/95 flex flex-col items-center justify-center gap-3 text-center p-5"><div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-700 to-violet-500 text-white flex items-center justify-center text-3xl font-black shadow-lg animate-pulse">ن</div><p className="font-black text-slate-800">يرجى الانتظار، جارٍ تحميل الكتاب</p><p className="text-xs text-slate-500">قد يستغرق فتح الملف بعض الوقت حسب حجمه وسرعة الإنترنت.</p><div className="w-40 h-1.5 rounded-full bg-slate-200 overflow-hidden"><div className="h-full w-1/2 bg-indigo-600 animate-pulse rounded-full" /></div></div>}
              {pdfLoadFailed && <div className="absolute inset-0 z-10 bg-white flex flex-col items-center justify-center gap-3 text-center p-5"><p className="font-bold text-rose-700">تعذر عرض الكتاب داخل المنصة.</p><p className="text-sm text-slate-600 max-w-md">مصدر هذا الكتاب قد يمنع عرضه داخل المنصة. تگدر تفتحه من الرابط الخارجي أو تحاول مرة ثانية. المشكلة من استضافة الملف وليست من حسابك.</p><div className="flex flex-wrap justify-center gap-2"><a href={activePdfUrl} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">فتح الكتاب خارج المنصة</a><button onClick={() => { setPdfLoadFailed(false); setPdfLoading(true); }} className="px-4 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs font-bold">إعادة المحاولة</button></div></div>}
              {!pdfLoadFailed && <iframe key={activePdfUrl} src={getEmbedPdfUrl(activePdfUrl)} onLoad={() => { setPdfLoading(false); setPdfLoadFailed(false); }} onError={() => { setPdfLoading(false); setPdfLoadFailed(true); }} className="w-full h-full border-0" title="عارض ملف PDF"></iframe>}
            </div>
          </div>
        </div>
      )}

      {/* نافذة الامتحان */}
      {activeQuiz && !activeQuiz.htmlContent && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 shadow-2xl relative space-y-6">
            <div className="flex items-center justify-between pb-4 border-b">
              <div>
                <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-xl">امتحان تفاعلي ذكي</span>
                <h3 className="text-xl font-black text-slate-900 mt-1">{activeQuiz.title}</h3>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 px-3 py-1.5 rounded-xl text-xs font-bold">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')} دقيقة</span>
                </div>
                <button onClick={() => { setActiveQuiz(null); setQuizResult(null); setQuizAnswers({}); setTimerActive(false); }} className="w-10 h-10 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 rounded-full flex items-center justify-center font-bold">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {quizResult ? (
              <div className="space-y-6 text-center py-6">
                <div className="w-24 h-24 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center text-4xl font-black mx-auto shadow-inner">
                  {quizResult.score}%
                </div>
                <h4 className="text-2xl font-black text-slate-900">نتيجة الامتحان النهائي</h4>
                <div className="space-y-3 text-right">
                  {quizResult.details.map((det: any, dIdx: number) => (
                    <div key={dIdx} className={`p-4 rounded-2xl border ${det.isCorrect ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                      <div className="font-bold text-sm flex items-center gap-2">
                        <span>س{dIdx+1}: {det.q}</span>
                        {det.isMinisterial && <span className="bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded font-black">🔥 وزاري مهم</span>}
                      </div>
                      <div className="text-xs mt-1">إجابتك: <b>{det.userAns || 'بدون إجابة'}</b> (درجة السؤال: {det.partialScore}/100) {det.isCorrect ? '✅ صحيحة' : '❌ نقطة ضعف'}</div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  {quizResult.details.some(d => !d.isCorrect) && (
                    <button onClick={handleRetryIncorrectQuestions} className="flex-1 py-3.5 bg-amber-500 hover:bg-amber-600 text-white font-black rounded-xl shadow-md flex items-center justify-center gap-2 text-xs cursor-pointer">
                      <RotateCcw className="w-4 h-4" /> إعادة امتحان الأخطاء فقط (امتحان ذكي 🔄)
                    </button>
                  )}
                  <button onClick={() => { setActiveQuiz(null); setQuizResult(null); setQuizAnswers({}); setTimerActive(false); }} className="flex-1 py-3.5 bg-slate-900 text-white font-bold rounded-xl text-xs">
                    إغلاق ورقة الامتحان
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {activeQuiz.questions?.map((q: any, qIdx: number) => (
                  <div key={qIdx} className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="font-black text-slate-900 text-sm flex items-center gap-2 flex-wrap">
                      <span>السؤال {qIdx+1}: {q.q}</span>
                      {q.isMinisterial && <span className="bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded font-black">🔥 وزاري مهم</span>}
                    </div>
                    {q.type === 'mcq' || q.type === 'true_false' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt: string, oIdx: number) => (
                          <label key={oIdx} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer font-bold text-xs transition-all ${quizAnswers[qIdx] === opt ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-white border-slate-200 hover:bg-slate-100'}`}>
                            <input type="radio" name={`q_${qIdx}`} checked={quizAnswers[qIdx] === opt} onChange={() => setQuizAnswers({...quizAnswers, [qIdx]: opt})} className="hidden" />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <input 
                        type="text" 
                        placeholder="اكتب إجابتك هنا..." 
                        value={quizAnswers[qIdx] || ''} 
                        onChange={(e) => setQuizAnswers({...quizAnswers, [qIdx]: e.target.value})} 
                        className="w-full px-4 py-3 bg-white rounded-xl border text-sm font-bold" 
                      />
                    )}
                  </div>
                ))}
                <button onClick={handleGradeQuiz} className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow-lg text-sm">
                  تسليم ورقة الامتحان وعرض النتيجة الفورية
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* عارض ملفات HTML داخل المنصة */}
      {activeQuiz?.htmlContent && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-[60] flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl w-full max-w-6xl h-[94vh] p-2 sm:p-3 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between gap-2 px-2 pb-2 border-b">
              <h3 className="font-black text-sm sm:text-base text-slate-900">{activeQuiz.title}</h3>
              <button onClick={() => setActiveQuiz(null)} className="px-3 py-2 bg-rose-600 text-white rounded-lg text-xs font-bold">إغلاق الاختبار ✕</button>
            </div>
            <iframe title={activeQuiz.title} srcDoc={activeQuiz.htmlContent} sandbox="allow-scripts allow-forms allow-modals" className="w-full flex-1 border-0 rounded-xl mt-2 bg-white" />
          </div>
        </div>
      )}

      {/* رأس الصفحة */}
      <div className="w-full bg-slate-900 py-2.5 px-3 sm:px-6 shadow-md flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-sm shadow">ن</div>
          <div>
            <h2 className="text-white font-black text-xs sm:text-sm tracking-wide">منصة النابغة التعليمية</h2>
            <p className="text-[9px] text-slate-400">المنهج العراقي الرسمي</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button onClick={() => setShowPublicChatModal(true)} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[11px] font-bold shadow flex items-center gap-1.5 cursor-pointer">
            <Globe className="w-3.5 h-3.5" /> الدردشة العامة 🌐
          </button>

          {showInstallBtn && (
            <button onClick={handleInstallApp} className="px-2 py-1.5 bg-amber-400 hover:bg-amber-500 text-slate-950 rounded-xl text-[11px] font-black shadow flex items-center gap-1 cursor-pointer">
              <Smartphone className="w-3.5 h-3.5" /> تثبيت 📱
            </button>
          )}

          {!isAdmin && loggedStudent && (
            <button onClick={() => setShowNotifications(true)} className="relative px-3 py-1.5 bg-white text-indigo-700 rounded-xl text-[11px] font-black shadow flex items-center gap-1.5" aria-label="فتح الإشعارات">
              <Bell className="w-4 h-4" /> الرسائل
              {unreadNotificationCount > 0 && <span className="absolute -top-2 -left-2 min-w-5 h-5 px-1 rounded-full bg-rose-600 text-white text-[10px] flex items-center justify-center">{unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}</span>}
            </button>
          )}

          {isAdmin ? (
            <button onClick={() => setIsAdmin(false)} className="px-2.5 py-1.5 bg-rose-600 text-white rounded-xl text-[11px] font-bold shadow-sm">خروج الأدمن</button>
          ) : loggedStudent ? (
            <button onClick={async () => {
              if (loggedStudent) {
                try { await updateDoc(doc(db, 'students', loggedStudent.id), { status: 'غير متصل' }); } catch(e) {}
              }
              localStorage.removeItem('nabough_logged_student');
              setLoggedStudent(null); 
            }} className="px-2.5 py-1.5 bg-rose-600 text-white rounded-xl text-[11px] font-bold shadow-sm">خروج ({loggedStudent.name.split(' ')[0]})</button>
          ) : (
            <button onClick={() => setShowStudentAuthModal(true)} className="px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-[11px] font-bold shadow-md">دخول / تسجيل</button>
          )}
        </div>
      </div>

      {showNotifications && loggedStudent && !isAdmin && (
        <div className="fixed inset-0 z-[80] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3" onClick={() => setShowNotifications(false)}>
          <section className="bg-white w-full max-w-xl max-h-[85vh] overflow-hidden rounded-3xl shadow-2xl flex flex-col text-right" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b flex items-center justify-between gap-3 bg-indigo-50">
              <div><h2 className="font-black text-lg text-slate-900">رسائلي وإشعاراتي 🔔</h2><p className="text-xs text-slate-500 mt-1 flex items-center gap-1">{loggedStudent.name}{currentLoggedStudentData?.isVerified && <VerifiedBadge size={15} />} · {loggedStudent.stage}</p></div>
              <button onClick={() => setShowNotifications(false)} className="w-9 h-9 rounded-full bg-white text-slate-600 font-black" aria-label="إغلاق">✕</button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3">
              {studentNotifications.length === 0 ? <p className="text-center text-sm text-slate-500 py-10">ما عندك رسائل حالياً. راح تظهر هنا رسائل الإدارة الموجهة إلك.</p> : studentNotifications.map((item: any) => {
                const isRead = !!item.isRead;
                return <article key={item.id} className={`rounded-2xl border p-4 space-y-2 ${isRead ? 'border-slate-200 bg-white' : 'border-indigo-200 bg-indigo-50'}`}>
                  <div className="flex items-start justify-between gap-2"><div><span className="text-[10px] font-bold text-indigo-700">{item.category || 'عام'}</span><h3 className="font-black text-slate-900 text-sm mt-1">{item.title}</h3></div>{!isRead && <span className="rounded-full bg-rose-600 text-white text-[10px] px-2 py-1 shrink-0">جديد</span>}</div>
                  <p className="text-sm text-slate-700 leading-7 whitespace-pre-wrap">{item.body}</p>
                  <div className="flex items-center justify-between gap-2 pt-1"><span className="text-[10px] text-slate-400">{item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString('ar-IQ') : 'رسالة حديثة'}</span>{!isRead ? <button onClick={() => markNotificationAsRead(item)} className="text-xs font-black text-indigo-700 bg-white border border-indigo-200 rounded-lg px-3 py-2">تحديد كمقروءة</button> : <span className="text-[10px] text-emerald-700 font-bold">✓ تمت القراءة</span>}</div>
                </article>;
              })}
            </div>
          </section>
        </div>
      )}

      {/* شريط التبويبات (للأدمن فقط) */}
      {isAdmin && (
        <div className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-30 w-full">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between py-2.5 gap-2 overflow-x-auto scrollbar-none">
            <div className="flex items-center gap-2">
              <button onClick={() => { setActiveTab('curriculum'); setSelectedSubjectId(null); }} className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 whitespace-nowrap ${activeTab === 'curriculum' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                <BookOpen className="w-3.5 h-3.5" /> المنهج الدراسي
              </button>
              <button onClick={() => { setActiveTab('students'); setSelectedSubjectId(null); }} className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 whitespace-nowrap ${activeTab === 'students' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                <Users className="w-3.5 h-3.5" /> الطلبة ودرجاتهم
              </button>
              <button onClick={() => { setActiveTab('adminPanel'); setSelectedSubjectId(null); }} className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 whitespace-nowrap ${activeTab === 'adminPanel' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                <PlusCircle className="w-3.5 h-3.5" /> إضافة المواد
              </button>
              <button onClick={() => { setActiveTab('vipSettings'); setSelectedSubjectId(null); }} className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 whitespace-nowrap ${activeTab === 'vipSettings' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-800'}`}>
                <Crown className="w-3.5 h-3.5" /> إعدادات VIP
              </button>
              <button onClick={() => { setActiveTab('communications'); setSelectedSubjectId(null); }} className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 whitespace-nowrap ${activeTab === 'communications' ? 'bg-sky-600 text-white' : 'bg-sky-50 text-sky-700'}`}>
                <MessageSquare className="w-3.5 h-3.5" /> الإعلانات والتواصل
              </button>
              <button onClick={() => { setActiveTab('visitors'); setSelectedSubjectId(null); }} className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 whitespace-nowrap ${activeTab === 'visitors' ? 'bg-violet-700 text-white' : 'bg-violet-50 text-violet-700'}`}>
                <Users className="w-3.5 h-3.5" /> إحصائيات الزوار
              </button>
              <button onClick={() => { setActiveTab('guestSettings'); setSelectedSubjectId(null); }} className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 whitespace-nowrap ${activeTab === 'guestSettings' ? 'bg-fuchsia-700 text-white' : 'bg-fuchsia-50 text-fuchsia-700'}`}><Eye className="w-3.5 h-3.5" /> إعدادات الزوار</button>
              <button onClick={() => { setActiveTab('studentGroups'); setSelectedSubjectId(null); }} className={`px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap ${activeTab === 'studentGroups' ? 'bg-sky-600 text-white' : 'bg-sky-50 text-sky-700'}`}>📚 منتدى المرحلة</button>
              <button onClick={() => { setActiveTab('soundSettings'); setSelectedSubjectId(null); }} className={`px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap ${activeTab === 'soundSettings' ? 'bg-violet-600 text-white' : 'bg-violet-50 text-violet-700'}`}>🔊 أصوات النظام</button>
              <button onClick={() => { setActiveTab('settings'); setSelectedSubjectId(null); }} className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 whitespace-nowrap ${activeTab === 'settings' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
                <Key className="w-3.5 h-3.5" /> كلمة المرور
              </button>
            </div>
          </div>
        </div>
      )}

      {!isAdmin && loggedStudent && (
        <div className="bg-white border-b border-slate-200 sticky top-0 z-20 w-full">
          <div className="max-w-7xl mx-auto px-3 py-2 flex gap-2 overflow-x-auto scrollbar-none">
            <button onClick={() => setActiveTab('curriculum')} className={`shrink-0 px-3 py-2 rounded-xl text-xs font-black ${activeTab === 'curriculum' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}>📚 المنهج</button>
            <button onClick={() => setActiveTab('studentProfile')} className={`shrink-0 px-3 py-2 rounded-xl text-xs font-black ${activeTab === 'studentProfile' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}>👤 ملفي الشخصي</button>
            <button onClick={() => setActiveTab('studentGroups')} className={`shrink-0 px-3 py-2 rounded-xl text-xs font-black ${activeTab === 'studentGroups' ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'}`}>📚 منتدى المرحلة</button>
            <button onClick={() => setActiveTab('soundSettings')} className={`shrink-0 px-3 py-2 rounded-xl text-xs font-black ${activeTab === 'soundSettings' ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700'}`}>🔊 أصوات النظام</button>
          </div>
        </div>
      )}

      {successMessage && (
        <div className="w-full px-2 sm:px-4 mt-3">
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-bold shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
        </div>
      )}

      {/* المحتوى الرئيسي */}
      {!isAdmin && !loggedStudent && vipSettings.guestAccess?.enabled !== false && vipSettings.guestAccess?.forumGuestView !== false && (
        <div className="bg-white border-b px-3 py-2">
          <button onClick={() => setActiveTab('studentGroups')} className={`rounded-xl px-4 py-2 text-xs font-black ${activeTab === 'studentGroups' ? 'bg-sky-600 text-white' : 'bg-sky-50 text-sky-700'}`}>👁️ مشاهدة منتدى المرحلة</button>
          <span className="mr-2 text-[11px] text-slate-500">التصفح متاح للزوار، والنشر للأعضاء المسجلين فقط.</span>
        </div>
      )}

      <main className="flex-1 w-full max-w-full mx-auto px-1 sm:px-3 py-3 space-y-5 overflow-x-hidden">
        {(selectedSubjectId || showExamHistory || activeQuiz || activePdfUrl || activeVideoUrl || (activeTab !== 'curriculum' && (isAdmin || loggedStudent || activeTab === 'studentGroups'))) && (
          <div className="flex justify-start px-1">
            <button type="button" onClick={handleInternalBack} className="inline-flex items-center gap-2 rounded-xl bg-white border border-indigo-200 px-4 py-2 text-sm font-black text-indigo-700 shadow-sm hover:bg-indigo-50 active:scale-95" aria-label="رجوع داخل المنصة">
              <ArrowRight className="w-4 h-4" /> رجوع
            </button>
          </div>
        )}

        
        {/* البانر العلوي */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-indigo-900 rounded-2xl shadow-lg text-white p-4 sm:p-6 relative overflow-hidden">
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-1.5 bg-indigo-800/60 border border-indigo-600/30 px-2.5 py-0.5 rounded-lg text-[11px] font-bold text-indigo-200">
              <ShieldCheck className="w-3 h-3 text-emerald-400" /> منصة النابغة التعليمية - المنهج العراقي الرسمي
            </div>
            
            <h1 className="text-xl sm:text-3xl font-black tracking-tight leading-snug">
              {isAdmin ? 'لوحة تحكم المدير العام والإدارة 🎓' : loggedStudent ? `أهلاً بك يا ${loggedStudent?.name} (${loggedStudent?.stage}) 📚` : 'تصفح المناهج والامتحانات التفاعلية 🎓'}
            </h1>

            {!isAdmin && loggedStudent && (
              <div>
                {!isChangingStage ? (
                  <button onClick={() => setIsChangingStage(true)} className="px-3 py-1 bg-indigo-800/70 hover:bg-indigo-700 text-indigo-200 rounded-lg text-xs font-bold border border-indigo-500/30 cursor-pointer">
                    🔄 تغيير المرحلة الدراسية
                  </button>
                ) : (
                  <div className="flex items-center gap-2 bg-indigo-950 border border-indigo-500/50 p-2 rounded-xl max-w-xs">
                    <select 
                      value={loggedStudent.stage}
                      onChange={async (e) => {
                        const newStage = e.target.value;
                        const updatedSt = { ...loggedStudent, stage: newStage };
                        setLoggedStudent(updatedSt);
                        localStorage.setItem('nabough_logged_student', JSON.stringify(updatedSt));
                        try {
                          await updateDoc(doc(db, 'students', loggedStudent.id), { stage: newStage });
                          setStudentsList(studentsList.map(s => s.id === loggedStudent.id ? {...s, stage: newStage} : s));
                          setSelectedSubjectId(null);
                          setIsChangingStage(false);
                          setSuccessMessage(`تم تحديث مرحلتك إلى: ${newStage}`);
                          setTimeout(() => setSuccessMessage(null), 3000);
                        } catch(err) {}
                      }}
                      className="w-full bg-white text-slate-900 text-xs font-black rounded-lg px-2 py-1 cursor-pointer"
                    >
                      {allStagesList.map(st => (
                        <option key={st.id} value={st.name}>{st.name}</option>
                      ))}
                    </select>
                    <button onClick={() => setIsChangingStage(false)} className="px-2 py-1 bg-rose-600 text-white rounded-lg text-xs">✕</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* الإعلانات الموجهة لجميع الطلبة أو لمرحلتهم */}
        {!isAdmin && announcementItems.filter((a: any) => a.active !== false && (a.stage === 'all' || (loggedStudent && a.stage === loggedStudent.stage))).map((a: any) => (
          <div key={a.id} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-right shadow-sm"><div className="flex items-start gap-2"><span className="text-lg">📢</span><p className="text-sm font-bold text-amber-900 leading-relaxed">{a.text}</p></div></div>
        ))}
        {!isAdmin && vipSettings.telegram && vipSettings.telegram !== 'https://t.me/YourUsername' && (
          <div className="flex justify-center"><a href={vipSettings.telegram} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-4 py-2.5 text-xs font-black shadow"><Send className="w-4 h-4" /> انضم إلى قناة التليجرام</a></div>
        )}

        {!isAdmin && loggedStudent && (
          <div className="flex justify-center -mt-1">
            <button onClick={loadStudentExamHistory} className="w-full max-w-md rounded-2xl bg-gradient-to-r from-indigo-700 to-violet-700 hover:from-indigo-800 hover:to-violet-800 text-white px-5 py-4 shadow-lg flex items-center justify-center gap-3">
              <Award className="w-6 h-6" />
              <span className="text-right"><span className="block text-base font-black">امتحاناتي ودرجاتي</span><span className="block text-[11px] text-indigo-100 mt-0.5">عرض جميع الامتحانات والنتائج وتحليل الإجابات</span></span>
            </button>
          </div>
        )}

        {showExamHistory && loggedStudent && (
          <section className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-md space-y-3 text-right">
            <div className="flex items-center justify-between gap-2 border-b pb-3">
              <div><h3 className="font-black text-slate-900 text-base">سجل امتحاناتي ودرجاتي</h3><p className="text-xs text-slate-500 mt-1">{loggedStudent.name} · {loggedStudent.stage}</p></div>
              <button onClick={() => setShowExamHistory(false)} className="rounded-full bg-slate-100 p-2 text-slate-600" aria-label="إغلاق سجل الامتحانات"><X className="w-4 h-4" /></button>
            </div>
            {examHistoryLoading ? <p className="py-6 text-center text-sm font-bold text-indigo-600">جارٍ تحميل سجل امتحاناتك...</p> : examHistoryError ? <p className="py-5 text-center text-sm font-bold text-rose-600">{examHistoryError}</p> : examHistory.length === 0 ? <p className="py-6 text-center text-sm text-slate-500">لا توجد محاولات محفوظة في السجل بعد. ستظهر الامتحانات التي تؤديها بعد تفعيل هذه الإضافة هنا.</p> : (
              <div className="space-y-3">
                {examHistory.map((attempt: any) => (
                  <article key={attempt.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2"><div><h4 className="font-black text-sm text-slate-900">{attempt.subjectName || 'المادة'} · {attempt.quizTitle || 'امتحان'}</h4><p className="text-[11px] text-slate-500 mt-1">{attempt.attemptedAt ? new Date(attempt.attemptedAt).toLocaleString('ar-IQ') : 'التاريخ غير متوفر'}</p></div><strong className="text-lg text-indigo-700 whitespace-nowrap">{attempt.score ?? 0}/{attempt.total ?? 100}</strong></div>
                    {Array.isArray(attempt.details) && <details className="pt-2 border-t border-slate-200"><summary className="cursor-pointer text-xs font-black text-indigo-700">عرض الإجابات والتفاصيل ({attempt.details.length} سؤال)</summary><div className="space-y-2 mt-3">{attempt.details.map((det: any, index: number) => <div key={index} className={`rounded-lg p-2 text-xs border ${det.isCorrect ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}><p className="font-bold">س{index+1}: {det.q}</p><p className="mt-1">إجابتك: {det.userAns || 'بدون إجابة'}</p><p>الإجابة الصحيحة: {det.correct}</p><p className="font-black mt-1">{det.partialScore ?? 0}/100 {det.isCorrect ? '✓ صحيحة' : '✕ تحتاج مراجعة'}</p></div>)}</div></details>}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {!isAdmin && (loggedStudent || (vipSettings.guestAccess?.enabled !== false && vipSettings.guestAccess?.askEnabled !== false)) && (
          <section className="rounded-2xl border border-indigo-200 bg-gradient-to-l from-indigo-950 via-indigo-900 to-slate-900 p-4 sm:p-5 text-white shadow-lg space-y-3">
            <div className="flex items-center gap-3"><div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center"><Sparkles className="w-6 h-6 text-amber-300" /></div><div><h2 className="font-black text-lg">اسأل النابغة 🤖</h2><p className="text-xs text-indigo-100">مدرّسك الذكي يشرح لك من محتوى المنهج المرفوع</p></div></div>
            <button type="button" onClick={() => { if (!loggedStudent && vipSettings.guestAccess?.askMode === 'login') { setShowStudentAuthModal(true); return; } setAskSubjectId(selectedSubjectId || filteredSubjects[0]?.id || ''); setShowAskNabigha(true); }} className="w-full rounded-xl bg-white text-indigo-950 font-black py-3 hover:bg-indigo-50 flex items-center justify-center gap-2"><MessageCircle className="w-4 h-4" /> اكتب سؤالك واحصل على شرح</button>
            <p className="text-[10px] text-indigo-200">تقدر تكتب السؤال أو ترفق صورة. الإجابات تعتمد على الدروس المتوفرة للمادة.</p>
          </section>
        )}

        {showAskNabigha && (
          <section className="bg-white rounded-2xl border border-indigo-200 shadow-xl overflow-hidden">
            <div className="bg-gradient-to-l from-indigo-950 to-indigo-700 text-white p-4 flex items-center justify-between gap-3"><div><h2 className="font-black text-lg flex items-center gap-2"><Sparkles className="w-5 h-5 text-amber-300" /> اسأل النابغة</h2><p className="text-xs text-indigo-100">اسأل عن أي نقطة ضمن منهجك</p></div><button type="button" onClick={() => setShowAskNabigha(false)} className="rounded-lg bg-white/15 px-3 py-2 text-sm font-bold">إغلاق ✕</button></div>
            <div className="p-3 sm:p-4 space-y-3">
              <label className="block text-xs font-black text-slate-700">المادة الدراسية</label>
              <select value={askSubjectId} onChange={e => setAskSubjectId(e.target.value)} className="w-full rounded-xl border border-slate-300 p-3 text-sm font-bold bg-white text-slate-900">
                <option value="">-- اختر المادة --</option>{filteredSubjects.map((sub: any) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
              </select>
              <div className="max-h-[42vh] min-h-[120px] overflow-y-auto rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-3">
                {askMessages.length === 0 ? <div className="text-center py-8 text-slate-500"><MessageCircle className="w-8 h-8 mx-auto mb-2 text-indigo-300" /><p className="font-bold text-sm">أهلاً بيك! شنو السؤال اللي تريد تفهمه؟</p><p className="text-xs mt-1">راح أبحث ضمن شروحات المادة المختارة.</p></div> : askMessages.map((m: any, index: number) => <div key={index} className={`max-w-[95%] rounded-2xl p-3 text-sm leading-7 whitespace-pre-wrap ${m.role === 'student' ? 'mr-auto bg-indigo-100 text-indigo-950' : 'ml-auto bg-white border border-emerald-200 text-slate-800 shadow-sm'}`}><div className="text-[10px] font-black mb-1 opacity-70">{m.role === 'student' ? 'سؤالك' : 'النابغة · المدرّس الذكي'}</div>{m.text}{m.imageName && <div className="text-[10px] mt-1">📷 {m.imageName}</div>}</div>)}
                {askLoading && <div className="text-sm text-indigo-700 font-bold animate-pulse">النابغة يراجع المنهج ويحضّر الإجابة…</div>}
              </div>
              {askImage && <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-50 border border-amber-200 p-2 text-xs"><span>📎 {askImage.name}</span><button type="button" onClick={() => setAskImage(null)} className="text-rose-700 font-black">إزالة</button></div>}
              <textarea value={askQuestion} onChange={e => setAskQuestion(e.target.value)} rows={3} placeholder="اكتب سؤالك هنا… مثال: اشرح لي طريقة حل المعادلة" className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400" />
              <div className="flex flex-wrap gap-2">
                <label className="cursor-pointer rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">📷 إرفاق صورة<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={e => { const file = e.target.files?.[0]; if (!file) return; if (file.size > 3 * 1024 * 1024) { setAskError('الصورة أكبر من 3 ميغابايت. اختَر صورة أصغر.'); e.target.value = ''; return; } const reader = new FileReader(); reader.onload = () => setAskImage({ data: String(reader.result || ''), mimeType: file.type, name: file.name }); reader.readAsDataURL(file); e.target.value = ''; }} /></label>
                <button type="button" disabled={askLoading} onClick={sendAskNabighaQuestion} className="flex-1 rounded-xl bg-indigo-600 text-white px-4 py-2.5 text-sm font-black disabled:opacity-50">{askLoading ? 'جاري الإجابة…' : 'إرسال السؤال ←'}</button>
              </div>
              {askError && <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2">{askError}</p>}
              <p className="text-[10px] text-slate-500">تنبيه: إذا ما متوفر جواب مؤكد في المحتوى المرفوع، راح ينبهك المدرّس بدل التخمين.</p>
            </div>
          </section>
        )}

        {viewedStudentProfile && loggedStudent && !isAdmin && <div className="fixed inset-0 z-[100] bg-slate-950/60 p-4 flex items-center justify-center" onClick={()=>setViewedStudentProfile(null)}><div className="bg-white rounded-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto p-4 space-y-3 text-right" onClick={e=>e.stopPropagation()}><div className="flex justify-between items-center"><h3 className="font-black text-lg">👤 الملف الشخصي</h3><button onClick={()=>setViewedStudentProfile(null)} className="text-rose-600 font-bold">إغلاق ✕</button></div>{viewedStudentProfile.profilePrivacy==='private'?<div className="rounded-xl bg-slate-50 p-5 text-center"><b>{viewedStudentProfile.name}</b><p className="text-sm text-slate-500 mt-2">هذا الملف خاص، ولا يمكن عرض تفاصيله.</p></div>:<><div className="rounded-xl bg-indigo-50 p-4"><b className="text-lg">{viewedStudentProfile.name}</b><p className="text-xs text-slate-500">{viewedStudentProfile.stage}</p></div><h4 className="font-bold">رسالة على الملف</h4><textarea value={visitorWallText} onChange={e=>setVisitorWallText(e.target.value)} rows={2} placeholder="اكتب رسالة لصاحب الملف..." className="w-full border rounded-xl p-3 text-sm"/><button onClick={()=>void addVisitorWallMessage()} className="w-full bg-indigo-600 text-white rounded-xl py-2 font-bold">إرسال رسالة زائر</button><button onClick={()=>void toggleFollowStudent(viewedStudentProfile)} className="w-full border rounded-xl py-2 text-sm font-bold">{followingIds.includes(viewedStudentProfile.id)?'إلغاء المتابعة':'متابعة الطالب'}</button><button onClick={()=>void sendFriendRequest(viewedStudentProfile)} className="w-full border rounded-xl py-2 text-sm font-bold">إضافة صديق</button></>}</div></div>}

        {/* الملف الشخصي للطالب وجدول الدروس والحضور */}
        {activeTab === 'studentProfile' && loggedStudent && !isAdmin && (
          <section className="space-y-4 text-right">
            <div className="rounded-3xl bg-gradient-to-l from-indigo-950 via-blue-800 to-indigo-600 text-white p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between gap-3">
                <button onClick={()=>setProfileSettingsOpen(v=>!v)} className="rounded-xl bg-white/15 px-3 py-2 text-xs font-black">⚙️ إعدادات الملف</button>
                <div className="relative">
                  <button onClick={()=>setShowProfileAlerts(v=>!v)} className="relative rounded-xl bg-white/15 p-2.5 text-lg" aria-label="التنبيهات">🔔
                    {(unreadPrivateCount>0) && <span className="absolute -top-1 -left-1 min-w-5 h-5 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center px-1">{unreadPrivateCount}</span>}
                  </button>
                  {showProfileAlerts && <div className="absolute left-0 top-12 z-50 w-72 max-w-[85vw] rounded-2xl bg-white text-slate-900 border shadow-2xl p-2 space-y-1">
                    <div className="px-3 py-2 font-black text-sm border-b">التنبيهات</div>
                    <button onClick={()=>{setProfileSection('messages');setShowProfileAlerts(false);}} className="w-full text-right rounded-xl p-3 hover:bg-indigo-50 flex justify-between gap-2"><span>✉️ الرسائل الخاصة</span>{unreadPrivateCount>0&&<b className="text-red-600">{unreadPrivateCount} جديدة</b>}</button>
                    <button onClick={()=>{setProfileSection('messages');setShowProfileAlerts(false);}} className="w-full text-right rounded-xl p-3 hover:bg-indigo-50">💬 رسائل الزوار على ملفي</button>
                  </div>}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-2xl bg-white/15 border-2 border-white/30 overflow-hidden flex items-center justify-center text-3xl shrink-0">
                  {(currentLoggedStudentData?.photoURL || currentLoggedStudentData?.photoUrl) ? <img src={currentLoggedStudentData.photoURL || currentLoggedStudentData.photoUrl} alt="الصورة الشخصية" className="w-full h-full object-cover"/> : '👨‍🎓'}
                </div>
                <div className="min-w-0"><h2 className="text-xl font-black break-words">{loggedStudent.name} {currentLoggedStudentData?.isVerified && <VerifiedBadge size={20} />}</h2><p className="text-sm text-indigo-100">{loggedStudent.stage} · الملف الشخصي</p><p className="text-[11px] text-indigo-100 mt-1">{profilePrivacy==='private'?'🔒 حساب خاص':'🌐 حساب عام'}</p></div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <button onClick={()=>setProfileSection('overview')} className={`rounded-xl p-2.5 text-xs font-black ${profileSection==='overview'?'bg-white text-indigo-900':'bg-white/15'}`}>الملف الشخصي</button>
                <button onClick={()=>setProfileSection('friends')} className={`rounded-xl p-2.5 text-xs font-black ${profileSection==='friends'?'bg-white text-indigo-900':'bg-white/15'}`}>👥 الأصدقاء</button>
                <button onClick={()=>setProfileSection('messages')} className={`relative rounded-xl p-2.5 text-xs font-black ${profileSection==='messages'?'bg-white text-indigo-900':'bg-white/15'}`}>✉️ الرسائل {unreadPrivateCount>0&&<span className="text-red-600">●</span>}</button>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-5"><div className="rounded-xl bg-white/10 p-3 text-center"><b className="block text-2xl">{followingIds.length}</b><span className="text-[11px]">أتابعهم</span></div><div className="rounded-xl bg-white/10 p-3 text-center"><b className="block text-2xl">{unreadPrivateCount}</b><span className="text-[11px]">رسائل غير مقروءة</span></div></div>
            </div>
            {(profileSettingsOpen || profileSection==='settings') && <div className="bg-white rounded-2xl border shadow-sm p-4 space-y-3">
              <div className="flex items-center justify-between"><h3 className="font-black text-lg">⚙️ إعدادات وتعديل الملف</h3><button onClick={()=>setProfileSettingsOpen(false)} className="text-xs text-slate-500">إغلاق</button></div>
              <label className="block text-sm font-bold">الاسم الظاهر<input value={profileEditName} onChange={e=>setProfileEditName(e.target.value)} maxLength={80} className="mt-1 w-full border rounded-xl p-3 text-sm" placeholder="اسمك الظاهر"/></label>
              <label className="block text-sm font-bold">رابط الصورة الشخصية<input value={profilePhotoUrl} onChange={e=>setProfilePhotoUrl(e.target.value)} dir="ltr" className="mt-1 w-full border rounded-xl p-3 text-sm text-left" placeholder="https://example.com/photo.jpg"/></label>
              <p className="text-[11px] text-slate-500">استخدم رابط صورة مباشر يبدأ بـ https://. ستظهر معاينة الصورة هنا.</p>
              {profilePhotoUrl.trim() && /^https:\/\//i.test(profilePhotoUrl.trim()) && <img src={profilePhotoUrl.trim()} alt="معاينة الصورة" className="w-24 h-24 rounded-2xl object-cover border"/>}
              <label className="block text-sm font-bold">الجنس<select value={currentLoggedStudentData?.gender || loggedStudent.gender || 'ذكر'} onChange={async e=>{const gender=e.target.value as 'ذكر'|'أنثى';try{await updateDoc(doc(db,'students',loggedStudent.id),{gender});setLoggedStudent({...loggedStudent,gender});}catch(err){alert('تعذر تحديث الجنس.');}}} className="mt-1 w-full border rounded-xl p-3"><option value="ذكر">ذكر</option><option value="أنثى">أنثى</option></select></label>
              <button disabled={profileSaving} onClick={()=>void saveProfileSettings()} className="w-full rounded-xl bg-indigo-700 text-white py-3 font-black disabled:opacity-50">{profileSaving?'جارٍ الحفظ...':'حفظ التعديلات'}</button>
            </div>}
            {profileSection==='settings' && <div className="bg-white rounded-2xl border shadow-sm p-4 space-y-3"><h3 className="font-black text-lg">🔒 الخصوصية</h3><select value={profilePrivacy} onChange={async e=>{const v=e.target.value as 'public'|'private';setProfilePrivacy(v);try{await updateDoc(doc(db,'students',loggedStudent.id),{profilePrivacy:v});}catch(err){alert('تعذر حفظ إعداد الخصوصية.');}}} className="w-full border rounded-xl p-3 text-sm font-bold"><option value="public">عام — يستطيع الأعضاء مشاهدة ملفي</option><option value="private">خاص — لا يظهر ملفي إلا لي وللإدارة</option></select><label className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 text-sm font-bold"><span>إظهار عدد زوار ملفي وأسمائهم</span><input type="checkbox" checked={showProfileVisitors} onChange={async e=>{const v=e.target.checked;setShowProfileVisitors(v);try{await updateDoc(doc(db,'students',loggedStudent.id),{showProfileVisitors:v});}catch(err){alert('تعذر حفظ الإعداد.');}}}/></label><p className="text-xs text-slate-500">يمكنك تشغيل أو إخفاء ميزة الزوار من هنا.</p></div>} 

            {profileSection==='overview' && (            <div className="bg-white rounded-2xl border shadow-sm p-4 space-y-3"><h3 className="font-black text-lg">💬 رسائل الزوار على ملفي</h3><textarea value={profileWallText} onChange={e=>setProfileWallText(e.target.value)} placeholder="اكتب رسالة على ملفك أو اترك إعلاناً قصيراً..." className="w-full border rounded-xl p-3 text-sm" rows={2}/><button onClick={()=>void addProfileWallMessage()} className="w-full bg-indigo-600 text-white rounded-xl py-2 font-bold">إضافة رسالة</button>{profileWallMessages.map((m:any)=><div key={m.id} className="border rounded-xl p-3 flex justify-between gap-2"><div><b className="text-xs">{m.authorName}</b><p className="text-sm">{m.text}</p></div><button onClick={async()=>{if(confirm('حذف الرسالة؟'))await deleteDoc(doc(db,'profile_wall_messages',m.id));}} className="text-rose-600 text-xs">حذف</button></div>)}</div>)}
            {profileSection==='friends' && (            <div className="bg-white rounded-2xl border shadow-sm p-4 space-y-3"><h3 className="font-black text-lg">👥 طلاب مرحلتي — متابعة وطلبات صداقة</h3>{friendRequests.map((r:any)=><div key={r.id} className="flex items-center justify-between border rounded-xl p-2"><span className="text-xs">طلب صداقة من {r.fromName}</span><div className="flex gap-2"><button onClick={()=>void respondFriendRequest(r,true)} className="text-emerald-700 text-xs font-bold">قبول</button><button onClick={()=>void respondFriendRequest(r,false)} className="text-rose-700 text-xs">رفض</button></div></div>)}{studentsList.filter((st:any)=>st.id!==loggedStudent.id && st.stage===loggedStudent.stage).slice(0,30).map((st:any)=><div key={st.id} className="flex items-center justify-between gap-2 border-b py-2"><button onClick={()=>setViewedStudentProfile(st)} className="text-sm font-bold text-indigo-700">{st.name} · زيارة الملف</button><div className="flex gap-2"><button onClick={()=>void toggleFollowStudent(st)} className="text-xs font-bold text-sky-700">{followingIds.includes(st.id)?'إلغاء المتابعة':'متابعة'}</button><button onClick={()=>void sendFriendRequest(st)} className="text-xs font-bold text-emerald-700">إضافة صديق</button></div></div>)}</div>)}
            {profileSection==='messages' && (            <div className="bg-white rounded-2xl border shadow-sm p-4 space-y-3"><h3 className="font-black text-lg">✉️ الرسائل الخاصة</h3><select value={messageTargetId} onChange={e=>setMessageTargetId(e.target.value)} className="w-full border rounded-xl p-2 text-sm"><option value="">اختر طالباً لإرسال رسالة</option>{studentsList.filter((st:any)=>st.id!==loggedStudent.id).map((st:any)=><option key={st.id} value={st.id}>{st.name} — {st.stage}</option>)}</select><textarea value={privateMessageText} onChange={e=>setPrivateMessageText(e.target.value)} rows={2} placeholder="اكتب رسالتك الخاصة..." className="w-full border rounded-xl p-3 text-sm"/><button onClick={()=>void sendPrivateMessage()} className="w-full bg-sky-600 text-white rounded-xl py-2 font-bold">إرسال رسالة خاصة</button><h4 className="font-bold text-sm flex items-center gap-2">الوارد {unreadPrivateCount>0&&<span className="rounded-full bg-red-600 text-white px-2 py-0.5 text-[10px]">{unreadPrivateCount} جديدة</span>}</h4>{privateMessages.map((m:any)=><button key={m.id} onClick={async()=>{if(!m.isRead){try{await updateDoc(doc(db,'private_messages',m.id),{isRead:true,readAt:serverTimestamp()});}catch(e){console.warn(e);}}}} className={`w-full text-right border rounded-xl p-3 ${!m.isRead?'border-red-300 bg-red-50':'bg-white'}`}><div className="flex justify-between gap-2"><b className="text-xs">من: {m.fromName}</b>{!m.isRead&&<span className="text-[10px] text-red-600 font-black">جديدة ●</span>}</div><p className="text-sm mt-1">{m.text}</p><span className="text-[10px] text-slate-400">{m.createdAt?.toDate?m.createdAt.toDate().toLocaleString('ar-IQ'):''}</span></button>)}</div>)}

          </section>
        )}

        {/* منتدى المرحلة الدراسي */}
        {activeTab === 'studentGroups' && (loggedStudent || isAdmin || (!loggedStudent && vipSettings.guestAccess?.enabled !== false && vipSettings.guestAccess?.forumGuestView !== false)) && (
          <section className="space-y-4 text-right">
            <div className="rounded-2xl bg-gradient-to-l from-indigo-700 to-sky-600 text-white p-4"><h2 className="text-xl font-black">📚 منتدى المرحلة</h2><p className="text-xs mt-1 text-white/80">أسئلة ومناقشات علمية حسب المادة، بإشراف إدارة النابغة.</p>
              {isAdmin ? <select value={forumStage||newGroupStage} onChange={e=>setForumStage(e.target.value)} className="mt-3 w-full rounded-xl p-3 text-slate-900">{allStagesList.map(st=><option key={st.id} value={st.name}>{st.name}</option>)}</select> : loggedStudent ? <div className="mt-2 text-sm font-bold">المرحلة: {loggedStudent.stage}</div> : <><label className="block mt-3 text-xs font-bold text-white">اختر المرحلة لمشاهدة المنتدى</label><select value={forumStage||newGroupStage} onChange={e=>setForumStage(e.target.value)} className="mt-1 w-full rounded-xl p-3 text-slate-900">{allStagesList.map(st=><option key={st.id} value={st.name}>{st.name}</option>)}</select></>}
            </div>
            {(loggedStudent || isAdmin) && <div className="bg-white rounded-2xl border p-4 space-y-3"><h3 className="font-black">✍️ اكتب سؤالاً أو ملخصاً أو موضوعاً</h3><select value={forumSubject} onChange={e=>setForumSubject(e.target.value)} className="w-full border rounded-xl p-3 text-sm"><option value="">اختر المادة</option>{subjects.filter((sub:any)=>!sub.stage || sub.stage===(isAdmin?(forumStage||newGroupStage):loggedStudent?.stage)).map((sub:any)=><option key={sub.id} value={sub.name}>{sub.name}</option>)}</select><div className="flex flex-wrap items-center gap-1 rounded-t-xl border bg-slate-50 p-2"><button type="button" title="غامق" onClick={()=>{forumEditorRef.current?.focus();document.execCommand('bold');}} className="rounded-lg border bg-white px-3 py-2 font-black">B</button><button type="button" title="مائل" onClick={()=>{forumEditorRef.current?.focus();document.execCommand('italic');}} className="rounded-lg border bg-white px-3 py-2 italic">I</button><button type="button" title="تسطير" onClick={()=>{forumEditorRef.current?.focus();document.execCommand('underline');}} className="rounded-lg border bg-white px-3 py-2 underline">U</button><button type="button" title="تمييز النص" onClick={()=>{forumEditorRef.current?.focus();document.execCommand('backColor',false,'#fff3a3');}} className="rounded-lg border bg-yellow-100 px-3 py-2 text-xs font-bold">تمييز</button><label title="لون النص" className="flex items-center gap-1 rounded-lg border bg-white px-2 py-1 text-xs">لون <input type="color" defaultValue="#2563eb" onChange={e=>{forumEditorRef.current?.focus();document.execCommand('foreColor',false,e.target.value);}} className="h-7 w-7 cursor-pointer border-0 bg-transparent"/></label><button type="button" onClick={()=>{const url=prompt('ضع رابط الموقع (https://)');if(url && /^https:\/\//i.test(url)){forumEditorRef.current?.focus();document.execCommand('createLink',false,url);}else if(url) alert('استخدم رابطاً يبدأ بـ https://');}} className="rounded-lg border bg-white px-3 py-2 text-xs font-bold">إضافة رابط 🔗</button><button type="button" onClick={()=>{const url=prompt('ضع رابط الصورة المباشر الذي يبدأ بـ https://');if(url && /^https:\/\//i.test(url)){forumEditorRef.current?.focus();document.execCommand('insertHTML',false,`<img src="${url.replace(/&/g,'&amp;').replace(/"/g,'&quot;')}" alt="صورة مرفقة" style="max-width:100%;border-radius:12px;margin:8px 0" />`);}else if(url) alert('رابط الصورة لازم يبدأ بـ https://');}} className="rounded-lg border bg-white px-3 py-2 text-xs font-bold">إضافة صورة 🖼️</button><button type="button" onClick={()=>{const url=prompt('ألصق رابط فيديو YouTube');if(!url)return;try{const u=new URL(url);let id='';if(u.hostname.includes('youtu.be'))id=u.pathname.slice(1);else if(u.hostname.includes('youtube.com'))id=u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).pop()||'';if(!/^[A-Za-z0-9_-]{11}$/.test(id)){alert('رابط يوتيوب غير صالح.');return;}forumEditorRef.current?.focus();document.execCommand('insertHTML',false,`<iframe src="https://www.youtube-nocookie.com/embed/${id}" title="فيديو يوتيوب" allowfullscreen style="width:100%;aspect-ratio:16/9;border:0;border-radius:12px;margin:8px 0"></iframe>`);}catch(e){alert('تأكد من رابط يوتيوب.');}}} className="rounded-lg border bg-white px-3 py-2 text-xs font-bold">إضافة فيديو YouTube ▶️</button><button type="button" onClick={()=>{forumEditorRef.current?.focus();document.execCommand('removeFormat');}} className="rounded-lg border bg-white px-3 py-2 text-xs">مسح التنسيق</button></div><div ref={forumEditorRef} contentEditable suppressContentEditableWarning onInput={e=>setForumText(e.currentTarget.innerText)} dir="auto" className="min-h-[150px] max-h-[420px] overflow-y-auto rounded-b-xl border border-t-0 p-3 text-sm leading-8 outline-none focus:ring-2 focus:ring-indigo-200" data-placeholder="اكتب السؤال أو الملخص... ظلل النص ثم اختر اللون أو التمييز من الأعلى"/><p className="text-[11px] text-slate-500">حدد النص أولاً لتغيير لونه أو تمييزه. لإضافة صورة استخدم رابط صورة مباشر يبدأ بـ https://</p><button onClick={()=>void createForumPost()} className="w-full rounded-xl bg-indigo-600 text-white py-3 font-black">نشر في المنتدى</button></div>}
            {!loggedStudent && !isAdmin && <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-center text-xs font-bold text-sky-800">أنت تتصفح المنتدى كزائر. يمكنك مشاهدة المنشورات والتعليقات، وللنشر أو التفاعل سجّل الدخول أو أنشئ حساباً.</div>}
            <div className="flex flex-wrap gap-2"><button onClick={()=>setForumSubject('')} className={`rounded-full px-3 py-2 text-xs font-bold ${!forumSubject?'bg-indigo-600 text-white':'bg-white border'}`}>كل المواد</button>{Array.from(new Set(subjects.map((x:any)=>x.name))).map((name:any)=><button key={name} onClick={()=>setForumSubject(name)} className={`rounded-full px-3 py-2 text-xs font-bold ${forumSubject===name?'bg-indigo-600 text-white':'bg-white border'}`}>{name}</button>)}</div>
            <div className="space-y-3">{forumPosts.filter(post=>!forumSubject||post.subjectName===forumSubject).map(post=><article key={post.id} className="bg-white border rounded-2xl p-4 space-y-3 shadow-sm"><div className="flex justify-between gap-2"><div><div className="font-black text-sm flex items-center gap-1">{post.authorName}{post.authorVerified&&<VerifiedBadge size={15}/>}</div><div className="text-[11px] text-slate-500">{post.stage} · {post.subjectName} · {post.createdAt?.toDate?post.createdAt.toDate().toLocaleString('ar-IQ'):''}</div></div>{canManageForumPost(post)&&<div className="flex gap-2 text-xs"><button onClick={()=>updateForumPost(post)} className="text-indigo-700 font-bold">تعديل</button><button onClick={()=>removeForumPost(post)} className="text-rose-600 font-bold">حذف</button></div>}</div><div className="text-sm whitespace-pre-wrap leading-7 break-words [&_img]:max-w-full [&_img]:rounded-xl [&_a]:text-blue-700 [&_a]:underline" dangerouslySetInnerHTML={{__html:post.html ? sanitizeForumHtml(post.html) : (post.text||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br/>')}} /><div className="flex items-center gap-3 border-y py-2">{loggedStudent ? <button onClick={()=>void toggleForumLike(post)} className="text-xs font-bold text-rose-600">♥ إعجاب ({post.likes?.length||0})</button> : <span className="text-xs text-slate-500">♥ إعجاب ({post.likes?.length||0})</span>}<span className="text-xs text-slate-500">{(forumComments[post.id]||[]).length} تعليق</span></div><div className="space-y-2">{(forumComments[post.id]||[]).map((comment:any)=><div key={comment.id} className="bg-slate-50 rounded-xl p-2 text-xs"><div className="flex justify-between"><b className="flex items-center gap-1">{comment.authorName}{comment.authorVerified&&<VerifiedBadge size={13}/>}</b>{isAdmin&&<button onClick={()=>moderateForumComment(comment)} className="text-rose-600 font-bold">حذف</button>}</div><p className="mt-1 whitespace-pre-wrap">{comment.text}</p></div>)}</div>{loggedStudent&&<div className="flex gap-2"><input value={forumCommentDrafts[post.id]||''} onChange={e=>setForumCommentDrafts(old=>({...old,[post.id]:e.target.value}))} placeholder="اكتب تعليقاً..." className="flex-1 border rounded-xl p-2 text-xs"/><button onClick={()=>void addForumComment(post)} className="bg-sky-600 text-white rounded-xl px-3 text-xs font-bold">تعليق</button></div>}</article>)}{!forumPosts.length&&<div className="bg-white border rounded-2xl p-8 text-center text-sm text-slate-500">لا توجد منشورات في منتدى هذه المرحلة. كن أول من يطرح سؤالاً.</div>}</div>
          </section>
        )}

        {/* إعدادات أصوات النظام */}
        {activeTab === 'soundSettings' && (loggedStudent || isAdmin) && (
          <section className="bg-white rounded-2xl border shadow-sm p-4 sm:p-6 space-y-4 text-right max-w-2xl mx-auto"><div><h2 className="text-xl font-black">🔊 أصوات النظام</h2><p className="text-xs text-slate-500 mt-1">أصوات أوضح للإشعارات والتفاعل داخل المنصة. قد يحتاج المتصفح إلى أول ضغطة من المستخدم للسماح بالصوت.</p></div><label className="flex justify-between items-center rounded-xl bg-slate-50 p-3 text-sm font-black"><span>تفعيل أصوات النظام</span><input type="checkbox" checked={soundEnabled} onChange={e=>{setSoundEnabled(e.target.checked);localStorage.setItem('nabigha_sound_enabled',String(e.target.checked));}} className="w-5 h-5"/></label><label className="block text-sm font-bold">مستوى الصوت: {soundVolume}%<input type="range" min="0" max="100" value={soundVolume} onChange={e=>{const v=Number(e.target.value);setSoundVolume(v);localStorage.setItem('nabigha_sound_volume',String(v));}} className="w-full mt-3"/></label><div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{([['notification','تجربة إشعار'],['correct','إجابة صحيحة'],['wrong','إجابة خاطئة'],['complete','اكتمال امتحان'],['message','رسالة جديدة']] as const).map(([kind,label])=><button key={kind} onClick={()=>{void unlockSystemSound().then(()=>playSystemSound(kind));}} className="rounded-xl border bg-violet-50 text-violet-800 p-3 text-xs font-black">{label}</button>)}</div>{soundReady&&<p className="text-[10px] text-emerald-700">إذا لم تسمع الصوت، ارفع مستوى صوت الجهاز وتأكد أن المتصفح غير مكتوم.</p>}</section>
        )}

        {/* إدارة المواعيد والحضور من لوحة الإدارة */}
        {activeTab === 'students' && isAdmin && (
          <section className="bg-white rounded-2xl border p-4 mt-4 space-y-3 text-right"><h2 className="font-black text-lg">📅 مواعيد الدروس وتسجيل الحضور</h2><div className="grid grid-cols-1 sm:grid-cols-2 gap-2"><input value={scheduleTitle} onChange={e=>setScheduleTitle(e.target.value)} placeholder="عنوان الدرس / الموعد" className="border rounded-xl p-2 text-sm"/><select value={scheduleSubject} onChange={e=>setScheduleSubject(e.target.value)} className="border rounded-xl p-2 text-sm"><option value="">اختر المادة</option>{subjects.map((sub:any)=><option key={sub.id} value={sub.name}>{sub.name}</option>)}</select><select value={newGroupStage} onChange={e=>setNewGroupStage(e.target.value)} className="border rounded-xl p-2 text-sm">{allStagesList.map(st=><option key={st.id} value={st.name}>{st.name}</option>)}</select><input type="date" value={scheduleDate} onChange={e=>setScheduleDate(e.target.value)} className="border rounded-xl p-2 text-sm"/><input type="time" value={scheduleTime} onChange={e=>setScheduleTime(e.target.value)} className="border rounded-xl p-2 text-sm"/></div><button onClick={async()=>{if(!scheduleTitle.trim()||!scheduleDate||!scheduleTime)return alert('أكمل عنوان الدرس والتاريخ والوقت');try{await addDoc(collection(db,'lesson_schedule'),{title:scheduleTitle.trim(),subjectName:scheduleSubject,stage:newGroupStage,date:scheduleDate,time:scheduleTime,createdAt:serverTimestamp()});setScheduleTitle('');alert('تم حفظ موعد الدرس للمرحلة المحددة.');}catch(e){alert('تعذر حفظ الموعد. تحقق من صلاحيات Firestore.');}}} className="w-full bg-indigo-600 text-white rounded-xl py-2.5 text-sm font-black">إضافة موعد درس</button><h3 className="font-black pt-2">سجل الحضور الأخير</h3><AdminAttendancePanel students={studentsList} />
          </section>
        )}

        {/* 1. تبويب المنهج الدراسي */}
        {activeTab === 'curriculum' && !selectedSubjectId && (

          <div className="space-y-4">
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-lg flex-shrink-0">📚</div>
                <div>
                  <h3 className="font-black text-slate-900 text-sm sm:text-base">
                    {isAdmin ? 'اختر الصف الدراسي' : loggedStudent ? `مرحلتك الحصرية: ${loggedStudent?.stage}` : 'اختر الصف الدراسي'}
                  </h3>
                  <p className="text-[11px] text-slate-500">يتضمن كافة المراحل والصفوف في العراق</p>
                </div>
              </div>

              {(!loggedStudent || isAdmin) && (
                <div className="relative w-full sm:w-80">
                  <select 
                    value={selectedStage}
                    onChange={(e) => setSelectedStage(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-indigo-200 text-slate-900 text-xs sm:text-sm font-black rounded-xl px-3 py-3 appearance-none cursor-pointer"
                  >
                    <option value="all">🌟 عرض كافة المراحل الدراسية</option>
                    {allStagesList.map(st => (
                      <option key={st.id} value={st.id}>{st.name}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-indigo-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredSubjects.map((sub, sIdx) => (
                <div 
                  key={sub.id}
                  onClick={() => {
                    if (!isAdmin && vipSettings.guestAccess?.enabled === false && !loggedStudent) {
                      setShowStudentAuthModal(true);
                      return;
                    }
                    setSelectedSubjectId(sub.id);
                    setSelectedChapter('__all__');
                    setActiveSubjectSection('lessons');
                    setSearchQuery('');
                  }}
                  className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all border border-slate-200 group flex flex-col justify-between relative cursor-pointer"
                >
                  {isAdmin && (
                    <div className="absolute top-2 left-2 flex items-center gap-1 z-25">
                      <button onClick={(e) => { e.stopPropagation(); handleMoveSubjectGlobal(sub.id, 'up'); }} className="w-6 h-6 bg-slate-800 text-white rounded flex items-center justify-center text-xs cursor-pointer" title="للأعلى"><ArrowUp className="w-3 h-3" /></button>
                      <button onClick={(e) => { e.stopPropagation(); handleMoveSubjectGlobal(sub.id, 'down'); }} className="w-6 h-6 bg-slate-800 text-white rounded flex items-center justify-center text-xs cursor-pointer" title="للأسفل"><ArrowDown className="w-3 h-3" /></button>
                      <button onClick={(e) => { e.stopPropagation(); setEditingSubjectId(sub.id); setEditSubName(sub.name); setEditSubImage(sub.image || ''); }} className="w-6 h-6 bg-indigo-600 text-white rounded flex items-center justify-center text-xs cursor-pointer"><Edit3 className="w-3 h-3" /></button>
                      <button onClick={async (e) => {
                        e.stopPropagation();
                        if (window.confirm(`حذف مادة ${sub.name}?`)) {
                          await deleteDoc(doc(db, 'subjects', sub.id));
                          setSubjects(subjects.filter(s => s.id !== sub.id));
                        }
                      }} className="w-6 h-6 bg-rose-600 text-white rounded flex items-center justify-center text-xs cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                    </div>
                  )}

                  {editingSubjectId === sub.id && (
                    <div onClick={(e) => e.stopPropagation()} className="absolute inset-0 bg-white/95 backdrop-blur-md z-30 p-4 flex flex-col justify-center space-y-2 text-right">
                      <input type="text" value={editSubName} onChange={(e) => setEditSubName(e.target.value)} className="px-2 py-1 border rounded text-xs font-bold" />
                      <input type="text" value={editSubImage} onChange={(e) => setEditSubImage(e.target.value)} className="px-2 py-1 border rounded text-xs font-mono" />
                      <div className="flex gap-2">
                        <button onClick={async () => {
                          await updateDoc(doc(db, 'subjects', sub.id), { name: editSubName, image: editSubImage });
                          setSubjects(subjects.map(s => s.id === sub.id ? {...s, name: editSubName, image: editSubImage} : s));
                          setEditingSubjectId(null);
                        }} className="flex-1 py-1 bg-emerald-600 text-white rounded text-xs cursor-pointer">حفظ</button>
                        <button onClick={() => setEditingSubjectId(null)} className="flex-1 py-1 bg-slate-200 rounded text-xs cursor-pointer">إلغاء</button>
                      </div>
                    </div>
                  )}

                  <div className="h-32 w-full relative overflow-hidden bg-slate-200">
                    <img src={sub.image} alt={sub.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent"></div>
                    <div className="absolute bottom-2 right-2 left-2 flex items-center justify-between text-white">
                      <span className="text-[11px] font-black bg-indigo-600/90 px-2 py-0.5 rounded">{sub.stageName}</span>
                    </div>
                  </div>
                  
                  <div className="p-4">
                    <h3 className="text-base font-black text-slate-900">{sub.name}</h3>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500 mt-2">
                      <span>{sub.videos?.length || 0} فيديو</span>
                      <span>{sub.booklets?.length || 0} ملزمة</span>
                      <span>{sub.quizzes?.length || 0} امتحان</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {filteredSubjects.length === 0 && (
              <div className="bg-white rounded-2xl p-8 text-center border space-y-2">
                <p className="text-slate-500 font-bold text-sm">لا توجد مواد مضافة لهذه المرحلة حالياً.</p>
              </div>
            )}
          </div>
        )}

        {/* 2. إدارة وتصفح المادة الدراسية المفصلة */}
        {selectedSubjectId && (() => {
          const currentSub = subjects.find(s => s.id === selectedSubjectId);
          if (!currentSub) return null;

          const chapterNames = Array.from(new Set((currentSub.notes || []).map((n: any) => getLessonChapter(n)))) as string[];
          const filteredNotes = (currentSub.notes || []).filter((n: any) =>
            String(n.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            String(n.content || '').toLowerCase().includes(searchQuery.toLowerCase())
          );

          const filteredVideos = (currentSub.videos || []).filter((v: any) => 
            String(v.title || '').toLowerCase().includes(searchQuery.toLowerCase())
          );

          const filteredBooklets = (currentSub.booklets || []).filter((b: any) => 
            String(b.title || '').toLowerCase().includes(searchQuery.toLowerCase())
          );

          return (
            <div className="bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-xl border border-indigo-100 space-y-6 w-full">
              <div className="flex items-center justify-between pb-3 border-b flex-wrap gap-2">
                <div>
                  <span className="text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">عرض المادة</span>
                  <h3 className="text-lg sm:text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
                    <span>{currentSub.icon}</span> {currentSub.name} ({currentSub.stageName})
                  </h3>
                </div>
                <button onClick={() => setSelectedSubjectId(null)} className="text-xs font-bold bg-slate-100 text-slate-700 px-3 py-2 rounded-xl cursor-pointer">
                  ← العودة للمناهج
                </button>
              </div>

              {/* شريط البحث الفوري الذكي */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input 
                  type="text" 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث سريع (اكتب أول حرف أو كلمة مثل: الفصل الأول، تعريف...)" 
                  className="w-full bg-slate-50 border-2 border-indigo-100 rounded-2xl pr-10 pl-4 py-3 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-indigo-500 shadow-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <button onClick={() => setActiveSubjectSection('lessons')} className={`rounded-xl p-3 text-sm font-black border ${activeSubjectSection==='lessons'?'bg-amber-500 text-white border-amber-500':'bg-white text-slate-700'}`}>📖 الشروحات</button>
                <button onClick={() => setActiveSubjectSection('videos')} className={`rounded-xl p-3 text-sm font-black border ${activeSubjectSection==='videos'?'bg-indigo-600 text-white border-indigo-600':'bg-white text-slate-700'}`}>🎬 الفيديوات</button>
                <button onClick={() => setActiveSubjectSection('booklets')} className={`rounded-xl p-3 text-sm font-black border ${activeSubjectSection==='booklets'?'bg-emerald-600 text-white border-emerald-600':'bg-white text-slate-700'}`}>📚 الملازم</button>
                <button onClick={() => setActiveSubjectSection('library')} className={`rounded-xl p-3 text-sm font-black border ${activeSubjectSection==='library'?'bg-amber-700 text-white border-amber-700':'bg-white text-amber-800'}`}>🏆 الوزاريات وأوراق الشرح</button>
                <button onClick={() => setActiveSubjectSection('exams')} className={`rounded-xl p-3 text-sm font-black border ${activeSubjectSection==='exams'?'bg-violet-600 text-white border-violet-600':'bg-white text-slate-700'}`}>📝 الامتحانات</button>
              </div>

              {isAdmin && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 sm:p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="font-black text-indigo-950 text-sm flex items-center gap-2"><Upload className="w-4 h-4" /> استيراد جماعي للشروحات والأسئلة</h4>
                      <p className="text-[11px] text-indigo-800 mt-1">ارفع ملف JSON واحداً يحتوي عدة دروس وأسئلتها. تُحفظ الأسئلة داخل الشرح وتظهر للطالب بالنظام الحالي.</p>
                    </div>
                    <button type="button" onClick={downloadBulkImportTemplate} className="px-3 py-2 bg-white border border-indigo-200 text-indigo-800 rounded-lg text-xs font-bold">تنزيل قالب الاستيراد</button>
                  </div>
                  <input type="file" accept=".json,application/json" onChange={(e) => { const file = e.target.files?.[0]; if (file) void parseBulkLessonFile(file); e.currentTarget.value = ''; }} className="block w-full text-xs file:ml-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-indigo-700 file:text-white file:font-bold" />
                  {bulkImportFileName && <p className="text-xs text-slate-700 font-bold">الملف: {bulkImportFileName}</p>}
                  {bulkImportData && (
                    <div className="bg-white border rounded-xl p-3 space-y-2">
                      <p className="text-xs font-black text-slate-900">معاينة قبل الحفظ</p>
                      <p className="text-xs text-slate-700">عدد الشروحات: {bulkImportData.lessons.length} | عدد الأسئلة: {bulkImportData.lessons.reduce((sum: number, lesson: any) => sum + (lesson.interactiveQuestions?.length || 0), 0)}</p>
                      <div className="max-h-36 overflow-y-auto space-y-1">
                        {bulkImportData.lessons.map((lesson: any, idx: number) => <div key={idx} className="text-xs border-b last:border-0 py-1"><strong>{idx + 1}. {lesson.title || 'بدون عنوان'}</strong><span className="text-slate-500"> — {lesson.interactiveQuestions?.length || 0} سؤال</span></div>)}
                      </div>
                      {bulkImportData.errors?.length > 0 && <div className="bg-rose-50 text-rose-800 rounded-lg p-2 text-xs space-y-1">{bulkImportData.errors.slice(0, 10).map((error: string, idx: number) => <p key={idx}>• {error}</p>)}</div>}
                      {bulkImportData.errors?.length === 0 && (
                        <>
                          <label className="block text-xs font-bold text-slate-700">إذا كان عنوان الدرس موجوداً مسبقاً:</label>
                          <select value={bulkImportMode} onChange={(e) => setBulkImportMode(e.target.value as 'skip' | 'update')} className="w-full border rounded-lg p-2 text-xs bg-white">
                            <option value="skip">تخطي الدرس الموجود (الأكثر أماناً)</option>
                            <option value="update">تحديث الشرح والأسئلة للدرس المطابق بالعنوان</option>
                          </select>
                          <button type="button" disabled={bulkImportSaving} onClick={() => void saveBulkImport(currentSub.id)} className="w-full bg-emerald-700 disabled:opacity-50 text-white rounded-xl py-2.5 text-xs font-black">{bulkImportSaving ? 'جارٍ التحقق والحفظ...' : 'تأكيد الاستيراد إلى هذه المادة'}</button>
                        </>
                      )}
                    </div>
                  )}
                  {bulkImportMessage && <p className={`text-xs font-bold ${bulkImportMessage.includes('لم يتم') || bulkImportMessage.includes('مشكلة') || bulkImportMessage.includes('خطأ') ? 'text-rose-700' : 'text-emerald-800'}`}>{bulkImportMessage}</p>}
                </div>
              )}

              {/* أ) الشروحات والتعاليل */}
              <div hidden={activeSubjectSection !== 'lessons'} className="bg-slate-50 p-3 sm:p-5 rounded-2xl border space-y-4">
                <h4 className="font-black text-slate-900 text-sm sm:text-base flex items-center gap-2">
                  <NoteIcon className="w-4 h-4 text-amber-600" /> الشروحات والتعاليل والملاحظات ({(currentSub.notes || []).length})
                </h4>
                <div className="space-y-4">
                  {filteredNotes.map((note: any, nIdx: number) => (
                    <div key={note.id} className="p-4 bg-white rounded-2xl border shadow-sm space-y-3 relative">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <h5 className="font-black text-xs sm:text-base" style={{ color: note.titleColor || '#0f172a', fontSize: note.titleFontSize || '18px' }}>💡 {note.title}</h5>
                          {note.isVip && <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-black">⭐ VIP</span>}
                        </div>
                        {isAdmin && <div className="flex items-center gap-1">
                          <button onClick={() => { setEditingNoteId(note.id); setEditNoteTitle(note.title || ''); setEditNoteContent(note.content || ''); window.setTimeout(() => { if (editNoteEditorRef.current) editNoteEditorRef.current.innerHTML = /<\/?[a-z][\s\S]*>/i.test(String(note.content || '')) ? safeLessonHtml(String(note.content || '')) : String(note.content || '').split('\n').map(line => `<p>${line}</p>`).join(''); }, 0); setEditNoteImage(note.image || ''); setEditNoteVip(!!note.isVip); setNoteFontSize(String(parseInt(note.fontSize || '17', 10))); setNoteTextColor(note.textColor || '#334155'); setNoteTitleColor(note.titleColor || '#0f172a'); setContentBold(!!note.contentBold); }} className="px-2 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-[10px] font-bold">✏️ تعديل الشرح</button>
                          <button onClick={async () => { if (!window.confirm('تأكيد حذف الشرح وكل الأسئلة التفاعلية التابعة له؟')) return; const updatedNotes = (currentSub.notes || []).filter((n: any) => n.id !== note.id); try { await updateDoc(doc(db, 'subjects', currentSub.id), { notes: updatedNotes }); const updatedSubs = subjects.map(s => s.id === currentSub.id ? { ...s, notes: updatedNotes } : s); setSubjects(updatedSubs); localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs); setSuccessMessage('تم حذف الشرح بنجاح'); setTimeout(() => setSuccessMessage(null), 2500); } catch (e) { alert('تعذر حذف الشرح، حاول مرة أخرى'); } }} className="px-2 py-1 bg-rose-50 text-rose-700 rounded-lg text-[10px] font-bold">🗑 حذف</button>
                        </div>}
                      </div>

                      <div className="leading-relaxed whitespace-pre-wrap" dir="rtl" style={{ color: note.textColor || '#334155', fontSize: note.fontSize || '17px', fontWeight: note.contentBold ? 700 : 400, lineHeight: 1.9 }} dangerouslySetInnerHTML={{ __html: /<\/?[a-z][\s\S]*>/i.test(String(note.content || '')) ? safeLessonHtml(String(note.content || '')) : safeLessonHtml(String(note.content || '').split('\n').map(line => `<p>${line}</p>`).join('')) }} />
                      {note.image && (
                        <div className="mt-2 h-48 w-full rounded-xl overflow-hidden border shadow-sm">
                          <img src={note.image} alt={note.title} className="w-full h-full object-cover" />
                        </div>
                      )}

                      {note.interactiveQuestions && note.interactiveQuestions.length > 0 && (
                        <div className="mt-3 p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2.5">
                          <div className="flex items-center justify-between">
                            <h6 className="text-[11px] font-black text-indigo-900 flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5 text-indigo-600" /> الأسئلة التفاعلية السريعة:
                            </h6>
                          </div>
                          {note.interactiveQuestions.map((iq: any, iqIdx: number) => {
                            const ansKey = `${note.id}_${iqIdx}`;
                            const userAns = studentInteractiveAnswers[ansKey] || '';
                            const isGraded = interactiveGradedStatus[ansKey];
                            const isWrittenType = ['definition','enumeration','reason','compare','explain','procedure','short_answer'].includes(iq.type);
                            const isCorrect = !isWrittenType && evaluateAnswerSmart(userAns, iq.correct, iq.type).isCorrect;

                            return (
                              <div key={iqIdx} className="bg-white p-3 rounded-lg border space-y-2 relative">
                                <div className="flex items-center justify-between">
                                  <div className="font-bold" style={{ color: iq.questionColor || '#1e293b', fontSize: iq.questionFontSize || '16px', lineHeight: 1.8 }}>س: {iq.q}</div>
                                  {isAdmin && (
                                    <div className="flex items-center gap-1">
                                      <button onClick={() => {
                                        setEditingInteractiveItem({ subjectId: currentSub.id, noteId: note.id, questionIndex: iqIdx, questionObj: iq });
                                        setEditInteractiveQText(iq.q);
                                        setEditInteractiveCorrect(iq.correct);
                                        setEditInteractiveOptions(Array.isArray(iq.options) ? [...iq.options] : ['', '', '', '']);
                                      }} className="p-1 bg-indigo-50 text-indigo-600 rounded text-[10px] cursor-pointer" title="تعديل السؤال"><Edit3 className="w-3 h-3" /></button>
                                      
                                      <button onClick={async () => {
                                        if (window.confirm('حذف هذا السؤال التفاعلي؟')) {
                                          const newIqList = note.interactiveQuestions.filter((_: any, idx: number) => idx !== iqIdx);
                                          const updatedNotes = currentSub.notes.map((n: any) => n.id === note.id ? { ...n, interactiveQuestions: newIqList } : n);
                                          await updateDoc(doc(db, 'subjects', currentSub.id), { notes: updatedNotes });
                                          setSubjects(subjects.map(s => s.id === currentSub.id ? {...s, notes: updatedNotes} : s));
                                        }
                                      }} className="p-1 text-rose-500 rounded text-[10px] cursor-pointer" title="حذف السؤال"><Trash2 className="w-3 h-3" /></button>
                                    </div>
                                  )}
                                </div>

                                {iq.type === 'mcq' || iq.type === 'true_false' ? (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    {iq.options.map((opt: string, oIdx: number) => (
                                      <label key={oIdx} className={`flex items-center gap-2 p-2 rounded border cursor-pointer text-xs font-bold transition-all ${userAns === opt ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50'}`}>
                                        <input type="radio" name={`iq_${ansKey}`} checked={userAns === opt} onChange={() => setStudentInteractiveAnswers({...studentInteractiveAnswers, [ansKey]: opt})} className="hidden" />
                                        <span style={{ fontSize: iq.questionFontSize || '16px' }}>{opt}</span>
                                      </label>
                                    ))}
                                  </div>
                                ) : (
                                  isWrittenType ? <textarea rows={3} value={userAns} onChange={(e) => setStudentInteractiveAnswers({...studentInteractiveAnswers, [ansKey]: e.target.value})} placeholder="اكتب إجابتك هنا..." className="w-full px-3 py-2 bg-slate-50 border rounded text-xs font-bold" /> :
                                  <input type="text" value={userAns} onChange={(e) => setStudentInteractiveAnswers({...studentInteractiveAnswers, [ansKey]: e.target.value})} placeholder="اكتب إجابتك هنا..." className="w-full px-3 py-1.5 bg-slate-50 border rounded text-xs font-bold" />
                                )}

                                <div className="flex items-center justify-between pt-1">
                                  <button onClick={() => { setInteractiveGradedStatus({...interactiveGradedStatus, [ansKey]: true}); if (!isWrittenType) { const normalizedUser = String(userAns).trim().toLowerCase(); const normalizedCorrect = String(iq.correct ?? '').trim().toLowerCase(); playSystemSound(normalizedUser && normalizedUser === normalizedCorrect ? 'correct' : 'wrong'); } }} className="px-3 py-1 bg-indigo-600 text-white rounded text-[10px] font-bold shadow cursor-pointer">
                                    {isWrittenType ? 'عرض الإجابة النموذجية' : 'تحقق ✓'}
                                  </button>
                                  {isGraded && (isWrittenType ? <div className="w-full text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2">الإجابة النموذجية: <span style={{ color: iq.answerColor || '#047857' }}>{iq.correct}</span></div> : <span className={`text-[10px] font-black ${isCorrect ? 'text-emerald-600' : 'text-rose-600'}`}>{isCorrect ? '✅ صحيحة بطل!' : <span>❌ خطأ (العبارة الصحيحة: <b style={{ color: iq.answerColor || '#047857', fontSize: iq.questionFontSize || '16px' }}>{iq.correct}</b>)</span>}</span>)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {isAdmin && (
                  <div className="bg-white p-4 rounded-xl border space-y-3 mt-3">
                    <h5 className="text-xs font-black text-slate-800">➕ إضافة شرح أو تعليل جديد (مع صورة توضيحية وسؤال تفاعلي):</h5>
                    <input type="text" value={newNoteChapter} onChange={(e) => setNewNoteChapter(e.target.value)} placeholder="الفصل (مثال: الفصل الأول)" className="w-full px-3 py-2 border rounded-xl text-xs font-bold" />
                    <input type="text" value={newNoteTitle} onChange={(e) => setNewNoteTitle(e.target.value)} placeholder="عنوان الشرح..." className="w-full px-3 py-2 border rounded-xl text-xs font-bold" />
                    <textarea value={newNoteContent} onChange={(e) => setNewNoteContent(e.target.value)} placeholder="النص التفصيلي..." className="w-full px-3 py-2 border rounded-xl text-sm font-bold min-h-28" />
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-xl border bg-slate-50 p-3">
                      <label className="text-xs font-bold">حجم نص الشرح<select value={noteFontSize} onChange={e => setNoteFontSize(e.target.value)} className="mt-1 w-full border rounded-lg p-2 bg-white"><option value="15">صغير</option><option value="17">متوسط</option><option value="19">كبير</option><option value="22">كبير جداً</option><option value="25">ضخم</option></select></label>
                      <label className="text-xs font-bold">لون نص الشرح<input type="color" value={noteTextColor} onChange={e => setNoteTextColor(e.target.value)} className="mt-1 w-full h-10 border rounded-lg bg-white" /></label>
                      <label className="text-xs font-bold">لون العنوان<input type="color" value={noteTitleColor} onChange={e => setNoteTitleColor(e.target.value)} className="mt-1 w-full h-10 border rounded-lg bg-white" /></label>
                      <label className="text-xs font-bold">حجم السؤال والاختيارات<select value={questionFontSize} onChange={e => setQuestionFontSize(e.target.value)} className="mt-1 w-full border rounded-lg p-2 bg-white"><option value="14">صغير</option><option value="16">متوسط</option><option value="18">كبير</option><option value="21">كبير جداً</option></select></label>
                      <label className="text-xs font-bold">لون السؤال<input type="color" value={questionTextColor} onChange={e => setQuestionTextColor(e.target.value)} className="mt-1 w-full h-10 border rounded-lg bg-white" /></label>
                      <label className="text-xs font-bold">لون الإجابة الصحيحة<input type="color" value={answerTextColor} onChange={e => setAnswerTextColor(e.target.value)} className="mt-1 w-full h-10 border rounded-lg bg-white" /></label>
                      <label className="col-span-2 sm:col-span-3 flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={contentBold} onChange={e => setContentBold(e.target.checked)} /> جعل نص الشرح عريضاً</label>
                    </div>
                    <input type="text" value={newNoteImage} onChange={(e) => setNewNoteImage(e.target.value)} placeholder="رابط صورة توضيحية للشرح (اختياري)..." className="w-full px-3 py-2 border rounded-xl text-xs font-mono" />
                    
                    <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-200 space-y-2">
                      <h6 className="text-xs font-black text-indigo-900">إرفاق سؤال تفاعلي سريع:</h6>
                      <div className="flex gap-2">
                        <select value={interactiveType} onChange={(e) => setInteractiveType(e.target.value as any)} className="px-2 py-1 bg-white border rounded text-xs font-bold">
                          <option value="mcq">اختيارات</option>
                          <option value="fill">فراغ</option>
                          <option value="true_false">صح وخطأ</option>
                          <option value="definition">عرّف</option>
                          <option value="enumeration">عدد</option>
                          <option value="reason">علّل</option>
                          <option value="compare">قارن</option>
                          <option value="explain">اشرح</option>
                          <option value="procedure">خطوات / تجربة</option>
                          <option value="short_answer">إجابة قصيرة</option>
                        </select>
                        <input type="text" value={interactiveQText} onChange={(e) => setInteractiveQText(e.target.value)} placeholder="نص السؤال التفاعلي..." className="flex-1 px-2 py-1 bg-white border rounded text-xs font-bold" />
                      </div>

                      {interactiveType === 'mcq' && (
                        <div className="grid grid-cols-2 gap-2">
                          {interactiveOptions.map((opt, oIdx) => (
                            <input key={oIdx} type="text" value={opt} onChange={(e) => {
                              const opts = [...interactiveOptions]; opts[oIdx] = e.target.value; setInteractiveOptions(opts);
                            }} placeholder={`الخيار ${oIdx+1}`} className="px-2 py-1 bg-white border rounded text-xs" />
                          ))}
                          <input type="text" value={interactiveCorrect} onChange={(e) => setInteractiveCorrect(e.target.value)} placeholder="الخيار الصحيح..." className="col-span-2 px-2 py-1 bg-emerald-50 border rounded text-xs font-bold text-emerald-900" />
                        </div>
                      )}

                      {interactiveType !== 'mcq' && interactiveType !== 'true_false' && (
                        <textarea rows={['fill'].includes(interactiveType) ? 1 : 3} value={interactiveFill} onChange={(e) => setInteractiveFill(e.target.value)} placeholder={interactiveType === 'fill' ? 'الإجابة بالفراغ...' : 'الإجابة النموذجية...'} className="w-full px-2 py-2 bg-emerald-50 border rounded text-xs font-bold text-emerald-900" />
                      )}

                      {interactiveType === 'true_false' && (
                        <div className="flex gap-4 text-xs font-bold items-center">
                          <span>الإجابة الصحيحة:</span>
                          <label><input type="radio" name="itf" checked={interactiveTf === 'صح'} onChange={() => setInteractiveTf('صح')} /> صح</label>
                          <label><input type="radio" name="itf" checked={interactiveTf === 'خطأ'} onChange={() => setInteractiveTf('خطأ')} /> خطأ</label>
                        </div>
                      )}

                      <button type="button" onClick={() => {
                        if (!interactiveQText) { alert('اكتب نص السؤال'); return; }
                        const qObj = {
                          type: interactiveType,
                          q: interactiveQText,
                          options: interactiveType === 'mcq' ? interactiveOptions : (interactiveType === 'true_false' ? ['صح', 'خطأ'] : []),
                          correct: interactiveType === 'mcq' ? interactiveCorrect : (interactiveType === 'true_false' ? interactiveTf : interactiveFill),
                          questionFontSize, questionColor: questionTextColor, answerColor: answerTextColor
                        };
                        setInteractiveList([...interactiveList, qObj]);
                        setInteractiveQText(''); setInteractiveCorrect(''); setInteractiveFill('');
                        alert('✅ تم إضافة السؤال للقائمة!');
                      }} className="px-3 py-1.5 bg-slate-900 text-white rounded text-xs font-bold cursor-pointer">
                        + إضافة السؤال للقائمة ({interactiveList.length} مضافة)
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-xl border font-bold text-xs cursor-pointer">
                        <input type="checkbox" checked={newNoteVip} onChange={(e) => setNewNoteVip(e.target.checked)} className="w-4 h-4 text-amber-600 rounded" />
                        <span>شرح خاص بـ VIP؟</span>
                      </label>
                    </div>

                    <button onClick={async () => {
                      if (!newNoteTitle || !newNoteContent) return;
                      const newNoteObj = { 
                        id: Date.now().toString(), 
                        title: newNoteTitle, chapterName: newNoteChapter.trim() || 'شروحات غير مصنفة',
                        content: newNoteContent, 
                        fontSize: `${noteFontSize}px`, textColor: noteTextColor, titleColor: noteTitleColor, titleFontSize: '18px', contentBold,
                        image: newNoteImage, 
                        isVip: newNoteVip,
                        interactiveQuestions: interactiveList
                      };
                      const updatedNotes = [...(currentSub.notes || []), newNoteObj];
                      await updateDoc(doc(db, 'subjects', currentSub.id), { notes: updatedNotes });
                      setSubjects(subjects.map(s => s.id === currentSub.id ? {...s, notes: updatedNotes} : s));
                      setNewNoteTitle(''); setNewNoteContent(''); setNewNoteImage(''); setNewNoteVip(false); setInteractiveList([]);
                      setSuccessMessage('تم نشر الشرح والصورة والأسئلة بنجاح!');
                      setTimeout(() => setSuccessMessage(null), 3000);
                    }} className="w-full py-2.5 bg-amber-600 text-white rounded-xl text-xs font-bold shadow cursor-pointer">
                      نشر الشرح في المادة
                    </button>
                  </div>
                )}
              </div>

              {/* ب) الفيديوهات الشارحة (مع زر التعديل والـ VIP) */}
              <div hidden={activeSubjectSection !== 'videos'} className="bg-slate-50 p-4 sm:p-5 rounded-2xl border space-y-4">
                <h4 className="font-black text-slate-900 text-sm sm:text-base flex items-center gap-2">
                  <Video className="w-4 h-4 text-indigo-600" /> الدروس المرئية ({filteredVideos.length})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredVideos.map((vid: any) => (
                    <div key={vid.id} className="p-3.5 bg-white rounded-xl border flex items-center justify-between shadow-sm flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">▶</div>
                        <div>
                          <span className="font-bold text-slate-800 text-xs block">{vid.title}</span>
                          <span className="text-[10px] text-slate-500">{vid.duration} {vid.isVip ? '• ⭐ VIP' : ''}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {vid.isVip && !isVipActive && isAdmin === false ? (
                          <button onClick={() => setVipModalItem(vid)} className="px-3 py-1.5 bg-amber-500 text-white rounded-lg text-xs font-bold cursor-pointer">قفل VIP 🔒</button>
                        ) : (
                          <button onClick={() => { setActiveVideoUrl(getYouTubePlayerUrl(vid.url)); }} className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold shadow cursor-pointer">تشغيل</button>
                        )}
                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <button onClick={() => {
                              setEditingVideoItem({ subjectId: currentSub.id, video: vid });
                              setEditVideoTitle(vid.title);
                              setEditVideoUrl(vid.url);
                              setEditVideoVip(vid.isVip || false);
                            }} className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs cursor-pointer" title="تعديل الفيديو"><Edit3 className="w-3.5 h-3.5" /></button>
                            <button onClick={async () => {
                              const updatedVids = currentSub.videos.filter((v: any) => v.id !== vid.id);
                              await updateDoc(doc(db, 'subjects', currentSub.id), { videos: updatedVids });
                              setSubjects(subjects.map(s => s.id === currentSub.id ? {...s, videos: updatedVids} : s));
                            }} className="text-rose-500 p-1 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {isAdmin && (
                  <div className="bg-white p-3 rounded-xl border space-y-2 mt-2">
                    <h5 className="text-xs font-black text-slate-800">➕ إضافة فيديو جديد (مع دعم VIP):</h5>
                    <input type="text" value={newVideoTitle} onChange={(e) => setNewVideoTitle(e.target.value)} placeholder="عنوان الفيديو..." className="w-full px-3 py-1.5 border rounded-lg text-xs font-bold" />
                    <input type="text" value={newVideoUrl} onChange={(e) => setNewVideoUrl(e.target.value)} placeholder="رابط يوتيوب..." className="w-full px-3 py-1.5 border rounded-lg text-xs font-mono" />
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1 text-xs font-bold cursor-pointer">
                        <input type="checkbox" checked={newVideoVip} onChange={(e) => setNewVideoVip(e.target.checked)} className="w-4 h-4" />
                        <span>فيديو خاص بـ VIP؟</span>
                      </label>
                    </div>
                    <button onClick={async () => {
                      if (!newVideoTitle || !newVideoUrl) return;
                      const formattedUrl = formatYouTubeUrl(newVideoUrl);
                      const newVidObj = { id: Date.now().toString(), title: newVideoTitle, url: formattedUrl, duration: '45 دقيقة', isVip: newVideoVip };
                      const updatedVids = [...(currentSub.videos || []), newVidObj];
                      await updateDoc(doc(db, 'subjects', currentSub.id), { videos: updatedVids });
                      setSubjects(subjects.map(s => s.id === currentSub.id ? {...s, videos: updatedVids} : s));
                      setNewVideoTitle(''); setNewVideoUrl(''); setNewVideoVip(false);
                      setSuccessMessage('تم نشر الفيديو بنجاح!');
                      setTimeout(() => setSuccessMessage(null), 3000);
                    }} className="w-full py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold cursor-pointer">+ نشر الفيديو</button>
                  </div>
                )}
              </div>

              {/* ج) ملازم PDF (مع زر التعديل والـ VIP) */}
              <div hidden={activeSubjectSection !== 'booklets'} className="bg-slate-50 p-4 sm:p-5 rounded-2xl border space-y-4">
                <h4 className="font-black text-slate-900 text-sm sm:text-base flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-600" /> ملازم الـ PDF ({filteredBooklets.length})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredBooklets.map((book: any) => (
                    <div key={book.id} className="p-3.5 bg-white rounded-xl border flex items-center justify-between shadow-sm flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs flex-shrink-0">📄</div>
                        <div>
                          <span className="font-bold text-slate-800 text-xs block">{book.title}</span>
                          <span className="text-[10px] text-slate-500">{book.size} {book.isVip ? '• ⭐ VIP' : ''}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {book.isVip && !isVipActive && isAdmin === false ? (
                          <button onClick={() => setVipModalItem(book)} className="px-3 py-1.5 bg-amber-500 text-white rounded-lg text-xs font-bold cursor-pointer">قفل VIP 🔒</button>
                        ) : (
                          <button onClick={() => { setPdfLoading(true); setPdfLoadFailed(false); setActivePdfUrl(book.url); }} className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold shadow cursor-pointer">قراءة 👁️</button>
                        )}
                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <button onClick={() => {
                              setEditingBookletItem({ subjectId: currentSub.id, booklet: book });
                              setEditBookletTitle(book.title);
                              setEditBookletUrl(book.url);
                              setEditBookletVip(book.isVip || false);
                            }} className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs cursor-pointer" title="تعديل الملزمة"><Edit3 className="w-3.5 h-3.5" /></button>
                            <button onClick={async () => {
                              const updatedBooks = currentSub.booklets.filter((b: any) => b.id !== book.id);
                              await updateDoc(doc(db, 'subjects', currentSub.id), { booklets: updatedBooks });
                              setSubjects(subjects.map(s => s.id === currentSub.id ? {...s, booklets: updatedBooks} : s));
                            }} className="text-rose-500 p-1 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {isAdmin && (
                  <div className="bg-white p-3 rounded-xl border space-y-2 mt-2">
                    <h5 className="text-xs font-black text-slate-800">➕ إضافة ملزمة PDF جديدة (مع دعم VIP):</h5>
                    <input type="text" value={newBookletTitle} onChange={(e) => setNewBookletTitle(e.target.value)} placeholder="عنوان الملزمة..." className="w-full px-3 py-1.5 border rounded-lg text-xs font-bold" />
                    <input type="text" value={newBookletUrl} onChange={(e) => setNewBookletUrl(e.target.value)} placeholder="رابط الـ PDF..." className="w-full px-3 py-1.5 border rounded-lg text-xs font-mono" />
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1 text-xs font-bold cursor-pointer">
                        <input type="checkbox" checked={newBookletVip} onChange={(e) => setNewBookletVip(e.target.checked)} className="w-4 h-4" />
                        <span>ملزمة خاصة بـ VIP؟</span>
                      </label>
                    </div>
                    <button onClick={async () => {
                      if (!newBookletTitle || !newBookletUrl) return;
                      const newBookObj = { id: Date.now().toString(), title: newBookletTitle, url: newBookletUrl, size: '15 MB', isVip: newBookletVip };
                      const updatedBooks = [...(currentSub.booklets || []), newBookObj];
                      await updateDoc(doc(db, 'subjects', currentSub.id), { booklets: updatedBooks });
                      setSubjects(subjects.map(s => s.id === currentSub.id ? {...s, booklets: updatedBooks} : s));
                      setNewBookletTitle(''); setNewBookletUrl(''); setNewBookletVip(false);
                      setSuccessMessage('تم نشر الملزمة بنجاح!');
                      setTimeout(() => setSuccessMessage(null), 3000);
                    }} className="w-full py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold cursor-pointer">+ نشر الملزمة</button>
                  </div>
                )}
              </div>

              <style>{`.library-rich-preview h1,.library-rich-preview h2,.library-rich-preview h3{font-weight:900;color:#172554;margin:12px 0 6px}.library-rich-preview h1{font-size:1.35rem}.library-rich-preview h2{font-size:1.15rem;border-right:4px solid #d97706;padding-right:9px}.library-rich-preview h3{font-size:1rem}.library-rich-preview strong{font-weight:900;color:#0f172a}.library-rich-preview em{font-style:italic}.library-rich-preview mark{background:#fef08a;color:#713f12;padding:1px 4px;border-radius:4px}.library-rich-preview code{background:#e2e8f0;padding:2px 5px;border-radius:4px}.library-rich-preview .library-blue{color:#1d4ed8;font-weight:800}.library-rich-preview .library-green{color:#047857;font-weight:800}.library-rich-preview .library-red{color:#be123c;font-weight:800}.library-rich-preview .library-bullet{padding-right:12px;color:#334155}.library-rich-preview .library-spacer{height:8px}`}</style>
              {/* مكتبة النابغة الوزارية وأوراق الشرح - إضافة مستقلة لا تغيّر الأقسام القديمة */}
              <div hidden={activeSubjectSection !== 'library'} className="rounded-3xl border border-amber-200 bg-gradient-to-br from-slate-950 via-blue-950 to-amber-950 p-4 sm:p-6 space-y-5 text-right">
                <div className="rounded-2xl border border-amber-300/40 bg-white/10 p-5 text-white">
                  <div className="text-xs font-black tracking-wide text-amber-300">مكتبة النابغة التعليمية</div>
                  <h4 className="mt-2 text-xl sm:text-2xl font-black">الوزاريات وأوراق الشرح</h4>
                  <p className="mt-2 text-xs sm:text-sm text-slate-200">محتوى مرتب حسب الفصل، مع قراءة داخل المنصة ونسخة قابلة للطباعة أو PDF.</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-[10px] font-bold"><span className="rounded-full bg-amber-400/20 px-3 py-1 text-amber-200">كحلي وذهبي</span><span className="rounded-full bg-white/10 px-3 py-1">حسب الفصل</span><span className="rounded-full bg-white/10 px-3 py-1">قراءة وطباعة</span></div>
                </div>
                {isAdmin && (
                  <div id="nabigha-library-editor" className="rounded-2xl border border-amber-300/40 bg-white p-4 space-y-3">
                    <h5 className="font-black text-slate-900">{editingLibraryId ? "✏️ تعديل محتوى المكتبة" : "＋ إضافة محتوى جديد للمكتبة"}</h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input value={newLibraryTitle} onChange={e=>setNewLibraryTitle(e.target.value)} placeholder="عنوان السؤال أو ورقة الشرح" className="rounded-xl border p-3 text-xs font-bold" />
                      <input value={newLibraryChapter} onChange={e=>setNewLibraryChapter(e.target.value)} placeholder="الفصل (مثال: الفصل الأول)" className="rounded-xl border p-3 text-xs font-bold" />
                      <select value={newLibraryKind} onChange={e=>setNewLibraryKind(e.target.value as 'ministerial'|'worksheet')} className="rounded-xl border p-3 text-xs font-bold"><option value="ministerial">سؤال وزاري</option><option value="worksheet">ورقة شرح / ملزمة فصل</option></select>
                      <input value={newLibraryYear} onChange={e=>setNewLibraryYear(e.target.value)} placeholder="السنة (مثال: 2025) - اختياري" className="rounded-xl border p-3 text-xs font-bold" />
                      <input value={newLibraryRound} onChange={e=>setNewLibraryRound(e.target.value)} placeholder="الدور (الأول / الثاني / تمهيدي)" className="rounded-xl border p-3 text-xs font-bold" />
                      <input value={newLibraryPdfUrl} onChange={e=>setNewLibraryPdfUrl(e.target.value)} placeholder="رابط PDF اختياري" className="rounded-xl border p-3 text-xs" dir="ltr" />
                      <input value={newLibraryImageUrl} onChange={e=>setNewLibraryImageUrl(e.target.value)} placeholder="رابط صورة توضيحية (https://...) اختياري" className="rounded-xl border p-3 text-xs" dir="ltr" />
                    </div>
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                      <div className="flex flex-wrap items-center gap-2 border-b bg-white p-2">
                        <span className="ml-auto px-2 text-[11px] font-black text-slate-500">محرر التنسيق</span>
                        <button type="button" onClick={()=>insertLibraryFormat('**')} className="rounded-lg border px-3 py-2 text-xs font-black hover:bg-amber-50" title="خط عريض">B عريض</button>
                        <button type="button" onClick={()=>insertLibraryFormat('*')} className="rounded-lg border px-3 py-2 text-xs italic hover:bg-amber-50" title="خط مائل">مائل</button>
                        <button type="button" onClick={()=>insertLibraryFormat('==')} className="rounded-lg border px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-50">تمييز</button>
                        <button type="button" onClick={()=>insertLibraryFormat('## ', '')} className="rounded-lg border px-3 py-2 text-xs font-black hover:bg-amber-50">عنوان</button>
                        <button type="button" onClick={()=>insertLibraryFormat('- ', '')} className="rounded-lg border px-3 py-2 text-xs font-bold hover:bg-amber-50">• قائمة</button>
                        <button type="button" onClick={()=>insertLibraryFormat('__')} className="rounded-lg border px-3 py-2 text-xs font-bold underline hover:bg-amber-50">تسطير</button>
                        <button type="button" onClick={()=>insertLibraryFormat('{{blue}}', '{{/blue}}')} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-black text-blue-700">أزرق</button>
                        <button type="button" onClick={()=>insertLibraryFormat('{{green}}', '{{/green}}')} className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">أخضر</button>
                        <button type="button" onClick={()=>insertLibraryFormat('{{red}}', '{{/red}}')} className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-black text-rose-700">أحمر</button>
                      </div>
                      <textarea ref={libraryContentRef} value={newLibraryContent} onChange={e=>setNewLibraryContent(e.target.value)} rows={9} placeholder="اكتب الشرح أو السؤال والحل... حدد النص ثم اختر تنسيقاً من الشريط.
**نص عريض** · *نص مائل* · ==معلومة مهمة==
## عنوان فرعي
- نقطة مهمة" className="w-full bg-white p-4 text-sm leading-8 font-medium outline-none" />
                      <div className="border-t bg-slate-50 p-3">
                        <div className="mb-2 text-[10px] font-black text-slate-500">معاينة مباشرة</div>
                        <div className="library-rich-preview rounded-xl bg-white p-4 text-sm leading-8 text-slate-800" dangerouslySetInnerHTML={{__html:renderLibraryMarkup(newLibraryContent || 'ستظهر معاينة تنسيق الشرح هنا...')}} />
                        {safeLibraryImageUrl(newLibraryImageUrl) && <img src={safeLibraryImageUrl(newLibraryImageUrl)} alt="معاينة الصورة المرفقة" className="mt-3 block w-full max-h-[75vh] object-contain" />}
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700"><input type="checkbox" checked={newLibraryVip} onChange={e=>setNewLibraryVip(e.target.checked)} /> محتوى VIP</label>
                    <button disabled={librarySaving || !newLibraryTitle.trim() || (!newLibraryContent.trim() && !newLibraryPdfUrl.trim())} onClick={async()=>{
                      if (!newLibraryTitle.trim() || (!newLibraryContent.trim() && !newLibraryPdfUrl.trim())) return;
                      setLibrarySaving(true);
                      try {
                        const existingItems = currentSub.libraryItems || [];
                        const baseItem = { title: newLibraryTitle.trim(), imageUrl: safeLibraryImageUrl(newLibraryImageUrl), chapter: newLibraryChapter.trim() || 'غير محدد', kind: newLibraryKind, year: newLibraryYear.trim(), round: newLibraryRound.trim(), content: newLibraryContent.trim(), pdfUrl: newLibraryPdfUrl.trim(), isVip: newLibraryVip };
                        const updatedItems = editingLibraryId
                          ? existingItems.map((entry:any) => entry.id === editingLibraryId ? { ...entry, ...baseItem, updatedAt: new Date().toISOString() } : entry)
                          : [...existingItems, { id: Date.now().toString(), ...baseItem, createdAt: new Date().toISOString() }];
                        await updateDoc(doc(db, 'subjects', currentSub.id), { libraryItems: updatedItems });
                        setSubjects(subjects.map(s => s.id === currentSub.id ? {...s, libraryItems: updatedItems} : s));
                        resetLibraryEditor();
                        setSuccessMessage(editingLibraryId ? 'تم تحديث محتوى المكتبة.' : 'تمت إضافة المحتوى إلى مكتبة النابغة.'); setTimeout(()=>setSuccessMessage(null),3000);
                      } catch (error) { console.error('Nabigha library save failed:', error); alert('تعذرت الإضافة. تحقق من اتصال Firestore وصلاحيات الكتابة.'); }
                      finally { setLibrarySaving(false); }
                    }} className="w-full rounded-xl bg-gradient-to-l from-amber-600 to-yellow-500 p-3 text-xs font-black text-white disabled:opacity-50">{librarySaving ? 'جارٍ الحفظ...' : editingLibraryId ? 'حفظ التعديلات' : 'حفظ في مكتبة النابغة'}</button>
                    {editingLibraryId && <button type="button" onClick={resetLibraryEditor} className="w-full rounded-xl border border-slate-300 bg-slate-100 p-3 text-xs font-black text-slate-700">إلغاء التعديل</button>}
                  </div>
                )}
                {(() => {
                  const entries = (currentSub.libraryItems || []).filter((item:any) => isAdmin || !item.isVip || isVipActive);
                  const chapters = Array.from(new Set(entries.map((item:any)=>item.chapter || 'غير محدد')));
                  if (!entries.length) return <div className="rounded-2xl bg-white p-8 text-center text-sm font-bold text-slate-500">لا توجد مواد في المكتبة لهذا الفصل حالياً. يمكن للإدارة إضافة أول محتوى من النموذج أعلاه.</div>;
                  return <div className="space-y-4">{chapters.map((chapter:any)=><section key={chapter} className="rounded-2xl bg-white p-4 space-y-3"><h5 className="border-b border-amber-200 pb-2 font-black text-slate-900">📚 {chapter}</h5><div className="grid grid-cols-1 lg:grid-cols-2 gap-3">{entries.filter((item:any)=>item.chapter===chapter).map((item:any)=><article key={item.id} className="rounded-xl border border-slate-200 p-4 space-y-3"><div className="flex items-start justify-between gap-2"><div><span className="text-[10px] font-black text-amber-700">{item.kind==='ministerial'?'سؤال وزاري':'ورقة شرح / ملزمة'}</span><h6 className="mt-1 font-black text-slate-900 text-sm">{item.title}</h6><p className="mt-1 text-[10px] text-slate-500">{[item.year,item.round].filter(Boolean).join(' · ') || 'محتوى تعليمي'}</p></div>{item.isVip && <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-black text-amber-800">VIP</span>}</div>
                    {item.imageUrl && safeLibraryImageUrl(item.imageUrl) && <img src={safeLibraryImageUrl(item.imageUrl)} alt={item.title} className="block w-full max-h-[80vh] object-contain" loading="lazy" />}
                    {item.content && <div className="library-rich-preview w-full bg-white p-4 text-base leading-9 text-slate-800" dangerouslySetInnerHTML={{__html:renderLibraryMarkup(item.content)}} />}
                    <div className="flex flex-wrap gap-2"><button onClick={()=>setReadingLibraryItem(item)} className="rounded-lg bg-blue-900 px-3 py-2 text-[10px] font-bold text-white">📖 قراءة كاملة</button><button onClick={()=>speakLibraryItem(item)} className="rounded-lg bg-emerald-700 px-3 py-2 text-[10px] font-bold text-white">🔊 قراءة صوتية</button><button onClick={()=>{const safe=(value:any)=>String(value||'').replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c)); const w=window.open('','_blank','width=900,height=700'); if(!w){alert('اسمح بفتح النوافذ المنبثقة لعرض الورقة.');return;} w.document.write(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>${safe(item.title)}</title><style>body{font-family:Arial,sans-serif;margin:40px;color:#172554;line-height:2}header{background:#172554;color:#facc15;padding:22px;border-radius:14px;text-align:center}main{white-space:pre-wrap;font-size:17px;padding:25px;border:1px solid #ddd;margin-top:20px}small{color:#64748b}</style><header><h1>النابغة التعليمية</h1><h2>${safe(item.title)}</h2><small>${safe(currentSub.name)} — ${safe(chapter)}</small></header>${safeLibraryImageUrl(item.imageUrl||'') ? `<img src="${safeLibraryImageUrl(item.imageUrl||'')}" style="display:block;max-width:100%;max-height:420px;margin:24px auto;object-fit:contain"/>` : ''}<main>${renderLibraryMarkup(item.content||'')}</main><script>window.onload=()=>window.print()<\/script></html>`);w.document.close();}} className="rounded-lg bg-slate-900 px-3 py-2 text-[10px] font-bold text-white">🖨️ طباعة / حفظ PDF</button>{item.pdfUrl && <button onClick={()=>window.open(item.pdfUrl,'_blank','noopener,noreferrer')} className="rounded-lg bg-amber-600 px-3 py-2 text-[10px] font-bold text-white">📄 فتح PDF</button>}{isAdmin && <button onClick={()=>beginEditLibraryItem(item)} className="rounded-lg bg-amber-100 px-3 py-2 text-[10px] font-bold text-amber-900">تعديل</button>}{isAdmin && <button onClick={async()=>{if(!window.confirm('حذف هذا المحتوى من المكتبة؟'))return;const updatedItems=(currentSub.libraryItems||[]).filter((x:any)=>x.id!==item.id);await updateDoc(doc(db,'subjects',currentSub.id),{libraryItems:updatedItems});setSubjects(subjects.map(s=>s.id===currentSub.id?{...s,libraryItems:updatedItems}:s));}} className="rounded-lg bg-rose-50 px-3 py-2 text-[10px] font-bold text-rose-700">حذف</button>}</div>
                  </article>)}</div></section>)}</div>;
                })()}
                {readingLibraryItem && (
                  <div className="fixed inset-0 z-[9999] flex flex-col bg-white text-right" dir="rtl" role="dialog" aria-modal="true" aria-label="قارئ مكتبة النابغة">
                    <div className="flex shrink-0 items-center gap-2 bg-gradient-to-l from-slate-950 via-blue-950 to-amber-900 px-3 py-3 text-white shadow-lg">
                      <button onClick={()=>{stopLibraryReading();setReadingLibraryItem(null);}} className="rounded-lg bg-white/15 px-3 py-2 text-sm font-black">✕ إغلاق</button>
                      <div className="min-w-0 flex-1"><div className="truncate text-sm font-black">{readingLibraryItem.title}</div><div className="text-[10px] text-amber-200">{currentSub.name} · {readingLibraryItem.chapter}</div></div>
                      <button onClick={()=>speakLibraryItem(readingLibraryItem)} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-black">🔊 استمع</button>
                      <button onClick={stopLibraryReading} className="rounded-lg bg-white/15 px-3 py-2 text-xs font-black">إيقاف</button>
                    </div>
                    <div className="flex shrink-0 items-center justify-between border-b bg-slate-50 px-4 py-2 text-xs">
                      <span className="font-bold text-slate-600">وضع القراءة · ملء الشاشة</span>
                      <div className="flex items-center gap-2"><button onClick={()=>setLibraryFontScale(v=>Math.max(.8,v-.1))} className="rounded-lg border bg-white px-3 py-1 font-black">A−</button><button onClick={()=>setLibraryFontScale(v=>Math.min(1.6,v+.1))} className="rounded-lg border bg-white px-3 py-1 font-black">A+</button></div>
                    </div>
                    <main className="min-h-0 flex-1 overflow-y-auto bg-white pb-16">
                      {safeLibraryImageUrl(readingLibraryItem.imageUrl || '') && <img src={safeLibraryImageUrl(readingLibraryItem.imageUrl || '')} alt={readingLibraryItem.title} className="block h-auto w-full object-contain" />}
                      {readingLibraryItem.content && <article className="library-rich-preview mx-auto w-full max-w-4xl px-4 py-6 text-slate-900 sm:px-8" style={{fontSize:`${16*libraryFontScale}px`,lineHeight:2.1}} dangerouslySetInnerHTML={{__html:renderLibraryMarkup(readingLibraryItem.content)}} />}
                      {readingLibraryItem.pdfUrl && <div className="px-4 pb-8"><a href={readingLibraryItem.pdfUrl} target="_blank" rel="noreferrer" className="block rounded-xl bg-amber-600 p-4 text-center font-black text-white">فتح ملف PDF الأصلي</a></div>}
                    </main>
                  </div>
                )}
              </div>

              {/* د) الامتحانات (مع خاصية الاستيراد السريع للأسئلة التفاعلية المضافة سابقاً) */}
              <div hidden={activeSubjectSection !== 'exams'} className="bg-slate-50 p-4 sm:p-5 rounded-2xl border space-y-4">
                <h4 className="font-black text-slate-900 text-sm sm:text-base flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-indigo-600" /> الامتحانات المتاحة ({currentSub.quizzes?.length || 0})
                </h4>
                <div className="space-y-2">
                  {currentSub.quizzes?.filter((quiz: any) => isAdmin || quiz.isActive !== false).map((quiz: any) => (
                    <div key={quiz.id} className="p-3.5 bg-white rounded-xl border flex items-center justify-between shadow-sm flex-wrap gap-2">
                      <span className="font-bold text-slate-800 text-xs sm:text-sm">
                        📝 {quiz.title} {quiz.type === 'html' ? '· ملف HTML' : `(${quiz.durationMinutes || 15} دقيقة) · الأسئلة: ${quiz.questions?.length || 0}`} {quiz.isVip && '⭐ VIP'} {quiz.isActive === false && '· معطّل'}
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {quiz.isVip && !isVipActive && isAdmin === false ? (
                          <button onClick={() => setVipModalItem(quiz)} className="px-3 py-1.5 bg-amber-500 text-white rounded-lg text-xs font-bold cursor-pointer">قفل VIP 🔒</button>
                        ) : (
                          <button onClick={() => {
                            if (!loggedStudent && !isAdmin) { setShowStudentAuthModal(true); return; }
                            if (quiz.type === 'html' || quiz.htmlContent) setActiveQuiz(quiz);
                            else { setActiveQuiz(quiz); setTimeLeft((quiz.durationMinutes || 15) * 60); setTimerActive(true); }
                          }} className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold shadow cursor-pointer">
                            {quiz.type === 'html' ? 'فتح داخل المنصة ↗' : 'بدء الامتحان 🚀'}
                          </button>
                        )}
                        {isAdmin && (
                          <div className="flex items-center gap-1 flex-wrap">
                            {quiz.type === 'html' || quiz.htmlContent ? (
                              <>
                                <button onClick={() => {
                                  const title = window.prompt('تعديل عنوان الاختبار:', quiz.title);
                                  if (title !== null && title.trim()) handleUpdateHtmlQuiz(currentSub.id, quiz.id, { title: title.trim() });
                                }} className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs" title="تعديل الاسم"><Edit3 className="w-3.5 h-3.5" /></button>
                                <button onClick={() => handleUpdateHtmlQuiz(currentSub.id, quiz.id, { isVip: !quiz.isVip })} className={`px-2 py-1 rounded-lg text-[10px] font-black ${quiz.isVip ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-700'}`}>
                                  {quiz.isVip ? 'VIP مفعّل' : 'تفعيل VIP'}
                                </button>
                                <button onClick={() => handleUpdateHtmlQuiz(currentSub.id, quiz.id, { isActive: quiz.isActive === false })} className={`px-2 py-1 rounded-lg text-[10px] font-black ${quiz.isActive === false ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>
                                  {quiz.isActive === false ? 'تفعيل' : 'إيقاف'}
                                </button>
                                <button onClick={async () => {
                                  if (!window.confirm('حذف ملف الاختبار نهائياً؟')) return;
                                  const updatedQuizzes = (currentSub.quizzes || []).filter((q: any) => q.id !== quiz.id);
                                  try {
                                    await updateDoc(doc(db, 'subjects', currentSub.id), { quizzes: updatedQuizzes });
                                    const updatedSubs = subjects.map((sub: any) => sub.id === currentSub.id ? { ...sub, quizzes: updatedQuizzes } : sub);
                                    setSubjects(updatedSubs);
                                    localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs);
                                  } catch (error) { alert('تعذر حذف الاختبار.'); }
                                }} className="text-rose-500 p-1" title="حذف"><Trash2 className="w-4 h-4" /></button>
                              </>
                            ) : (
                              <>
                                <button onClick={() => {
                                  setEditingQuizItem({ subjectId: currentSub.id, quiz });
                                  setEditQuizTitle(quiz.title);
                                  setEditQuizDuration(quiz.durationMinutes || 15);
                                  setEditQuizQuestions(quiz.questions || []);
                                }} className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs" title="تعديل"><Edit3 className="w-3.5 h-3.5" /></button>
                                <button onClick={async () => {
                                  if (!window.confirm('حذف الامتحان؟')) return;
                                  const updatedQuizzes = currentSub.quizzes.filter((q: any) => q.id !== quiz.id);
                                  await updateDoc(doc(db, 'subjects', currentSub.id), { quizzes: updatedQuizzes });
                                  const updatedSubs = subjects.map((sub: any) => sub.id === currentSub.id ? {...sub, quizzes: updatedQuizzes} : sub);
                                  setSubjects(updatedSubs);
                                  localStorage.setItem('nabough_cached_subjects', JSON.stringify(updatedSubs)); void saveSubjectsOffline(updatedSubs);
                                }} className="text-rose-500 p-1"><Trash2 className="w-4 h-4" /></button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {(!currentSub.quizzes || currentSub.quizzes.length === 0) && (
                    <p className="text-xs text-slate-500 text-center py-3 font-bold">لا توجد امتحانات منشورة حتى الآن.</p>
                  )}
                </div>

                {isAdmin && (
                  <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-200 space-y-3 mt-3">
                    <h5 className="text-sm font-black text-indigo-950">📤 رفع اختبار HTML جاهز</h5>
                    <input type="text" value={htmlQuizTitle} onChange={(e) => setHtmlQuizTitle(e.target.value)} placeholder="عنوان الاختبار (مثال: امتحان نصف السنة)" className="w-full px-3 py-2 border rounded-xl text-xs font-bold bg-white" />
                    <input type="file" accept=".html,.htm,text/html" onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (!/\.html?$/i.test(file.name)) { alert('اختر ملف HTML فقط.'); e.target.value = ''; return; }
                      if (file.size > 500 * 1024) { alert('حجم الملف يجب أن يكون أقل من 500 كيلوبايت.'); e.target.value = ''; return; }
                      const reader = new FileReader();
                      reader.onload = () => {
                        setHtmlQuizContent(String(reader.result || ''));
                        setHtmlQuizFileName(file.name);
                        if (!htmlQuizTitle.trim()) setHtmlQuizTitle(file.name.replace(/\.html?$/i, ''));
                      };
                      reader.onerror = () => alert('تعذرت قراءة الملف.');
                      reader.readAsText(file, 'UTF-8');
                    }} className="w-full px-3 py-2 border rounded-xl text-xs bg-white" />
                    {htmlQuizFileName && <p className="text-xs text-emerald-700 font-bold">تم اختيار الملف: {htmlQuizFileName}</p>}
                    <label className="flex items-center gap-2 p-2 bg-amber-50 border border-amber-200 rounded-lg text-xs font-bold text-amber-900">
                      <input type="checkbox" checked={htmlQuizVip} onChange={(e) => setHtmlQuizVip(e.target.checked)} className="w-4 h-4" />
                      جعل الاختبار للمشتركين VIP فقط
                    </label>
                    <p className="text-[11px] text-slate-600">يُحفظ محتوى HTML داخل بيانات المادة في Firestore ويُعرض داخل المنصة. الحد الأقصى للملف 500KB.</p>
                    <button type="button" disabled={htmlQuizSaving} onClick={() => handleSaveHtmlQuiz(currentSub.id)} className="w-full py-2.5 bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs">
                      {htmlQuizSaving ? 'جارٍ الحفظ...' : 'حفظ ونشر اختبار HTML داخل المادة'}
                    </button>
                  </div>
                )}

                {isAdmin && (
                  <div className="bg-white p-4 rounded-xl border space-y-3 mt-3">
                    <h5 className="text-xs font-black text-slate-800">🛠️ صياغة امتحان جديد (مع الاستيراد السريع للأسئلة التفاعلية):</h5>
                    <input type="text" value={quizTitle} onChange={(e) => setQuizTitle(e.target.value)} placeholder="عنوان الامتحان..." className="w-full px-3 py-2 border rounded-xl text-xs font-bold" />
                    
                    {/* استيراد بنك الأسئلة الوزارية إلى منشئ الامتحان نفسه */}
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                      <label className="block text-xs font-black text-amber-900">🏛️ استيراد بنك الأسئلة الوزارية (JSON)</label>
                      <input
                        type="file"
                        accept=".json,application/json"
                        disabled={ministerialBankLoading}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void parseMinisterialBankFile(file);
                          e.currentTarget.value = '';
                        }}
                        className="w-full text-xs bg-white border rounded-lg p-2"
                      />
                      {ministerialBankFileName && <p className="text-[11px] text-slate-600">الملف: {ministerialBankFileName}</p>}
                      {ministerialBankLoading && <p className="text-xs font-bold text-indigo-700">جارٍ قراءة بنك الأسئلة...</p>}
                      {ministerialBankMessage && <p className="text-xs font-bold text-slate-700" role="status">{ministerialBankMessage}</p>}
                      {ministerialBankData?.length > 0 && (
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <span className="text-xs font-bold text-amber-900">تم العثور على {ministerialBankData.length} سؤالاً وزارياً</span>
                          <button type="button" onClick={addMinisterialBankToCurrentQuiz} className="px-3 py-2 bg-amber-700 text-white rounded-lg text-xs font-black">
                            إضافة الأسئلة إلى الامتحان
                          </button>
                        </div>
                      )}
                      <p className="text-[10px] leading-relaxed text-slate-600">تُضاف الأسئلة إلى قائمة الامتحان الحالية دون حذف الأسئلة اليدوية أو أسئلة الشروحات. تُعلّم تلقائياً بأنها وزارية، وتُحفظ معلومات السنة والدور والفصل والحل إذا كانت موجودة في الملف.</p>
                    </div>

                    {/* استيراد سريع من الشروحات والأسئلة التفاعلية المضافة سابقاً */}
                    {currentSub.notes && currentSub.notes.length > 0 && (
                      <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl space-y-2">
                        <label className="block text-xs font-black text-indigo-900">💡 استيراد سؤال من الأسئلة التفاعلية أو الشروحات السابقة:</label>
                        <select 
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) return;
                            if (val.includes('__iq_')) {
                              const [nId, iqIdxStr] = val.split('__iq_');
                              const foundNote = currentSub.notes.find((n: any) => n.id === nId);
                              if (foundNote && foundNote.interactiveQuestions) {
                                const iq = foundNote.interactiveQuestions[Number(iqIdxStr)];
                                if (iq) {
                                  setCurrentQuestionsList([...currentQuestionsList, { type: iq.type || 'fill', q: iq.q, options: iq.options || [], correct: iq.correct, isMinisterial: false }]);
                                  setSuccessMessage('تم استيراد السؤال التفاعلي بنجاح إلى الامتحان!');
                                  setTimeout(() => setSuccessMessage(null), 2500);
                                }
                              }
                            } else {
                              const foundNote = currentSub.notes.find((n: any) => n.id === val);
                              if (foundNote) {
                                setCurrentQuestionsList([...currentQuestionsList, { type: 'fill', q: foundNote.title, correct: foundNote.content, isMinisterial: false }]);
                                setSuccessMessage('تم استيراد الشرح/التعليل بنجاح إلى الامتحان!');
                                setTimeout(() => setSuccessMessage(null), 2500);
                              }
                            }
                            e.target.value = '';
                          }}
                          className="w-full px-3 py-2 bg-white border rounded-lg text-xs font-bold text-slate-800 cursor-pointer"
                        >
                          <option value="">-- اضغط لاختيار سؤال تفاعلي أو شرح لاستيراده للامتحان --</option>
                          {currentSub.notes.map((n: any) => (
                            <React.Fragment key={n.id}>
                              <option value={n.id}>📖 شرح: {n.title}</option>
                              {n.interactiveQuestions && n.interactiveQuestions.map((iq: any, iqIdx: number) => (
                                <option key={`${n.id}__iq_${iqIdx}`} value={`${n.id}__iq_${iqIdx}`}>&nbsp;&nbsp;&nbsp;&nbsp;⭐ سؤال تفاعلي: {iq.q}</option>
                              ))}
                            </React.Fragment>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="p-3 bg-slate-50 rounded-xl border space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold">أضف سؤال يدوياً ({currentQuestionsList.length} مضافة)</span>
                        <select value={questionType} onChange={(e) => setQuestionType(e.target.value as any)} className="px-2 py-1 border rounded text-xs font-bold">
                          <option value="mcq">اختيار من متعدد</option>
                          <option value="fill">فراغات</option>
                          <option value="true_false">صح وخطأ</option>
                        </select>
                      </div>
                      <input type="text" value={questionText} onChange={(e) => setQuestionText(e.target.value)} placeholder="نص السؤال..." className="w-full px-3 py-1.5 bg-white border rounded text-xs font-bold" />
                      
                      <label className="flex items-center gap-2 p-2 bg-amber-50 border rounded-lg text-xs font-black text-amber-900 cursor-pointer">
                        <input type="checkbox" checked={isMinisterialQuestion} onChange={(e) => setIsMinisterialQuestion(e.target.checked)} className="w-4 h-4 text-amber-600 rounded" />
                        <span>🔥 تعليم هذا السؤال كـ (وزاري مهم)</span>
                      </label>

                      {questionType === 'mcq' && (
                        <div className="grid grid-cols-2 gap-1.5">
                          {mcqOptions.map((opt, oIdx) => (
                            <input key={oIdx} type="text" value={opt} onChange={(e) => {
                              const opts = [...mcqOptions]; opts[oIdx] = e.target.value; setMcqOptions(opts);
                            }} placeholder={`خيار ${oIdx+1}`} className="px-2 py-1 bg-white border rounded text-xs" />
                          ))}
                          <input type="text" value={mcqCorrect} onChange={(e) => setMcqCorrect(e.target.value)} placeholder="الخيار الصحيح..." className="col-span-2 px-2 py-1 bg-emerald-50 border rounded text-xs font-bold text-emerald-900" />
                        </div>
                      )}
                      {questionType === 'fill' && (
                        <input type="text" value={fillCorrect} onChange={(e) => setFillCorrect(e.target.value)} placeholder="الإجابة الصحيحة..." className="w-full px-2 py-1 bg-emerald-50 border rounded text-xs font-bold text-emerald-900" />
                      )}
                      {questionType === 'true_false' && (
                        <div className="flex gap-4 text-xs font-bold">
                          <label className="cursor-pointer"><input type="radio" name="stf" checked={tfCorrect === 'صح'} onChange={() => setTfCorrect('صح')} /> صح</label>
                          <label className="cursor-pointer"><input type="radio" name="stf" checked={tfCorrect === 'خطأ'} onChange={() => setTfCorrect('خطأ')} /> خطأ</label>
                        </div>
                      )}
                      <button type="button" onClick={handleAddQuestionToQuiz} className="w-full py-1.5 bg-slate-900 text-white rounded text-xs font-bold cursor-pointer">+ إضافة السؤال للامتحان</button>
                    </div>

                    <button onClick={() => handleSaveQuizToSubject(currentSub.id)} className="w-full py-2.5 bg-indigo-600 text-white font-bold rounded-xl text-xs shadow cursor-pointer">
                      نشر الامتحان في المنصة
                    </button>
                  </div>
                )}
              </div>

            </div>
          );
        })()}

        {/* 3. لوحة إدارة الطلبة مع تاريخ التسجيل وزر فك الارتباط 🔓 وتعديل البيانات */}
        {activeTab === 'students' && isAdmin && (
          <div className="bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-xl border space-y-4 w-full">
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" /> إدارة الطلبة ودرجاتهم وتعديل بياناتهم
            </h2>

            {adminProfileStudent && (
              <div className="rounded-2xl border-2 border-sky-200 bg-sky-50 p-4 space-y-3 text-right">
                <div className="flex items-center justify-between gap-2"><h3 className="font-black text-lg text-sky-950">الملف الشخصي الكامل للطالب</h3><button onClick={()=>setAdminProfileStudent(null)} className="rounded-lg bg-white border px-3 py-1 text-xs font-bold">إغلاق ✕</button></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                  <p><b>الاسم:</b> {adminProfileStudent.name} {adminProfileStudent.isVerified && <VerifiedBadge size={16}/>}</p><p><b>المرحلة:</b> {adminProfileStudent.stage}</p>
                  <div className="flex items-center gap-2"><b>الجنس:</b><select value={adminProfileStudent.gender || 'ذكر'} onChange={async e => { const gender=e.target.value as 'ذكر'|'أنثى'; try { await updateDoc(doc(db,'students',adminProfileStudent.id),{gender}); setAdminProfileStudent({...adminProfileStudent,gender}); const updated=studentsList.map((st:any)=>st.id===adminProfileStudent.id?{...st,gender}:st); setStudentsList(updated); localStorage.setItem('nabough_cached_students',JSON.stringify(updated)); } catch(err) { alert('تعذر تحديث الجنس.'); } }} className="rounded-lg border bg-white p-1.5 text-xs"><option value="ذكر">ذكر</option><option value="أنثى">أنثى</option></select></div>
                  <p><b>اسم المستخدم:</b> {adminProfileStudent.username || '—'}</p><p><b>تاريخ التسجيل:</b> {adminProfileStudent.regDate || '—'}</p>
                  <p><b>الاشتراك:</b> {adminProfileStudent.isVip ? 'VIP' : 'عادي'}</p><p><b>آخر ظهور:</b> {adminProfileStudent.lastSeen || '—'}</p>
                  <p><b>الحالة:</b> {adminProfileStudent.status || '—'}</p><p><b>مكانه الحالي:</b> {adminProfileStudent.currentActivity || 'غير محدد'}</p><p><b>المادة الحالية:</b> {adminProfileStudent.currentSubjectName || 'ليس داخل مادة حالياً'}</p><p><b>القسم:</b> {adminProfileStudent.currentSection==='lessons'?'الشروحات':adminProfileStudent.currentSection==='videos'?'الفيديوات':adminProfileStudent.currentSection==='booklets'?'الملازم':adminProfileStudent.currentSection==='exams'?'الامتحانات':'—'}</p><p><b>آخر درجة:</b> {adminProfileStudent.examScore || 'لا توجد'}</p>
                </div>
                {adminProfileLoading ? <p className="text-sm font-bold text-sky-800">جارٍ تحميل الحضور والامتحانات...</p> : <>
                  <div className="rounded-xl bg-white border p-3"><h4 className="font-black text-sm mb-2">سجل الحضور والغياب ({adminProfileAttendance.length})</h4>{adminProfileAttendance.length ? adminProfileAttendance.slice(0,30).map((a:any)=><div key={a.id} className="flex justify-between gap-2 border-b last:border-0 py-1 text-xs"><span>{a.date} · {a.subjectName || 'درس'}</span><b>{a.status}</b></div>) : <p className="text-xs text-slate-500">لا توجد سجلات حضور.</p>}</div>
                  <div className="rounded-xl bg-white border p-3"><h4 className="font-black text-sm mb-2">سجل الامتحانات ({adminProfileAttempts.length})</h4>{adminProfileAttempts.length ? adminProfileAttempts.slice(0,30).map((a:any)=><div key={a.id} className="flex justify-between gap-2 border-b last:border-0 py-1 text-xs"><span>{a.subjectName || a.subject || 'امتحان'} · {a.quizTitle || a.title || 'اختبار'}</span><b>{a.score ?? a.examScore ?? '—'}</b></div>) : <p className="text-xs text-slate-500">لا توجد محاولات محفوظة.</p>}</div>
                </>}
              </div>
            )}

            {/* أدوات البحث والتصفية: لا تغيّر بيانات الطلبة أو طريقة إدارتهم */}
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_220px] gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-3">
              <div className="relative">
                <input
                  type="search"
                  value={studentSearchText}
                  onChange={(e) => setStudentSearchText(e.target.value)}
                  placeholder="ابحث باسم الطالب أو اسم المستخدم..."
                  aria-label="البحث باسم الطالب أو اسم المستخدم"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
              <select
                value={studentStageFilter}
                onChange={(e) => setStudentStageFilter(e.target.value)}
                aria-label="تصفية الطلبة حسب المرحلة"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-bold text-slate-800 outline-none focus:border-indigo-500"
              >
                <option value="all">كل المراحل الدراسية</option>
                {allStagesList.map((stageOption) => (
                  <option key={stageOption.id} value={stageOption.name}>{stageOption.name}</option>
                ))}
              </select>
              <div className="sm:col-span-2 flex items-center justify-between gap-2 text-xs font-bold text-slate-600">
                <span>عدد النتائج: {studentsList.filter((st) => {
                  const q = studentSearchText.trim().toLocaleLowerCase();
                  const matchesText = !q ||
                    String(st.name || '').toLocaleLowerCase().includes(q) ||
                    String(st.username || '').toLocaleLowerCase().includes(q);
                  const matchesStage = studentStageFilter === 'all' || String(st.stage || '') === studentStageFilter;
                  return matchesText && matchesStage;
                }).length} من {studentsList.length}</span>
                {(studentSearchText || studentStageFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => { setStudentSearchText(''); setStudentStageFilter('all'); }}
                    className="rounded-lg bg-white px-3 py-1.5 text-indigo-700 border border-indigo-100 hover:bg-indigo-100"
                  >
                    مسح البحث والتصفية
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse min-w-[750px]">
                <thead>
                  <tr className="bg-slate-50 border-b text-slate-700 text-xs font-black">
                    <th className="p-3">الطالب والمرحلة</th>
                    <th className="p-3">تاريخ التسجيل & آخر ظهور</th>
                    <th className="p-3">بيانات الدخول (تعديل الاسم، اليوزر، الباسورد)</th>
                    <th className="p-3">الدرجة & VIP</th>
                    <th className="p-3 text-center">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-xs font-bold text-slate-800">
                  {studentsList.filter((st) => {
                    const q = studentSearchText.trim().toLocaleLowerCase();
                    const matchesText = !q ||
                      String(st.name || '').toLocaleLowerCase().includes(q) ||
                      String(st.username || '').toLocaleLowerCase().includes(q);
                    const matchesStage = studentStageFilter === 'all' || String(st.stage || '') === studentStageFilter;
                    return matchesText && matchesStage;
                  }).map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="p-3">
                        <div className="font-black text-slate-900 flex items-center gap-1.5">{st.name}{st.isVerified && <VerifiedBadge size={17} />}</div>
                        <span className="text-indigo-600 text-[10px]">{st.stage}</span>
                      </td>

                      <td className="p-3 text-slate-600 space-y-1">
                        <div>📅 <span className="font-mono">{st.regDate || '2026-10-31'}</span></div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-slate-600 font-mono text-[11px]">🕒 آخر ظهور: {st.lastSeen || 'غير مسجل'}</span>
                          {(() => { const stamp = st.lastSeenAt?.toDate ? st.lastSeenAt.toDate().getTime() : (typeof st.lastSeenAt === 'number' ? st.lastSeenAt : 0); const isLive = stamp > 0 && (Date.now() - stamp) < 90000; return <span className={`text-[10px] font-black ${isLive ? 'text-emerald-600' : 'text-slate-400'}`}>{isLive ? '● متصل الآن' : '○ غير متصل'}</span>; })()}
                          <span className="text-indigo-700 text-[10px]">📍 {st.currentActivity || 'لم يحدد مكان التصفح بعد'}</span>
                          {st.currentSubjectName && <span className="text-indigo-500 text-[10px]">المادة: {st.currentSubjectName}{st.currentSection ? ` · ${st.currentSection==='lessons'?'الشروحات':st.currentSection==='videos'?'الفيديوات':st.currentSection==='booklets'?'الملازم':'الامتحانات'}` : ''}</span>}
                          <button onClick={async () => {
                            await updateDoc(doc(db, 'students', st.id), { status: 'غير متصل' });
                            setStudentsList(studentsList.map(item => item.id === st.id ? {...item, status: 'غير متصل'} : item));
                            setSuccessMessage(`تم فك الارتباط بنجاح للطالب ${st.name}!`);
                            setTimeout(() => setSuccessMessage(null), 3000);
                          }} className="px-2 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded text-[10px] font-black cursor-pointer flex items-center gap-1" title="فك ارتباط الجهاز وإتاحة الدخول">
                            <UnlockIcon className="w-3 h-3" /> فك الارتباط 🔓
                          </button>
                        </div>
                      </td>

                      <td className="p-3">
                        {editingStudentId === st.id ? (
                          <div className="flex flex-col gap-1.5 bg-slate-50 p-2.5 rounded-xl border border-indigo-200">
                            <input type="text" value={editStudentName} onChange={(e) => setEditStudentName(e.target.value)} placeholder="الاسم..." className="px-2 py-1 rounded bg-white border text-xs font-bold" />
                            <input type="text" value={editStudentUser} onChange={(e) => setEditStudentUser(e.target.value)} placeholder="اليوزر..." className="px-2 py-1 rounded bg-white border text-xs font-bold font-mono" />
                            <input type="text" value={editStudentPass} onChange={(e) => setEditStudentPass(e.target.value)} placeholder="الباسورد..." className="px-2 py-1 rounded bg-white border text-xs font-bold font-mono" />
                            <select value={editStudentStage} onChange={(e) => setEditStudentStage(e.target.value)} className="px-2 py-1 rounded bg-white border text-xs font-bold">
                              {allStagesList.map(s => (
                                <option key={s.id} value={s.name}>{s.name}</option>
                              ))}
                            </select>
                            <div className="flex gap-2 pt-1">
                              <button onClick={async () => {
                                await updateDoc(doc(db, 'students', st.id), {
                                  name: editStudentName,
                                  username: editStudentUser,
                                  pass: editStudentPass,
                                  stage: editStudentStage
                                });
                                setStudentsList(studentsList.map(item => item.id === st.id ? {
                                  ...item,
                                  name: editStudentName,
                                  username: editStudentUser,
                                  pass: editStudentPass,
                                  stage: editStudentStage
                                } : item));
                                setEditingStudentId(null);
                                setSuccessMessage('تم تحديث بيانات الطالب بنجاح!');
                                setTimeout(() => setSuccessMessage(null), 3000);
                              }} className="px-3 py-1 bg-emerald-600 text-white rounded text-[11px] font-bold cursor-pointer">حفظ</button>
                              <button onClick={() => setEditingStudentId(null)} className="px-3 py-1 bg-slate-200 rounded text-[11px] cursor-pointer">إلغاء</button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between bg-slate-50 p-2 rounded-xl border gap-2">
                            <div>
                              <div className="text-slate-900">👤 يوزر: <span className="font-mono text-indigo-700">{st.username}</span></div>
                              <div className="text-slate-600">🔑 باسورد: <span className="font-mono">{st.pass}</span></div>
                            </div>
                            <button onClick={() => {
                              setEditingStudentId(st.id);
                              setEditStudentName(st.name);
                              setEditStudentUser(st.username);
                              setEditStudentPass(st.pass);
                              setEditStudentStage(st.stage);
                            }} className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs cursor-pointer hover:bg-indigo-100" title="تعديل بيانات الطالب">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="p-3 space-y-1">
                        <div className="text-amber-600 font-black">{st.examScore}</div>
                        <button onClick={async () => {
                          const newVip = !st.isVip;
                          await updateDoc(doc(db, 'students', st.id), { isVip: newVip });
                          const updated = studentsList.map(item => item.id === st.id ? {...item, isVip: newVip} : item);
                          setStudentsList(updated);
                          try { localStorage.setItem('nabough_cached_students', JSON.stringify(updated)); } catch (e) {}
                        }} className={`px-2 py-0.5 rounded text-[10px] font-black cursor-pointer ${st.isVip ? 'bg-amber-500 text-white' : 'bg-slate-200'}`}>
                          {st.isVip ? '⭐ VIP مفعّل' : 'عادي'}
                        </button>
                        <button onClick={async () => {
                          const newVerified = !st.isVerified;
                          try {
                            await updateDoc(doc(db, 'students', st.id), { isVerified: newVerified });
                            const updated = studentsList.map(item => item.id === st.id ? {...item, isVerified: newVerified} : item);
                            setStudentsList(updated);
                            try { localStorage.setItem('nabough_cached_students', JSON.stringify(updated)); } catch (e) {}
                            setSuccessMessage(newVerified ? `تم توثيق حساب ${st.name}` : `تم إلغاء توثيق حساب ${st.name}`);
                            setTimeout(() => setSuccessMessage(null), 3000);
                          } catch (error) {
                            setSuccessMessage('تعذر تحديث التوثيق. تحقق من اتصال الإنترنت وصلاحيات Firestore.');
                            setTimeout(() => setSuccessMessage(null), 3500);
                          }
                        }} className={`px-2 py-1 rounded text-[10px] font-black cursor-pointer flex items-center gap-1 ${st.isVerified ? 'bg-sky-100 text-sky-700 border border-sky-200' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>
                          {st.isVerified ? <><VerifiedBadge size={14} /> موثّق · إلغاء</> : 'توثيق الحساب' }
                        </button>
                      </td>

                      <td className="p-3 text-center space-y-1">
                        <button onClick={async () => {
                          setAdminProfileStudent(st); setAdminProfileLoading(true); setAdminProfileAttendance([]); setAdminProfileAttempts([]);
                          try {
                            const [attendanceSnap, attemptsSnap] = await Promise.all([
                              getDocs(query(collection(db, 'attendance_records'), where('studentId', '==', st.id))),
                              getDocs(query(collection(db, 'exam_attempts'), where('studentId', '==', st.id)))
                            ]);
                            setAdminProfileAttendance(attendanceSnap.docs.map(d => ({id:d.id,...d.data()})).sort((a:any,b:any)=>String(b.date||'').localeCompare(String(a.date||''))));
                            setAdminProfileAttempts(attemptsSnap.docs.map(d => ({id:d.id,...d.data()})).sort((a:any,b:any)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0)));
                          } catch (err) { console.warn('تعذر تحميل الملف الكامل للطالب',err); alert('تعذر تحميل بعض تفاصيل الملف. تحقق من صلاحيات Firestore.'); }
                          finally { setAdminProfileLoading(false); }
                        }} className="px-2 py-1 bg-sky-700 text-white rounded text-[10px] font-bold block mx-auto">👤 الملف الشخصي الكامل</button>
                        {st.examDetails && (
                          <button onClick={() => setViewingStudentAnswers(st)} className="px-2 py-1 bg-indigo-600 text-white rounded text-[10px] font-bold cursor-pointer block mx-auto">
                            🔍 عرض آخر إجابات
                          </button>
                        )}
                        <button onClick={() => loadAdminStudentExamHistory(st)} className="px-2 py-1 bg-violet-700 hover:bg-violet-800 text-white rounded text-[10px] font-bold cursor-pointer block mx-auto">
                          📚 سجل كل الامتحانات والدرجات
                        </button>
                        <button onClick={async () => {
                          if (window.confirm('حذف هذا الطالب نهائياً؟')) {
                            await deleteDoc(doc(db, 'students', st.id));
                            setStudentsList(studentsList.filter(item => item.id !== st.id));
                          }
                        }} className="text-rose-500 p-1 block mx-auto cursor-pointer" title="حذف الطالب"><Trash2 className="w-4 h-4" /></button>
                      </td>
                    </tr>
                  ))}
                  {studentsList.filter((st) => {
                    const q = studentSearchText.trim().toLocaleLowerCase();
                    const matchesText = !q ||
                      String(st.name || '').toLocaleLowerCase().includes(q) ||
                      String(st.username || '').toLocaleLowerCase().includes(q);
                    const matchesStage = studentStageFilter === 'all' || String(st.stage || '') === studentStageFilter;
                    return matchesText && matchesStage;
                  }).length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-sm font-bold text-slate-500">
                        لا توجد نتائج مطابقة للبحث أو المرحلة المحددة.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. إضافة المواد */}
        {activeTab === 'adminPanel' && isAdmin && (
          <div className="bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-xl border border-emerald-200 space-y-4 w-full">
            <h2 className="text-xl font-black text-slate-900">إضافة مادة دراسية جديدة</h2>
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (!newSubName) return;
              const foundStageObj = allStagesList.find(st => st.id === newSubStage || st.name === newSubStage);
              const newObj = {
                name: newSubName,
                stage: foundStageObj ? foundStageObj.id : 'third_intermediate',
                stageName: foundStageObj ? foundStageObj.name : newSubStage,
                icon: '📚',
                color: 'from-blue-600 to-indigo-800',
                image: newSubImage || 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=500&q=80',
                videos: [], booklets: [], notes: [], quizzes: []
              };
              const docRef = await addDoc(collection(db, 'subjects'), newObj);
              setSubjects([{ id: docRef.id, ...newObj }, ...subjects]);
              setNewSubName(''); setNewSubImage('');
              setSuccessMessage('تمت إضافة المادة بنجاح!');
              setTimeout(() => setSuccessMessage(null), 3000);
            }} className="space-y-3">
              <input type="text" required value={newSubName} onChange={(e) => setNewSubName(e.target.value)} placeholder="اسم المادة (مثال: الرياضيات)..." className="w-full px-3 py-2.5 border rounded-xl text-xs font-bold" />
              <select value={newSubStage} onChange={(e) => setNewSubStage(e.target.value)} className="w-full px-3 py-2.5 border rounded-xl text-xs font-bold">
                {allStagesList.map(st => (
                  <option key={st.id} value={st.name}>{st.name}</option>
                ))}
              </select>
              <input type="text" value={newSubImage} onChange={(e) => setNewSubImage(e.target.value)} placeholder="رابط صورة الغلاف (اختياري)..." className="w-full px-3 py-2.5 border rounded-xl text-xs font-mono" />
              <button type="submit" className="w-full bg-emerald-600 text-white font-bold py-3 rounded-xl text-xs shadow cursor-pointer">نشر المادة في المنصة</button>
            </form>
          </div>
        )}

        {/* 5. إعدادات VIP */}
        {activeTab === 'vipSettings' && isAdmin && (
          <div className="bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-xl border space-y-4 w-full">
            <h2 className="text-xl font-black text-slate-900">إعدادات أسعار وطرق دفع VIP</h2>
            <form onSubmit={async (e) => {
              e.preventDefault();
              try {
                await setDoc(doc(db, 'settings', 'vip_config'), {
                  price: vipSettings.price || '',
                  mastercard: vipSettings.mastercard || '',
                  transferPhone: vipSettings.transferPhone || '',
                  whatsappPhone: (vipSettings.whatsappPhone || '').replace(/\s+/g, ''),
                  telegram: vipSettings.telegram || ''
                }, { merge: true });
                localStorage.setItem('nabough_vip_settings', JSON.stringify(vipSettings));
                setSuccessMessage('تم حفظ إعدادات VIP ورقم واتساب سحابياً، وستظهر للطلاب على الموبايل والحاسبة.');
              } catch (error) {
                alert('تعذر حفظ إعدادات VIP سحابياً. تحقق من اتصال الإنترنت وصلاحيات Firestore.');
              }
              setTimeout(() => setSuccessMessage(null), 4000);
            }} className="space-y-3 max-w-lg">
              <label className="block text-xs font-bold text-slate-700">سعر الاشتراك</label>
              <input type="text" value={vipSettings.price} onChange={(e) => setVipSettings({...vipSettings, price: e.target.value})} className="w-full px-3 py-2 border rounded-xl text-xs font-bold" placeholder="مثال: 10,000 دينار عراقي / سنوياً" />
              <label className="block text-xs font-bold text-slate-700">رقم الماستر كارد / المصرف</label>
              <input type="text" value={vipSettings.mastercard} onChange={(e) => setVipSettings({...vipSettings, mastercard: e.target.value})} className="w-full px-3 py-2 border rounded-xl text-xs font-mono" placeholder="الماستر كارد / المصرف" />
              <label className="block text-xs font-bold text-slate-700">رقم التحويل (زين كاش / آسياسيل)</label>
              <input type="text" value={vipSettings.transferPhone || ''} onChange={(e) => setVipSettings({...vipSettings, transferPhone: e.target.value})} className="w-full px-3 py-2 border rounded-xl text-xs font-mono" placeholder="رقم التحويل" />
              <label className="block text-xs font-bold text-slate-700">رابط قناة التليجرام (يمكن إضافته لاحقاً)</label>
              <input type="url" dir="ltr" value={vipSettings.telegram || ''} onChange={(e) => setVipSettings({...vipSettings, telegram: e.target.value})} className="w-full px-3 py-2 border rounded-xl text-xs font-mono text-left" placeholder="https://t.me/اسم_القناة" />
              <label className="block text-xs font-bold text-slate-700">رقم واتساب الإدارة لاستلام طلبات VIP</label>
              <input type="tel" dir="ltr" inputMode="tel" value={vipSettings.whatsappPhone || ''} onChange={(e) => setVipSettings({...vipSettings, whatsappPhone: e.target.value})} className="w-full px-3 py-2 border rounded-xl text-xs font-mono text-left" placeholder="9647XXXXXXXXX أو 07XXXXXXXXX" />
              <p className="text-[11px] text-slate-500 leading-relaxed">اكتب رقمك العراقي مع مفتاح الدولة 964، أو اكتبه بصيغة 07… وسيحوّله النظام تلقائياً. لا تكتب علامة + أو مسافات عند الحاجة.</p>
              <button type="submit" className="w-full py-2.5 bg-amber-600 text-white rounded-xl text-xs font-bold cursor-pointer">حفظ إعدادات الدفع ورقم واتساب سحابياً</button>
            </form>
          </div>
        )}

        {/* إدارة الإعلانات والتواصل */}
        {activeTab === 'communications' && isAdmin && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-xl border border-indigo-200 space-y-3">
              <h2 className="text-xl font-black text-slate-900">إرسال رسالة داخل المنصة 🔔</h2>
              <p className="text-xs text-slate-600">تظهر الرسالة في جرس الطالب داخل حسابه، ولا تحتاج تفعيل إشعارات الهاتف.</p>
              <form onSubmit={handleSendInternalNotification} className="space-y-3">
                <label className="block text-xs font-bold text-slate-700">عنوان الرسالة</label>
                <input value={notificationTitle} onChange={e => setNotificationTitle(e.target.value)} required maxLength={100} className="w-full rounded-xl border p-3 text-sm" placeholder="مثال: تمت إضافة أسئلة جديدة" />
                <label className="block text-xs font-bold text-slate-700">نوع الرسالة</label>
                <select value={notificationCategory} onChange={e => setNotificationCategory(e.target.value)} className="w-full rounded-xl border p-3 text-sm font-bold"><option>عام</option><option>درس جديد</option><option>أسئلة جديدة</option><option>امتحان جديد</option><option>تنويه إداري</option></select>
                <label className="block text-xs font-bold text-slate-700">نص الرسالة</label>
                <textarea value={notificationBody} onChange={e => setNotificationBody(e.target.value)} required maxLength={1000} rows={4} className="w-full rounded-xl border p-3 text-sm" placeholder="اكتب تفاصيل الرسالة للطلاب..." />
                <label className="block text-xs font-bold text-slate-700">إرسال إلى</label>
                <select value={notificationTarget} onChange={e => { setNotificationTarget(e.target.value); setNotificationStudentIds([]); }} className="w-full rounded-xl border p-3 text-sm font-bold"><option value="all">جميع الطلاب</option><option value="stage">مرحلة دراسية محددة</option><option value="students">طلاب محددون</option></select>
                {notificationTarget === 'stage' && <select value={notificationStage} onChange={e => setNotificationStage(e.target.value)} className="w-full rounded-xl border p-3 text-sm">{allStagesList.map(st => <option key={st.id} value={st.name}>{st.name}</option>)}</select>}
                {notificationTarget === 'students' && <div className="rounded-xl border p-3 space-y-2"><div className="flex items-center justify-between gap-2"><span className="text-xs font-black">حدد الطلاب المستلمين ({notificationStudentIds.length})</span><button type="button" onClick={() => setNotificationStudentIds(notificationStudentIds.length === studentsList.length ? [] : studentsList.map(st => st.id))} className="text-[11px] font-bold text-indigo-700">{notificationStudentIds.length === studentsList.length ? 'إلغاء تحديد الكل' : 'تحديد الكل'}</button></div><div className="max-h-48 overflow-y-auto space-y-1">{studentsList.map(st => <label key={st.id} className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-slate-50 text-xs"><input type="checkbox" checked={notificationStudentIds.includes(st.id)} onChange={e => setNotificationStudentIds(current => e.target.checked ? [...current, st.id] : current.filter(id => id !== st.id))} /><span className="font-bold">{st.name}</span><span className="text-slate-500 mr-auto">{st.stage || 'غير محدد'}</span></label>)}</div></div>}
                <button disabled={notificationSaving || !notificationTitle.trim() || !notificationBody.trim()} className="w-full rounded-xl bg-indigo-700 py-3 text-sm font-black text-white disabled:opacity-50">{notificationSaving ? 'جارٍ إرسال الرسالة...' : 'إرسال وحفظ الرسالة'}</button>
              </form>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-xl border space-y-3">
              <h3 className="font-black">الرسائل المرسلة</h3>
              {notificationItems.length === 0 ? <p className="text-xs text-slate-500">ماكو رسائل مرسلة لحد الآن.</p> : notificationItems.slice(0, 40).map((item: any) => <div key={item.id} className="border rounded-xl p-3 space-y-1"><div className="flex items-start justify-between gap-2"><div><p className="text-sm font-black">{item.title}</p><p className="text-[10px] text-indigo-700">{item.category || 'عام'} · {item.targetLabel || item.targetType} · {item.studentName}</p></div><button onClick={async () => { if (!confirm('حذف هذه الرسالة من مركز الإشعارات؟')) return; try { await deleteDoc(doc(db, 'notifications', item.id)); } catch (e) { alert('تعذر حذف الرسالة.'); } }} className="text-rose-600 text-xs font-bold">حذف</button></div><p className="text-xs text-slate-600 whitespace-pre-wrap">{item.body}</p><p className="text-[10px] text-slate-400">{item.isRead ? 'قرأها الطالب' : 'لم يقرأها بعد'}</p></div>)}
            </div>
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-xl border space-y-3">
              <h2 className="text-xl font-black text-slate-900">إضافة إعلان للطلاب</h2>
              <form onSubmit={handleSaveAnnouncement} className="space-y-3">
                <textarea value={announcementText} onChange={e => setAnnouncementText(e.target.value)} rows={3} maxLength={500} placeholder="اكتب الإعلان أو التنبيه هنا..." className="w-full border rounded-xl p-3 text-sm" />
                <select value={announcementStage} onChange={e => setAnnouncementStage(e.target.value)} className="w-full border rounded-xl p-2 text-sm font-bold"><option value="all">جميع المراحل</option>{allStagesList.map(st => <option key={st.id} value={st.name}>{st.name}</option>)}</select>
                <button disabled={announcementSaving || !announcementText.trim()} className="w-full rounded-xl bg-sky-600 text-white py-2.5 text-sm font-black disabled:opacity-50">{announcementSaving ? 'جارٍ النشر...' : 'نشر الإعلان'}</button>
              </form>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-xl border space-y-3"><h3 className="font-black">الإعلانات المنشورة</h3>
              {announcementItems.length === 0 ? <p className="text-xs text-slate-500">لا توجد إعلانات حالياً.</p> : announcementItems.map((a: any) => <div key={a.id} className="border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"><div><p className="text-sm font-bold">{a.text}</p><p className="text-[11px] text-slate-500 mt-1">{a.stage === 'all' ? 'جميع المراحل' : a.stage}</p></div><div className="flex gap-2"><button onClick={async () => { const next = prompt('تعديل نص الإعلان:', a.text); if (next === null || !next.trim()) return; try { await updateDoc(doc(db, 'announcements', a.id), { text: next.trim() }); } catch(e) { alert('تعذر تعديل الإعلان.'); } }} className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold">تعديل</button><button onClick={async () => { if (!confirm('هل تريد حذف هذا الإعلان؟')) return; try { await deleteDoc(doc(db, 'announcements', a.id)); } catch(e) { alert('تعذر حذف الإعلان.'); } }} className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold">حذف</button></div></div>)}
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-xl border space-y-2"><h3 className="font-black">زر قناة التليجرام</h3><p className="text-xs text-slate-600">أضف رابط القناة من تبويب إعدادات VIP؛ سيظهر زر الانضمام للطلاب تلقائياً بعد حفظ الرابط.</p><button onClick={() => setActiveTab('vipSettings')} className="px-4 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold">فتح إعدادات الرابط</button></div>
          </div>
        )}

        {/* إعدادات دخول الزوار والتحكم بالمميزات */}
        {activeTab === 'guestSettings' && isAdmin && (
          <section className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xl border space-y-5 text-right">
            <div><h2 className="text-xl font-black text-slate-900">إعدادات الزوار والتسجيل</h2><p className="text-xs text-slate-500 mt-1">تحكم بما يستطيع الزائر مشاهدته واستخدامه. تُحفظ الإعدادات في مستند إعدادات VIP الحالي دون إنشاء مجموعة جديدة.</p></div>
            <div className="rounded-xl border p-3 space-y-3">
              <label className="flex items-center justify-between gap-3 text-sm font-black"><span>السماح بتصفح المنصة كزائر</span><input type="checkbox" checked={vipSettings.guestAccess?.enabled !== false} onChange={e => setVipSettings((v: any) => ({...v, guestAccess:{...(v.guestAccess || {}), enabled:e.target.checked}}))} className="w-5 h-5" /></label>
              <p className="text-[11px] text-slate-500">عند الإيقاف، الزائر غير المسجل يُطلب منه تسجيل الدخول قبل فتح المواد.</p>
            </div>
            <div className="rounded-xl border p-3 space-y-3"><h3 className="font-black text-sm">المحتوى المتاح للزائر</h3>
              {[['lessons','الشروحات والدروس'],['videos','الفيديوهات'],['booklets','الملازم والملخصات'],['examsPreview','معاينة الامتحانات'],['answersPreview','عرض الأسئلة والإجابات النموذجية']].map(([key,label]) => <label key={key} className="flex items-center justify-between gap-3 text-xs font-bold"><span>{label}</span><input type="checkbox" checked={vipSettings.guestAccess?.[key] !== false} onChange={e => setVipSettings((v: any) => ({...v, guestAccess:{...(v.guestAccess || {}), [key]:e.target.checked}}))} className="w-4 h-4" /></label>)}
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3 space-y-3">
              <h3 className="font-black text-sm">إعدادات منتدى المرحلة</h3>
              <label className="flex items-center justify-between gap-3 text-xs font-bold"><span>إظهار المنتدى للزائر (مشاهدة فقط)</span><input type="checkbox" checked={vipSettings.guestAccess?.forumGuestView !== false} onChange={e => setVipSettings((v: any) => ({...v, guestAccess:{...(v.guestAccess || {}), forumGuestView:e.target.checked}}))} className="w-4 h-4" /></label>
              <p className="text-[11px] text-slate-600">الزائر يستطيع مشاهدة المنشورات والتعليقات فقط. لا يستطيع النشر أو التعليق أو الإعجاب إلا بعد تسجيل الدخول.</p>
            </div>
            <div className="rounded-xl border p-3 space-y-3"><h3 className="font-black text-sm">اسأل النابغة للزائر</h3>
              <label className="flex items-center justify-between text-xs font-bold"><span>السماح بظهور اسأل النابغة للزائر</span><input type="checkbox" checked={vipSettings.guestAccess?.askEnabled !== false} onChange={e => setVipSettings((v: any) => ({...v, guestAccess:{...(v.guestAccess || {}), askEnabled:e.target.checked}}))} className="w-4 h-4" /></label>
              <label className="block text-xs font-bold">طريقة الاستخدام<select value={vipSettings.guestAccess?.askMode || 'limited'} onChange={e => setVipSettings((v: any) => ({...v, guestAccess:{...(v.guestAccess || {}), askMode:e.target.value}}))} className="mt-1 w-full border rounded-lg p-2"><option value="limited">عدد محدد يومياً</option><option value="open">مفتوح للزائر</option><option value="login">يتطلب حساباً مجانياً</option></select></label>
              {vipSettings.guestAccess?.askMode === 'limited' && <label className="block text-xs font-bold">عدد أسئلة الزائر يومياً<input type="number" min="0" max="50" value={vipSettings.guestAccess?.askDailyLimit ?? 2} onChange={e => setVipSettings((v: any) => ({...v, guestAccess:{...(v.guestAccess || {}), askDailyLimit:Math.max(0, Math.min(50, Number(e.target.value) || 0))}}))} className="mt-1 w-full border rounded-lg p-2" /></label>}
              <p className="text-[10px] text-amber-700 bg-amber-50 rounded-lg p-2">تنبيه: تحديد عدد أسئلة الزائر هنا إعداد واجهة أولي؛ تطبيق حد يومي لا يمكن تجاوزه يحتاج ربطه بالتحقق الخادمي في api/ask.ts قبل اعتماده.</p>
            </div>
            <div className="rounded-xl border p-3 space-y-3"><h3 className="font-black text-sm">التسجيل المجاني</h3>
              {[['signupEnabled','إظهار زر إنشاء حساب مجاني'],['loginEnabled','إظهار زر تسجيل الدخول']].map(([key,label]) => <label key={key} className="flex items-center justify-between gap-3 text-xs font-bold"><span>{label}</span><input type="checkbox" checked={vipSettings.guestAccess?.[key] !== false} onChange={e => setVipSettings((v: any) => ({...v, guestAccess:{...(v.guestAccess || {}), [key]:e.target.checked}}))} className="w-4 h-4" /></label>)}
              <label className="block text-xs font-bold">رسالة الترحيب للزائر<textarea value={vipSettings.guestAccess?.welcomeMessage || ''} onChange={e => setVipSettings((v: any) => ({...v, guestAccess:{...(v.guestAccess || {}), welcomeMessage:e.target.value}}))} rows={2} className="mt-1 w-full border rounded-lg p-2" /></label>
            </div>
            <button onClick={async () => { try { const next={...vipSettings}; await setDoc(doc(db,'settings','vip_config'), next, {merge:true}); localStorage.setItem('nabough_vip_settings', JSON.stringify(next)); setSuccessMessage('تم حفظ إعدادات الزوار بنجاح وتطبيقها على الأجهزة.'); setTimeout(() => setSuccessMessage(null), 4000); } catch(error) { console.error(error); alert('تعذر حفظ إعدادات الزوار. تحقق من الاتصال وصلاحيات Firestore.'); } }} className="w-full rounded-xl bg-fuchsia-700 text-white py-3 text-sm font-black">حفظ إعدادات الزوار</button>
          </section>
        )}

        {/* إحصائيات التواجد الفعلي للزوار والطلبة */}
        {activeTab === 'visitors' && isAdmin && (
          <section className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xl border space-y-4 text-right">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div><h2 className="text-xl font-black text-slate-900">المتواجدون حالياً في المنصة</h2><p className="text-xs text-slate-500 mt-1">الجلسات التي أرسلت نبضة خلال آخر دقيقتين</p></div>
              <span className="text-[11px] text-slate-500">{visitorStatsUpdatedAt ? `آخر تحديث ${visitorStatsUpdatedAt.toLocaleTimeString('ar-IQ')}` : 'بانتظار البيانات'}</span>
            </div>
            {visitorStatsError && <p className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700">{visitorStatsError}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-indigo-50 border border-indigo-100 p-4"><p className="text-xs font-bold text-indigo-700">إجمالي المتواجدين</p><p className="text-3xl font-black text-indigo-900">{activeVisitorSessions.length}</p></div>
              <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-4"><p className="text-xs font-bold text-emerald-700">الطلبة المسجلون</p><p className="text-3xl font-black text-emerald-900">{activeVisitorSessions.filter((v: any) => v.visitorType === 'student').length}</p></div>
              <div className="rounded-2xl bg-amber-50 border border-amber-100 p-4"><p className="text-xs font-bold text-amber-700">الزوار بدون حساب</p><p className="text-3xl font-black text-amber-900">{activeVisitorSessions.filter((v: any) => v.visitorType === 'guest').length}</p></div>
            </div>
            <div className="rounded-xl border p-3 space-y-2">
              <h3 className="font-black text-sm">تفاصيل الجلسات النشطة</h3>
              {activeVisitorSessions.length === 0 ? <p className="text-xs text-slate-500 py-3">لا توجد جلسات نشطة حالياً، أو لم تُمنح صلاحية قراءة المجموعة بعد.</p> : activeVisitorSessions.map((v: any) => (
                <div key={v.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b last:border-0 py-3 text-xs">
                  <div className="space-y-1">
                    <p className="font-bold text-slate-800">{v.visitorType === 'student' ? (v.studentName || 'طالب مسجل') : v.visitorType === 'admin' ? 'مدير المنصة' : 'زائر بدون حساب'}</p>
                    <p className="text-slate-500">{v.deviceType || 'جهاز غير محدد'} · {v.visitorType === 'guest' ? 'جلسة زائر مجهول' : 'حساب مسجل'}</p>
                    <p className="font-bold text-indigo-700">📍 {v.currentActivity || 'يتصفح المنصة'}</p>
                    {v.currentSubjectName && <p className="text-indigo-600">المادة: {v.currentSubjectName}{v.currentSection ? ` · ${v.currentSection}` : ''}</p>}
                    <p className="text-slate-400">آخر تحديث: {v.lastSeen?.toDate ? v.lastSeen.toDate().toLocaleTimeString('ar-IQ') : 'قبل لحظات'}</p>
                  </div>
                  <span className="self-start rounded-full bg-emerald-50 text-emerald-700 px-2 py-1 font-bold">نشط الآن</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">ملاحظة: العدّ حسب جلسة المتصفح/الجهاز، وقد يُحسب الشخص مرتين إذا استخدم جهازين أو متصفحين. الجلسة تُعد نشطة لمدة دقيقتين من آخر اتصال.</p>
          </section>
        )}

        {/* 6. إعدادات كلمة المرور الموحدة سحابياً */}
        {activeTab === 'settings' && isAdmin && (
          <div className="bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-xl border space-y-4 w-full">
            <h2 className="text-xl font-black text-slate-900">تغيير كلمة مرور المدير (موحدة لكل الأجهزة والمتصفحات)</h2>
            <form onSubmit={async (e) => {
              e.preventDefault();
              try {
                await setDoc(doc(db, 'settings', 'admin_config'), {
                  password: adminPassword,
                  username: adminUsername,
                  name: adminName
                });
                setSuccessMessage('تم حفظ كلمة المرور سحابياً بنجاح، وستعمل في الموبايل والحاسبة فوراً!');
                setTimeout(() => setSuccessMessage(null), 4000);
              } catch(err) {
                alert('حدث خطأ أثناء الحفظ.');
              }
            }} className="space-y-3 max-w-lg">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">كلمة المرور الجديدة</label>
                <input type="text" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs font-mono font-bold" placeholder="كلمة المرور الجديدة" />
              </div>
              <button type="submit" className="w-full py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold cursor-pointer">حفظ وتوحيد كلمة المرور سحابياً ☁️</button>
            </form>
          </div>
        )}

      </main>

      {/* الفوتر */}
      <footer className="border-t border-slate-200 bg-white py-4 mt-auto w-full px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-slate-500">
          <span>منصة النابغة التعليمية</span>
          <button onClick={() => setShowAdminLoginModal(true)} className="w-6 h-6 bg-slate-100 hover:bg-indigo-600 hover:text-white text-slate-400 rounded-full flex items-center justify-center transition-all text-xs cursor-pointer" title="دخول الأدمن">🔒</button>
        </div>
      </footer>
    </div>
  );
}

export default App;
