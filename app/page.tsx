'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo, useDeferredValue } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { 
  FileText, 
  RefreshCw, 
  Sparkles, 
  UploadCloud, 
  CheckCircle2, 
  ArrowRight, 
  Feather, 
  Coins, 
  ShieldCheck, 
  BookOpen, 
  Copy, 
  Check, 
  Loader2, 
  ArrowLeftRight, 
  FileType, 
  X, 
  Trash2, 
  Zap, 
  Flame, 
  Crown, 
  User, 
  LogOut, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  UserPlus, 
  LogIn, 
  AlertTriangle, 
  ClipboardPaste, 
  Info,
  Clock,
  PartyPopper,
  Gift,
} from 'lucide-react';
import FlexibleCoinOffer, {type FlexibleCoinQuote} from './components/FlexibleCoinOffer';
import PaymentQrMethods from './components/PaymentQrMethods';
import UzsTopupPanel from './components/UzsTopupPanel';
import UzsPaymentExperience from './components/UzsPaymentExperience';
import GuideTour from './components/GuideTour';
import GoogleSignIn from './components/GoogleSignIn';
import Ambient from './components/Ambient';
import DocxTranslitPro from './components/DocxTranslitPro';
import { analyzeLatin, cyrillicToLatin, countWords } from './lib/uzTranslit';

// Pulli AI tekshiruvi faqat shu soʻz sonigacha (server ham tekshiradi)
const AI_MAX_WORDS = 200;

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// TOʻLOV QABUL QILUVCHI KARTA
const CARD_NUMBER = "5614688705522596";

// Запрос к API с JWT-токеном пользователя
function authFetch(url: string, init: RequestInit = {}) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('tahrir_token') : null;
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(url, { ...init, headers });
}

interface UserData {
  id: number;
  identifier: string;
  name: string;
  coins: number;
}

interface CoinPackage {
  id: string;
  amount: number;
  bonus?: number;
  priceUzs: string;
  priceUsd: string;
  numericPrice: number;
  popular?: boolean;
  bestValue?: boolean;
  badge?: string;
  iconType: 'basic' | 'popular' | 'vip';
}

interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

const UZS_WALLET_MODE=process.env.NEXT_PUBLIC_UZS_WALLET_ENABLED==='true';

export default function Home() {
  const reduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<'translit' | 'corrector' | 'converter'>('corrector');
  const [guideOpen, setGuideOpen] = useState(false);

  // Birinchi tashrifda Qoʻllanma oʻzi ochiladi; keyin sarlavhadagi tugma orqali qayta ochiladi
  useEffect(() => {
    try {
      if (localStorage.getItem('tahrir_guide_seen') || localStorage.getItem('tahrir_pending_order')) return;
    } catch { return; }
    const id = window.setTimeout(() => setGuideOpen(true), 1600);
    return () => window.clearTimeout(id);
  }, []);

  const closeGuide = useCallback(() => {
    setGuideOpen(false);
    try { localStorage.setItem('tahrir_guide_seen', '1'); } catch { /* ixtiyoriy */ }
  }, []);
  const [isDragging, setIsDragging] = useState(false);
  const [isConverterDragging, setIsConverterDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileFormatError, setFileFormatError] = useState('');

  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const [user, setUser] = useState<UserData | null>(null);
  const [userCoins, setUserCoins] = useState(0);
  const [uzsBalance,setUzsBalance]=useState<number|null>(null);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authIdentifier, setAuthIdentifier] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authAccountNotFound,setAuthAccountNotFound]=useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  const [showShop, setShowShop] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<CoinPackage | null>(null);
  const [isLoadingWallet, setIsLoadingWallet] = useState(false);
  const [walletStats, setWalletStats] = useState({
    coins: 0,
    totalSpent: 0,
    totalPurchased: 0,
    totalTransactions: 0,
    transactions: []
  });

  // To'lov jarayoni holatlari
  const [activeOrder, setActiveOrder] = useState<{
    orderId: string;
    pkg: CoinPackage;
    exactAmount: number;
    createdAt?:string;
    expiresAt?:string;
  } | null>(null);
  const [timeLeft, setTimeLeft] = useState(300);
  const [cardCopied, setCardCopied] = useState(false);
  const [amountCopied, setAmountCopied] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [successCoins, setSuccessCoins] = useState(0);

  const coinPackages: CoinPackage[] = [
    { id: 'pkg_15', amount: 15, priceUzs: '7 900 soʻm', priceUsd: '$0.69', numericPrice: 7900, badge: 'Boshlangʻich', iconType: 'basic' },
    { id: 'pkg_50', amount: 50, bonus: 5, priceUzs: '22 900 soʻm', priceUsd: '$1.95', numericPrice: 22900, badge: 'Tejamkor (-5%)', iconType: 'basic' },
    { id: 'pkg_100', amount: 100, bonus: 15, priceUzs: '42 900 soʻm', priceUsd: '$3.65', numericPrice: 42900, popular: true, badge: '🔥 Eng ommabop (-10%)', iconType: 'popular' },
    { id: 'pkg_250', amount: 250, bonus: 40, priceUzs: '99 900 soʻm', priceUsd: '$8.45', numericPrice: 99900, bestValue: true, badge: '⚡ Super Tejamkor (-15%)', iconType: 'popular' },
    { id: 'pkg_500', amount: 500, bonus: 80, priceUzs: '169 900 soʻm', priceUsd: '$14.40', numericPrice: 169900, badge: '🎓 OAK / Katta Tejamkor (-20%)', iconType: 'vip' },
    { id: 'pkg_1200', amount: 1000, bonus: 150, priceUzs: '309 900 soʻm', priceUsd: '$26.25', numericPrice: 309900, badge: '👑 VIP Cheksiz (-25%)', iconType: 'vip' },
  ];

  const [pageInfo, setPageInfo] = useState<{ pages: number; words?: number; requiredCoins: number; processingMode?: 'instant' | 'background' } | null>(null);
  const [spellJob, setSpellJob] = useState<{id:string; filename:string;status:'queued'|'processing'|'ready'|'downloading'|'failed';progress:number;error?:string;warning?:string;unverifiedWords?:number}|null>(null);
  const [isCountingPages, setIsCountingPages] = useState(false);

  const [converterFile, setConverterFile] = useState<File | null>(null);
  const [targetFormat, setTargetFormat] = useState<string>('pdf');
  const [pdfWordMode, setPdfWordMode] = useState<'editable' | 'visual'>('editable');
  const [isConverting, setIsConverting] = useState(false);

  const [inputText, setInputText] = useState('');
  const [copied, setCopied] = useState(false);
  const [direction, setDirection] = useState<'cyr2lat' | 'lat2cyr'>('cyr2lat');
  // AI aniqlashtirgan soʻzlar (kalit → kirill) va soʻrov holati
  const [aiOverrides, setAiOverrides] = useState<Record<string, string>>({});
  const [isAiRefining, setIsAiRefining] = useState(false);

  const [isProcessingDoc, setIsProcessingDoc] = useState(false);

  // Transliteratsiya brauzerning oʻzida, bir zumda (serversiz). Faqat tizimga kirgan foydalanuvchi uchun.
  const deferredInput = useDeferredValue(inputText);
  const translit = useMemo(() => {
    if (!user || !deferredInput) return { result: '', uncertain: [] as string[] };
    return direction === 'cyr2lat'
      ? { result: cyrillicToLatin(deferredInput), uncertain: [] as string[] }
      : analyzeLatin(deferredInput, aiOverrides);
  }, [user, deferredInput, direction, aiOverrides]);
  const outputText = translit.result;
  const translitWords = useMemo(() => countWords(inputText), [inputText]);

  const resetSession = useCallback(() => {
    localStorage.removeItem('tahrir_user');
    localStorage.removeItem('tahrir_token');
    setUser(null);
    setUserCoins(0);
    setUzsBalance(null);
    setWalletStats({ coins: 0, totalSpent: 0, totalPurchased: 0, totalTransactions: 0, transactions: [] });
  }, []);

  const loadUserWallet = useCallback(async () => {
    setIsLoadingWallet(true);
    try {
      const res = await authFetch(`${API_URL}${UZS_WALLET_MODE?'/api/uzs/wallet':'/api/wallet'}`);
      if (res.status === 401) {
        resetSession();
        addToast('warning', 'Sessiya tugadi', 'Iltimos, qaytadan tizimga kiring');
      } else if (res.ok) {
        const data = await res.json();
        if(UZS_WALLET_MODE){
          if(Number.isSafeInteger(data.balanceUzs)&&data.balanceUzs>=0){
            setUzsBalance(data.balanceUzs);
            setUserCoins(data.balanceUzs);
          }else{setUzsBalance(null);}
        }else{
          setWalletStats(data);
          setUserCoins(data.coins);
        }
      }
    } catch {
      console.error('Hamyonni yuklashda xatolik yuz berdi');
    } finally {
      setIsLoadingWallet(false);
    }
  }, [resetSession, addToast]);

  useEffect(() => {
    const savedUser = localStorage.getItem('tahrir_user');
    const savedToken = localStorage.getItem('tahrir_token');
    if (savedUser && savedToken) {
      try {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        loadUserWallet();
      } catch {
        resetSession();
      }
    } else if (savedUser) {
      resetSession();
    }
  }, [loadUserWallet, resetSession]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAuthModal(false);
        setShowShop(false);
        setSelectedPackage(null);
        if (!paymentSuccess) setActiveOrder(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paymentSuccess]);

  // Taymer va to'lovni avtomatik tekshirish
  useEffect(() => {
    if (!activeOrder || paymentSuccess || UZS_WALLET_MODE) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setActiveOrder(null);
          addToast('warning', 'Vaqt tugadi', "To'lov sessiyasi muddati tugadi. Iltimos qaytadan urinib ko'ring.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const polling = setInterval(async () => {
      try {
        const res = await authFetch(`${API_URL}${UZS_WALLET_MODE?'/api/uzs/payment/check-status':'/api/payment/check-status'}/${activeOrder.orderId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.status === 'EXPIRED') {
            setActiveOrder(null);
            addToast('warning','Toʻlov muddati tugadi','5 daqiqalik buyurtma muddati tugadi. Yangi buyurtma yarating.');
            return;
          }
          if (data.status === 'PAID') {
            clearInterval(timer);
            clearInterval(polling);
            const totalGained = UZS_WALLET_MODE?activeOrder.exactAmount:activeOrder.pkg.amount + (activeOrder.pkg.bonus || 0);
            setSuccessCoins(totalGained);
            setPaymentSuccess(true);
            setActiveOrder(null);
            if (user) await loadUserWallet();
          }
        }
      } catch {
        // Tarmoq xatolarini sokin o'tkazib yuboramiz
      }
    }, 3000);

    return () => {
      clearInterval(timer);
      clearInterval(polling);
    };
  }, [activeOrder, paymentSuccess, user, loadUserWallet, addToast]);

  // Keep a checkout accessible after closing the modal or refreshing the tab.
  useEffect(()=>{
    if(!UZS_WALLET_MODE||!user?.id||activeOrder)return;
    try{
      const raw=localStorage.getItem('tahrir_pending_uzs_order');
      if(!raw)return;
      const cached=JSON.parse(raw);
      if(cached.userId!==user.id||typeof cached.orderId!=='string'||
         !Number.isSafeInteger(cached.amount)||cached.amount<2000)return;
      const pkg:CoinPackage={id:'uzs_wallet',amount:cached.amount,numericPrice:cached.amount,
        priceUzs:formatPrice(cached.amount)+' soʻm',priceUsd:'',iconType:'basic'};
      setActiveOrder({orderId:cached.orderId,pkg,exactAmount:cached.amount,
        createdAt:cached.createdAt,expiresAt:cached.expiresAt});
    }catch{}
  },[user?.id]);
  useEffect(()=>{
    if(!UZS_WALLET_MODE||!activeOrder||!user?.id)return;
    try{localStorage.setItem('tahrir_pending_uzs_order',JSON.stringify({
      userId:user.id,orderId:activeOrder.orderId,amount:activeOrder.exactAmount,
      createdAt:activeOrder.createdAt,expiresAt:activeOrder.expiresAt
    }));}catch{}
  },[activeOrder,user?.id]);

  const handleStartUzsPayment = async (amount:number) => {
    if(!user){setShowShop(false);setAuthMode('login');setShowAuthModal(true);return;}
    try{
      const response=await authFetch(API_URL+'/api/uzs/payment/create-order',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({amount})
      });
      const data=await response.json().catch(()=>({}));
      if(response.status===401){
        resetSession();setShowShop(false);setAuthMode('login');setShowAuthModal(true);return;
      }
      if(!response.ok && data.code==='ORDER_ALREADY_ACTIVE'&&typeof data.orderId==='string'){
        const previous=await authFetch(API_URL+'/api/uzs/payment/check-status/'+encodeURIComponent(data.orderId));
        if(previous.ok){
          const old=await previous.json();
          if(Number.isSafeInteger(old.amount)&&old.amount>=2000){
            const pkg:CoinPackage={id:'uzs_wallet',amount:old.amount,numericPrice:old.amount,
              priceUzs:formatPrice(old.amount)+' soʻm',priceUsd:'',iconType:'basic'};
            setActiveOrder({orderId:data.orderId,pkg,exactAmount:old.amount,
              createdAt:old.createdAt,expiresAt:old.expiresAt});
            setShowShop(false);
            return;
          }
        }
      }
      if(!response.ok||typeof data.orderId!=='string'||
        !Number.isSafeInteger(data.amount)||data.amount<2000){
        addToast('error','Buyurtma xatosi',data.error||'Toʻlovni boshlash imkonsiz');return;
      }
      const paymentPackage:CoinPackage={
        id:'uzs_wallet',amount:data.amount,numericPrice:data.amount,
        priceUzs:formatPrice(data.amount)+' soʻm',priceUsd:'',iconType:'basic'
      };
      setActiveOrder({orderId:data.orderId,pkg:paymentPackage,exactAmount:data.amount,
        createdAt:data.createdAt,expiresAt:data.expiresAt});
      setTimeLeft(Number(data.expiresInSeconds)||1800);setShowShop(false);
    }catch{addToast('error','Server xatosi','Toʻlov serveriga ulanib boʻlmadi');}
  };

  const handleStartPayment = async (pkg: CoinPackage) => {
    if (!user) {
      setShowShop(false);
      setAuthMode('login');
      setShowAuthModal(true);
      return;
    }

    let order: { orderId: string; amount: number };
    try {
      const res = await authFetch(`${API_URL}/api/payment/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageId: pkg.id })
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        resetSession();
        setShowShop(false);
        setAuthMode('login');
        setShowAuthModal(true);
        return;
      }
      if (!res.ok || !data.orderId) {
        addToast('error', 'Xatolik', data.error || 'Buyurtma yaratib boʻlmadi');
        return;
      }
      order = { orderId: data.orderId, amount: data.amount };
    } catch {
      addToast('error', 'Xatolik', 'Serverga ulanib boʻlmadi');
      return;
    }

    setActiveOrder({
      orderId: order.orderId,
      pkg,
      exactAmount: order.amount
    });
    setTimeLeft(300);
    setShowShop(false);
    setSelectedPackage(null);
  };

  const handleStartCustomPayment = async (mode:'budget'|'coins',value:number,quote:FlexibleCoinQuote) => {
    if(!user) {
      setShowShop(false);
      setAuthMode('login');
      setShowAuthModal(true);
      return;
    }
    // Quotes are advisory; the backend recalculates both price and coins.
    try {
      const response=await authFetch(API_URL+'/api/payment/create-order',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(mode==='budget'?{customBudget:value}:{customCoins:value})
      });
      const data=await response.json().catch(()=>({}));
      if(response.status===401) {
        resetSession();setShowShop(false);setAuthMode('login');setShowAuthModal(true);
        return;
      }
      if(!response.ok||!data.orderId||!Number.isSafeInteger(data.amount)||
         !Number.isSafeInteger(data.coins)||data.coins<1||data.coins>1150) {
        addToast('error','Xatolik',data.error||'Buyurtma yaratib boʻlmadi');
        return;
      }
      const customPkg:CoinPackage={
        id:'custom_'+mode,amount:data.coins,numericPrice:data.amount,
        priceUzs:formatPrice(data.amount)+' soʻm',priceUsd:'Maxsus narx',
        iconType:'basic'
      };
      setActiveOrder({orderId:data.orderId,pkg:customPkg,exactAmount:data.amount});
      setTimeLeft(300);
      setShowShop(false);
      setSelectedPackage(null);
    }catch{
      addToast('error','Xatolik','Serverga ulanib boʻlmadi');
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthAccountNotFound(false);

    if (authMode === 'register' && authPassword.length < 6) {
      setAuthError('Parol kamida 6 ta belgidan iborat boʻlishi shart');
      return;
    }

    setIsAuthLoading(true);
    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';

    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: authIdentifier,
          password: authPassword,
          name: authName
        })
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setAuthAccountNotFound(authMode === 'login' && data.code === 'ACCOUNT_NOT_FOUND');
        setAuthError(data.error || 'Xatolik yuz berdi');
        setIsAuthLoading(false);
        return;
      }

      localStorage.setItem('tahrir_user', JSON.stringify(data.user));
      localStorage.setItem('tahrir_token', data.token);
      setUser(data.user);
      setUserCoins(UZS_WALLET_MODE?0:data.user.coins);
      setShowAuthModal(false);
      setAuthIdentifier('');
      setAuthPassword('');
      setAuthName('');
      loadUserWallet();
      addToast('success', 'Muvaffaqiyatli!', authMode === 'login' ? 'Tizimga xush kelibsiz!' : (UZS_WALLET_MODE?'Yangi hisob ochildi!':'Yangi hisob ochildi va +15 tanga berildi!'));
    } catch {
      setAuthError('Serverga ulanishda xatolik yuz berdi');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleGoogleCredential = async (credential:string) => {
    if(isAuthLoading)return;
    setAuthAccountNotFound(false);
    setAuthError('');
    setIsAuthLoading(true);
    try{
      const res=await fetch(API_URL+'/api/auth/google',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({credential})
      });
      const data=await res.json().catch(()=>({}));
      if(!res.ok||!data.token||!data.user){
        setAuthError(data.error||'Google orqali kirish amalga oshmadi.');
        return;
      }
      localStorage.setItem('tahrir_user',JSON.stringify(data.user));
      localStorage.setItem('tahrir_token',data.token);
      setUser(data.user);
      setUserCoins(UZS_WALLET_MODE?0:data.user.coins);
      setShowAuthModal(false);
      setAuthIdentifier('');setAuthPassword('');setAuthName('');
      loadUserWallet();
      addToast('success','Xush kelibsiz!',data.created?'Google orqali hisob yaratildi.':'Google orqali kirdingiz.');
    }catch{
      setAuthError('Google bilan bogʻlanib boʻlmadi. Qayta urinib koʻring.');
    }finally{setIsAuthLoading(false);}
  };

  const handleLogout = () => {
    resetSession();
    addToast('info', 'Chiqildi', 'Hisobdan chiqdingiz');
  };

  const requireLoginForTranslit = () => {
    addToast('warning', 'Avtorizatsiya kerak', 'Kirill ↔ Latin vositasidan foydalanish uchun tizimga kiring');
    setAuthMode('login');
    setShowAuthModal(true);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!user) { requireLoginForTranslit(); return; }
    setInputText(e.target.value);
  };

  const handlePasteToTranslit = async () => {
    if (!user) { requireLoginForTranslit(); return; }
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setInputText(text);
        addToast('info', 'Qoʻyildi', 'Matn buferdan joylandi');
      }
    } catch {
      addToast('error', 'Ruxsat yoʻq', 'Buferdan oʻqish taqiqlandi');
    }
  };

  const toggleDirection = () => {
    if (!user) { requireLoginForTranslit(); return; }
    setDirection(direction === 'cyr2lat' ? 'lat2cyr' : 'cyr2lat');
    setInputText(outputText);
    setAiOverrides({});
  };

  // Pulli Gemini: faqat qoidalar hal qila olmagan soʻzlar uchun, matn <= AI_MAX_WORDS soʻz
  const handleAiRefine = async () => {
    if (!user) { requireLoginForTranslit(); return; }
    if (translitWords > AI_MAX_WORDS) {
      addToast('warning', 'Matn uzun', `AI tekshiruvi ${AI_MAX_WORDS} soʻzgacha matn uchun`);
      return;
    }
    setIsAiRefining(true);
    try {
      const res = await authFetch(`${API_URL}/api/transliterate/ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: inputText }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        resetSession();
        requireLoginForTranslit();
        return;
      }
      if (!res.ok) {
        addToast('error', 'AI tekshiruvi', data.error || 'Xatolik yuz berdi. Qoidalar asosidagi natija qoldirildi.');
        return;
      }
      const found = Object.keys(data.overrides || {}).length;
      if (found > 0) {
        setAiOverrides((prev) => ({ ...prev, ...data.overrides }));
        addToast('success', 'Aniqlashtirildi', `${found} ta soʻz AI yordamida tekshirildi`);
      } else {
        addToast('info', 'AI tekshiruvi', 'Qoidalar asosidagi natija toʻgʻri deb topildi');
      }
    } catch {
      addToast('error', 'Xatolik', 'Serverga ulanib boʻlmadi.');
    } finally {
      setIsAiRefining(false);
    }
  };

  const processSelectedFile = async (selectedFile: File) => {
    if (!/\.docx$/i.test(selectedFile.name)) {
      const message = 'Iltimos, faqat .DOCX formatidagi Word faylini yuklang.';
      setFile(null);
      setPageInfo(null);
      setFileFormatError(message);
      addToast('warning', 'Notoʻgʻri format!', message);
      return;
    }
    setFileFormatError('');
    if (selectedFile.size > 25 * 1024 * 1024 || selectedFile.size === 0) {
      setFile(null);
      setPageInfo(null);
      setFileFormatError('DOCX fayli boʻsh yoki hajmi 25 MB dan katta.');
      addToast('error', 'Fayl hajmi', 'Fayl boʻsh boʻlmasligi va 25 MB dan oshmasligi kerak.');
      return;
    }

    // Keep the chosen document if the server temporarily crashes, sleeps
    // or loses connectivity. Users can retry the same quote without reupload.
    setFile(selectedFile);
    setPageInfo(null);
    setIsCountingPages(true);
    const formData = new FormData();
    formData.append('document', selectedFile);

    const fetchQuote = async () => {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 300000);
      try {
        return await fetch(`${API_URL}/api/count-pages`, {
          method: 'POST',
          body: formData,
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timeout);
      }
    };

    try {
      let res: Response;
      try {
        res = await fetchQuote();
      } catch {
        // One limited retry for a transient Render restart/cold start.
        await new Promise(resolve => window.setTimeout(resolve, 1250));
        res = await fetchQuote();
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Number.isSafeInteger(data.pages) || data.pages < 1 ||
          !Number.isSafeInteger(data.requiredCoins) || data.requiredCoins < 1) {
        const message = data.error || 'DOCX faylini oʻqib boʻlmadi. Boshqa .DOCX faylini tanlang.';
        setFileFormatError(message);
        setPageInfo(null);
        addToast('warning', 'Fayl qabul qilinmadi', message);
        return;
      }
      setPageInfo({ pages: data.pages, words: Number.isSafeInteger(data.words) ? data.words : undefined, requiredCoins: data.requiredCoins,
        processingMode: data.processingMode === 'background' ? 'background' : 'instant' });
      setFileFormatError('');
    } catch {
      setPageInfo(null);
      const message = 'Server vaqtincha javob bermayapti. Faylingiz saqlandi — «Qayta hisoblash»ni bosing.';
      setFileFormatError(message);
      addToast('error', 'Ulanish uzildi', message);
    } finally {
      setIsCountingPages(false);
    }
  };


  // Large documents run as bounded server jobs. Polling is separate from
  // uploading; interruption of the browser never causes a coin charge.
  useEffect(() => {
    if (!spellJob || !['queued','processing'].includes(spellJob.status)) return;
    let disposed = false;
    let polling = false;
    const poll = async () => {
      if (polling || disposed) return;
      polling = true;
      try {
        const r = await authFetch(`${API_URL}/api/check-file/jobs/${spellJob.id}`);
        const data = await r.json().catch(() => ({}));
        if (disposed) return;
        if (!r.ok) {
          setSpellJob(j => j?.id===spellJob.id?{...j,status:'failed',error:data.error||'Serverdagi jarayon topilmadi. Tangalar yechilmadi.'}:j);
          return;
        }
        if (['queued','processing','ready','failed'].includes(data.status)) {
          setSpellJob(j => j?.id===spellJob.id ? {
            ...j,status:data.status,progress:Number(data.progress)||0,error:data.error||undefined,warning:data.warning||undefined,unverifiedWords:Number(data.unverifiedWords)||0
          }:j);
        }
      } catch {
        // Temporary network issues never create a new charge or duplicate job.
      } finally { polling=false; }
    };
    void poll();
    const timer=window.setInterval(()=>{void poll();},2800);
    return ()=>{disposed=true;window.clearInterval(timer);};
  }, [spellJob?.id,spellJob?.status]);

  const downloadSpellJob = async () => {
    if (!spellJob || spellJob.status!=='ready') return;
    const job=spellJob;
    setSpellJob(prev=>prev?.id===job.id?{...prev,status:'downloading'}:prev);
    try {
      const res=await authFetch(`${API_URL}/api/check-file/jobs/${job.id}/download`);
      if (!res.ok) {
        const data=await res.json().catch(()=>({}));
        throw new Error(data.error||'Natijani yuklab boʻlmadi. Tangalar yechilmadi.');
      }
      const blob=await res.blob();
      if(!blob.size)throw new Error('Natija fayli boʻsh');
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;
      const partial=res.headers.get('x-spellcheck-partial')==='true';
      a.download=(partial?'qisman_':'tahrirlangan_')+job.filename;
      document.body.appendChild(a);a.click();a.remove();
      window.setTimeout(()=>URL.revokeObjectURL(url),60000);
      setSpellJob(null);
      addToast(partial?'warning':'success',partial?'DOCX qisman tekshirildi':'DOCX tayyor!',partial?'Ayrim soʻzlar AI tomonidan tekshirilmadi. Natija bepul, pul yechilmadi.':'Hujjat yuklandi. Toʻlov fayl yuborilgach hisoblanadi.');
      await loadUserWallet();
      window.setTimeout(()=>{void loadUserWallet();},1200);
    } catch (e) {
      const message=e instanceof Error?e.message:'Serverga ulanib boʻlmadi';
      setSpellJob(j=>j?.id===job.id?{...j,status:'ready',error:message}:j);
      addToast('error','Yuklash xatoligi',message);
    }
  };

  const handleProcessDocx = async () => {
    if (!user) {
      setAuthMode('login');
      setShowAuthModal(true);
      return;
    }

    if (!file || !pageInfo) return;
    if (spellJob && spellJob.status!=='failed') return;

    const requiredAmount=UZS_WALLET_MODE?pageInfo.pages*400:pageInfo.requiredCoins;
    if ((UZS_WALLET_MODE&&uzsBalance===null)||userCoins < requiredAmount) {
      addToast('error', UZS_WALLET_MODE?'Mablagʻ yetarli emas!':'Yetarli tanga yoʻq!',
        UZS_WALLET_MODE?`Kerak: ${requiredAmount} soʻm, balans: ${uzsBalance??0} soʻm.`:`Kerak: ${pageInfo.requiredCoins} tanga, sizda: ${userCoins} tanga.`);
      setTimeout(() => setShowShop(true), 900);
      return;
    }

    setIsProcessingDoc(true);
    
    const formData = new FormData();
    formData.append('document', file);

    formData.append('expectedCoins',String(pageInfo.requiredCoins));
    try {
      if (pageInfo.processingMode === 'background') {
        const res=await authFetch(`${API_URL}/api/check-file/jobs`,{
          method:'POST',body:formData
        });
        const data=await res.json().catch(()=>({}));
        if(!res.ok){
          if(res.status===402)setShowShop(true);
          if(res.status===409&&data.jobId){
            setSpellJob({id:data.jobId,filename:file.name,status:'queued',progress:0});
            return;
          }
          throw new Error(data.error||'Katta DOCX tekshiruvi boshlanmadi');
        }
        setSpellJob({id:data.jobId,filename:file.name,status:'queued',progress:0});
        addToast('info','Katta hujjat qabul qilindi',(UZS_WALLET_MODE?'Hujjat serverda navbat bilan tekshiriladi. Mablagʻ hozircha yechilmadi.':'Hujjat serverda navbat bilan tekshiriladi. Tangalar hozircha yechilmadi.'));
        return;
      }
      const res = await authFetch(`${API_URL}/api/check-file`, {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `tahrirlangan_${file.name}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => window.URL.revokeObjectURL(url), 1000);

        addToast('success', 'Tayyor!', 'Hujjat muvaffaqiyatli tahrirlandi.');
        await loadUserWallet();
      } else {
        const errorData = await res.json().catch(() => ({}));
        addToast('error', 'Xatolik', errorData.error || 'Hujjatni qayta ishlashda xatolik yuz berdi.');
      }
    } catch (e) {
      addToast('error', 'Xatolik', e instanceof Error?e.message:'Serverga ulanib boʻlmadi.');
    } finally {
      setIsProcessingDoc(false);
    }
  };

  const handleSelectConverterFile = (selectedFile: File) => {
    const validExts = ['.docx', '.doc', '.txt', '.pdf', '.rtf', '.odt', '.html', '.htm', '.jpg', '.jpeg', '.png', '.webp'];
    const lower = selectedFile.name.toLowerCase();
    const isSupported = validExts.some((ext) => lower.endsWith(ext));

    if (!isSupported) {
      addToast('warning', 'Qoʻllab-quvvatlanmaydi!', 'Word, PDF, TXT, ODT, RTF, HTML yoki rasm yuklang.');
      return;
    }

    if(selectedFile.size > 25 * 1024 * 1024){
      addToast('warning','Fayl juda katta','Fayl hajmi 25 MB dan oshmasligi kerak.');
      return;
    }
    const fileExt=lower.split('.').pop() || '';
    if(['jpg','jpeg','png','webp'].includes(fileExt)){
      setTargetFormat('pdf');
    }else if(fileExt==='pdf'){
      setTargetFormat('docx');
      setPdfWordMode('editable');
    }else if(['txt','doc','docx','odt','rtf','html','htm'].includes(fileExt)){
      setTargetFormat('pdf');
    }
    setConverterFile(selectedFile);
  };

  const handleConvertFile = async () => {
    if (!converterFile) return;

    setIsConverting(true);

    const formData = new FormData();
    formData.append('files', converterFile);
    formData.append('targetFormat', targetFormat);
    formData.append('mode', pdfWordMode);

    try {
      const res = await fetch(`${API_URL}/api/convert-file`, {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const nameWithoutExt = converterFile.name.substring(0, converterFile.name.lastIndexOf('.')) || converterFile.name;
        a.download = `${nameWithoutExt}.${targetFormat}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => window.URL.revokeObjectURL(url), 1000);

        const actualMode=res.headers.get('X-Conversion-Mode')||'';
        addToast('success', 'Oʻgirildi!',
          actualMode==='visual'
            ? 'Asl koʻrinish saqlandi. Word sahifalari rasm sifatida joylangan.'
            : actualMode==='editable-layout'
              ? 'Tahrirlanadigan Word tayyor. Ayrim elementlar joylashuvi farq qilishi mumkin.'
              : actualMode==='editable-text'
                ? 'Matn saqlandi. Murakkab bezak farq qilishi mumkin.'
                : 'Fayl muvaffaqiyatli konvertatsiya qilindi!');
      } else {
        const errorData = await res.json().catch(() => ({}));
        addToast('error', 'Xatolik', errorData.error || 'Faylni oʻgirishda xatolik yuz berdi.');
      }
    } catch {
      addToast('error', 'Xatolik', 'Serverga ulanib boʻlmadi.');
    } finally {
      setIsConverting(false);
    }
  };

  const copyToClipboard = () => {
    if (!outputText) return;
    navigator.clipboard.writeText(outputText);
    setCopied(true);
    addToast('success', 'Nusxalandi', direction === 'cyr2lat' ? 'Lotin alifbosidagi matn nusxalandi' : 'Kirill alifbosidagi matn nusxalandi');
    setTimeout(() => setCopied(false), 2000);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  };

  const formatPrice = (val: number) => {
    return new Intl.NumberFormat('uz-UZ').format(val);
  };

  const copyCard = () => {
    navigator.clipboard.writeText(CARD_NUMBER);
    setCardCopied(true);
    addToast('success', 'Nusxalandi', 'Karta raqami buferga nusxalandi');
    setTimeout(() => setCardCopied(false), 2000);
  };

  const copyAmount = () => {
    if (!activeOrder) return;
    navigator.clipboard.writeText(String(activeOrder.exactAmount));
    setAmountCopied(true);
    addToast('success', 'Nusxalandi', 'Aniq summa nusxalandi');
    setTimeout(() => setAmountCopied(false), 2000);
  };

  return (
    <main className="tahrir-ui min-h-screen bg-[var(--page-bg)] text-[var(--text-main)] selection:bg-[#C79A3E]/35 selection:text-[#FFF] font-sans relative overflow-x-hidden">
      
      {/* Honey Bronze Luxe: warm metallic atmosphere without photographs or distracting movement. */}
      <Ambient />

      {/* TOAST BILDIRISHNOMALARI (Z-INDEX 9999 BILAN OYNA USTIDA TURADI) */}
      <div className="fixed top-5 right-5 z-[9999] flex flex-col gap-2.5 max-w-sm pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 40, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.9 }}
              transition={{ duration: 0.22 }}
              className={`p-4 rounded-2xl border shadow-[var(--modal-shadow)] backdrop-blur-2xl pointer-events-auto flex items-start gap-3 ${
                toast.type === 'success' 
                  ? 'bg-[#e4ecc9]/95 border-emerald-700/40 text-emerald-950' 
                  : toast.type === 'error' 
                  ? 'bg-[#f1d2b4]/95 border-red-800/40 text-red-950' 
                  : toast.type === 'warning'
                  ? 'bg-[#f6e0a4]/95 border-amber-700/50 text-amber-950 ring-1 ring-amber-600/20'
                  : 'bg-[var(--surface)] border-[#C79A3E]/35 text-[var(--text-main)]'
              }`}
            >
              <div className="shrink-0 mt-0.5">
                {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-700" />}
                {toast.type === 'error' && <AlertTriangle className="w-5 h-5 text-rose-700" />}
                {toast.type === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-700 animate-pulse" />}
                {toast.type === 'info' && <Info className="w-5 h-5 text-[var(--accent)]" />}
              </div>
              <div className="flex-1 text-left">
                <p className="text-sm font-bold leading-tight">{toast.title}</p>
                <p className="text-[13px] opacity-90 mt-0.5 leading-relaxed">{toast.message}</p>
              </div>
              <button 
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))} 
                className="opacity-60 hover:opacity-100 p-0.5 text-xs transition-opacity cursor-pointer pointer-events-auto"
              >
                ✕
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* SHAPKA / NAV QISMI */}
      <header className="tahrir-header sticky top-3 z-40 mx-auto w-[calc(100%-24px)] max-w-[1210px] transition-all">
        <div className="tahrir-header-inner mx-auto px-4 sm:px-6 h-[68px] sm:h-[74px] flex items-center justify-between gap-2">
          <motion.div 
            initial={{ opacity: 0, x: -15 }}
            animate={{ opacity: 1, x: 0 }}
            className="tahrir-brand flex items-center gap-2.5 sm:gap-3 cursor-pointer group"
          >
            <div className="tahrir-brand-mark w-10 h-10 rounded-2xl bg-gradient-to-br from-[#E6C16E] to-[#8A6420] p-[1px] transition-transform duration-300 group-hover:scale-105">
              <div className="w-full h-full bg-[var(--modal-bg)] rounded-2xl flex items-center justify-center">
                <Feather className="w-5 h-5 text-[var(--gold-text)] transition-transform duration-300 group-hover:rotate-12" />
              </div>
            </div>
            <span className="tahrir-brand-title text-xl sm:text-2xl font-serif font-bold tracking-wider">
              TAHRIR<span className="text-[var(--accent)] drop-shadow-[0_0_15px_rgba(199,154,62,0.4)]">.AI</span>
            </span>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, x: 15 }}
            animate={{ opacity: 1, x: 0 }}
            className="tahrir-nav flex items-center gap-2.5 sm:gap-3.5"
          >
            <motion.button
              data-guide="guide-btn"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setGuideOpen(true)}
              title="Qoʻllanma"
              aria-label="Qoʻllanma"
              className="tahrir-navlink flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="hidden sm:inline">Qoʻllanma</span>
            </motion.button>

            <div data-guide="account" className="tahrir-nav flex items-center gap-2.5 sm:gap-3.5">
            {user ? (
              <>
                <motion.button 
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setShowShop(true)}
                  className="tahrir-navlink flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all cursor-pointer"
                >
                  <Coins className="w-4 h-4 text-[var(--accent)] animate-pulse" />
                  <span className="text-xs sm:text-sm font-semibold text-[var(--gold-text)]">{UZS_WALLET_MODE?formatPrice(userCoins)+' soʻm':userCoins+' tanga'}</span>
                </motion.button>

                <div className="tahrir-nav-account flex items-center gap-2 py-1.5 px-3 rounded-xl">
                  <div className="w-6 h-6 rounded-lg bg-[var(--surface-alt)] flex items-center justify-center">
                    <User className="w-3.5 h-3.5 text-[var(--accent)]" />
                  </div>
                  <span className="text-xs font-semibold text-[var(--text-main)] max-w-[100px] sm:max-w-[130px] truncate">{user.name}</span>
                  <button 
                    onClick={handleLogout} 
                    title="Chiqish"
                    className="text-[var(--text-muted)] hover:text-rose-700 p-1 transition-colors rounded-md hover:bg-rose-500/10 ml-1 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <div className="relative flex items-center gap-2">
                {UZS_WALLET_MODE && (
                  <motion.button
                    type="button"
                    data-guide="welcome-gift"
                    aria-label="Roʻyxatdan oʻting va 5 000 soʻm sovgʻa oling"
                    onClick={() => { setAuthMode('register'); setShowAuthModal(true); }}
                    animate={reduceMotion ? undefined : { y: [0, -3, 0] }}
                    transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute right-0 top-[calc(100%+15px)] z-50 flex w-max max-w-[250px] items-center gap-2 rounded-full border border-[#B3CBA5] bg-gradient-to-br from-[#F7F9E9] via-[#E4EED5] to-[#CADFBE] px-3 py-2 text-left text-[#31573D] shadow-[0_8px_24px_rgba(38,65,38,0.18),inset_0_1px_0_rgba(255,255,255,0.95)] transition-[box-shadow,filter] hover:brightness-105 hover:shadow-[0_10px_26px_rgba(38,65,38,0.26)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A8C79A] lg:static lg:max-w-none"
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[#ACC59E] bg-gradient-to-br from-[#F7F9E7] to-[#B6D3A7]">
                      <Gift size={15} strokeWidth={1.9} />
                    </span>
                    <span className="leading-tight">
                      <span className="block text-[10px] font-semibold">Roʻyxatdan oʻting</span>
                      <span className="block whitespace-nowrap text-xs font-extrabold">5 000 soʻm sovgʻa</span>
                    </span>
                  </motion.button>
                )}
              <motion.button 
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => { setAuthMode('login'); setShowAuthModal(true); }}
                aria-label="Kirish"
                className="tahrir-navlink px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span className="hidden min-[430px]:inline">Kirish</span>
              </motion.button>
              </div>
            )}

            <motion.button 
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => user ? setShowShop(true) : setShowAuthModal(true)}
              className="tahrir-nav-shop px-4 sm:px-5 py-2 text-sm font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{UZS_WALLET_MODE?'Hisobni toʻldirish':'Doʻkon'}</span>
            </motion.button>
            </div>
          </motion.div>
        </div>
      </header>

      {guideOpen && <GuideTour onClose={closeGuide} onTabChange={setActiveTab} />}

      {/* ASOSIY QISM */}
      <div className="tahrir-focus-stage relative z-10 max-w-6xl mx-auto px-4 sm:px-8 pt-9 pb-20 text-center">
        
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.20em] text-[var(--gold-text)]">
            Tahrir AI — o‘zbek matnlari uchun onlayn vositalar
          </p>
          <h1 className="tahrir-hero text-4xl sm:text-5xl md:text-6xl font-serif font-normal tracking-tight text-[var(--text-main)] max-w-3xl mx-auto leading-tight">
            {['Mukammal','grammatika'].map((word,i)=>(
              <span key={word} className="tahrir-word" style={{animationDelay:`${0.15+i*0.12}s`}}>{word}&nbsp;</span>
            ))}
            {['va','matn','sofligi'].map((word,i)=>(
              <span key={word} className="tahrir-word italic tahrir-shimmer" style={{animationDelay:`${0.4+i*0.14}s`}}>{word}{i<2?'\u00a0':''}</span>
            ))}
          </h1>

          <p className="tahrir-lead mt-4 text-base sm:text-lg text-[var(--text-secondary)] max-w-xl mx-auto font-light leading-relaxed">
            Katta hajmdagi ilmiy dissertatsiya va maqolalarni bir zumda Kirilldan Lotinga oʻgirish, imlo xatolarini sunʼiy intellekt orqali tahrirlash hamda fayllarni erkin konvertatsiya qilish.
          </p>
          <div className="mt-4">
            <Link
              href="/about"
              className="group inline-flex items-center justify-center gap-2.5 rounded-full border border-[#FBE5C2]/80 bg-[linear-gradient(135deg,#F9E8CD_0%,#E7BF8E_54%,#CD975B_100%)] px-5 py-2.5 text-sm font-bold tracking-[0.01em] text-[#3F2618] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_24px_rgba(44,21,8,0.23),0_0_18px_rgba(242,193,126,0.2)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#FFF5E0] hover:brightness-110 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_12px_30px_rgba(44,21,8,0.28),0_0_24px_rgba(249,205,143,0.42)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFE5BC]"
            >
              <span>Tahrir AI haqida</span>
              <ArrowRight size={16} aria-hidden="true" className="shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
          <div className="tahrir-hero-divider" aria-hidden="true"><span /></div>
        </motion.div>

        {/* Honey Bronze Luxe glossy tool shell */}
        <div className="tahrir-workspace-shell mt-8">
        {/* TABLAR */}
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="flex justify-center"
        >
          <div data-guide="tabs" role="tablist" aria-label="Tahrir AI vositalari" className="tahrir-tabs p-1.5 rounded-2xl flex flex-wrap gap-1">
            {[
              { id: 'translit', label: 'Kirill ↔ Latin', icon: RefreshCw, badge: 'Cheksiz' },
              { id: 'corrector', label: 'Imlo Tahrirchi', icon: Sparkles, badge: 'AI Pro' },
              { id: 'converter', label: 'Fayl Konverter', icon: FileType, badge: 'Bepul' }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  role="tab"
                  aria-selected={isActive}
                  className={`tahrir-tab relative px-4 py-3 rounded-xl text-sm sm:text-base font-semibold transition-all duration-200 flex items-center gap-2 cursor-pointer ${
                    isActive ? 'is-active text-[#FFF2DE]' : 'text-[#563820] hover:text-[#442914]'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeTabPill"
                      className="tahrir-active-pill absolute inset-0 rounded-xl"
                      transition={{ type: 'spring', stiffness: 310, damping: 32, mass: 0.75 }}
                    />
                  )}
                  <Icon className={`w-4 h-4 relative z-10 transition-colors ${isActive ? 'text-[var(--gold-text)]' : ''}`} />
                  <span className="tahrir-tab-label relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* TABLAR ICHIDAGI MAYDON */}
        <motion.div
          layout={!reduceMotion}
          className="tahrir-tab-content mt-3"
          transition={reduceMotion ? { duration: 0 } : { layout: { type: 'spring', stiffness: 210, damping: 30, mass: 0.85 } }}
        >
          <AnimatePresence mode="wait" initial={false}>
            
            {activeTab === 'translit' && (
              <motion.div 
                key="tab-translit"
                data-guide="translit"
                initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.994 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -7, scale: 0.997 }}
                transition={reduceMotion ? { duration: 0.01 } : { duration: 0.37, ease: [0.22, 1, 0.36, 1] }}
                className="text-left"
              >
                <div className="flex items-center justify-center gap-3 mb-5">
                  <span className={`text-xs font-bold tracking-wider uppercase transition-all drop-shadow-sm ${direction === 'cyr2lat' ? 'tahrir-onbg font-extrabold' : 'tahrir-onbg opacity-70'}`}>
                    KIRILL
                  </span>
                  <motion.button
                    whileHover={{ scale: 1.1, rotate: 180 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={toggleDirection}
                    title="Almashtirish"
                    className="w-9 h-9 rounded-xl bg-[var(--surface-alt)] border border-[var(--line)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--gold-text)] hover:border-[#C79A3E]/60 transition-all shadow-md backdrop-blur-md cursor-pointer"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </motion.button>
                  <span className={`text-xs font-bold tracking-wider uppercase transition-all drop-shadow-sm ${direction === 'lat2cyr' ? 'tahrir-onbg font-extrabold' : 'tahrir-onbg opacity-70'}`}>
                    LOTIN
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                  <div className="relative tahrir-panel bg-[var(--surface)] border border-[#C79A3E]/20 rounded-3xl p-5 flex flex-col h-[360px] shadow-[var(--panel-shadow)] backdrop-blur-xl focus-within:border-[#C79A3E]/60 transition-all">
                    <div className="flex justify-between items-center pb-3 border-b border-[var(--line)] text-xs font-bold text-[var(--gold-text)]">
                      <span className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-[#C79A3E] shadow-[0_0_8px_#C79A3E]" />
                        {direction === 'cyr2lat' ? 'KIRILL MATNI' : 'LOTIN MATNI'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handlePasteToTranslit}
                          className="text-[var(--text-muted)] hover:text-[var(--gold-text)] text-xs transition-colors flex items-center gap-1 bg-[var(--surface-alt)] px-2 py-0.5 rounded-md border border-[var(--line)] cursor-pointer"
                          title="Buferdan qoʻyish"
                        >
                          <ClipboardPaste className="w-3.5 h-3.5" /> Qoʻyish
                        </button>
                        {inputText && (
                          <button 
                            onClick={() => { setInputText(''); setAiOverrides({}); }} 
                            className="text-[var(--text-muted)] hover:text-rose-700 text-xs transition-colors flex items-center gap-1 bg-[var(--surface-alt)] px-2 py-0.5 rounded-md border border-[var(--line)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <span className="text-[var(--text-muted)] bg-[var(--surface-alt)] px-2 py-0.5 rounded-md border border-[var(--line)] text-[11px]">
                          {inputText.length} belgi ({translitWords} soʻz)
                        </span>
                      </div>
                    </div>
                    {!user && (
                      <div className="tahrir-login-gate absolute inset-0 z-10 rounded-3xl backdrop-blur-sm flex flex-col items-center justify-center gap-3 px-6 text-center" data-testid="translit-login-gate">
                        <div className="w-11 h-11 rounded-2xl bg-[var(--surface-alt)] border border-[var(--line)] flex items-center justify-center">
                          <Lock className="w-5 h-5 text-[var(--gold-text)]" />
                        </div>
                        <p className="text-sm font-semibold text-[var(--text-main)]">Avtorizatsiya kerak</p>
                        <p className="text-xs text-[var(--text-muted)] max-w-[260px] leading-relaxed">Kirill ↔ Latin vositasidan foydalanish uchun tizimga kiring yoki roʻyxatdan oʻting.</p>
                        <button
                          onClick={() => { setAuthMode('login'); setShowAuthModal(true); }}
                          className="tahrir-primary mt-1 px-5 py-2 rounded-xl bg-gradient-to-r from-[#C79A3E] to-[#8A6420] text-[#0A0706] text-xs font-bold cursor-pointer hover:shadow-[0_8px_24px_rgba(199,154,62,0.3)] transition-all"
                        >
                          Kirish
                        </button>
                      </div>
                    )}
                    <textarea
                      value={inputText}
                      onChange={handleTextChange}
                      placeholder={direction === 'cyr2lat' ? 'Kirill alifbosidagi matnni bu yerga kiriting...' : 'Lotin alifbosidagi matnni bu yerga kiriting...'}
                      className="w-full h-full bg-transparent resize-none outline-none mt-3 text-xs sm:text-sm text-[var(--text-main)] placeholder-[var(--text-muted)] leading-relaxed font-normal"
                    />
                  </div>

                  <div className="tahrir-panel bg-[var(--surface)] border border-[#C79A3E]/20 rounded-3xl p-5 flex flex-col h-[360px] shadow-[var(--panel-shadow)] backdrop-blur-xl relative">
                    <div className="flex justify-between items-center pb-3 border-b border-[var(--line)] text-xs font-bold text-[var(--gold-text)]">
                      <span className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-[#8A6420]" />
                        {direction === 'cyr2lat' ? 'LOTIN NATIJASI' : 'KIRILL NATIJASI'}
                      </span>
                      {outputText && (
                        <motion.button 
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={copyToClipboard}
                          className="flex items-center gap-1.5 text-xs text-[var(--gold-text)] hover:text-[var(--text-main)] bg-[var(--surface-alt)] px-2.5 py-1 rounded-lg border border-[var(--line)] transition-all shadow-sm cursor-pointer"
                        >
                          {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copied ? 'Nusxalandi!' : 'Nusxa olish'}</span>
                        </motion.button>
                      )}
                    </div>
                    <div className="w-full flex-1 min-h-0 overflow-y-auto mt-3 text-xs sm:text-sm text-[var(--text-main)] leading-relaxed whitespace-pre-wrap">
                      {outputText || <span className="text-[var(--text-muted)] italic">Natija bu yerda aks etadi...</span>}
                    </div>
                    {direction === 'lat2cyr' && user && translit.uncertain.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-[var(--line)] flex items-center justify-between gap-3" data-testid="translit-ai-strip">
                        <p className="text-[11px] text-[var(--text-muted)] leading-snug min-w-0">
                          <span className="text-[var(--gold-text)] font-semibold">{translit.uncertain.length} ta shubhali soʻz: </span>
                          <span className="break-words">{translit.uncertain.slice(0, 4).join(', ')}{translit.uncertain.length > 4 ? '…' : ''}</span>
                          {translitWords > AI_MAX_WORDS && (
                            <span className="block text-[var(--text-muted)]">AI tekshiruvi {AI_MAX_WORDS} soʻzgacha matn uchun ({translitWords} ta)</span>
                          )}
                        </p>
                        <button
                          onClick={handleAiRefine}
                          disabled={isAiRefining || translitWords > AI_MAX_WORDS}
                          className="shrink-0 flex items-center gap-1.5 text-[11px] font-bold text-[var(--gold-text)] bg-[var(--surface-alt)] px-3 py-1.5 rounded-lg border border-[var(--line)] hover:border-[#C79A3E]/60 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {isAiRefining ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                          AI bilan aniqlash
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <DocxTranslitPro
                  apiUrl={API_URL}
                  loggedIn={!!user}
                  coins={userCoins}
                  openLogin={() => { setAuthMode('login'); setShowAuthModal(true); }}
                  openShop={() => setShowShop(true)}
                  reloadWallet={loadUserWallet}
                  notify={addToast}
                />
              </motion.div>
            )}

            {activeTab === 'corrector' && (
              <motion.div 
                key="tab-corrector"
                data-guide="corrector"
                initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.994 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -7, scale: 0.997 }}
                transition={reduceMotion ? { duration: 0.01 } : { duration: 0.37, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-4xl mx-auto space-y-6 text-left"
              >
                <div className="tahrir-panel bg-[var(--surface)] border border-[#C79A3E]/20 rounded-3xl p-4 sm:p-6 shadow-[var(--panel-shadow)]">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-medium text-[var(--text-main)] flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[var(--accent)]" />
                      Hujjatni tahrir qilish (Dissertatsiya, Maqola, Referat)
                    </h3>
                  </div>

                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      if (e.dataTransfer.files?.[0]) processSelectedFile(e.dataTransfer.files[0]);
                    }}
                    onClick={() => document.getElementById('fileInput')?.click()}
                    className={`tahrir-dropzone relative rounded-2xl p-5 sm:p-7 border-2 border-dashed transition-all duration-200 bg-[var(--input-bg)] cursor-pointer flex flex-col items-center text-center ${
                      isDragging 
                        ? 'border-[#C79A3E] bg-[#C79A3E]/10 scale-[1.01]' 
                        : 'border-[var(--line)] hover:border-[#C79A3E]/50'
                    }`}
                  >
                    <input
                      id="fileInput"
                      type="file"
                      accept=".docx"
                      className="hidden"
                      onChange={(e) => {
                        const selectedFile = e.currentTarget.files?.[0];
                        e.currentTarget.value = '';
                        if (selectedFile) void processSelectedFile(selectedFile);
                      }}
                    />

                    <div className="tahrir-tool-icon w-12 h-12 rounded-2xl flex items-center justify-center mb-3">
                      <UploadCloud className="w-6 h-6" />
                    </div>

                    {file ? (
                      <div className="flex flex-col items-center gap-3">
                        <div className="flex items-center gap-3 bg-[var(--surface-alt)] border border-[#C79A3E]/40 px-4 py-2.5 rounded-xl">
                          <CheckCircle2 className="w-4 h-4 text-[var(--accent)]" />
                          <div className="text-left">
                            <p className="text-xs sm:text-sm font-semibold text-[var(--text-main)]">{file.name}</p>
                            <p className="text-[10px] text-[var(--text-muted)]">{formatFileSize(file.size)}</p>
                          </div>
                          <button 
                            onClick={(e) => { e.stopPropagation(); setFile(null); setPageInfo(null); }}
                            className="p-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 ml-2 cursor-pointer"
                            title="Oʻchirish"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {isCountingPages ? (
                          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                            <Loader2 className="w-3 h-3 animate-spin text-[var(--accent)]" />
                            <span>Hujjat sahifalari va soʻzlari hisoblanmoqda...</span>
                          </div>
                        ) : pageInfo && (
                          <div className="flex flex-col items-center gap-2">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#C79A3E]/10 border border-[#C79A3E]/30 text-xs text-[var(--gold-text)] font-medium">
                              <span>{formatPrice(pageInfo.pages)} sahifa{pageInfo.words!==undefined?` · ${formatPrice(pageInfo.words)} ta soʻz`:''}</span>
                              <span className="h-3 w-px bg-current opacity-20" aria-hidden="true" />
                              <span>Narxi: <b>{UZS_WALLET_MODE?formatPrice(pageInfo.pages*400)+' soʻm':pageInfo.requiredCoins+' tanga'}</b></span>
                            </div>
                            {pageInfo.processingMode==='background'&&
                              <p className="text-xs font-medium text-[#765339]">
                                Katta hujjat — bosqichma-bosqich tekshiriladi, tayyor boʻlgach yuklab olinadi.
                              </p>}
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <h4 className="text-sm sm:text-base font-medium text-[var(--text-main)]">
                          Hujjatni bu yerga tashlang yoki <span className="text-[var(--accent)] underline decoration-[#C79A3E]/40 underline-offset-4">faylni tanlang</span>
                        </h4>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">Faqat .DOCX formatidagi Word fayli qabul qilinadi.</p>
                      </>
                    )}

                    {spellJob && (
                      <div className="tahrir-spell-job mt-4 w-full max-w-[480px] p-4 rounded-2xl text-left"
                        onClick={e=>e.stopPropagation()} role="status" aria-live="polite">
                        <div className="flex items-center justify-between gap-3 mb-2">
                          <span className="text-sm font-bold text-[#412918]">
                            {spellJob.status==='queued'?'Navbatda':spellJob.status==='processing'?'Hujjat tekshirilmoqda':
                             spellJob.status==='ready'?'Hujjat tayyor':spellJob.status==='downloading'?'Yuklanmoqda':'Tekshiruv yakunlanmadi'}
                          </span>
                          <span className="text-xs text-[#765033] font-bold tabular-nums">{spellJob.progress}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#CBA277]/40 overflow-hidden">
                          <motion.div className="h-full rounded-full bg-gradient-to-r from-[#986039] to-[#C79654]"
                            animate={{width:`${spellJob.progress}%`}}
                            transition={{duration:.65,ease:'easeOut'}} />
                        </div>
                        {spellJob.error&&<p className="text-xs text-[#984437] mt-2">{spellJob.error}</p>}
                        {spellJob.warning&&<p className="text-xs text-[#984437] mt-2">{spellJob.warning}</p>}
                        <p className="text-xs text-[#765033] mt-2">
                          {spellJob.status==='ready'?(spellJob.warning?'Hujjat qisman tekshirildi. Tekshirilmagan soʻzlar xato deb belgilanmadi va pul yechilmaydi.':'Tayyor DOCX-ni yuklab oling — toʻlov faqat yuborish tugagach hisoblanadi.'):
                          'Tekshiruv fon rejimida davom etadi. Jarayon muvaffaqiyatsiz boʻlsa, tangalar yechilmaydi.'}
                        </p>
                        {spellJob.status==='ready'&&(
                          <button type="button" onClick={e=>{e.stopPropagation();void downloadSpellJob();}}
                            className="mt-3 w-full rounded-xl bg-[#754127] text-[#FFF2DC] font-bold px-4 py-3 hover:bg-[#925536] transition cursor-pointer">
                            Tayyor DOCX-ni yuklab olish
                          </button>
                        )}
                        {spellJob.status==='failed'&&(
                          <button type="button" onClick={e=>{e.stopPropagation();setSpellJob(null);}}
                            className="mt-3 rounded-xl border border-[#AD774B] text-[#56341F] px-4 py-2 cursor-pointer">
                            Qayta urinib koʻrish
                          </button>
                        )}
                      </div>
                    )}

                    {fileFormatError && (
                      <div className="mt-3 flex flex-col items-center gap-2">
                        <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700">
                          {fileFormatError}
                        </p>
                        {file && !pageInfo && !isCountingPages && (
                          <button type="button"
                            onClick={(e) => { e.stopPropagation(); void processSelectedFile(file); }}
                            className="rounded-xl border border-[#B67A46]/60 bg-[#F6E0C0] px-4 py-2 text-xs font-semibold text-[#512D19] shadow-sm transition hover:bg-[#FFEDD2] cursor-pointer">
                            Qayta hisoblash
                          </button>
                        )}
                      </div>
                    )}

                    <motion.button
                      onClick={(e) => { e.stopPropagation(); handleProcessDocx(); }}
                      disabled={!file || !pageInfo || isProcessingDoc || isCountingPages || !!(spellJob && spellJob.status!=='failed')}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="tahrir-primary mt-6 px-7 py-3 rounded-xl bg-gradient-to-r from-[#C79A3E] to-[#8A6420] text-[#0A0706] font-bold text-xs sm:text-sm shadow-lg shadow-[#C79A3E]/20 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isProcessingDoc ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Gemini AI tahlil qilmoqda...</span>
                        </>
                      ) : (
                        <>
                          <span>Tekshirishni boshlash</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'converter' && (
              <motion.div 
                key="tab-converter"
                data-guide="converter"
                initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.994 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -7, scale: 0.997 }}
                transition={reduceMotion ? { duration: 0.01 } : { duration: 0.37, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-4xl mx-auto text-left"
              >
                <div className="tahrir-panel bg-[var(--surface)] border border-[#C79A3E]/20 rounded-3xl p-4 sm:p-6 shadow-[var(--panel-shadow)]">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-medium text-[var(--text-main)] flex items-center gap-2">
                      <FileType className="w-4 h-4 text-[var(--accent)]" />
                      Universal Fayl Konverter
                    </h3>
                    <span className="text-xs text-emerald-700 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full font-semibold">
                      Cheksiz Bepul
                    </span>
                  </div>

                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsConverterDragging(true); }}
                    onDragLeave={() => setIsConverterDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsConverterDragging(false);
                      if (e.dataTransfer.files?.[0]) handleSelectConverterFile(e.dataTransfer.files[0]);
                    }}
                    onClick={() => document.getElementById('converterFileInput')?.click()}
                    className={`tahrir-dropzone relative rounded-2xl p-5 sm:p-7 border-2 border-dashed transition-all duration-200 bg-[var(--input-bg)] cursor-pointer flex flex-col items-center text-center ${
                      isConverterDragging 
                        ? 'border-[#C79A3E] bg-[#C79A3E]/10 scale-[1.01]' 
                        : 'border-[var(--line)] hover:border-[#C79A3E]/50'
                    }`}
                  >
                    <input
                      id="converterFileInput"
                      type="file"
                      accept=".docx,.doc,.txt,.pdf,.odt,.rtf,.html,.htm,.jpg,.jpeg,.png,.webp"
                      className="hidden"
                      onChange={(e) => {
                        const picked=e.currentTarget.files?.[0];
                        e.currentTarget.value='';
                        if(picked)handleSelectConverterFile(picked);
                      }}
                    />
                    
                    <div className="tahrir-tool-icon w-12 h-12 rounded-2xl flex items-center justify-center mb-3">
                      <UploadCloud className="w-6 h-6" />
                    </div>

                    {converterFile ? (
                      <div className="flex flex-col items-center gap-4 w-full max-w-sm">
                        <div className="flex items-center justify-between w-full bg-[var(--surface-alt)] border border-[#C79A3E]/40 px-4 py-2.5 rounded-xl">
                          <div className="flex items-center gap-2.5 text-left">
                            <CheckCircle2 className="w-4 h-4 text-[var(--accent)]" />
                            <div>
                              <p className="text-xs sm:text-sm font-semibold text-[var(--text-main)] truncate max-w-[200px]">{converterFile.name}</p>
                              <p className="text-[10px] text-[var(--text-muted)]">{formatFileSize(converterFile.size)}</p>
                            </div>
                          </div>
                          <button 
                            onClick={(e) => { e.stopPropagation(); setConverterFile(null); }}
                            className="p-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 cursor-pointer"
                            title="Oʻchirish"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="w-full bg-[var(--surface-alt)] border border-[var(--line)] p-3 rounded-xl" onClick={(e) => e.stopPropagation()}>
                          <p className="text-[11px] text-[var(--text-muted)] mb-2 text-center font-medium">Qaysi formatga oʻgirish kerak?</p>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { id: 'pdf', label: 'PDF (.pdf)' },
                              { id: 'docx', label: 'Word (.docx)' },
                              { id: 'txt', label: 'Matn (.txt)' }
                            ].map((fmt) => {
                              const imageSelected=/\.(jpg|jpeg|png|webp)$/i.test(converterFile.name);
                              const unavailable=false;
                              return (
                              <button
                                key={fmt.id}
                                disabled={unavailable}
                                title={unavailable?'Rasmlarni PDF yoki Word formatiga oʻgirish mumkin':undefined}
                                onClick={() => setTargetFormat(fmt.id)}
                                className={`py-1.5 rounded-lg text-xs font-semibold transition-all border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                                  targetFormat === fmt.id
                                    ? 'bg-[#C79A3E] text-[#0A0706] border-[#C79A3E] font-bold'
                                    : 'bg-[var(--surface-alt)] text-[var(--text-muted)] border-[var(--line)] hover:text-[var(--gold-text)]'
                                }`}
                              >
                                {fmt.label}
                              </button>
                              );
                            })}
                          </div>
                        </div>
                        {converterFile.name.toLowerCase().endsWith('.pdf') && targetFormat==='docx' && (
                          <div className="mt-3 rounded-xl border border-[#C79A3E]/25 bg-[var(--surface-alt)] p-2.5" onClick={e=>e.stopPropagation()}>
                            <p className="mb-2 text-center text-[11px] font-medium text-[var(--gold-text)]">PDF → Word rejimi</p>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                aria-pressed={pdfWordMode==='editable'}
                                onClick={()=>setPdfWordMode('editable')}
                                className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${pdfWordMode==='editable'
                                  ? 'border-[#C79A3E] bg-[#C79A3E]/20 text-[var(--gold-text)]'
                                  : 'border-[var(--line)] bg-[var(--surface-alt)] text-[var(--text-muted)] hover:border-[#C79A3E]/50'}`}>
                                Tahrirlanadigan Word
                              </button>
                              <button
                                type="button"
                                aria-pressed={pdfWordMode==='visual'}
                                onClick={()=>setPdfWordMode('visual')}
                                className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${pdfWordMode==='visual'
                                  ? 'border-[#C79A3E] bg-[#C79A3E]/20 text-[var(--gold-text)]'
                                  : 'border-[var(--line)] bg-[var(--surface-alt)] text-[var(--text-muted)] hover:border-[#C79A3E]/50'}`}>
                                Asl koʻrinish
                              </button>
                            </div>
                            <p className="mt-2 text-center text-[10px] leading-4 text-[var(--text-muted)]">
                              {pdfWordMode==='editable'
                                ? 'Matnni oʻzgartirish mumkin; murakkab bezak farq qilishi mumkin.'
                                : 'Ramka, shrift va joylashuv rasm sifatida saqlanadi; matn tahrirlanmaydi.'}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <h4 className="text-sm sm:text-base font-medium text-[var(--text-main)]">
                          Hujjat yoki rasmni bu yerga tashlang yoki <span className="text-[var(--accent)] underline decoration-[#C79A3E]/40 underline-offset-4">faylni tanlang</span>
                        </h4>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">PDF, Word, ODT, RTF, HTML, TXT va rasmlar qabul qilinadi.</p>
                      </>
                    )}

                    <motion.button
                      onClick={(e) => { e.stopPropagation(); handleConvertFile(); }}
                      disabled={!converterFile || isConverting}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="tahrir-primary mt-6 px-8 py-3 rounded-xl bg-gradient-to-r from-[#C79A3E] to-[#8A6420] text-[#0A0706] font-bold text-xs sm:text-sm shadow-lg shadow-[#C79A3E]/20 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isConverting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Oʻgirilmoqda...</span>
                        </>
                      ) : (
                        <>
                          <span>Oʻgirish va Yuklab olish</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </motion.div>
        </div>

        {/* KAFOLATLAR */}
        <div className="tahrir-onbg mt-14 flex flex-wrap items-center justify-center gap-6 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
            <span>Format imkon qadar saqlanadi</span>
          </div>
          <div>•</div>
          <div>Akademik standartlar boʻyicha tahrir</div>
          <div>•</div>
          <div>100% Maxfiy va Xavfsiz</div>
        </div>

      </div>

      {/* DO'KON MODAL OYNASI */}
      <AnimatePresence>
        {showShop && (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#3a3418]/40 backdrop-blur-xl p-4"
            onClick={() => setShowShop(false)}
          >
            <motion.div 
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              transition={{ type: "spring", duration: 0.35, bounce: 0.1 }}
              className="tahrir-shop-modal bg-[var(--surface)] border border-[#C79A3E]/40 rounded-3xl p-5 sm:p-7 w-full max-w-3xl shadow-[var(--modal-shadow)] relative flex flex-col max-h-[90vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3.5 border-b border-[var(--line)] shrink-0">
                <div className="text-left">
                  <h2 className="text-lg sm:text-xl font-serif font-bold text-[var(--text-main)] flex items-center gap-2">
                    <Coins className="w-5 h-5 text-[var(--accent)]" /> {UZS_WALLET_MODE?'Hisobni toʻldirish':'Tanga Doʻkoni'}
                  </h2>
                  <p className="text-sm text-[var(--text-muted)] mt-1">{UZS_WALLET_MODE?'Hisobingizni kerakli miqdorda toʻldiring':'Kerakli sahifalar hajmiga mos eng qulay paketni tanlang'}</p>
                </div>
                <button 
                  onClick={() => setShowShop(false)} 
                  className="w-8 h-8 rounded-xl bg-[var(--surface-alt)] border border-[var(--line)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-y-auto pr-1 py-4 space-y-3.5 flex-1 text-left">
                {UZS_WALLET_MODE ? <UzsTopupPanel apiUrl={API_URL} balance={uzsBalance} onCheckout={handleStartUzsPayment}/> : <>
                
                <div className="tahrir-shop-balance bg-[var(--surface-alt)] border border-[#C79A3E]/30 rounded-2xl p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#C79A3E]/15 border border-[#C79A3E]/30 flex items-center justify-center">
                      <Coins className="w-4 h-4 text-[var(--accent)] animate-pulse" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-muted)]">Joriy balansingiz</p>
                      <p className="text-lg font-serif font-bold text-[var(--text-main)]">
                        {userCoins} <span className="text-xs font-sans font-normal text-[var(--gold-text)]">tanga</span>
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
                    Faol hisob
                  </span>
                </div>

                <FlexibleCoinOffer apiUrl={API_URL} onCheckout={handleStartCustomPayment} />

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {coinPackages.map((pkg) => {
                    const totalCoins = pkg.amount + (pkg.bonus || 0);

                    return (
                      <motion.div
                        key={pkg.id}
                        whileHover={{ scale: 1.02, y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setSelectedPackage(pkg)}
                        className={`tahrir-shop-package relative rounded-2xl p-4 border cursor-pointer transition-all flex flex-col justify-between group ${
                          pkg.popular
                            ? 'bg-[var(--surface-alt)] border-[#C79A3E] shadow-[0_5px_20px_rgba(199,154,62,0.25)]'
                            : pkg.bestValue
                            ? 'bg-[var(--surface-alt)] border-[#D9AE55]/80'
                            : 'bg-[var(--surface-alt)] border-[var(--line)] hover:border-[#C79A3E]/50'
                        }`}
                      >
                        {pkg.badge && (
                          <div className="mb-2">
                            <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-md inline-block ${
                              pkg.popular 
                                ? 'bg-[#C79A3E] text-[#0A0706]' 
                                : pkg.bestValue
                                ? 'bg-gradient-to-r from-[#D9AE55] to-[#8A6420] text-[#0A0706]'
                                : 'bg-[#C79A3E]/15 text-[var(--gold-text)] border border-[#C79A3E]/30'
                            }`}>
                              {pkg.badge}
                            </span>
                          </div>
                        )}

                        <div>
                          <div className="flex items-center gap-1.5">
                            {pkg.iconType === 'vip' ? (
                              <Crown className="w-4 h-4 text-[var(--gold-text)]" />
                            ) : pkg.iconType === 'popular' ? (
                              <Flame className="w-4 h-4 text-[var(--accent)]" />
                            ) : (
                              <Coins className="w-4 h-4 text-[var(--text-muted)]" />
                            )}
                            <span className="text-lg font-serif font-bold text-[var(--text-main)]">{pkg.amount}</span>
                            <span className="text-xs text-[var(--text-muted)]">tanga</span>
                          </div>

                          {pkg.bonus && (
                            <p className="text-xs text-emerald-800 font-semibold mt-1">
                              +{pkg.bonus} bonus <span className="text-[var(--text-muted)]">({totalCoins} jami)</span>
                            </p>
                          )}
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-[var(--line)] flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold text-[var(--text-main)]">{pkg.priceUzs}</p>
                            <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">{pkg.priceUsd}</p>
                          </div>
                          <div className="w-6 h-6 rounded-lg bg-[#C79A3E]/10 border border-[#C79A3E]/30 flex items-center justify-center text-[var(--accent)] group-hover:bg-[#C79A3E] group-hover:text-[#0A0706] transition-all">
                            <ArrowRight className="w-3 h-3" />
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                </>}
              </div>

              {!UZS_WALLET_MODE&&<div className="tahrir-shop-stats pt-3 border-t border-[var(--line)] grid grid-cols-3 gap-2 text-center text-xs text-[var(--text-muted)] shrink-0">
                <div className="bg-[var(--surface-alt)] p-1.5 rounded-xl border border-[var(--line)]">
                  <p className="text-[var(--gold-text)] font-bold text-xs">{walletStats.totalPurchased}</p>
                  <p className="text-xs">Sotib olingan</p>
                </div>
                <div className="bg-[var(--surface-alt)] p-1.5 rounded-xl border border-[var(--line)]">
                  <p className="text-[var(--gold-text)] font-bold text-xs">{walletStats.totalSpent}</p>
                  <p className="text-xs">Sarflangan</p>
                </div>
                <div className="bg-[var(--surface-alt)] p-1.5 rounded-xl border border-[var(--line)]">
                  <p className="text-[var(--gold-text)] font-bold text-xs">{walletStats.totalTransactions}</p>
                  <p className="text-xs">Amallar</p>
                </div>
              </div>}

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SOTIB OLISHNI TASDIQLASH (PAKET OYNASI) */}
      <AnimatePresence>
        {selectedPackage && !UZS_WALLET_MODE && (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#3a3418]/40 backdrop-blur-xl p-4"
            onClick={() => setSelectedPackage(null)}
          >
            <motion.div 
              initial={{ scale: 0.92, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 15 }}
              transition={{ type: "spring", duration: 0.3 }}
              className="tahrir-shop-checkout bg-[var(--modal-bg)] border border-[#C79A3E]/50 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#C79A3E]/20 to-[#8A6420]/10 border border-[#C79A3E]/40 mx-auto flex items-center justify-center text-[var(--accent)] mb-3 shadow-md">
                <Coins className="w-6 h-6 animate-bounce" />
              </div>

              <h3 className="text-base font-serif font-bold text-[var(--text-main)]">
                To‘lov usulini tanlaysizmi?
              </h3>
              
              <div className="mt-3.5 bg-[var(--surface-alt)] border border-[var(--line)] rounded-xl p-3 text-left space-y-1.5 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-[var(--text-muted)]">Paket:</span>
                  <span className="font-bold text-[var(--text-main)]">{selectedPackage.amount} tanga</span>
                </div>
                {selectedPackage.bonus && (
                  <div className="flex justify-between items-center">
                    <span className="text-[var(--text-muted)]">Bonus:</span>
                    <span className="font-bold text-emerald-700">+{selectedPackage.bonus} tanga</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-1.5 border-t border-[var(--line)]">
                  <span className="text-[var(--text-muted)]">Jami tangalar:</span>
                  <span className="font-bold text-[var(--gold-text)]">
                    {selectedPackage.amount + (selectedPackage.bonus || 0)} tanga
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[var(--text-muted)]">Toʻlov narxi:</span>
                  <span className="font-bold text-[var(--text-main)]">{selectedPackage.priceUzs}</span>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPackage(null)}
                  className="py-2.5 px-3 rounded-xl border border-[var(--line)] bg-[var(--surface-alt)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all cursor-pointer"
                >
                  Bekor qilish
                </button>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleStartPayment(selectedPackage)}
                  className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#C79A3E] to-[#8A6420] text-[#0A0706] font-bold text-xs shadow-md shadow-[#C79A3E]/20 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Toʻlovga oʻtish</span>
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* TOʻLOV JARAYONI VA KARTA REKVIZITLARI */}
      <AnimatePresence>
        {activeOrder && (UZS_WALLET_MODE?(
          <UzsPaymentExperience
            key={activeOrder.orderId} apiUrl={API_URL}
            orderId={activeOrder.orderId} amount={activeOrder.exactAmount}
            createdAt={activeOrder.createdAt} expiresAt={activeOrder.expiresAt}
            cardNumber={CARD_NUMBER}
            onClose={()=>setActiveOrder(null)}
            onPaid={()=>{
              setSuccessCoins(activeOrder.exactAmount);
              setPaymentSuccess(true);
              setActiveOrder(null);
              if(user)void loadUserWallet();
            }}
          />
        ):(
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#191510]/65 backdrop-blur-xl p-2.5 sm:p-4 overflow-y-auto"
            onClick={() => setActiveOrder(null)}
          >
            <motion.div 
              initial={{ scale: 0.92, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 20 }}
              transition={{ type: "spring", duration: 0.35, bounce: 0.1 }}
              className="bg-[var(--modal-bg)] border border-[#C79A3E]/35 rounded-[28px] p-4 sm:p-6 w-full max-w-[830px] shadow-[0_32px_100px_rgba(0,0,0,0.35)] relative text-left my-auto max-h-[calc(100dvh-20px)] overflow-y-auto lg:overflow-visible"
              onClick={(e) => e.stopPropagation()}
            >
              {/* YOPISH TUGMASI (X) */}
              <button 
                onClick={() => setActiveOrder(null)}
                className="absolute top-4 right-4 w-8 h-8 rounded-xl bg-[var(--surface-alt)] border border-[var(--line)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all cursor-pointer z-10"
                title="Yopish"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Yuqori panel: status va orqaga taymer */}
              <div className="flex items-center justify-between pb-3.5 border-b border-[var(--line)]/80 pr-8">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
                  </span>
                  <span className="text-xs font-bold text-[var(--gold-text)] uppercase tracking-wider">Toʻlov kutilmoqda</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-amber-700 font-mono bg-[var(--surface-alt)] px-3 py-1 rounded-xl border border-[#C79A3E]/20 shadow-inner">
                  <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>{Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}</span>
                </div>
              </div>

              {/* Aniq to'lov summasi ko'rsatkichi */}
              <div className="mt-3 p-3 rounded-2xl bg-[var(--surface-alt)] border border-[#C79A3E]/30 text-center relative overflow-hidden shadow-inner">
                <div className="absolute top-0 right-0 w-24 h-24 bg-[#C79A3E]/5 blur-2xl rounded-full pointer-events-none" />
                <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider font-semibold">Toʻlanishi kerak boʻlgan aniq summa</p>
                <div className="flex items-center justify-center gap-2 mt-1">
                  <span className="text-2xl sm:text-3xl font-serif font-extrabold text-[var(--text-main)] tracking-tight drop-shadow-[0_2px_10px_rgba(199,154,62,0.25)]">
                    {formatPrice(activeOrder.exactAmount)}
                  </span>
                  <span className="text-sm font-bold text-[var(--gold-text)]">soʻm</span>
                  <button 
                    onClick={copyAmount}
                    className="p-1.5 rounded-xl bg-[var(--surface-alt)] hover:bg-[#C79A3E]/25 text-[var(--gold-text)] border border-[var(--line)] hover:border-[#C79A3E]/50 transition-all cursor-pointer ml-1 shadow-sm active:scale-95"
                    title="Summani nusxalash"
                  >
                    {amountCopied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.88fr)]">
                <div className="min-w-0 flex flex-col justify-between gap-2.5">
              {/* Muhim ogohlantirish */}
              <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-400/25 via-amber-400/15 to-amber-400/25 border-2 border-amber-600/50 text-amber-900 shadow-[0_8px_24px_rgba(217,119,6,0.15)] flex items-start gap-3 relative overflow-hidden">
                <div className="w-8 h-8 rounded-xl bg-amber-400/30 border border-amber-600/40 flex items-center justify-center shrink-0 mt-0.5 text-amber-700">
                  <AlertTriangle className="w-4 h-4 text-amber-700 animate-pulse" />
                </div>
                <div className="text-left text-xs leading-relaxed">
                  <p className="font-extrabold text-amber-700 tracking-wide uppercase text-[11px]">
                    ⚠️ MUHIM OGOHLANTIRISH:
                  </p>
                  <p className="mt-0.5 text-amber-900 text-[11.5px]">
                    Hisobingizga {UZS_WALLET_MODE?'soʻm':'tangalar'} avtomatik tarzda tushishi uchun aynan <b className="text-[var(--text-main)] underline decoration-amber-600 underline-offset-2">{formatPrice(activeOrder.exactAmount)} so‘m</b> to‘lov qiling!
                  </p>
                </div>
              </div>

              {/* Karta rekviziti */}
              <div className="mt-3 bg-[var(--surface-alt)] border border-[var(--line)] rounded-xl p-2.5 flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-[var(--text-muted)] uppercase font-bold tracking-wider">Qabul qiluvchi karta</p>
                  <p className="text-xs sm:text-sm font-mono font-bold text-[var(--text-main)] tracking-wider mt-0.5">
                    {CARD_NUMBER.replace(/(\d{4})/g, '$1 ').trim()}
                  </p>
                </div>
                <button
                  onClick={copyCard}
                  className="flex items-center gap-1 text-xs text-[var(--gold-text)] bg-[var(--input-bg)] px-2.5 py-1.5 rounded-lg border border-[var(--line)] hover:border-[#C79A3E]/50 hover:text-[var(--text-main)] transition-all cursor-pointer active:scale-95"
                >
                  {cardCopied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{cardCopied ? 'Nusxalandi' : 'Nusxa'}</span>
                </button>
              </div>

                  <p className="text-[11px] leading-5 text-[var(--text-muted)]">QR-kod orqali yoki kartaga pul oʻtkazing. Aynan buyurtma summasini toʻlang.</p>
                </div>
              {/* Click va Payme QR */}
              <div className="min-w-0"><PaymentQrMethods /></div>
              </div>

              {/* Kutish indikatori */}
              <div className="mt-3 pt-2.5 border-t border-[var(--line)] flex items-center justify-between text-xs text-[var(--text-muted)]">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
                  <span>Toʻlov kutilmoqda...</span>
                </div>
                <button 
                  onClick={() => setActiveOrder(null)} 
                  className="text-[var(--text-muted)] hover:text-rose-700 underline text-[11px] cursor-pointer"
                >
                  Bekor qilish
                </button>
              </div>
            </motion.div>
          </div>
        ))}
      </AnimatePresence>

      {/* MUVAFFAQIYATLI TO'LOV OYNASI */}
      <AnimatePresence>
        {paymentSuccess && (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#3a3418]/45 backdrop-blur-xl p-4"
            onClick={() => setPaymentSuccess(false)}
          >
            <motion.div 
              initial={{ scale: 0.85, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0, y: 20 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="bg-[var(--modal-bg)] border border-emerald-600/40 rounded-3xl p-6 sm:p-8 w-full max-w-sm shadow-[var(--modal-shadow)] text-center relative"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-16 h-16 rounded-3xl bg-emerald-500/15 border border-emerald-600/35 mx-auto flex items-center justify-center text-emerald-700 mb-4 shadow-lg shadow-emerald-500/20">
                <PartyPopper className="w-8 h-8 animate-bounce" />
              </div>

              <h3 className="text-xl font-serif font-bold text-[var(--text-main)]">
                Toʻlov muvaffaqiyatli!
              </h3>
              
              <p className="mt-2 text-xs text-emerald-800 leading-relaxed">
                Hisobingiz muvaffaqiyatli toʻldirildi. Tizim avtomatik tarzda {UZS_WALLET_MODE?'soʻm mablagʻini':'tangalarni'} faollashtirdi.
              </p>

              <div className="mt-5 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-600/30 flex items-center justify-center gap-2">
                <Coins className="w-5 h-5 text-emerald-700" />
                <span className="text-lg font-bold text-[var(--text-main)]">+{formatPrice(successCoins)} {UZS_WALLET_MODE?'soʻm':'tanga'} qoʻshildi</span>
              </div>

              <button
                onClick={() => setPaymentSuccess(false)}
                className="mt-6 w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
              >
                Ajoyib, davom etish
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* AUTENTIFIKATSIYA MODAL OYNASI */}
      <AnimatePresence>
        {showAuthModal && (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#3a3418]/40 backdrop-blur-xl p-4"
            onClick={() => !isAuthLoading && setShowAuthModal(false)}
          >
            <motion.div 
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              transition={{ type: "spring", duration: 0.35, bounce: 0.1 }}
              className="bg-[var(--surface)] border border-[#C79A3E]/40 rounded-3xl p-6 sm:p-7 w-full max-w-md shadow-[var(--modal-shadow)] backdrop-blur-2xl relative text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => setShowAuthModal(false)} 
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-[var(--surface-alt)] border border-[var(--line)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="text-center mb-5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#C79A3E] to-[#8A6420] flex items-center justify-center text-[#0A0706] mx-auto mb-2.5 shadow-lg shadow-[#C79A3E]/20">
                  {authMode === 'login' ? <LogIn className="w-5 h-5 stroke-[2.2]" /> : <UserPlus className="w-5 h-5 stroke-[2.2]" />}
                </div>
                <h3 className="text-xl font-serif font-bold text-[var(--text-main)]">
                  {authMode === 'login' ? 'Akkauntga kirish' : 'Yangi hisob ochish'}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {authMode === 'login' 
                    ? 'Balansingiz va xizmatlardan foydalanishni boshqaring' 
                    : (UZS_WALLET_MODE?'Hoziroq roʻyxatdan oʻting!':'Hoziroq roʻyxatdan oʻting va +15 tanga bepul oling!')}
                </p>
              </div>

              <GoogleSignIn onCredential={(credential)=>{void handleGoogleCredential(credential);}} disabled={isAuthLoading}/>
              {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
                <div className="flex items-center gap-3 my-4 text-[10px] font-semibold tracking-wider text-[var(--text-muted)]">
                  <span className="h-px flex-1 bg-[var(--line)]"/><span>YOKI EMAIL / TELEFON ORQALI</span><span className="h-px flex-1 bg-[var(--line)]"/>
                </div>
              )}
              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {authMode === 'register' && (
                  <div>
                    <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase block mb-1">
                      Ismingiz
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="Masalan: Sardor Aliyev"
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        className="w-full bg-[var(--input-bg)] border border-[var(--line)] focus:border-[#C79A3E]/70 rounded-xl pl-9 pr-3 py-2.5 text-xs text-[var(--text-main)] placeholder-[var(--text-muted)] outline-none transition-all"
                      />
                      <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase block mb-1">
                    Gmail yoki Telefon raqam
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="example@gmail.com yoki 998901234567"
                      value={authIdentifier}
                      onChange={(e) => setAuthIdentifier(e.target.value)}
                      className="w-full bg-[var(--input-bg)] border border-[var(--line)] focus:border-[#C79A3E]/70 rounded-xl pl-9 pr-3 py-2.5 text-xs text-[var(--text-main)] placeholder-[var(--text-muted)] outline-none transition-all"
                    />
                    <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase block mb-1">
                    Parol
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="Kamida 6 ta belgi"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="w-full bg-[var(--input-bg)] border border-[var(--line)] focus:border-[#C79A3E]/70 rounded-xl pl-9 pr-9 py-2.5 text-xs text-[var(--text-main)] placeholder-[var(--text-muted)] outline-none transition-all"
                    />
                    <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {authError && (
                  <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 text-xs font-semibold text-center space-y-2">
                    <p>{authError}</p>
                    {authAccountNotFound && authMode === 'login' && <button type="button" onClick={()=>{setAuthMode('register');setAuthError('');setAuthAccountNotFound(false);setAuthPassword('');}} className="inline-flex items-center gap-1.5 rounded-lg bg-[#C79A3E] px-3 py-2 text-[#20180C] font-bold hover:bg-[#D6AC58] transition-colors"><UserPlus className="w-3.5 h-3.5"/> Roʻyxatdan oʻtish</button>}
                  </div>
                )}

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={isAuthLoading}
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#C79A3E] to-[#8A6420] text-[#0A0706] font-bold text-xs sm:text-sm shadow-lg shadow-[#C79A3E]/20 mt-2 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isAuthLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Yuklanmoqda...</span>
                    </>
                  ) : (
                    <>
                      <span>{authMode === 'login' ? 'Tizimga kirish' : 'Roʻyxatdan oʻtish'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </motion.button>
              </form>

              <div className="mt-4 pt-3 border-t border-[var(--line)] text-center text-xs text-[var(--text-muted)]">
                {authMode === 'login' ? (
                  <p>
                    Akkauntingiz yoʻqmi?{' '}
                    <button 
                      type="button"
                      onClick={() => { setAuthMode('register'); setAuthError(''); setAuthAccountNotFound(false); }} 
                      className="text-[var(--accent)] font-bold hover:underline ml-1 cursor-pointer"
                    >
                      Roʻyxatdan oʻtish
                    </button>
                  </p>
                ) : (
                  <p>
                    Allaqachon hisobingiz bormi?{' '}
                    <button 
                      type="button"
                      onClick={() => { setAuthMode('login'); setAuthError(''); setAuthAccountNotFound(false); }} 
                      className="text-[var(--accent)] font-bold hover:underline ml-1 cursor-pointer"
                    >
                      Tizimga kirish
                    </button>
                  </p>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </main>
  );
}