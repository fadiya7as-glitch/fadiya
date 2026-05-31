import React, { useState, useEffect, useRef } from 'react';
import html2canvas from 'html2canvas';
import confetti from 'canvas-confetti';
import { 
  Heart, Share2, Moon, Sun, Settings, Plus, RotateCcw, 
  Volume2, VolumeX, Menu, X, ChevronRight, ChevronLeft, 
  Play, Pause, Download, BookOpen, Award, FileText, 
  History, User, CheckCircle2, Lock, PlusCircle, 
  HeartOff, Home
} from 'lucide-react';
import { quranData } from './data/quranData';
import { 
  getKhatmaParts, bookKhatmaPart, completeKhatmaPart, cancelKhatmaBooking,
  getPrayers, addPrayer, likePrayer, 
  getMemories, addMemory
} from './services/db';

// قائمة السور الصوتية الشهيرة المدعومة من خادم mp3quran المستقر
const AUDIO_LIST = [
  { id: '001', name: 'سورة الفاتحة', reciter: 'مشاري العفاسي', url: 'https://server8.mp3quran.net/afs/001.mp3' },
  { id: '255', name: 'آية الكرسي', reciter: 'مشاري العفاسي', url: 'https://server8.mp3quran.net/afs/002.mp3' }, // البقرة كاملة في API ولكن سنشغل جزء منها أو الفاتحة الافتراضية
  { id: '036', name: 'سورة يس', reciter: 'مشاري العفاسي', url: 'https://server8.mp3quran.net/afs/036.mp3' },
  { id: '067', name: 'سورة الملك', reciter: 'مشاري العفاسي', url: 'https://server8.mp3quran.net/afs/067.mp3' },
  { id: '093', name: 'سورة الضحى', reciter: 'مشاري العفاسي', url: 'https://server8.mp3quran.net/afs/093.mp3' },
  { id: '112', name: 'سورة الإخلاص', reciter: 'مشاري العفاسي', url: 'https://server8.mp3quran.net/afs/112.mp3' },
  { id: '113', name: 'سورة الفلق', reciter: 'مشاري العفاسي', url: 'https://server8.mp3quran.net/afs/113.mp3' },
  { id: '114', name: 'سورة الناس', reciter: 'مشاري العفاسي', url: 'https://server8.mp3quran.net/afs/114.mp3' }
];

// الآيات القرآنية الافتراضية في حال عدم توفر اتصال بالإنترنت
const FALLBACK_AYAH_LIST = [
  { text: "الَّذِينَ آمَنُوا وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ اللَّهِ ۗ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ", surah: "الرعد", number: 28 },
  { text: "وَبَشِّرِ الصَّابِرِينَ * الَّذِينَ إِذَا أَصَابَتْهُم مُّصِيبَةٌ قَالُوا إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ", surah: "البقرة", number: "155-156" },
  { text: "ادْخُلُوهَا بِسَلَامٍ آمِنِينَ", surah: "الحجر", number: 46 },
  { text: "يَا أَيَّتُهَا النَّفْسُ الْمُطْمَئِنَّةُ * ارْجِعِي إِلَىٰ رَبِّكِ رَاضِيَةً مَّرْضِيَّةً * فَادْخُلِي فِي عِبَادِي * وَادْخُلِي جَنَّتِي", surah: "الفجر", number: "27-30" },
  { text: "إِنَّ الْمُتَّقِينَ فِي جَنَّاتٍ وَعُيُونٍ", surah: "الذاريات", number: 15 }
];

export default function App() {
  // ----------------------------------------------------
  // حالات عامة والتنقل (General States & Theme)
  // ----------------------------------------------------
  const [activeTab, setActiveTab] = useState('home');
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const stored = localStorage.getItem('ajr_dark');
    return stored === null ? true : stored === 'true'; // الافتراضي وضع ليلي
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);
  // ----------------------------------------------------
  // حالات البيانات (Database & Local States)
  // ----------------------------------------------------
  const [khatmaParts, setKhatmaParts] = useState([]);
  const [prayers, setPrayers] = useState([]);
  const [memories, setMemories] = useState([]);
  const [likedPrayers, setLikedPrayers] = useState(() => {
    return JSON.parse(localStorage.getItem('ajr_liked_prayers') || '{}');
  });

  // آية اليوم التفاعلية
  const [ayahOfTheDay, setAyahOfTheDay] = useState({
    text: '',
    surah: '',
    number: '',
    loading: true
  });

  // مودال حجز جزء في الختمة
  const [bookingPart, setBookingPart] = useState(null);
  const [bookingName, setBookingName] = useState('');

  // ----------------------------------------------------
  // حالات صانع بطاقات الأدعية (Dua Card Maker)
  // ----------------------------------------------------
  const [cardText, setCardText] = useState("اللهم اغفر لها وارحمها، واجعل قبرها روضةً من رياض الجنة.");
  const [cardAuthor, setCardAuthor] = useState("فاعل خير");
  const [cardBg, setCardBg] = useState("bg-preset-7"); // الإسلامي الفاخر
  const [cardFrame, setCardFrame] = useState("frame-classic");
  const [cardFont, setCardFont] = useState("font-amiri");

  // ----------------------------------------------------
  // حالات المسبحة الإلكترونية (Smart Subha)
  // ----------------------------------------------------
  const [subhaCount, setSubhaCount] = useState(() => {
    return parseInt(localStorage.getItem('ajr_subha_count') || '0', 10);
  });
  const [subhaDhikrIndex, setSubhaDhikrIndex] = useState(0);
  const [subhaTarget, setSubhaTarget] = useState(33);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);

  const subhaDhikrList = [
    { text: "سبحان الله", targetLabel: "٣٣ تسبيحة" },
    { text: "الحمد لله", targetLabel: "٣٣ تسبيحة" },
    { text: "الله أكبر", targetLabel: "٣٣ تسبيحة" },
    { text: "أستغفر الله العظيم وأتوب إليه", targetLabel: "استغفار مفتوح" },
    { text: "لا إله إلا الله وحده لا شريك له", targetLabel: "توحيد" }
  ];

  // ----------------------------------------------------
  // حالات الأذكار التفاعلية (Interactive Adhkar)
  // ----------------------------------------------------
  const [adhkarTab, setAdhkarTab] = useState('morning');
  const [adhkarIndex, setAdhkarIndex] = useState(0);
  const [adhkarCounts, setAdhkarCounts] = useState([]);

  // ----------------------------------------------------
  // حالات مشغل التلاوات الصوتية (Audio Player)
  // ----------------------------------------------------
  const [selectedAudio, setSelectedAudio] = useState(AUDIO_LIST[0]);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioCurrentTime, setAudioCurrentTime] = useState('00:00');
  const audioRef = useRef(null);

  // ----------------------------------------------------
  // تأثيرات البداية والتحميل (Initialization Effects)
  // ----------------------------------------------------
  useEffect(() => {
    // تطبيق السمة (ليلي/نهاري)
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('ajr_dark', isDarkMode);
  }, [isDarkMode]);

  // تحميل البيانات من الخدمات عند الإقلاع
  useEffect(() => {
    const loadAllData = async () => {
      try {
        const parts = await getKhatmaParts();
        const prs = await getPrayers();
        const mems = await getMemories();
        setKhatmaParts(parts);
        setPrayers(prs);
        setMemories(mems);
      } catch (err) {
        console.error("فشل تحميل البيانات الأساسية:", err);
      }
    };
    loadAllData();
    fetchAyahOfTheDay();
  }, []);

  // جلب آية اليوم من API أو استخدام الفولباك
  const fetchAyahOfTheDay = async () => {
    setAyahOfTheDay(prev => ({ ...prev, loading: true }));
    try {
      // جلب رقم آية عشوائي من أرقام الآيات المختارة
      const randomFallback = FALLBACK_AYAH_LIST[Math.floor(Math.random() * FALLBACK_AYAH_LIST.length)];
      
      // نطلب آية عشوائية تتحدث عن الجنة أو الصبر من Al Quran API
      // لتسريع التحميل وتجنب انقطاع الخدمة، سنقوم بمحاولة الاتصال بالإنترنت، وفي حال الفشل نستخدم الفولباك فوراً
      const response = await fetch('https://api.alquran.cloud/v1/ayah/' + Math.floor(Math.random() * 6236 + 1));
      if (response.ok) {
        const result = await response.json();
        if (result && result.data) {
          setAyahOfTheDay({
            text: result.data.text,
            surah: result.data.surah.name,
            number: result.data.numberInSurah,
            loading: false
          });
          return;
        }
      }
      // فولباك محلي
      setAyahOfTheDay({
        text: randomFallback.text,
        surah: randomFallback.surah,
        number: randomFallback.number,
        loading: false
      });
    } catch (err) {
      const randomFallback = FALLBACK_AYAH_LIST[Math.floor(Math.random() * FALLBACK_AYAH_LIST.length)];
      setAyahOfTheDay({
        text: randomFallback.text,
        surah: randomFallback.surah,
        number: randomFallback.number,
        loading: false
      });
    }
  };

  // تهيئة عدادات الأذكار التفاعلية عند تغيير الفئة
  useEffect(() => {
    const list = quranData.adhkar[adhkarTab] || [];
    setAdhkarCounts(list.map(item => item.count));
    setAdhkarIndex(0);
  }, [adhkarTab]);

  // حفظ حالة المسبحة
  useEffect(() => {
    localStorage.setItem('ajr_subha_count', subhaCount);
  }, [subhaCount]);

  // ----------------------------------------------------
  // إشعارات التوست السريعة (Toast Notification Helper)
  // ----------------------------------------------------
  const triggerToast = (msg) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  // ----------------------------------------------------
  // مشغل أصوات المسبحة والاهتزاز (Audio & Haptic Synthesis)
  // ----------------------------------------------------
  const playClickSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      // صوت نقرة خشبية ناعمة لعداد التسبيح
      osc.type = 'sine';
      osc.frequency.setValueAtTime(700, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, audioCtx.currentTime + 0.04);
      
      gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.005, audioCtx.currentTime + 0.04);
      
      osc.start();
      osc.stop(audioCtx.currentTime + 0.05);
    } catch (e) {
      console.warn("لم يتمكن المتصفح من تشغيل الصوت التفاعلي:", e);
    }
  };

  const playTargetSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      // نغمة رنين ناعمة عند إتمام العداد
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); // E5
      osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2); // G5
      
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.45);
      
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
      console.warn(e);
    }
  };

  const triggerVibrate = (ms = 40) => {
    if (vibrationEnabled && navigator.vibrate) {
      navigator.vibrate(ms);
    }
  };

  // ----------------------------------------------------
  // تفاعلات الختمة (Khatma Handlers)
  // ----------------------------------------------------
  const handleOpenBookModal = (part) => {
    setBookingPart(part);
    setBookingName('');
  };

  const handleConfirmBooking = async () => {
    if (!bookingPart) return;
    try {
      const updated = await bookKhatmaPart(bookingPart.id, bookingName);
      setKhatmaParts(updated);
      setBookingPart(null);
      triggerToast(`تم حجز الجزء ${bookingPart.id} بنجاح.`);
      
      // إطلاق قصاصات ملونة للاحتفال بالحجز والتشجيع
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 }
      });
    } catch (e) {
      triggerToast("خطأ أثناء حجز الجزء.");
    }
  };

  const handleMarkAsCompleted = async (id) => {
    try {
      const updated = await completeKhatmaPart(id);
      setKhatmaParts(updated);
      triggerToast(`جزاك الله خيراً، تم تسجيل قراءة الجزء ${id}.`);
      
      // احتفال كامل بإنهاء قراءة الجزء
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.65 }
      });
    } catch (e) {
      triggerToast("حدث خطأ ما.");
    }
  };

  const handleCancelBooking = async (id) => {
    if (window.confirm("هل أنت متأكد من إلغاء حجز هذا الجزء؟")) {
      try {
        const updated = await cancelKhatmaBooking(id);
        setKhatmaParts(updated);
        triggerToast("تم إلغاء الحجز.");
      } catch (e) {
        triggerToast("حدث خطأ ما.");
      }
    }
  };

  // إحصائيات الختمة
  const completedPartsCount = khatmaParts.filter(p => p.status === 'completed').length;
  const reservedPartsCount = khatmaParts.filter(p => p.status === 'reserved').length;
  const khatmaPercent = Math.round((completedPartsCount / 30) * 100) || 0;

  // ----------------------------------------------------
  // تفاعلات الأدعية وصانع البطاقات (Dua & Card Handlers)
  // ----------------------------------------------------
  const handleAddDua = async (e) => {
    e.preventDefault();
    if (!cardText.trim()) return;
    try {
      const updated = await addPrayer(cardAuthor, cardText);
      setPrayers(updated);
      triggerToast("تم إرسال دعائك، جزاك الله خيراً.");
      
      // تصفير اسم الكاتب والإبقاء على النص للبطاقة
      setCardAuthor("فاعل خير");
    } catch (err) {
      triggerToast("فشل إرسال الدعاء.");
    }
  };

  const handleLikePrayer = async (id) => {
    const isLiked = likedPrayers[id];
    try {
      const updated = await likePrayer(id, !isLiked);
      setPrayers(updated);
      
      const newLikes = { ...likedPrayers, [id]: !isLiked };
      setLikedPrayers(newLikes);
      localStorage.setItem('ajr_liked_prayers', JSON.stringify(newLikes));
      
      if (!isLiked) {
        triggerVibrate(30);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // تحميل بطاقة الدعاء كصورة
  const downloadCardAsImage = () => {
    const cardEl = document.getElementById('dua-card-capture');
    if (!cardEl) return;
    
    triggerToast("جاري إعداد بطاقة الدعاء للتحميل...");
    
    html2canvas(cardEl, {
      useCORS: true,
      scale: 3, // دقة عالية جداً للطباعة أو المشاركة
      backgroundColor: null
    }).then(canvas => {
      const link = document.createElement('a');
      link.download = `أجر_له_دعاء_${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      triggerToast("تم تحميل بطاقة الدعاء بنجاح!");
      
      confetti({
        particleCount: 40,
        angle: 60,
        spread: 55,
        origin: { x: 0 }
      });
      confetti({
        particleCount: 40,
        angle: 120,
        spread: 55,
        origin: { x: 1 }
      });
    }).catch(err => {
      console.error("فشل التقاط الصورة:", err);
      triggerToast("حدث خطأ أثناء تحميل البطاقة.");
    });
  };

  // ----------------------------------------------------
  // تفاعلات التسبيح (Subha Handlers)
  // ----------------------------------------------------
  const handleSubhaClick = () => {
    playClickSound();
    triggerVibrate();
    
    const nextCount = subhaCount + 1;
    setSubhaCount(nextCount);
    
    // فحص الوصول للهدف
    if (subhaTarget > 0 && nextCount % subhaTarget === 0) {
      playTargetSound();
      triggerVibrate(150);
      confetti({
        particleCount: 80,
        spread: 50,
        origin: { y: 0.7 }
      });
      triggerToast(`ما شاء الله! أتممت هدف الـ ${subhaTarget} تسبيحة.`);
    }
  };

  const resetSubha = () => {
    if (window.confirm("هل تريد تصفير عداد التسبيح؟")) {
      setSubhaCount(0);
      triggerVibrate(60);
      triggerToast("تم تصفير العداد.");
    }
  };

  // حساب محيط دائرة تقدم التسبيح
  const subhaRadius = 120;
  const subhaCircumference = 2 * Math.PI * subhaRadius;
  const progressPercent = subhaTarget > 0 ? (subhaCount % subhaTarget) / subhaTarget : 0;
  const subhaDashoffset = subhaCircumference - (progressPercent * subhaCircumference);

  // ----------------------------------------------------
  // تفاعلات الأذكار التفاعلية (Adhkar Handlers)
  // ----------------------------------------------------
  const handleDhikrCardClick = () => {
    const counts = [...adhkarCounts];
    const currentVal = counts[adhkarIndex];
    
    if (currentVal > 0) {
      playClickSound();
      triggerVibrate();
      counts[adhkarIndex] = currentVal - 1;
      setAdhkarCounts(counts);
      
      // إذا وصل للصفر
      if (counts[adhkarIndex] === 0) {
        playTargetSound();
        triggerVibrate(100);
        
        // الانتقال التلقائي للذكر التالي بعد ثانية
        setTimeout(() => {
          const list = quranData.adhkar[adhkarTab] || [];
          if (adhkarIndex < list.length - 1) {
            setAdhkarIndex(prev => prev + 1);
          } else {
            // إتمام كامل الورد اليومي
            confetti({
              particleCount: 150,
              spread: 90,
              origin: { y: 0.55 }
            });
            triggerToast("هنيئاً لك! أتممت قراءة الأذكار بالكامل.");
          }
        }, 1000);
      }
    }
  };

  const handleNextDhikr = () => {
    const list = quranData.adhkar[adhkarTab] || [];
    if (adhkarIndex < list.length - 1) {
      setAdhkarIndex(prev => prev + 1);
      triggerVibrate(20);
    }
  };

  const handlePrevDhikr = () => {
    if (adhkarIndex > 0) {
      setAdhkarIndex(prev => prev - 1);
      triggerVibrate(20);
    }
  };

  // ----------------------------------------------------
  // تفاعلات مشغل الصوت (Audio Player Handlers)
  // ----------------------------------------------------
  const handlePlayPauseAudio = () => {
    if (!audioRef.current) return;
    
    if (audioPlaying) {
      audioRef.current.pause();
      setAudioPlaying(false);
    } else {
      audioRef.current.play().then(() => {
        setAudioPlaying(true);
      }).catch(err => {
        triggerToast("فشل تشغيل الصوت، تحقق من اتصالك بالإنترنت.");
      });
    }
  };

  const handleAudioTimeUpdate = () => {
    if (!audioRef.current) return;
    const cur = audioRef.current.currentTime;
    const dur = audioRef.current.duration || 0;
    setAudioProgress((cur / dur) * 100 || 0);
    
    // تنسيق الوقت
    const formatTime = (time) => {
      const mins = Math.floor(time / 60);
      const secs = Math.floor(time % 60);
      return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };
    setAudioCurrentTime(formatTime(cur));
  };

  const handleAudioLoadedMetadata = () => {
    if (!audioRef.current) return;
    setAudioDuration(audioRef.current.duration || 0);
  };

  const handleAudioProgressBarClick = (e) => {
    if (!audioRef.current || !audioDuration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const newTime = (clickX / width) * audioDuration;
    audioRef.current.currentTime = newTime;
  };

  const handleAudioEnded = () => {
    setAudioPlaying(false);
    setAudioProgress(0);
    setAudioCurrentTime('00:00');
  };

  const changeSelectedAudio = (audioItem) => {
    setSelectedAudio(audioItem);
    setAudioPlaying(false);
    setAudioProgress(0);
    setAudioCurrentTime('00:00');
    // تشغيل الأوديو بعد تحديث المصدر
    setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.load();
        audioRef.current.play().then(() => {
          setAudioPlaying(true);
        }).catch(() => {});
      }
    }, 100);
  };

  // ----------------------------------------------------
  // تفاعلات دفتر الذكريات (Memories Handlers)
  // ----------------------------------------------------
  const [memoryAuthor, setMemoryAuthor] = useState('');
  const [memoryRelation, setMemoryRelation] = useState('قريب');
  const [memoryText, setMemoryText] = useState('');

  const handleAddMemory = async (e) => {
    e.preventDefault();
    if (!memoryText.trim()) return;
    try {
      const updated = await addMemory(memoryAuthor, memoryRelation, memoryText);
      setMemories(updated);
      setMemoryAuthor('');
      setMemoryRelation('قريب');
      setMemoryText('');
      triggerToast("شكرًا لك، تم حفظ الذكرى الطيبة في دفتر العائلة.");
      
      confetti({
        particleCount: 40,
        spread: 50,
        origin: { y: 0.8 }
      });
    } catch (err) {
      triggerToast("فشل إضافة الذكرى.");
    }
  };

  // ----------------------------------------------------
  // مشاركة رابط الموقع (Share Handler)
  // ----------------------------------------------------
  const handleShareSite = () => {
    const shareData = {
      title: 'أجرٌ له - صدقة جارية',
      text: 'شارك معنا الأجر والدعاء والختمة الجارية للمرحومة فضيه محمد سلمان الحجوج.',
      url: window.location.href
    };
    
    if (navigator.share) {
      navigator.share(shareData)
        .then(() => triggerToast("تمت المشاركة بنجاح!"))
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      triggerToast("تم نسخ رابط الموقع للحافظة لمشاركته.");
    }
  };

  // ----------------------------------------------------
  // رندرة المكونات (UI Render)
  // ----------------------------------------------------
  const navigateTo = (tab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const bottomNavItems = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'khatma', label: 'الختمة', icon: BookOpen },
    { id: 'dua', label: 'الدعاء', icon: Heart },
    { id: 'adhkar', label: 'الأذكار', icon: History },
    { id: 'tasbih', label: 'المسبحة', icon: RotateCcw },
  ];

  return (
    <div className="app-shell transition-theme">
      
      {/* مشغل صوت خفي */}
      <audio 
        ref={audioRef} 
        src={selectedAudio.url}
        onTimeUpdate={handleAudioTimeUpdate}
        onLoadedMetadata={handleAudioLoadedMetadata}
        onEnded={handleAudioEnded}
      />

      {/* الهيدر الفاخر */}
      <header className="transition-theme">
        <div className="header-container">
          <div className="logo-section">
            <div className="logo-badge">آجِر</div>
            <div className="logo-text">
              <h2>فضيه محمد سلمان الحجوج</h2>
              <span>صدقةٌ جارية ودعاءٌ لا ينقطع</span>
            </div>
          </div>

          {/* ملاحة ديسكتوب */}
          <nav className="nav-desktop">
            <button className={activeTab === 'home' ? 'active' : ''} onClick={() => navigateTo('home')}>الرئيسية</button>
            <button className={activeTab === 'khatma' ? 'active' : ''} onClick={() => navigateTo('khatma')}>الختمة</button>
            <button className={activeTab === 'dua' ? 'active' : ''} onClick={() => navigateTo('dua')}>صانع بطاقات الدعاء</button>
            <button className={activeTab === 'adhkar' ? 'active' : ''} onClick={() => navigateTo('adhkar')}>الأذكار</button>
            <button className={activeTab === 'tasbih' ? 'active' : ''} onClick={() => navigateTo('tasbih')}>المسبحة</button>
            <button className={activeTab === 'memories' ? 'active' : ''} onClick={() => navigateTo('memories')}>الذكريات</button>
          </nav>

          {/* أزرار التحكم */}
          <div className="header-actions">
            <button 
              className="btn btn-icon transition-theme" 
              onClick={() => setIsDarkMode(!isDarkMode)}
              title="تبديل المظهر"
              aria-label="تبديل المظهر"
            >
              {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            
            <button 
              className="btn btn-primary btn-share-desktop"
              onClick={handleShareSite}
            >
              <Share2 className="w-4 h-4" />
              مشاركة الموقع
            </button>

            <button 
              className="btn btn-icon menu-toggle-btn transition-theme"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="فتح القائمة"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* ملاحة الجوال المنسدلة */}
        {mobileMenuOpen && (
          <div className="mobile-nav-panel">
            <button className={`mobile-nav-item ${activeTab === 'memories' ? 'active' : ''}`} onClick={() => navigateTo('memories')}>دفتر الذكريات</button>
            <button className={`mobile-nav-item ${activeTab === 'tasbih' ? 'active' : ''}`} onClick={() => navigateTo('tasbih')}>المسبحة الإلكترونية</button>
            
            <button 
              className="btn btn-primary w-full mt-2"
              onClick={() => { handleShareSite(); setMobileMenuOpen(false); }}
            >
              <Share2 className="w-4 h-4" />
              مشاركة رابط الأجر
            </button>
          </div>
        )}
      </header>

      {/* المحتوى الرئيسي */}
      <main className="main-content">
        
        {/* التبويب 1: الرئيسية */}
        {activeTab === 'home' && (
          <section id="home">
            <div className="hero-grid">
              
              {/* تفاصيل الترحيب والتعريف */}
              <div className="hero-info">
                <h1>رحمةٌ ومغفرةٌ لِـفضيه محمد سلمان الحجوج</h1>
                <p>
                  اللهم اغفر لها وارحمها، واجعل قبرها روضةً من رياض الجنة، وألحقها بالصالحين غير خزايا ولا مفتونين. اجعل من زيارتك أثراً طيباً يُهدى لروحها الكريمة.
                </p>
                
                <div className="hero-actions">
                  <button className="btn btn-primary" onClick={() => navigateTo('khatma')}>
                    <BookOpen className="w-4 h-4" />
                    المشاركة في الختمة
                  </button>
                  <button className="btn btn-secondary transition-theme" onClick={() => navigateTo('dua')}>
                    <Plus className="w-4 h-4" />
                    أرسل دعاء للمرحومة
                  </button>
                </div>

                {/* إحصائيات عامة */}
                <div className="stats-row">
                  <div className="stat-box transition-theme">
                    <div className="stat-num">{completedPartsCount}</div>
                    <div className="stat-label">أجزاء قُرئت</div>
                  </div>
                  <div className="stat-box transition-theme">
                    <div className="stat-num">{prayers.length}</div>
                    <div className="stat-label">أدعية مرسلة</div>
                  </div>
                  <div className="stat-box transition-theme">
                    <div className="stat-num">{memories.length}</div>
                    <div className="stat-label">ذكريات طيبة</div>
                  </div>
                </div>
              </div>

              {/* آية اليوم */}
              <div className="glass-card quran-day-card transition-theme">
                <div className="ornament">﴿</div>
                {ayahOfTheDay.loading ? (
                  <div className="ayah-loading">جاري جلب آية السكينة...</div>
                ) : (
                  <>
                    <p className="ayah-text font-amiri">{ayahOfTheDay.text}</p>
                    <div className="ayah-info">— سورة {ayahOfTheDay.surah} ({ayahOfTheDay.number})</div>
                  </>
                )}
                <button 
                  className="btn btn-secondary mt-5 btn-sm text-xs" 
                  onClick={fetchAyahOfTheDay}
                  title="جلب آية أخرى"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  آية أخرى
                </button>
              </div>

            </div>

            {/* سيرة طيبة */}
            <div className="glass-card mt-12 transition-theme bio-content">
              <div className="section-title">
                <h2>عن المرحومة</h2>
                <p>سيرة طيبة وعطرة</p>
              </div>
              <p>
                وُلدت فضية محمد سلمان الحجوج رحمها الله محبةً للخير، وكانت ترى في البسمة صدقة وفي الكلمة الطيبة أجرًا يرافق صاحبه. كانت سباقة لعيادة المرضى وإغاثة الملهوف، واحتضان البعيد قبل القريب بقلبها النقي. نجعل هذا الركن وقفًا رقميًا تُهدى به الأعمال الصالحة والآيات البينات لروحها ما حيينا، عسى أن يتقبل الله منا ومنكم صالح القول والعمل.
              </p>
            </div>
            
            {/* مشغل الصوت السريع في الصفحة الرئيسية */}
            <div className="glass-card mt-8 transition-theme">
              <div className="section-title">
                <h2>تلاوة هادئة لروحها</h2>
                <p>استمع للقرآن الكريم بأصوات القراء العذبة</p>
              </div>
              
              <div className="audio-grid">
                {/* قائمة السور */}
                <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-2">
                  {AUDIO_LIST.map((audio) => (
                    <button
                      key={audio.id}
                      className={`audio-list-btn transition-theme ${selectedAudio.id === audio.id ? 'active' : ''}`}
                      onClick={() => changeSelectedAudio(audio)}
                    >
                      <span>{audio.name}</span>
                      <span className="text-2xs opacity-75">{audio.reciter}</span>
                    </button>
                  ))}
                </div>

                {/* كرت مشغل التلاوة */}
                <div className="bg-player-panel flex flex-col gap-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <h4 className="font-bold text-lg text-primary">{selectedAudio.name}</h4>
                      <p className="text-xs text-muted">{selectedAudio.reciter}</p>
                    </div>
                    <button 
                      className="play-btn"
                      onClick={handlePlayPauseAudio}
                      aria-label={audioPlaying ? "إيقاف مؤقت" : "تشغيل"}
                    >
                      {audioPlaying ? <Pause className="w-6 h-6 fill-white" /> : <Play className="w-6 h-6 fill-white ml-0.5" />}
                    </button>
                  </div>
                  
                  {/* خط تقدم الصوت */}
                  <div className="flex items-center gap-4">
                    <span className="text-xs text-muted font-mono">{audioCurrentTime}</span>
                    <div 
                      className="progress-track"
                      onClick={handleAudioProgressBarClick}
                    >
                      <div className="progress-fill" style={{ width: `${audioProgress}%` }}></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* التبويب 2: الختمة الجارية */}
        {activeTab === 'khatma' && (
          <section id="khatma">
            <div className="glass-card transition-theme">
              <div className="khatma-header">
                <div className="section-title" style={{ marginBottom: 0 }}>
                  <h2>الختمة الجارية للمرحومة</h2>
                  <p>احجز جزءاً من كتاب الله، واقرأه ليكون في ميزان حسناتها.</p>
                </div>
                
                <div className="khatma-summary">
                  <span className="khatma-badge total">إجمالي: ٣٠ جزءاً</span>
                  <span className="khatma-badge reserved">محجوز: {reservedPartsCount}</span>
                  <span className="khatma-badge completed">مكتمل: {completedPartsCount}</span>
                </div>
              </div>

              {/* شريط الإنجاز */}
              <div className="khatma-progress-panel">
                <div className="flex-grow max-w-xl">
                  <div className="flex justify-between text-xs text-muted font-bold mb-1">
                    <span>نسبة إنجاز الختمة</span>
                    <span>{khatmaPercent}%</span>
                  </div>
                  <div className="khatma-progress-bar">
                    <div className="khatma-progress-fill" style={{ width: `${khatmaPercent}%` }}></div>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-primary" />
                  <span className="text-sm font-bold text-primary">
                    {completedPartsCount === 30 ? "تم ختم القرآن الكريم بالكامل! جزاكم الله خيراً." : `متبقي ${30 - completedPartsCount} أجزاء لإتمام الختمة الحالية.`}
                  </span>
                </div>
              </div>

              {/* شبكة الأجزاء الـ 30 */}
              <div className="parts-grid">
                {khatmaParts.map((part) => {
                  const qData = quranData.parts.find(p => p.id === part.id) || {};
                  return (
                    <div 
                      key={part.id} 
                      className={`part-card transition-theme ${part.status}`}
                    >
                      <div className="part-title">{qData.name}</div>
                      <div className="part-sub">{qData.start}</div>
                      
                      <span className="part-status-badge">
                        {part.status === 'available' ? 'متاح للحجز' : part.status === 'reserved' ? 'محجوز' : 'مكتمل القراءة'}
                      </span>

                      {part.status !== 'available' && (
                        <div className="part-user">
                          <User className="w-3 h-3 inline ml-1 text-muted" />
                          <span>{part.userName}</span>
                        </div>
                      )}

                      <div className="part-actions">
                        {part.status === 'available' && (
                          <button className="btn-book" onClick={() => handleOpenBookModal(part)}>
                            حجز الجزء
                          </button>
                        )}
                        {part.status === 'reserved' && (
                          <>
                            <button className="btn-done" onClick={() => handleMarkAsCompleted(part.id)}>
                              تمت القراءة
                            </button>
                            <button 
                              className="btn-cancel" 
                              onClick={() => handleCancelBooking(part.id)}
                              title="إلغاء الحجز"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {part.status === 'completed' && (
                          <button 
                            className="btn-cancel w-full" 
                            onClick={() => handleCancelBooking(part.id)}
                            title="إعادة تعيين الجزء"
                          >
                            تعديل / إعادة قراءة
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

            </div>
          </section>
        )}

        {/* التبويب 3: صانع بطاقات الأدعية */}
        {activeTab === 'dua' && (
          <section id="dua">
            <div className="section-title">
              <h2>صانع بطاقات الأدعية</h2>
              <p>صمم بطاقة دعاء إسلامية مخصصة، وقم بتحميلها كصورة فاخرة لمشاركتها كصدقة جارية.</p>
            </div>

            <div className="dua-layout">
              {/* عناصر التحكم والتخصيص */}
              <div className="glass-card transition-theme dua-maker-controls">
                <form onSubmit={handleAddDua} className="flex flex-col gap-4">
                  
                  {/*Presets*/}
                  <div className="form-group">
                    <label>أدعية مأثورة جاهزة</label>
                    <div className="presets-container">
                      {quranData.duas.map((d, index) => (
                        <button
                          type="button"
                          key={index}
                          className="preset-chip"
                          onClick={() => setCardText(d.text)}
                        >
                          {d.text.substring(0, 30)}...
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* نص الدعاء */}
                  <div className="form-group">
                    <label htmlFor="dua-text">نص الدعاء الخاص بك</label>
                    <textarea 
                      id="dua-text"
                      rows="3" 
                      placeholder="اكتب دعاءً طيباً لروح المرحومة..."
                      value={cardText}
                      onChange={(e) => setCardText(e.target.value)}
                      maxLength={180}
                      required
                    />
                  </div>

                  {/* اسم الكاتب */}
                  <div className="form-group">
                    <label htmlFor="dua-author">اسمك (اختياري)</label>
                    <input 
                      id="dua-author"
                      type="text" 
                      placeholder="اسمك أو فاعل خير..."
                      value={cardAuthor}
                      onChange={(e) => setCardAuthor(e.target.value)}
                      maxLength={30}
                    />
                  </div>

                  {/* خيارات المظهر */}
                  <div className="options-row">
                    <div className="form-group">
                      <label htmlFor="card-bg-select">الخلفية</label>
                      <select id="card-bg-select" value={cardBg} onChange={(e) => setCardBg(e.target.value)}>
                        <option value="bg-preset-7">إسلامي فاخر</option>
                        <option value="bg-preset-1">ليلي عميق</option>
                        <option value="bg-preset-2">زمردي ناعم</option>
                        <option value="bg-preset-3">أخضر ربيعي</option>
                        <option value="bg-preset-4">أزرق سماوي</option>
                        <option value="bg-preset-5">غروب دافئ</option>
                        <option value="bg-preset-6">ترابي دافئ</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="card-frame-select">الإطار</label>
                      <select id="card-frame-select" value={cardFrame} onChange={(e) => setCardFrame(e.target.value)}>
                        <option value="frame-classic">كلاسيكي مزدوج</option>
                        <option value="frame-modern">عصري ناعم</option>
                        <option value="frame-none">بدون إطار</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="card-font-select">نوع الخط</label>
                      <select id="card-font-select" value={cardFont} onChange={(e) => setCardFont(e.target.value)}>
                        <option value="font-amiri">خط أميري (أثري)</option>
                        <option value="font-tajawal">خط تجوال (أنيق)</option>
                        <option value="font-cairo">خط القاهرة (حديث)</option>
                      </select>
                    </div>
                  </div>

                  <button type="submit" className="btn btn-primary mt-2">
                    <PlusCircle className="w-4 h-4" />
                    تخليد الدعاء في حائط الأدعية للموقع
                  </button>
                </form>
              </div>

              {/* معاينة وتحميل البطاقة */}
              <div className="glass-card transition-theme card-preview-wrapper">
                <h3 className="text-sm font-bold text-muted">معاينة بطاقة الدعاء</h3>
                
                {/* كارت البطاقة المراد تصويرها بالكانفاس */}
                <div 
                  id="dua-card-capture" 
                  className={`dua-card-element ${cardBg} ${cardFrame} ${cardFont}`}
                >
                  <div className="dua-card-title">صدقة جارية</div>
                  <div className="dua-card-text font-amiri">« {cardText} »</div>
                  <div className="dua-card-author">دعاء لِـ فضيه سلمان الحجوج | بقلم: {cardAuthor || "فاعل خير"}</div>
                </div>

                <button className="btn btn-secondary w-full" onClick={downloadCardAsImage}>
                  <Download className="w-4 h-4" />
                  حفظ البطاقة كصورة (PNG)
                </button>
              </div>
            </div>

            {/* حائط الأدعية المخلدة */}
            <div className="dua-wall">
              <h3 className="dua-wall-title">
                <Heart className="w-5 h-5 text-red-500 fill-red-500" />
                حائط الأدعية المرسلة من الزوار والأحبة
              </h3>
              
              <div className="dua-masonry">
                {prayers.map((p) => {
                  const isLiked = likedPrayers[p.id];
                  return (
                    <div key={p.id} className="dua-item transition-theme">
                      <div className="dua-item-text font-amiri">« {p.text} »</div>
                      <div className="dua-item-meta">
                        <span className="dua-item-author">من: {p.author}</span>
                        <span>{new Date(p.createdAt).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })}</span>
                      </div>
                      
                      <div className="dua-item-actions">
                        <button 
                          className={`btn-like ${isLiked ? 'liked' : ''}`}
                          onClick={() => handleLikePrayer(p.id)}
                        >
                          <Heart className={`w-4 h-4 ${isLiked ? 'fill-red-500 text-red-500' : ''}`} />
                          <span>{p.likes} آَمين</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* التبويب 4: الأذكار التفاعلية */}
        {activeTab === 'adhkar' && (
          <section id="adhkar">
            <div className="section-title">
              <h2>الأذكار اليومية التفاعلية</h2>
              <p>حصن نفسك بالأذكار المأثورة. انقر على بطاقة الذكر لتقليل العداد التنازلي.</p>
            </div>

            {/* توبيبات الفئات */}
            <div className="adhkar-tabs">
              <button className={adhkarTab === 'morning' ? 'active' : ''} onClick={() => setAdhkarTab('morning')}>أذكار الصباح</button>
              <button className={adhkarTab === 'evening' ? 'active' : ''} onClick={() => setAdhkarTab('evening')}>أذكار المساء</button>
              <button className={adhkarTab === 'postPrayer' ? 'active' : ''} onClick={() => setAdhkarTab('postPrayer')}>أذكار ما بعد الصلاة</button>
            </div>

            {/* كارت الذكر */}
            {(() => {
              const list = quranData.adhkar[adhkarTab] || [];
              if (list.length === 0) return null;
              const item = list[adhkarIndex];
              const currentCount = adhkarCounts[adhkarIndex] ?? item.count;
              const isCompleted = currentCount === 0;

              return (
                <div className="flex flex-col gap-6 max-w-2xl mx-auto">
                  <div 
                    className={`dhikr-card transition-theme ${isCompleted ? 'completed-dhikr' : ''}`}
                    onClick={handleDhikrCardClick}
                  >
                    <p className="dhikr-text font-amiri">{item.text}</p>
                    <p className="dhikr-reward">{item.reward}</p>
                    
                    <button className="dhikr-counter-btn">
                      {currentCount}
                      <span>{isCompleted ? "مكتمل" : "تكرار"}</span>
                    </button>
                  </div>

                  {/* ملاحة الأذكار */}
                  <div className="adhkar-nav">
                    <button 
                      className="btn btn-secondary btn-icon" 
                      onClick={handlePrevDhikr}
                      disabled={adhkarIndex === 0}
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    
                    <span className="adhkar-progress-indicator">
                      الذكر {adhkarIndex + 1} من {list.length}
                    </span>
                    
                    <button 
                      className="btn btn-secondary btn-icon" 
                      onClick={handleNextDhikr}
                      disabled={adhkarIndex === list.length - 1}
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </section>
        )}

        {/* التبويب 5: المسبحة الإلكترونية */}
        {activeTab === 'tasbih' && (
          <section id="tasbih">
            <div className="section-title">
              <h2>عداد التسبيح الذكي</h2>
              <p>سجّل تسبيحاتك مع مؤثرات صوتية ونظام اهتزاز ذكي، وحدد هدفك اليومي للاحتفال به.</p>
            </div>

            <div className="subha-layout">
              {/* اختيار نوع الذكر والأهداف */}
              <div className="glass-card transition-theme subha-selector-container">
                <h3 className="font-bold text-muted text-sm mb-2">اختر صيغة التسبيح</h3>
                <div className="flex flex-col gap-2">
                  {subhaDhikrList.map((d, index) => (
                    <button
                      key={index}
                      className={`subha-dhikr-option transition-theme ${subhaDhikrIndex === index ? 'active' : ''}`}
                      onClick={() => {
                        setSubhaDhikrIndex(index);
                        triggerVibrate(25);
                      }}
                    >
                      <span>{d.text}</span>
                      <span>{d.targetLabel}</span>
                    </button>
                  ))}
                </div>

                <h3 className="font-bold text-muted text-sm mt-4 mb-2">تحديد هدف العداد</h3>
                <div className="flex gap-2">
                  {[33, 100, 0].map((t) => (
                    <button
                      key={t}
                      className={`btn flex-grow ${subhaTarget === t ? 'btn-primary' : 'btn-secondary transition-theme'}`}
                      onClick={() => {
                        setSubhaTarget(t);
                        triggerVibrate(25);
                      }}
                    >
                      {t === 0 ? "مفتوح" : `${t} تكرار`}
                    </button>
                  ))}
                </div>

                {/* إعدادات الصوت والاهتزاز */}
                <div className="subha-settings mt-4 pt-4 border-divider">
                  <label>
                    <input 
                      type="checkbox" 
                      checked={soundEnabled} 
                      onChange={(e) => setSoundEnabled(e.target.checked)}
                    />
                    مؤثرات صوتية هادئة
                  </label>
                  <label>
                    <input 
                      type="checkbox" 
                      checked={vibrationEnabled} 
                      onChange={(e) => setVibrationEnabled(e.target.checked)}
                    />
                    نظام اهتزاز ذكي
                  </label>
                </div>
              </div>

              {/* المسبحة الدائرية */}
              <div className="glass-card transition-theme subha-counter-container">
                <div 
                  className="subha-circle transition-theme"
                  onClick={handleSubhaClick}
                >
                  {/* التقدم الدائري SVG */}
                  <svg className="subha-svg-ring">
                    <circle className="bg" cx="138" cy="138" r={subhaRadius} />
                    <circle 
                      className="progress" 
                      cx="138" 
                      cy="138" 
                      r={subhaRadius} 
                      strokeDasharray={subhaCircumference}
                      strokeDashoffset={subhaTarget > 0 ? subhaDashoffset : 0}
                    />
                  </svg>
                  
                  <span className="subha-count">{subhaCount}</span>
                  <span className="subha-dhikr-label">{subhaDhikrList[subhaDhikrIndex].text}</span>
                  {subhaTarget > 0 && (
                    <span className="subha-target-label">
                      الهدف المتبقي: {subhaTarget - (subhaCount % subhaTarget)}
                    </span>
                  )}
                </div>

                <div className="subha-controls">
                  <button className="btn btn-secondary transition-theme" onClick={resetSubha}>
                    <RotateCcw className="w-4 h-4" />
                    تصفير العداد
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* التبويب 6: دفتر الذكريات */}
        {activeTab === 'memories' && (
          <section id="memories">
            <div className="section-title">
              <h2>دفتر ذكريات العائلة والأحبة</h2>
              <p>شارك معنا موقفًا جميلاً أو كلمة طيبة في حق المرحومة لتبقى ذكرى عطرة في سجل الأحبة.</p>
            </div>

            <div className="memories-layout">
              {/* خط الذكريات الزمني */}
              <div className="glass-card transition-theme">
                <h3 className="font-bold text-primary text-lg mb-6">ذكريات وشهادات الأحبة</h3>
                
                <div className="timeline">
                  {memories.map((m) => (
                    <div key={m.id} className="timeline-item">
                      <div className="timeline-dot"></div>
                      <div className="timeline-card transition-theme">
                        <div className="timeline-meta">
                          <span className="timeline-author">{m.author}</span>
                          <span className="timeline-relation">{m.relation}</span>
                          <span className="text-muted">{new Date(m.createdAt).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })}</span>
                        </div>
                        <p className="timeline-text">{m.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* نموذج إضافة ذكرى */}
              <div className="glass-card transition-theme">
                <h3 className="font-bold text-muted text-sm mb-4">أضف ذكرى طيبة جديدة</h3>
                <form onSubmit={handleAddMemory} className="flex flex-col gap-4">
                  <div className="form-group">
                    <label htmlFor="memory-author">اسمك (اختياري)</label>
                    <input 
                      id="memory-author"
                      type="text" 
                      placeholder="اسمك أو فاعل خير..."
                      value={memoryAuthor}
                      onChange={(e) => setMemoryAuthor(e.target.value)}
                      maxLength={30}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="memory-relation-select">صلة القرابة</label>
                    <select id="memory-relation-select" value={memoryRelation} onChange={(e) => setMemoryRelation(e.target.value)}>
                      <option value="ابن">ابن / ابنة</option>
                      <option value="زوج">زوج / زوجة</option>
                      <option value="أخت">أخ / أخت</option>
                      <option value="حفيد">حفيد / حفيدة</option>
                      <option value="قريب">قريب / نسيب</option>
                      <option value="صديق">صديق / جار</option>
                      <option value="فاعل خير">فاعل خير</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="memory-text">اكتب موقفاً جميلاً أو شهادة بحقها</label>
                    <textarea 
                      id="memory-text"
                      rows="4" 
                      placeholder="اكتب ما يعبر عن طيبتها وسيرتها الحسنة..."
                      value={memoryText}
                      onChange={(e) => setMemoryText(e.target.value)}
                      maxLength={300}
                      required
                    />
                  </div>

                  <button type="submit" className="btn btn-primary w-full">
                    <PlusCircle className="w-4 h-4" />
                    حفظ الذكرى
                  </button>
                </form>
              </div>
            </div>
          </section>
        )}

      </main>

      {/* الفوتر */}
      <footer className="transition-theme">
        <div className="footer-content">
          <div className="footer-logo">أجرٌ له</div>
          <p>© {new Date().getFullYear()} صدقة جارية لروح المرحومة فضيه محمد سلمان الحجوج - نسألكم الفاتحة والدعاء.</p>
        </div>
      </footer>

      {/* شريط التنقل السفلي للموبايل */}
      <nav className="bottom-nav" aria-label="التنقل الرئيسي">
        {bottomNavItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`bottom-nav-item ${activeTab === id ? 'active' : ''}`}
            onClick={() => navigateTo(id)}
            aria-label={label}
            aria-current={activeTab === id ? 'page' : undefined}
          >
            <Icon />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* مودال حجز جزء في الختمة */}
      {bookingPart && (
        <div className="modal-overlay" onClick={() => setBookingPart(null)}>
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setBookingPart(null)} aria-label="إغلاق">
              <X className="w-4 h-4" />
            </button>
            <div className="modal-header">
              <h3 className="modal-title">حجز جزء لقراءته</h3>
            </div>
            
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted">
                أنت على وشك حجز **({bookingPart.id}) - {quranData.parts.find(p => p.id === bookingPart.id)?.name}**
              </p>
              <div className="form-group">
                <label htmlFor="modal-booking-name">اسمك الكريم لتسجيل الحجز</label>
                <input 
                  id="modal-booking-name"
                  type="text" 
                  placeholder="اسمك (أو اتركها فارغة لتسجيل كـ زائر)" 
                  value={bookingName}
                  onChange={(e) => setBookingName(e.target.value)}
                  maxLength={30}
                />
              </div>
            </div>
            
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setBookingPart(null)}>إلغاء</button>
              <button className="btn btn-primary" onClick={handleConfirmBooking}>تأكيد الحجز</button>
            </div>
          </div>
        </div>
      )}


      {/* توست التنبيهات العائم */}
      <div className={`toast ${showToast ? 'show' : ''}`}>
        <CheckCircle2 className="w-4 h-4" />
        <span>{toastMessage}</span>
      </div>

    </div>
  );
}
