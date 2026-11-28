import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldAlert, ShieldCheck, LayoutDashboard, FileText, PlusCircle, Settings, 
  LogOut, Eye, CheckCircle2, XCircle, Trash2, Edit3, Image as ImageIcon,
  KeyRound, Users, AlertCircle, Loader2, ArrowLeft, RefreshCw, Upload,
  Share2, Radio, FolderPlus, Tag, Check, ExternalLink, Globe,
  Megaphone, PhoneCall, MessageCircle, Sparkles, Building2,
  Database, Cloud, Copy, Activity
} from 'lucide-react';
import { NewsArticle, Category, AdminUser, DashboardStats, Language, Advertisement } from '../types';
import { MAHARASHTRA_DISTRICTS, getT } from '../i18n/translations';
import { slugify, stripHtml } from '../utils/newsUtils';
import { 
  adminLogin, adminLogout, adminGetMe, adminChangePassword, 
  adminGetStats, adminCreateNews, adminUpdateNews, adminDeleteNews,
  adminToggleNewsStatus, adminUploadImage, fetchNews, fetchSettings,
  adminSaveSettings, adminCreateCategory, adminDeleteCategory, fetchCategories,
  fetchAds, adminCreateAd, adminUpdateAd, adminToggleAdStatus, adminDeleteAd
} from '../services/api';
import { 
  getStoredSupabaseConfig, 
  saveSupabaseConfig, 
  clearSupabaseConfig, 
  testSupabaseConnection, 
  isSupabaseActive, 
  seedSupabaseIfEmpty, 
  SUPABASE_SETUP_SQL 
} from '../services/supabaseClient';
import { optimizeForSocialPreview } from '../utils/imageOptimizer';
import { RichTextEditor } from './RichTextEditor';
import { SystemDiagnosticsPanel } from './SystemDiagnosticsPanel';

interface AdminDashboardProps {
  categories: Category[];
  lang: Language;
  onClose: () => void;
  onNewsUpdated: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  categories: initialCategories,
  lang,
  onClose,
  onNewsUpdated,
}) => {
  const t = getT(lang);

  // Auth State
  const [user, setUser] = useState<AdminUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Forced Password Change State
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordChangeSuccess, setPasswordChangeSuccess] = useState<string | null>(null);
  const [passwordChangeError, setPasswordChangeError] = useState<string | null>(null);

  // Navigation Tab
  const [activeTab, setActiveTab] = useState<'overview' | 'allNews' | 'addNews' | 'categories' | 'ads' | 'diagnostics' | 'settings'>('overview');

  // Stats & Articles State
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loadingArticles, setLoadingArticles] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [editingArticle, setEditingArticle] = useState<NewsArticle | null>(null);
  const submitLockRef = useRef(false);

  // Category State
  const [adminCategories, setAdminCategories] = useState<Category[]>(initialCategories);
  const [newCatNameMr, setNewCatNameMr] = useState('');
  const [newCatNameEn, setNewCatNameEn] = useState('');
  const [newCatSlug, setNewCatSlug] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [showQuickAddCat, setShowQuickAddCat] = useState(false);
  const [catSuccessMsg, setCatSuccessMsg] = useState<string | null>(null);
  const [catErrorMsg, setCatErrorMsg] = useState<string | null>(null);

  // Form State for Add / Edit News
  const [formTitleMr, setFormTitleMr] = useState('');
  const [formTitleEn, setFormTitleEn] = useState('');
  const [formDescMr, setFormDescMr] = useState('');
  const [formDescEn, setFormDescEn] = useState('');
  const [formContentMr, setFormContentMr] = useState('');
  const [formContentEn, setFormContentEn] = useState('');
  const [formCategory, setFormCategory] = useState(initialCategories[0]?.slug || 'maharashtra');
  const [formDistrict, setFormDistrict] = useState('महाराष्ट्र');
  const [formImage, setFormImage] = useState('https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1200&q=80');
  const [formAuthor, setFormAuthor] = useState('लोकशाही प्रतिनिधी');
  const [formTags, setFormTags] = useState('');
  const [formSeoTitle, setFormSeoTitle] = useState('');
  const [formSeoDesc, setFormSeoDesc] = useState('');
  const [formIsPublished, setFormIsPublished] = useState(true); // Default new articles to Active (Live)
  const [formIsBreaking, setFormIsBreaking] = useState(false);
  const [formIsFeatured, setFormIsFeatured] = useState(false);

  // Social Media & WhatsApp Preview Settings State
  const [formSocialTitle, setFormSocialTitle] = useState('');
  const [formSocialDesc, setFormSocialDesc] = useState('');
  const [formSocialImage, setFormSocialImage] = useState('');
  const [formUseFeaturedForSocial, setFormUseFeaturedForSocial] = useState(true);
  const [uploadingSocialImage, setUploadingSocialImage] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const formErrorRef = useRef<HTMLDivElement>(null);

  // Settings State
  const [siteSettings, setSiteSettings] = useState<Record<string, string>>({});
  const [togglingGlobalAds, setTogglingGlobalAds] = useState(false);
  const [siteDomain, setSiteDomain] = useState(() => {
    return localStorage.getItem('lokshahi_site_domain') || 'https://lokshahilivenews.com';
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const adsEnabled = siteSettings.ads_enabled !== 'false' && siteSettings.ads_enabled !== '0';

  // Cloud Database & Global Synchronization State
  const [supabaseUrl, setSupabaseUrl] = useState(() => getStoredSupabaseConfig()?.url || '');
  const [supabaseKey, setSupabaseKey] = useState(() => getStoredSupabaseConfig()?.anonKey || '');
  const [supabaseStatus, setSupabaseStatus] = useState<{
    testing: boolean;
    connected?: boolean;
    message?: string;
    tablesReady?: boolean;
  }>({ testing: false, connected: isSupabaseActive() });
  const [copiedSql, setCopiedSql] = useState(false);
  const [seedingCloud, setSeedingCloud] = useState(false);
  const [cloudSeedMsg, setCloudSeedMsg] = useState<string | null>(null);

  // Advertisement (Custom Paid Local Ads) State
  const [adsList, setAdsList] = useState<Advertisement[]>([]);
  const [loadingAds, setLoadingAds] = useState(false);
  const [showAdForm, setShowAdForm] = useState(false);
  const [editingAd, setEditingAd] = useState<Advertisement | null>(null);

  // Ad Form Fields
  const [adTitle, setAdTitle] = useState('');
  const [adSponsor, setAdSponsor] = useState('');
  const [adPlacement, setAdPlacement] = useState<string>('article_middle');
  const [adImageUrl, setAdImageUrl] = useState('');
  const [adTargetUrl, setAdTargetUrl] = useState('');
  const [adPhone, setAdPhone] = useState('');
  const [adWhatsapp, setAdWhatsapp] = useState('');
  const [adCta, setAdCta] = useState('अधिक माहितीसाठी संपर्क करा');
  const [adIsActive, setAdIsActive] = useState(true);
  const [adUploadingImage, setAdUploadingImage] = useState(false);
  const [adSubmitting, setAdSubmitting] = useState(false);
  const [adError, setAdError] = useState<string | null>(null);
  const [adMessage, setAdMessage] = useState<string | null>(null);

  // Inline Toast & Confirmation Modal (replaces native browser alert/confirm)
  const [adminToast, setAdminToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setAdminToast({ type, message });
    setTimeout(() => {
      setAdminToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  // Check auth status on mount
  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      setAuthLoading(true);
      const currentUser = await adminGetMe();
      setUser(currentUser);
      if (currentUser) {
        loadDashboardData();
        loadAds();
      }
    } catch (e) {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  };

  const loadAds = async () => {
    try {
      setLoadingAds(true);
      const data = await fetchAds({ all: true });
      setAdsList(data);
    } catch (err) {
      console.error('Failed loading ads:', err);
    } finally {
      setLoadingAds(false);
    }
  };

  const loadDashboardData = async () => {
    try {
      setLoadingArticles(true);
      setDashboardError(null);
      const [statsRes, articlesRes, settingsRes, catsRes, adsRes] = await Promise.allSettled([
        adminGetStats(),
        fetchNews({ limit: 200, include_drafts: true }),
        fetchSettings(),
        fetchCategories(),
        fetchAds({ all: true }),
      ]);

      if (
        statsRes.status === 'rejected' &&
        /unauthorized|authentication required|401/i.test(String(statsRes.reason?.message || ''))
      ) {
        await adminLogout().catch(() => {});
        setUser(null);
        setLoginError('संपादकीय सत्र कालबाह्य झाले आहे. कृपया पुन्हा साइन इन करा (Session expired. Please sign in again).');
        return;
      }

      if (statsRes.status === 'fulfilled') {
        setStats(statsRes.value);
      }
      if (articlesRes.status === 'fulfilled') {
        setArticles(articlesRes.value.articles);
      } else {
        setDashboardError(articlesRes.reason?.message || 'Failed loading articles from database');
      }
      if (settingsRes.status === 'fulfilled' && settingsRes.value) {
        setSiteSettings(settingsRes.value);
        if (settingsRes.value.site_domain) {
          setSiteDomain(settingsRes.value.site_domain);
        }
      }
      if (catsRes.status === 'fulfilled' && catsRes.value && catsRes.value.length > 0) {
        setAdminCategories(catsRes.value);
      }
      if (adsRes.status === 'fulfilled' && Array.isArray(adsRes.value)) {
        setAdsList(adsRes.value);
      }
    } catch (err: any) {
      const msg = err?.message || 'Failed loading admin data from database';
      setDashboardError(msg);
      console.error('Failed loading admin data:', err);
    } finally {
      setLoadingArticles(false);
    }
  };

  // Login Handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      setAuthLoading(true);
      const data = await adminLogin(loginUsername, loginPassword);
      setUser(data.user);
      await loadDashboardData();
    } catch (err: any) {
      setLoginError(err.message || 'Invalid login credentials');
    } finally {
      setAuthLoading(false);
    }
  };

  // Logout Handler
  const handleLogout = async () => {
    await adminLogout();
    setUser(null);
    setActiveTab('overview');
  };

  // Password Change Handler
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordChangeError(null);
    setPasswordChangeSuccess(null);

    if (newPassword !== confirmPassword) {
      setPasswordChangeError('New passwords do not match');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordChangeError('Password must be at least 6 characters long');
      return;
    }

    try {
      await adminChangePassword(oldPassword, newPassword);
      setPasswordChangeSuccess('Password updated successfully!');
      if (user) {
        setUser({ ...user, requires_password_change: false });
      }
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordChangeError(err.message || 'Failed to update password');
    }
  };

  // Handle Category Creation
  const handleCreateCategory = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setCatErrorMsg(null);
    setCatSuccessMsg(null);

    if (!newCatNameMr.trim() || !newCatNameEn.trim()) {
      setCatErrorMsg('मराठी आणि इंग्रजी दोन्ही नावे आवश्यक आहेत (Both Marathi and English names are required)');
      return;
    }

    try {
      setAddingCategory(true);
      const slug = newCatSlug.trim() || slugify(newCatNameEn) || slugify(newCatNameMr);
      const created = await adminCreateCategory({
        name_mr: newCatNameMr.trim(),
        name_en: newCatNameEn.trim(),
        slug,
        order_index: adminCategories.length + 1,
      });

      setAdminCategories((prev) => {
        const next = [...prev];
        if (!next.some(c => c.slug === created.slug)) {
          next.push(created);
        }
        return next;
      });

      // Auto select newly created category in article editor
      setFormCategory(created.slug);

      setCatSuccessMsg(`नवीन बातमी विभाग "${created.name_mr}" यशस्वीरीत्या जोडला गेला!`);
      setNewCatNameMr('');
      setNewCatNameEn('');
      setNewCatSlug('');
      setShowQuickAddCat(false);
      onNewsUpdated();
    } catch (err: any) {
      setCatErrorMsg(err.message || 'Failed to add category');
    } finally {
      setAddingCategory(false);
    }
  };

  // Handle Category Deletion
  const handleDeleteCategory = (id: number, slug: string) => {
    setPendingConfirm({
      message: 'हा विभाग हटवायचा आहे का? (Are you sure you want to delete this category?)',
      onConfirm: async () => {
        try {
          await adminDeleteCategory(id, slug);
          setAdminCategories((prev) => prev.filter((c) => c.id !== id && c.slug !== slug));
          onNewsUpdated();
          showToast('विभाग यशस्वीरीत्या हटवला गेला (Category deleted).');
        } catch (err: any) {
          showToast('Failed to delete category: ' + err.message, 'error');
        }
      },
    });
  };

  // Handle Image Upload with Automatic 1200x630 Social Preview Optimization
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setFormError(null);
      setUploadingImage(true);
      const optimized = await optimizeForSocialPreview(file, 1200, 630, 0.88);
      const uploadedUrl = await adminUploadImage(optimized.dataUrl, file.name);
      setFormImage(uploadedUrl);
      showToast('मुख्य छायाचित्र क्लाउड स्टोरेजवर यशस्वीरीत्या अपलोड झाले!');
    } catch (err: any) {
      const msg = err?.message || 'छायाचित्र अपलोड अयशस्वी (Featured image upload failed)';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  // Handle Social Preview Image Upload with 1200x630 Optimization
  const handleSocialImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setFormError(null);
      setUploadingSocialImage(true);
      const optimized = await optimizeForSocialPreview(file, 1200, 630, 0.88);
      const uploadedUrl = await adminUploadImage(optimized.dataUrl, file.name);
      setFormSocialImage(uploadedUrl);
      setFormUseFeaturedForSocial(false);
      showToast('सोशल प्रिव्ह्यू छायाचित्र यशस्वीरीत्या अपलोड झाले!');
    } catch (err: any) {
      const msg = err?.message || 'सोशल छायाचित्र अपलोड अयशस्वी (Social image upload failed)';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setUploadingSocialImage(false);
      e.target.value = '';
    }
  };

  // Handle Local Ad Image Upload with Optimization
  const handleAdImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setAdError(null);
      setAdUploadingImage(true);
      const optimized = await optimizeForSocialPreview(file, 1200, 630, 0.88);
      const uploadedUrl = await adminUploadImage(optimized.dataUrl, file.name);
      setAdImageUrl(uploadedUrl);
      showToast('जाहिरात बॅनर क्लाउडवर अपलोड झाले!');
    } catch (err: any) {
      const msg = err?.message || 'जाहिरात बॅनर अपलोड अयशस्वी (Ad image upload failed)';
      setAdError(msg);
      showToast(msg, 'error');
    } finally {
      setAdUploadingImage(false);
      e.target.value = '';
    }
  };

  // Test Supabase Cloud Database Connection
  const handleTestSupabase = async () => {
    if (!supabaseUrl.trim() || !supabaseKey.trim()) {
      showToast('कृपया Supabase Project URL आणि Anon Key दोन्ही प्रविष्ट करा.', 'error');
      return;
    }

    try {
      setSupabaseStatus({ testing: true });
      const res = await testSupabaseConnection(supabaseUrl, supabaseKey);
      setSupabaseStatus({
        testing: false,
        connected: res.connected,
        tablesReady: res.tablesReady,
        message: res.message,
      });

      if (res.connected) {
        saveSupabaseConfig(supabaseUrl, supabaseKey);
        // Persist to server database so all other devices and phones connect automatically
        adminSaveSettings({
          supabase_url: supabaseUrl.trim(),
          supabase_anon_key: supabaseKey.trim(),
        }).catch((e) => console.warn('Auto-save settings failed:', e));
      }
    } catch (err: any) {
      setSupabaseStatus({
        testing: false,
        connected: false,
        message: err.message || 'Connection failed',
      });
    }
  };

  // Seed Initial News Articles, Categories, and Ads into Cloud Database
  const handleSeedCloudDatabase = async () => {
    try {
      setSeedingCloud(true);
      setCloudSeedMsg(null);
      const success = await seedSupabaseIfEmpty();
      if (success) {
        setCloudSeedMsg('क्लाउड डेटाबेसमध्ये सर्व बातम्या, विभाग आणि जाहिराती यशस्वीरीत्या सिंक केल्या गेल्या आहेत!');
        await loadDashboardData();
        onNewsUpdated();
      } else {
        setCloudSeedMsg('क्लाउड डेटाबेस आधीपासूनच भरलेला आहे किंवा एरर आली.');
      }
    } catch (err: any) {
      setCloudSeedMsg('सिंक अयशस्वी: ' + (err.message || 'Unknown error'));
    } finally {
      setSeedingCloud(false);
    }
  };

  // Copy Supabase SQL Setup Script
  const handleCopySqlScript = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 3000);
    }
  };

  // Save / Publish Advertisement
  const handleSaveAd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdError(null);
    setAdMessage(null);

    if (adUploadingImage) {
      setAdError('कृपया जाहिरात बॅनर अपलोड पूर्ण होईपर्यंत प्रतीक्षा करा.');
      return;
    }

    if (!adTitle.trim() || !adImageUrl.trim()) {
      setAdError('जाहिरातीचे नाव आणि छायाचित्र/बॅनर दोन्ही अनिवार्य आहेत.');
      return;
    }

    if (/^blob:/i.test(adImageUrl.trim())) {
      setAdError('तात्पुरती blob लिंक जतन करता येत नाही. कृपया छायाचित्र पुन्हा अपलोड करा.');
      return;
    }

    try {
      setAdSubmitting(true);
      if (editingAd) {
        const updated = await adminUpdateAd(editingAd.id, {
          title: adTitle.trim(),
          sponsor_name: adSponsor.trim(),
          placement: adPlacement,
          image_url: adImageUrl.trim(),
          target_url: adTargetUrl.trim() || '#',
          phone: adPhone.trim(),
          whatsapp: adWhatsapp.trim(),
          call_to_action: adCta.trim(),
          is_active: adIsActive ? 1 : 0,
        });
        setAdsList((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        setAdMessage('स्थानिक जाहिरात यशस्वीरीत्या अद्यतनित (Update) झाली!');
      } else {
        const created = await adminCreateAd({
          title: adTitle.trim(),
          sponsor_name: adSponsor.trim() || 'स्थानिक प्रायोजक',
          placement: adPlacement,
          image_url: adImageUrl.trim(),
          target_url: adTargetUrl.trim() || '#',
          phone: adPhone.trim(),
          whatsapp: adWhatsapp.trim(),
          call_to_action: adCta.trim() || 'अधिक माहितीसाठी संपर्क करा',
          is_active: adIsActive ? 1 : 0,
        });
        setAdsList((prev) => [created, ...prev]);
        setAdMessage('नवीन सशुल्क स्थानिक जाहिरात यशस्वीरीत्या प्रसिद्ध (Publish) झाली!');
      }
      resetAdForm();
      onNewsUpdated();
    } catch (err: any) {
      setAdError(err.message || 'Failed to publish advertisement');
    } finally {
      setAdSubmitting(false);
    }
  };

  // Toggle Ad Active/Inactive Status
  const handleToggleAdStatus = async (id: number, currentActive: number) => {
    const nextStatus = currentActive === 1 ? false : true;
    try {
      await adminToggleAdStatus(id, nextStatus);
      setAdsList((prev) => prev.map((a) => (a.id === id ? { ...a, is_active: nextStatus ? 1 : 0 } : a)));
      onNewsUpdated();
      showToast(nextStatus ? 'जाहिरात सक्रिय केली गेली.' : 'जाहिरात बंद केली गेली.');
    } catch (err: any) {
      showToast('Failed to update ad status', 'error');
    }
  };

  // Delete Ad
  const handleDeleteAd = (id: number) => {
    setPendingConfirm({
      message: 'ही जाहिरात कायमस्वरूपी हटवायची आहे का? (Are you sure you want to delete this advertisement?)',
      onConfirm: async () => {
        try {
          await adminDeleteAd(id);
          setAdsList((prev) => prev.filter((a) => a.id !== id));
          onNewsUpdated();
          showToast('जाहिरात यशस्वीरीत्या हटवली गेली.');
        } catch (err: any) {
          showToast('Failed to delete ad', 'error');
        }
      },
    });
  };

  // Open Edit Ad
  const handleEditAd = (ad: Advertisement) => {
    setEditingAd(ad);
    setAdTitle(ad.title);
    setAdSponsor(ad.sponsor_name || '');
    setAdPlacement(ad.placement || 'article_middle');
    setAdImageUrl(ad.image_url);
    setAdTargetUrl(ad.target_url || '');
    setAdPhone(ad.phone || '');
    setAdWhatsapp(ad.whatsapp || '');
    setAdCta(ad.call_to_action || 'अधिक माहितीसाठी संपर्क करा');
    setAdIsActive(ad.is_active === 1);
    setShowAdForm(true);
    setAdError(null);
    setAdMessage(null);
  };

  // Reset Ad Form
  const resetAdForm = () => {
    setEditingAd(null);
    setAdTitle('');
    setAdSponsor('');
    setAdPlacement('article_middle');
    setAdImageUrl('');
    setAdTargetUrl('');
    setAdPhone('');
    setAdWhatsapp('');
    setAdCta('अधिक माहितीसाठी संपर्क करा');
    setAdIsActive(true);
    setShowAdForm(false);
  };

  // Reset Add Form
  const resetForm = () => {
    setEditingArticle(null);
    setFormTitleMr('');
    setFormTitleEn('');
    setFormDescMr('');
    setFormDescEn('');
    setFormContentMr('');
    setFormContentEn('');
    setFormCategory(adminCategories[0]?.slug || 'maharashtra');
    setFormDistrict('महाराष्ट्र');
    setFormImage('https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1200&q=80');
    setFormAuthor('लोकशाही प्रतिनिधी');
    setFormTags('');
    setFormSeoTitle('');
    setFormSeoDesc('');
    setFormSocialTitle('');
    setFormSocialDesc('');
    setFormSocialImage('');
    setFormUseFeaturedForSocial(true);
    setFormIsPublished(true); // Default new articles to Active (Live)
    setFormIsBreaking(false);
    setFormIsFeatured(false);
    setFormError(null);
  };

  // Setup Form for Editing an Existing Article
  const startEdit = (article: NewsArticle) => {
    setEditingArticle(article);
    setFormTitleMr(article.title_mr);
    setFormTitleEn(article.title_en);
    setFormDescMr(article.description_mr);
    setFormDescEn(article.description_en);
    setFormContentMr(article.content_mr);
    setFormContentEn(article.content_en);
    setFormCategory(article.category_slug);
    setFormDistrict(article.district || 'महाराष्ट्र');
    setFormImage(article.featured_image);
    setFormAuthor(article.author_name);
    setFormTags(article.tags || '');
    setFormSeoTitle(article.seo_title || '');
    setFormSeoDesc(article.seo_description || '');
    setFormSocialTitle(article.social_title || '');
    setFormSocialDesc(article.social_description || '');
    setFormSocialImage(article.social_image || '');
    setFormUseFeaturedForSocial(!article.social_image || article.social_image === article.featured_image);
    setFormIsPublished(article.is_published === 1);
    setFormIsBreaking(article.is_breaking === 1);
    setFormIsFeatured(article.is_featured === 1);
    setFormError(null);
    setActiveTab('addNews');
  };

  const showFormValidationError = (msg: string) => {
    setFormError(msg);
    showToast(msg, 'error');
  };

  // Submit Article (Create or Update) with Duplicate-Submission Lock & Visible Validation
  const submitArticle = async (publishOverride?: boolean) => {
    if (submitLockRef.current || formSubmitting) return;
    setFormError(null);

    if (uploadingImage || uploadingSocialImage) {
      showFormValidationError('कृपया छायाचित्र अपलोड पूर्ण होईपर्यंत प्रतीक्षा करा (Please wait for image upload to finish).');
      return;
    }

    const rawTitleMr = formTitleMr.trim();
    const rawTitleEn = formTitleEn.trim();
    if (!rawTitleMr && !rawTitleEn) {
      showFormValidationError('कृपया बातमीचे मुख्य शीर्षक (मराठी किंवा इंग्रजी) प्रविष्ट करा (Please enter an article headline).');
      return;
    }

    const plainContentMr = stripHtml(formContentMr);
    const plainContentEn = stripHtml(formContentEn);
    const plainDescMr = stripHtml(formDescMr);
    const plainDescEn = stripHtml(formDescEn);

    const hasBodyText =
      plainContentMr.length > 0 ||
      plainContentEn.length > 0 ||
      plainDescMr.length > 0 ||
      plainDescEn.length > 0;

    if (!hasBodyText) {
      showFormValidationError('बातमीचा सारांश किंवा सविस्तर मजकूर आवश्यक आहे (Article summary or body content is required).');
      return;
    }

    let cleanFeaturedImg = formImage.trim();
    if (!cleanFeaturedImg) {
      showFormValidationError('बातमीचे मुख्य छायाचित्र आवश्यक आहे (Featured image is required).');
      return;
    }

    if (/^blob:/i.test(cleanFeaturedImg) || (!formUseFeaturedForSocial && /^blob:/i.test(formSocialImage.trim()))) {
      showFormValidationError('तात्पुरती ब्राउझर लिंक (blob:) जतन करता येत नाही. कृपया छायाचित्र पुन्हा अपलोड करा.');
      return;
    }

    const targetPublished = publishOverride !== undefined ? publishOverride : formIsPublished;
    if (publishOverride !== undefined) {
      setFormIsPublished(publishOverride);
    }

    submitLockRef.current = true;
    setFormSubmitting(true);

    try {
      // Auto-persist pasted data:image URI if admin pasted base64 directly instead of using upload button
      if (/^data:image\//i.test(cleanFeaturedImg)) {
        cleanFeaturedImg = await adminUploadImage(cleanFeaturedImg, 'featured-news.jpg');
        setFormImage(cleanFeaturedImg);
      }

      let rawSocialImg = !formUseFeaturedForSocial && formSocialImage.trim()
        ? formSocialImage.trim()
        : cleanFeaturedImg;

      if (/^data:image\//i.test(rawSocialImg)) {
        rawSocialImg = await adminUploadImage(rawSocialImg, 'social-preview.jpg');
        setFormSocialImage(rawSocialImg);
      }

      const resolvedTitleMr = rawTitleMr || rawTitleEn;
      const resolvedTitleEn = rawTitleEn || rawTitleMr;

      const makeSnippet = (txt: string) => (txt.length > 220 ? `${txt.slice(0, 217).trim()}...` : txt);
      const resolvedDescMr =
        formDescMr.trim() ||
        formDescEn.trim() ||
        makeSnippet(plainContentMr || plainContentEn || resolvedTitleMr);
      const resolvedDescEn =
        formDescEn.trim() ||
        formDescMr.trim() ||
        makeSnippet(plainContentEn || plainContentMr || resolvedTitleEn);

      const resolvedContentMr =
        formContentMr.trim() ||
        formContentEn.trim() ||
        `<p>${resolvedDescMr}</p>`;
      const resolvedContentEn =
        formContentEn.trim() ||
        formContentMr.trim() ||
        `<p>${resolvedDescEn}</p>`;

      const newsData: Partial<NewsArticle> = {
        title_mr: resolvedTitleMr,
        title_en: resolvedTitleEn,
        description_mr: resolvedDescMr,
        description_en: resolvedDescEn,
        content_mr: resolvedContentMr,
        content_en: resolvedContentEn,
        category_slug: formCategory || 'maharashtra',
        district: formDistrict || 'महाराष्ट्र',
        featured_image: cleanFeaturedImg,
        author_name: formAuthor.trim() || 'लोकशाही विशेष प्रतिनिधी',
        tags: formTags.trim(),
        seo_title: (formSeoTitle || resolvedTitleMr).trim(),
        seo_description: (formSeoDesc || resolvedDescMr).trim(),
        social_title: formSocialTitle.trim() || undefined,
        social_description: formSocialDesc.trim() || undefined,
        social_image: rawSocialImg,
        is_published: targetPublished ? 1 : 0,
        is_breaking: formIsBreaking ? 1 : 0,
        is_featured: formIsFeatured ? 1 : 0,
      };

      const isEditing = Boolean(editingArticle);
      const savedArticle = editingArticle
        ? await adminUpdateNews(editingArticle.id, newsData)
        : await adminCreateNews(newsData);

      if (savedArticle && savedArticle.id) {
        setArticles((prev) =>
          isEditing
            ? prev.map((a) => (a.id === savedArticle.id ? savedArticle : a))
            : [savedArticle, ...prev.filter((a) => a.id !== savedArticle.id)]
        );
      }

      resetForm();
      await loadDashboardData();
      onNewsUpdated();
      setActiveTab('allNews');
      showToast(
        isEditing
          ? targetPublished
            ? 'बातमी डेटाबेसमध्ये यशस्वीरीत्या अद्यतनित होऊन लाईव्ह प्रसिद्ध झाली!'
            : 'बातमी डेटाबेसमध्ये यशस्वीरीत्या अद्यतनित झाली!'
          : targetPublished
          ? 'बातमी डेटाबेसमध्ये जतन होऊन लाईव्ह प्रसिद्ध झाली!'
          : 'बातमी ड्राफ्ट (Inactive) म्हणून डेटाबेसमध्ये जतन झाली!'
      );
    } catch (err: any) {
      const msg = err?.message || 'डेटाबेसमध्ये जतन करताना त्रुटी आली (Operation failed)';
      showFormValidationError(msg);
    } finally {
      submitLockRef.current = false;
      setFormSubmitting(false);
    }
  };

  const handleSubmitNews = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitArticle();
  };

  // Toggle Published Status
  const handleToggleStatus = async (article: NewsArticle) => {
    const newStatus = article.is_published !== 1;
    try {
      await adminToggleNewsStatus(article.id, newStatus);
      await loadDashboardData();
      onNewsUpdated();
      showToast(newStatus ? 'बातमी सक्रिय (Active) केली गेली!' : 'बातमी अक्रिय (Inactive) केली गेली.');
    } catch (err: any) {
      showToast('Status update failed: ' + err.message, 'error');
    }
  };

  // Delete Article
  const handleDeleteArticle = (id: number) => {
    setPendingConfirm({
      message: 'ही बातमी कायमस्वरूपी हटवायची आहे का? (Are you sure you want to permanently delete this news article?)',
      onConfirm: async () => {
        try {
          await adminDeleteNews(id);
          await loadDashboardData();
          onNewsUpdated();
          showToast('बातमी यशस्वीरीत्या हटवली गेली (Article deleted).');
        } catch (err: any) {
          showToast('Deletion failed: ' + err.message, 'error');
        }
      },
    });
  };

  // Save Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingSettings(true);
      const updatedSettings = {
        ...siteSettings,
        site_domain: siteDomain.trim(),
      };
      await adminSaveSettings(updatedSettings);
      setSiteSettings(updatedSettings);
      onNewsUpdated();
      showToast('Website & Domain settings saved to database successfully!');
    } catch (err: any) {
      showToast('Failed saving settings: ' + err.message, 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  // Master Toggle to Hide / Show All Ads Website-Wide
  const handleToggleGlobalAds = async () => {
    if (togglingGlobalAds) return;
    const nextEnabled = !adsEnabled;
    try {
      setTogglingGlobalAds(true);
      const updatedSettings = {
        ...siteSettings,
        ads_enabled: nextEnabled ? 'true' : 'false',
      };
      await adminSaveSettings(updatedSettings);
      setSiteSettings(updatedSettings);
      onNewsUpdated();
      showToast(
        nextEnabled
          ? 'वेबसाइटवरील सर्व जाहिराती सुरू केल्या आहेत (All website ads enabled).'
          : 'वेबसाइटवरील सर्व जाहिराती बंद करून लपवल्या आहेत (All website ads hidden).'
      );
    } catch (err: any) {
      showToast('जाहिरात नियंत्रण जतन करता आले नाही: ' + (err?.message || 'Failed'), 'error');
    } finally {
      setTogglingGlobalAds(false);
    }
  };

  // Render Login Card if not authenticated
  if (!user) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/90 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-2xl relative text-slate-900 dark:text-slate-100">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            ✕
          </button>

          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-950 text-[#0737A5] dark:text-blue-400 mx-auto flex items-center justify-center mb-3">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold">लोकशाही संपादकीय कक्ष (Admin Login)</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Authorized newsroom personnel only. Enter credentials to manage portal.
            </p>
          </div>

          {loginError && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                Username
              </label>
              <input
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                required
                placeholder="वापरकर्तानाव प्रविष्ट करा (Username)"
                autoComplete="username"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#0737A5]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                Password
              </label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
                placeholder="संकेतशब्द प्रविष्ट करा (Password)"
                autoComplete="current-password"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#0737A5]"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 rounded-lg bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-sm tracking-wide transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>Sign In to Editorial Desk</span>
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 text-center flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>सुरक्षित संपादकीय नियंत्रण कक्ष | अधिकृत वापरकर्त्यांसाठी</span>
          </div>
        </div>
      </div>
    );
  }

  // Admin Dashboard Main Window
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/90 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl text-slate-900 dark:text-slate-100 overflow-hidden">
        
        {/* Header Bar */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></span>
            <div>
              <h2 className="text-sm sm:text-base font-black tracking-wide text-[#0737A5] dark:text-blue-400">
                LOKSHAHI LIVE NEWS – EDITORIAL DESK
              </h2>
              <p className="text-[11px] text-slate-500">
                Logged in as <strong>{user.username}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-950/60 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
            <button
              onClick={onClose}
              title="Close Dashboard"
              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Forced Password Change Notice */}
        {user.requires_password_change && (
          <div className="bg-amber-500 text-black px-4 py-2 text-xs font-bold flex items-center justify-between">
            <span>SECURITY NOTICE: Please update your initial administrator password before ongoing operations.</span>
            <button
              onClick={() => setActiveTab('settings')}
              className="underline hover:text-black font-extrabold cursor-pointer"
            >
              Update Password Now
            </button>
          </div>
        )}

        {/* Inline Toast Banner */}
        {adminToast && (
          <div
            className={`px-4 py-2.5 text-xs font-bold flex items-center justify-between border-b ${
              adminToast.type === 'error'
                ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-200 border-red-200 dark:border-red-900'
                : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {adminToast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{adminToast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setAdminToast(null)}
              className="text-xs font-bold opacity-70 hover:opacity-100 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* In-UI Confirmation Modal */}
        {pendingConfirm && (
          <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {pendingConfirm.message}
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={() => setPendingConfirm(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  रद्द करा (Cancel)
                </button>
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={async () => {
                    try {
                      setConfirmBusy(true);
                      await pendingConfirm.onConfirm();
                    } finally {
                      setConfirmBusy(false);
                      setPendingConfirm(null);
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-[#ED1018] hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {confirmBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>हटवा (Delete)</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Body: Sidebar Tabs + Content Area */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          
          {/* Navigation Sidebar */}
          <div className="w-full md:w-56 bg-slate-50 dark:bg-slate-900/80 border-r border-slate-200 dark:border-slate-800 p-3 flex md:flex-col gap-1 overflow-x-auto shrink-0">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-[#0737A5] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Dashboard Overview</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('allNews');
                loadDashboardData();
              }}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === 'allNews'
                  ? 'bg-[#0737A5] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>All News ({articles.length})</span>
            </button>

            <button
              onClick={() => {
                resetForm();
                setActiveTab('addNews');
              }}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === 'addNews' && !editingArticle
                  ? 'bg-[#ED1018] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add New Article</span>
            </button>

            {/* Category Management Tab */}
            <button
              onClick={() => {
                setActiveTab('categories');
                loadDashboardData();
              }}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === 'categories'
                  ? 'bg-[#0737A5] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <FolderPlus className="w-4 h-4" />
              <span>Categories ({adminCategories.length})</span>
            </button>

            {/* Paid Local Advertisements Tab */}
            <button
              onClick={() => {
                setActiveTab('ads');
                loadAds();
              }}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === 'ads'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Megaphone className="w-4 h-4 text-amber-500 dark:text-amber-400" />
              <span>स्थानिक जाहिराती ({adsList.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('diagnostics')}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === 'diagnostics'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Activity className="w-4 h-4 text-purple-400" />
              <span>System Diagnostics</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#0737A5] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Settings & Security</span>
            </button>
          </div>

          {/* Tab Content Panel */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-white dark:bg-slate-900">
            
            {/* TAB 1: OVERVIEW & STATS */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold">Portal Analytics & Summary</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Live operational metrics from Cloud SQL PostgreSQL database & editorial system
                  </p>
                </div>

                {dashboardError && (
                  <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-200 text-xs flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{dashboardError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={loadDashboardData}
                      className="px-3 py-1 rounded bg-red-600 text-white font-bold hover:bg-red-700 cursor-pointer shrink-0"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {stats && (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
                      <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">Published News</p>
                      <p className="text-2xl font-black text-blue-950 dark:text-blue-100 mt-1">{stats.publishedArticles}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900">
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">Draft Articles</p>
                      <p className="text-2xl font-black text-amber-950 dark:text-amber-100 mt-1">{stats.draftArticles}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Total News Views</p>
                      <p className="text-2xl font-black text-emerald-950 dark:text-emerald-100 mt-1">{(stats.totalViews || 0).toLocaleString()}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900">
                      <p className="text-xs font-semibold text-purple-700 dark:text-purple-300">Subscribers</p>
                      <p className="text-2xl font-black text-purple-950 dark:text-purple-100 mt-1">{stats.totalSubscribers}</p>
                    </div>
                  </div>
                )}

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold">Need to publish breaking news immediately?</h4>
                    <p className="text-xs text-slate-500">New articles go live instantly on the homepage, district feeds, and WhatsApp previews.</p>
                  </div>
                  <button
                    onClick={() => {
                      resetForm();
                      setActiveTab('addNews');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#ED1018] text-white font-bold text-xs hover:bg-red-700 transition cursor-pointer"
                  >
                    + Publish Article
                  </button>
                </div>

                {/* Categories Breakdown */}
                {stats?.categoryStats && (
                  <div>
                    <h4 className="text-sm font-bold mb-3">Articles by Category</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      {stats.categoryStats.map((cat, i) => (
                        <div key={i} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60">
                          <p className="text-xs text-slate-500">{cat.name_mr}</p>
                          <p className="text-lg font-black mt-1 text-[#0737A5] dark:text-blue-400">{cat.count}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ALL ARTICLES LIST */}
            {activeTab === 'allNews' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 gap-2">
                  <div>
                    <h3 className="text-base font-bold">News Articles ({articles.length})</h3>
                    <p className="text-xs text-slate-500">Manage all articles, toggle published status, or edit details.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={loadDashboardData}
                      disabled={loadingArticles}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingArticles ? 'animate-spin' : ''}`} />
                      <span className="hidden sm:inline">Refresh</span>
                    </button>
                    <button
                      onClick={() => {
                        resetForm();
                        setActiveTab('addNews');
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0737A5] text-white font-bold text-xs flex items-center gap-1.5 hover:bg-blue-800 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Add News</span>
                    </button>
                  </div>
                </div>

                {dashboardError && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 text-red-700 dark:text-red-200 text-xs flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      {dashboardError}
                    </span>
                    <button
                      type="button"
                      onClick={loadDashboardData}
                      className="px-2.5 py-1 rounded bg-red-600 text-white font-bold cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {loadingArticles && articles.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 text-xs flex flex-col items-center gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-[#0737A5]" />
                    <span>Loading articles from database...</span>
                  </div>
                ) : articles.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 text-xs">
                    No articles found in database yet.
                  </div>
                ) : null}

                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {articles.map((art) => (
                    <div key={art.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <img
                          src={art.featured_image || '/logo.png'}
                          alt=""
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (img.dataset.fallbackApplied) return;
                            img.dataset.fallbackApplied = '1';
                            img.src = '/logo.png';
                          }}
                          className="w-16 h-12 rounded object-cover shrink-0 bg-slate-200"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-[#0737A5] dark:bg-blue-950 dark:text-blue-300">
                              {art.category_slug}
                            </span>
                            {art.is_breaking === 1 && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-[#ED1018]">
                                ब्रेकिंग
                              </span>
                            )}
                            <span className="text-[10px] text-slate-400">
                              {art.district} • {(art.views_count || 0).toLocaleString()} views
                            </span>
                          </div>
                          <h4 className="text-sm font-bold line-clamp-1">{art.title_mr}</h4>
                          <p className="text-xs text-slate-500 line-clamp-1">{art.title_en}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          onClick={() => handleToggleStatus(art)}
                          title={art.is_published === 1 ? 'Click to set Inactive (लपवा)' : 'Click to set Active (प्रसिद्ध करा)'}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                            art.is_published === 1
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 hover:bg-emerald-200'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 hover:bg-amber-200'
                          }`}
                        >
                          {art.is_published === 1 ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Active</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                              <span>Inactive</span>
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => startEdit(art)}
                          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          title="Edit Article"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteArticle(art.id)}
                          className="p-1.5 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                          title="Delete Article"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: ADD / EDIT ARTICLE FORM */}
            {activeTab === 'addNews' && (
              <div className="space-y-6 max-w-3xl">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setActiveTab('allNews')}
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <h3 className="text-base font-bold">
                      {editingArticle ? 'Edit Article (बातमी संपादित करा)' : 'Add New Article (नवीन बातमी जोडा)'}
                    </h3>
                  </div>
                </div>

                {formError && (
                  <div
                    ref={formErrorRef}
                    className="p-3 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 text-red-600 dark:text-red-300 text-xs flex items-center gap-2 font-semibold"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitNews} noValidate className="space-y-4">
                  {/* Row: Marathi Headline */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Marathi Headline (मराठी मुख्य शीर्षक) *
                    </label>
                    <input
                      type="text"
                      value={formTitleMr}
                      onChange={(e) => setFormTitleMr(e.target.value)}
                      placeholder="उदा. महाराष्ट्र मंत्रिमंडळाचे मोठे निर्णय..."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm focus:ring-2 focus:ring-[#0737A5]"
                    />
                  </div>

                  {/* Row: English Headline */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      English Headline <span className="font-normal text-slate-400">(वैकल्पिक - रिक्त ठेवल्यास मराठी शीर्षक आपोआप वापरले जाईल)</span>
                    </label>
                    <input
                      type="text"
                      value={formTitleEn}
                      onChange={(e) => setFormTitleEn(e.target.value)}
                      placeholder="e.g. Maharashtra Cabinet Announces Major Infrastructure Initiatives..."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm focus:ring-2 focus:ring-[#0737A5]"
                    />
                  </div>

                  {/* Category & District with Quick Add Category */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          Category (बातमी विभाग) *
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowQuickAddCat(!showQuickAddCat)}
                          className="text-[11px] font-bold text-[#0737A5] dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <PlusCircle className="w-3 h-3" />
                          <span>+ नवीन विभाग (Add Category)</span>
                        </button>
                      </div>

                      {/* Quick Add Inline Category Box */}
                      {showQuickAddCat && (
                        <div className="mb-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 space-y-2">
                          <p className="text-xs font-bold text-blue-900 dark:text-blue-200">
                            नवीन विभाग जोडा (Quick Add Category)
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={newCatNameMr}
                              onChange={(e) => setNewCatNameMr(e.target.value)}
                              placeholder="मराठी नाव (उदा. गुन्हेगारी)"
                              className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                            />
                            <input
                              type="text"
                              value={newCatNameEn}
                              onChange={(e) => setNewCatNameEn(e.target.value)}
                              placeholder="English (e.g. Crime)"
                              className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowQuickAddCat(false)}
                              className="px-2.5 py-1 rounded text-xs bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={addingCategory}
                              onClick={() => handleCreateCategory()}
                              className="px-3 py-1 rounded text-xs bg-[#0737A5] hover:bg-blue-800 text-white font-bold cursor-pointer flex items-center gap-1"
                            >
                              {addingCategory ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                              <span>जोडा व निवडा (Save)</span>
                            </button>
                          </div>
                        </div>
                      )}

                      <select
                        value={formCategory}
                        onChange={(e) => setFormCategory(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm focus:ring-2 focus:ring-[#0737A5]"
                      >
                        {adminCategories.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name_mr} ({c.name_en})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        District / Location (जिल्हा / ठिकाण)
                      </label>
                      <select
                        value={formDistrict}
                        onChange={(e) => setFormDistrict(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm focus:ring-2 focus:ring-[#0737A5]"
                      >
                        <option value="महाराष्ट्र">महाराष्ट्र (सर्वसाधारण)</option>
                        {MAHARASHTRA_DISTRICTS.filter((d) => d.id !== 'all').map((d) => (
                          <option key={d.id} value={d.name_mr}>
                            {d.name_mr} ({d.name_en})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Descriptions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Marathi Short Description (थोडक्यात माहिती)
                      </label>
                      <textarea
                        rows={3}
                        value={formDescMr}
                        onChange={(e) => setFormDescMr(e.target.value)}
                        placeholder="बातमीचा संक्षिप्त सारांश..."
                        className="w-full px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs focus:ring-2 focus:ring-[#0737A5]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        English Short Description
                      </label>
                      <textarea
                        rows={3}
                        value={formDescEn}
                        onChange={(e) => setFormDescEn(e.target.value)}
                        placeholder="Brief summary of article..."
                        className="w-full px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs focus:ring-2 focus:ring-[#0737A5]"
                      />
                    </div>
                  </div>

                  {/* Full Content Articles with Rich Text Editor (Bold, Highlight, Red Text, Font Size, Headings, Lists) */}
                  <RichTextEditor
                    label="Marathi Full Content (सविस्तर बातमी मजकूर - Rich Text Format)"
                    value={formContentMr}
                    onChange={(val) => setFormContentMr(val)}
                    placeholder="बातमीचा संपूर्ण तपशील, परिच्छेद येथे लिहा... (उदा. ठळक, लाल रंग, पिवळा हायलाइट, फॉन्ट आकार, यादी या पर्यायांसह)"
                    minHeight="260px"
                    helperText="टीप: मजकूर सिलेक्ट करून 'Red Text' ने लाल रंग, 'Highlight' ने पिवळा हायलाइट, 'Bold' ने ठळक आणि 'Style / Size' ने फॉन्ट आकार बदलू शकता."
                  />

                  <RichTextEditor
                    label="English Full Content (Rich Text Format)"
                    value={formContentEn}
                    onChange={(val) => setFormContentEn(val)}
                    placeholder="Complete English news text with rich formatting..."
                    minHeight="180px"
                    helperText="Tip: Highlight text to apply Bold, Red Color, Marker Highlight, Headings, or custom Font Sizes."
                  />

                  {/* Featured Image & Banner Upload */}
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Featured Banner & WhatsApp Preview Photo (बातमीचे छायाचित्र / बॅनर)
                    </label>

                    <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                      {formImage ? (
                        <div className="relative group">
                          <img
                            src={formImage}
                            alt=""
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.dataset.fallbackApplied) return;
                              img.dataset.fallbackApplied = '1';
                              img.src = '/logo.png';
                            }}
                            className="w-36 h-24 object-cover rounded-lg border border-slate-300 dark:border-slate-700"
                          />
                          <span className="absolute bottom-1 right-1 bg-black/70 text-[9px] text-white px-1 rounded">
                            Preview
                          </span>
                        </div>
                      ) : (
                        <div className="w-36 h-24 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400 text-xs">
                          No Image
                        </div>
                      )}

                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <label className="px-3.5 py-2 rounded-lg bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploadingImage ? 'Uploading...' : 'Upload Image File'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleImageFileChange}
                              className="hidden"
                            />
                          </label>
                          <span className="text-xs text-slate-400">or paste direct image URL below</span>
                        </div>

                        <input
                          type="text"
                          value={formImage}
                          onChange={(e) => setFormImage(e.target.value)}
                          placeholder="https://images.unsplash.com/... or /api/images/..."
                          className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* SOCIAL MEDIA PREVIEW SETTINGS (WhatsApp & Facebook Social Share Card) */}
                  <div className="p-4 sm:p-5 rounded-xl border border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-emerald-200 dark:border-emerald-900/60">
                      <div className="flex items-center gap-2">
                        <Share2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                        <div>
                          <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                            <span>SOCIAL MEDIA PREVIEW SETTINGS</span>
                            <span className="text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                              WhatsApp & Facebook
                            </span>
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            व्हॉट्सॲप, फेसबुक किंवा सोशल मीडियावर लिंक शेअर करताना दिसणारे थंबनेल, शीर्षक आणि वर्णन.
                          </p>
                        </div>
                      </div>
                      
                      <label className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-300 cursor-pointer bg-white dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 shadow-xs">
                        <input
                          type="checkbox"
                          checked={formUseFeaturedForSocial}
                          onChange={(e) => {
                            setFormUseFeaturedForSocial(e.target.checked);
                            if (e.target.checked) {
                              setFormSocialImage('');
                            }
                          }}
                          className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>Use featured image as default option (मुख्य फोटो वापरा)</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-3">
                        {/* Social Title */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                              Social sharing title (सोशल मीडिया शीर्षक)
                            </label>
                            <span className="text-[10px] text-slate-400">वैकल्पिक (Optional)</span>
                          </div>
                          <input
                            type="text"
                            value={formSocialTitle}
                            onChange={(e) => setFormSocialTitle(e.target.value)}
                            placeholder={formTitleMr || "Headline to display on WhatsApp..."}
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs focus:ring-2 focus:ring-emerald-500"
                          />
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            रिक्त ठेवल्यास आपोआप मुख्य बातमीचे शीर्षक वापरले जाईल.
                          </p>
                        </div>

                        {/* Social Description */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                              Social sharing description (सोशल मीडिया सारांश)
                            </label>
                            <span className="text-[10px] text-slate-400">वैकल्पिक (Optional)</span>
                          </div>
                          <textarea
                            rows={2}
                            value={formSocialDesc}
                            onChange={(e) => setFormSocialDesc(e.target.value)}
                            placeholder={formDescMr || "Brief snippet under WhatsApp link preview..."}
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>

                        {/* Custom Social Image (if unchecked) */}
                        {!formUseFeaturedForSocial && (
                          <div className="space-y-2 p-3 rounded-lg bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                              Social sharing image (वेगळे सोशल थंबनेल / 1200×630)
                            </label>
                            <div className="flex items-center gap-2">
                              <label className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition">
                                <Upload className="w-3.5 h-3.5" />
                                <span>{uploadingSocialImage ? 'Uploading...' : 'Preview image upload'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handleSocialImageFileChange}
                                  className="hidden"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => setFormSocialImage(formImage)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                मुख्य फोटो कॉपी करा
                              </button>
                            </div>
                            <input
                              type="text"
                              value={formSocialImage}
                              onChange={(e) => setFormSocialImage(e.target.value)}
                              placeholder="https://... or /api/images/..."
                              className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
                            />
                          </div>
                        )}
                      </div>

                      {/* Live WhatsApp / Social Card Preview */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Preview image preview (व्हॉट्सॲप लिंक प्रिव्ह्यू)
                        </label>
                        <div className="p-3 rounded-xl bg-[#EFEAE2] dark:bg-[#0c1317] border border-slate-300 dark:border-slate-800 shadow-inner">
                          {/* Chat message bubble */}
                          <div className="max-w-[340px] bg-white dark:bg-[#1f2c34] rounded-lg shadow-sm overflow-hidden border border-slate-200 dark:border-slate-700/60 text-left">
                            {/* Preview Image */}
                            <div className="relative aspect-[1200/630] w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              {(!formUseFeaturedForSocial && formSocialImage) || formImage ? (
                                <img
                                  src={(!formUseFeaturedForSocial && formSocialImage) ? formSocialImage : formImage}
                                  alt="Social Preview"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                                  Featured / Social Image (1200×630)
                                </div>
                              )}
                              <div className="absolute bottom-1 right-1 bg-black/75 text-[9px] text-white px-1.5 py-0.5 rounded font-mono">
                                og:image (1200×630)
                              </div>
                            </div>

                            {/* Card Text Content */}
                            <div className="p-2.5 space-y-1">
                              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                www.lokshahilivenews.com
                              </p>
                              <h5 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-tight">
                                {formSocialTitle || formTitleMr || formTitleEn || 'बातमीचे ठळक शीर्षक व्हॉट्सॲपवर दिसेल...'}
                              </h5>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                                {formSocialDesc || formDescMr || formDescEn || 'बातमीचा संक्षिप्त सारांश आणि महत्त्वाचे मुद्दे येथे दिसतील...'}
                              </p>
                            </div>
                          </div>
                          <p className="text-[10px] text-emerald-800 dark:text-emerald-400 mt-2 flex items-center gap-1 font-medium">
                            <Check className="w-3 h-3" />
                            <span>स्वयंचलित OpenGraph आणि Twitter Summary Large Image सक्रिय</span>
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Meta Details: Author, Tags */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Author Name (बातमीदार नाव)
                      </label>
                      <input
                        type="text"
                        value={formAuthor}
                        onChange={(e) => setFormAuthor(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Tags / Keywords (कॉमा देऊन वेगळे करा)
                      </label>
                      <input
                        type="text"
                        value={formTags}
                        onChange={(e) => setFormTags(e.target.value)}
                        placeholder="महाराष्ट्र, विकास, बातमी, पुणे"
                        className="w-full px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                      />
                    </div>
                  </div>

                  {/* Article Status: Active / Inactive Toggle */}
                  <div className={`p-4 rounded-xl border transition-all ${
                    formIsPublished 
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800' 
                      : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
                  }`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                            Article Status (बातमी स्थिती):
                          </span>
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black ${
                            formIsPublished 
                              ? 'bg-emerald-600 text-white' 
                              : 'bg-amber-600 text-white'
                          }`}>
                            {formIsPublished ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Active (सक्रिय - Live)</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Inactive (अक्रिय - Hidden)</span>
                              </>
                            )}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                          {formIsPublished 
                            ? '✅ Active: बातमी मुख्य पान, वर्गवारी, ताज्या बातम्या व शोधामध्ये सर्वांना दिसेल आणि शेअर करता येईल.' 
                            : '🔒 Inactive: बातमी सार्वजनिक वेबसाईटवर लपवली जाईल, फक्त ऍडमिन डॅशबोर्डमध्ये दिसेल.'}
                        </p>
                      </div>

                      {/* Explicit Toggle Switch */}
                      <div className="flex items-center gap-2 self-start sm:self-center">
                        <button
                          type="button"
                          onClick={() => setFormIsPublished(!formIsPublished)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                            formIsPublished ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                          role="switch"
                          aria-checked={formIsPublished}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                              formIsPublished ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                        <span className="text-xs font-bold">
                          {formIsPublished ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Secondary Highlighting Flags */}
                  <div className="flex flex-wrap items-center gap-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={formIsBreaking}
                        onChange={(e) => setFormIsBreaking(e.target.checked)}
                        className="w-4 h-4 rounded text-[#ED1018]"
                      />
                      <span className="text-[#ED1018]">Display in Breaking News Ticker</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={formIsFeatured}
                        onChange={(e) => setFormIsFeatured(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600"
                      />
                      <span>Feature in Top Highlights</span>
                    </label>
                  </div>

                  {formError && (
                    <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 text-red-600 dark:text-red-300 text-xs flex items-center gap-2 font-semibold">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* Submit Actions */}
                  <div className="pt-2 flex flex-wrap justify-end gap-3">
                    <button
                      type="button"
                      disabled={formSubmitting}
                      onClick={() => {
                        resetForm();
                        setActiveTab('allNews');
                      }}
                      className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>

                    {editingArticle ? (
                      <>
                        <button
                          type="submit"
                          disabled={formSubmitting || uploadingImage || uploadingSocialImage}
                          className="px-6 py-2 rounded-lg bg-[#0737A5] hover:bg-blue-800 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer"
                        >
                          {formSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>Save Changes (बदल जतन करा)</span>
                        </button>
                        {editingArticle.is_published !== 1 && (
                          <button
                            type="button"
                            disabled={formSubmitting || uploadingImage || uploadingSocialImage}
                            onClick={() => submitArticle(true)}
                            className="px-6 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer shadow-sm"
                          >
                            {formSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span>Publish Live Now (थेट प्रसिद्ध करा)</span>
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={formSubmitting || uploadingImage || uploadingSocialImage}
                          onClick={() => submitArticle(false)}
                          className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-slate-950 font-bold text-xs flex items-center gap-2 transition cursor-pointer"
                        >
                          {formSubmitting && !formIsPublished && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>Save as Draft (ड्राफ्ट जतन करा)</span>
                        </button>
                        <button
                          type="button"
                          disabled={formSubmitting || uploadingImage || uploadingSocialImage}
                          onClick={() => submitArticle(true)}
                          className="px-6 py-2 rounded-lg bg-[#0737A5] hover:bg-blue-800 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer shadow-sm"
                        >
                          {formSubmitting && formIsPublished && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>Publish Live Now (थेट प्रसिद्ध करा)</span>
                        </button>
                      </>
                    )}
                  </div>
                </form>
              </div>
            )}

            {/* TAB 4: CATEGORY MANAGEMENT */}
            {activeTab === 'categories' && (
              <div className="space-y-6 max-w-4xl">
                <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold flex items-center gap-2">
                      <FolderPlus className="w-5 h-5 text-[#0737A5]" />
                      <span>बातमी विभाग व्यवस्थापन (Categories Management)</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      नवीन विभाग जोडा, व्यवस्थापित करा आणि पोर्टलवरील नेव्हिगेशन बार नियंत्रित करा.
                    </p>
                  </div>
                </div>

                {catSuccessMsg && (
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                    <span>{catSuccessMsg}</span>
                  </div>
                )}

                {catErrorMsg && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 text-red-600 dark:text-red-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{catErrorMsg}</span>
                  </div>
                )}

                {/* Add Category Form */}
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-4">
                  <h4 className="text-sm font-bold text-[#0737A5] dark:text-blue-400 flex items-center gap-1.5">
                    <PlusCircle className="w-4 h-4" />
                    <span>नवीन बातमी विभाग जोडा (Add New Category)</span>
                  </h4>

                  <form onSubmit={handleCreateCategory} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                          विभाग नाव (मराठी) *
                        </label>
                        <input
                          type="text"
                          value={newCatNameMr}
                          onChange={(e) => setNewCatNameMr(e.target.value)}
                          placeholder="उदा. गुन्हेगारी, हवामान..."
                          required
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                          Category Name (English) *
                        </label>
                        <input
                          type="text"
                          value={newCatNameEn}
                          onChange={(e) => setNewCatNameEn(e.target.value)}
                          placeholder="e.g. Crime, Weather..."
                          required
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                          URL Slug (ऐच्छिक / Optional)
                        </label>
                        <input
                          type="text"
                          value={newCatSlug}
                          onChange={(e) => setNewCatSlug(e.target.value)}
                          placeholder="e.g. crime"
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={addingCategory}
                        className="px-5 py-2 rounded-lg bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm transition"
                      >
                        {addingCategory ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PlusCircle className="w-3.5 h-3.5" />}
                        <span>विभाग जतन करा (Save Category)</span>
                      </button>
                    </div>
                  </form>
                </div>

                {/* Categories Table */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 font-bold text-xs flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
                    <span>उपलब्ध बातमी विभाग (All Active Categories)</span>
                    <span className="text-slate-400 font-normal">{adminCategories.length} एकूण विभाग</span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {adminCategories.map((c, i) => {
                      const count = articles.filter(a => a.category_slug === c.slug).length;
                      return (
                        <div key={c.slug || i} className="p-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950 text-[#0737A5] dark:text-blue-400 font-black text-xs flex items-center justify-center">
                              {i + 1}
                            </span>
                            <div>
                              <p className="font-bold text-sm text-slate-900 dark:text-slate-100">
                                {c.name_mr} <span className="text-xs font-normal text-slate-500">({c.name_en})</span>
                              </p>
                              <p className="text-[11px] font-mono text-slate-400">
                                slug: /{c.slug}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                              {count} बातम्या
                            </span>
                            {/* Allow deleting categories (except core categories with id < 10) */}
                            {c.id > 10 && (
                              <button
                                onClick={() => handleDeleteCategory(c.id, c.slug)}
                                className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                                title="Delete Category"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: PAID LOCAL ADVERTISEMENTS MANAGEMENT */}
            {activeTab === 'ads' && (
              <div className="space-y-6 max-w-5xl">
                {/* Header */}
                <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
                      <Megaphone className="w-5 h-5 text-amber-500" />
                      <span>स्थानिक सशुल्क जाहिराती (Paid Local Ads)</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      बातमीच्या मध्यभागी (Article Middle), शीर्ष बॅनर किंवा साइडबारमध्ये स्थानिक व्यवसाय जाहिराती प्रकाशित करा आणि ट्रॅक करा.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={loadAds}
                      disabled={loadingAds}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                      title="रिफ्रेश करा"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingAds ? 'animate-spin' : ''}`} />
                      <span>रिफ्रेश</span>
                    </button>

                    <button
                      onClick={() => {
                        if (showAdForm) {
                          resetAdForm();
                        } else {
                          resetAdForm();
                          setShowAdForm(true);
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>{showAdForm ? 'फॉर्म बंद करा' : '+ नवीन जाहिरात जोडा'}</span>
                    </button>
                  </div>
                </div>

                {/* Success / Error Banners */}
                {adMessage && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-semibold">{adMessage}</span>
                    </div>
                    <button onClick={() => setAdMessage(null)} className="text-xs font-bold text-slate-400 hover:text-slate-600">✕</button>
                  </div>
                )}

                {adError && (
                  <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-xs flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      <span className="font-semibold">{adError}</span>
                    </div>
                    <button onClick={() => setAdError(null)} className="text-xs font-bold text-slate-400 hover:text-slate-600">✕</button>
                  </div>
                )}

                {/* GLOBAL MASTER ADS VISIBILITY TOGGLE */}
                <div className={`p-4 sm:p-5 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                  adsEnabled
                    ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800/70'
                    : 'bg-red-50/70 dark:bg-red-950/25 border-red-300 dark:border-red-800/70'
                }`}>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-black text-slate-900 dark:text-white">
                        सर्व जाहिराती नियंत्रण (Global Website Ads Toggle)
                      </h4>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        adsEnabled
                          ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200'
                          : 'bg-red-100 dark:bg-red-900/60 text-red-800 dark:text-red-200'
                      }`}>
                        {adsEnabled ? '● सुरू (All Ads Visible)' : '○ बंद (All Ads Hidden)'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {adsEnabled
                        ? 'हे बटण बंद केल्यास मुख्यपृष्ठ, साइडबार आणि प्रत्येक बातमीच्या आतील व शेवटच्या सर्व जाहिराती एका क्लिकवर संपूर्ण वेबसाइटवरून लपवल्या जातील.'
                        : 'सध्या संपूर्ण वेबसाइटवरून सर्व जाहिराती (बॅनर, साइडबार, मध्य-बातमी आणि ३-जाहिरात दालन) पूर्णपणे लपवलेल्या आहेत.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={adsEnabled}
                    onClick={handleToggleGlobalAds}
                    disabled={togglingGlobalAds}
                    className="flex items-center gap-3 self-start sm:self-center shrink-0 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xs hover:shadow-sm transition cursor-pointer disabled:opacity-60"
                  >
                    <span className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      adsEnabled ? 'bg-emerald-600' : 'bg-slate-400 dark:bg-slate-600'
                    }`}>
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        adsEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`} />
                    </span>
                    <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 min-w-[76px] text-left">
                      {togglingGlobalAds
                        ? 'जतन करत आहे...'
                        : adsEnabled
                          ? 'Ads ON'
                          : 'Ads OFF'}
                    </span>
                  </button>
                </div>

                {/* PUBLISH / EDIT ADVERTISEMENT FORM */}
                {showAdForm && (
                  <div className="p-5 sm:p-6 rounded-2xl bg-amber-50/40 dark:bg-[#161a22] border-2 border-amber-400/80 dark:border-amber-500/50 shadow-lg space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-amber-200 dark:border-amber-800/60">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-amber-500" />
                        <h4 className="font-black text-sm text-slate-900 dark:text-slate-100">
                          {editingAd ? 'स्थानिक जाहिरात संपादन करा (Edit Ad)' : 'नवीन स्थानिक सशुल्क जाहिरात प्रकाशित करा (Publish Paid Ad)'}
                        </h4>
                      </div>
                      <button
                        onClick={resetAdForm}
                        className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-bold"
                      >
                        ✕ Cancel
                      </button>
                    </div>

                    <form onSubmit={handleSaveAd} className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Title */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            जाहिरात शीर्षक / मोहीम नाव (Ad Title) *
                          </label>
                          <input
                            type="text"
                            value={adTitle}
                            onChange={(e) => setAdTitle(e.target.value)}
                            placeholder="उदा. पुणे गोल्ड & सिल्व्हर ज्वेलर्स - खास फेस्टिव ऑफर"
                            required
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-amber-500"
                          />
                        </div>

                        {/* Sponsor / Business Name */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            प्रायोजक / व्यवसायाचे नाव (Business / Sponsor Name)
                          </label>
                          <input
                            type="text"
                            value={adSponsor}
                            onChange={(e) => setAdSponsor(e.target.value)}
                            placeholder="उदा. पुणे गोल्ड & सिल्व्हर ज्वेलर्स, सह्याद्री हॉस्पिटल"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {/* Placement Selector */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            जाहिरातीची जागा (Ad Placement) *
                          </label>
                          <select
                            value={adPlacement}
                            onChange={(e) => setAdPlacement(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-amber-500"
                          >
                            <option value="article_middle">⭐ बातमीच्या मधोमध (Article Middle - Paid Local Ad)</option>
                            <option value="article_gallery">🖼️ बातमीच्या शेवटी ३-जाहिरात दालन (Article End 3-Ad Gallery)</option>
                            <option value="top_banner">शीर्ष बॅनर (Top Banner)</option>
                            <option value="sidebar">साइडबार (Sidebar Ad)</option>
                            <option value="footer">तळटीप (Footer)</option>
                          </select>
                          <p className="text-[10px] text-slate-500 mt-1">प्रत्येक बातमीच्या मधोमध आणि शेवटी ३-जाहिरात दालनात उच्च दृश्यमानता मिळते.</p>
                        </div>

                        {/* Contact Phone Number */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            थेट कॉलसाठी फोन नंबर (Phone CTA)
                          </label>
                          <input
                            type="text"
                            value={adPhone}
                            onChange={(e) => setAdPhone(e.target.value)}
                            placeholder="+91 98220 12345"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-amber-500"
                          />
                        </div>

                        {/* WhatsApp Number */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            WhatsApp चौकशी नंबर (WhatsApp CTA)
                          </label>
                          <input
                            type="text"
                            value={adWhatsapp}
                            onChange={(e) => setAdWhatsapp(e.target.value)}
                            placeholder="919822012345 (कंट्री कोडसह)"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Target Website Link */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            वेबसाइट / माहिती लिंक (Website Link)
                          </label>
                          <input
                            type="url"
                            value={adTargetUrl}
                            onChange={(e) => setAdTargetUrl(e.target.value)}
                            placeholder="https://example.com"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-amber-500"
                          />
                        </div>

                        {/* Button CTA Label */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            बटणावरील मजकूर (CTA Button Text)
                          </label>
                          <input
                            type="text"
                            value={adCta}
                            onChange={(e) => setAdCta(e.target.value)}
                            placeholder="उदा. अधिक माहितीसाठी संपर्क करा / आता कॉल करा"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                      </div>

                      {/* Image Upload & Preview Section */}
                      <div className="p-4 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
                        <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                          जाहिरात छायाचित्र / बॅनर (Ad Banner Image) *
                        </label>
                        <p className="text-[11px] text-slate-500">
                          मध्य-बातमी जाहिरातीसाठी 1200×630 किंवा 800×400 आकाराचे छायाचित्र सर्वोत्तम दिसते.
                        </p>

                        <div className="flex flex-col sm:flex-row items-center gap-3">
                          <label className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-2 border border-slate-300 dark:border-slate-600 cursor-pointer shadow-xs">
                            <Upload className="w-4 h-4 text-[#0737A5] dark:text-blue-400" />
                            <span>{adUploadingImage ? 'अपलोड होत आहे...' : 'फाइल निवडून अपलोड करा'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleAdImageFileChange}
                              disabled={adUploadingImage}
                              className="hidden"
                            />
                          </label>

                          <span className="text-xs text-slate-400 font-bold">किंवा</span>

                          <input
                            type="text"
                            value={adImageUrl}
                            onChange={(e) => setAdImageUrl(e.target.value)}
                            placeholder="इमेज URL पेस्ट करा (https://... किंवा /api/images/...)"
                            className="flex-1 w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-medium"
                          />
                        </div>

                        {/* Image Live Preview */}
                        {adImageUrl && (
                          <div className="pt-2">
                            <p className="text-[11px] font-bold text-slate-500 mb-1">लाईव्ह प्रिव्ह्यू:</p>
                            <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 max-h-56 max-w-md">
                              <img
                                src={adImageUrl}
                                alt="Ad preview"
                                className="w-full h-auto object-cover max-h-56"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=800&q=80';
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Active Status Checkbox */}
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="checkbox"
                          id="adActiveCheck"
                          checked={adIsActive}
                          onChange={(e) => setAdIsActive(e.target.checked)}
                          className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400 cursor-pointer"
                        />
                        <label htmlFor="adActiveCheck" className="text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                          जाहिरात तात्काळ सक्रिय (Active) ठेवा
                        </label>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={resetAdForm}
                          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          रद्द करा (Cancel)
                        </button>

                        <button
                          type="submit"
                          disabled={adSubmitting}
                          className="px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-2 shadow-md transition cursor-pointer"
                        >
                          {adSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                          <span>{editingAd ? 'जाहिरात अपडेट करा (Save Changes)' : 'सशुल्क जाहिरात प्रकाशित करा (Publish Ad)'}</span>
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* ADVERTISEMENTS LIST */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs bg-white dark:bg-slate-900">
                  <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/80 font-bold text-xs flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
                    <span className="text-slate-800 dark:text-slate-200">एकूण स्थानिक व पोर्टल जाहिराती ({adsList.length})</span>
                    <span className="text-slate-500 text-[11px] font-normal">
                      सक्रिय जाहिराती प्रत्येक बातमीच्या मधोमध दिसतात
                    </span>
                  </div>

                  {adsList.length === 0 ? (
                    <div className="text-center py-12 px-4">
                      <Megaphone className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-bold text-slate-600 dark:text-slate-400">कोणतीही जाहिरात जोडलेली नाही</p>
                      <button
                        onClick={() => setShowAdForm(true)}
                        className="mt-3 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        + पहिली जाहिरात प्रकाशित करा
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {adsList.map((ad) => {
                        const isMid = ad.placement === 'article_middle' || ad.placement === 'in_article';
                        return (
                          <div key={ad.id} className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition">
                            <div className="flex items-start gap-4">
                              <img
                                src={ad.image_url}
                                alt={ad.title}
                                className="w-20 h-14 rounded-lg object-cover shadow-xs border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=400&q=80';
                                }}
                              />
                              <div>
                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-sm ${
                                    isMid 
                                      ? 'bg-amber-400 text-slate-950 shadow-xs' 
                                      : 'bg-blue-100 dark:bg-blue-950 text-[#0737A5] dark:text-blue-300'
                                  }`}>
                                    {isMid ? '⭐ मध्य-बातमी (Article Middle)' : ad.placement}
                                  </span>
                                  {ad.sponsor_name && (
                                    <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                                      <Building2 className="w-3 h-3 text-slate-400" />
                                      {ad.sponsor_name}
                                    </span>
                                  )}
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    ad.is_active === 1 
                                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' 
                                      : 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-300'
                                  }`}>
                                    {ad.is_active === 1 ? '● सक्रिय (Active)' : '○ बंद (Paused)'}
                                  </span>
                                </div>
                                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                  {ad.title}
                                </h4>
                                <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-slate-500">
                                  {ad.phone && (
                                    <span className="flex items-center gap-1">
                                      <PhoneCall className="w-3 h-3 text-blue-500" />
                                      {ad.phone}
                                    </span>
                                  )}
                                  {ad.whatsapp && (
                                    <span className="flex items-center gap-1">
                                      <MessageCircle className="w-3 h-3 text-emerald-500" />
                                      WhatsApp: {ad.whatsapp}
                                    </span>
                                  )}
                                  <span className="flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                                    <Eye className="w-3 h-3 text-amber-500" />
                                    {ad.clicks_count || 0} Clicks
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                              <button
                                onClick={() => handleToggleAdStatus(ad.id, ad.is_active)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                  ad.is_active === 1
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-300 hover:bg-slate-200'
                                }`}
                                title={ad.is_active === 1 ? 'जाहिरात बंद करा' : 'जाहिरात सुरू करा'}
                              >
                                {ad.is_active === 1 ? 'सक्रिय' : 'बंद'}
                              </button>

                              <button
                                onClick={() => handleEditAd(ad)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 cursor-pointer"
                                title="Edit Ad"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => handleDeleteAd(ad.id)}
                                className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50 text-red-600 cursor-pointer"
                                title="Delete Ad"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>

                              {ad.target_url && ad.target_url !== '#' && (
                                <a
                                  href={ad.target_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                                  title="Open Target Link"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 6: SETTINGS & SECURITY */}
            {activeTab === 'settings' && (
              <div className="space-y-8 max-w-2xl">
                {/* GLOBAL ARTICLE CLOUD SYNCHRONIZATION (SUPABASE) */}
                <div className="p-5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-[#0737A5] text-white">
                        <Database className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          Global Cloud SQL PostgreSQL Synchronization
                        </h4>
                        <p className="text-xs text-slate-500">
                          सर्व स्मार्टफोन्स, संगणक व वेबसाइट एकाच केंद्रीय Cloud SQL डेटाबेसवरून सिंक होतात
                        </p>
                      </div>
                    </div>
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Cloud SQL Active
                      </span>
                    </div>
                  </div>

                  {supabaseStatus.message && (
                    <div className={`p-3 rounded-lg text-xs ${
                      supabaseStatus.connected 
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' 
                        : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                    }`}>
                      {supabaseStatus.message}
                    </div>
                  )}

                  {cloudSeedMsg && (
                    <div className="p-3 rounded-lg text-xs bg-emerald-100 text-emerald-800 border border-emerald-200">
                      {cloudSeedMsg}
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Supabase Project URL
                      </label>
                      <input
                        type="url"
                        value={supabaseUrl}
                        onChange={(e) => setSupabaseUrl(e.target.value)}
                        placeholder="https://your-project-id.supabase.co"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Supabase Anon Key (Public API Key)
                      </label>
                      <input
                        type="password"
                        value={supabaseKey}
                        onChange={(e) => setSupabaseKey(e.target.value)}
                        placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleTestSupabase}
                        disabled={supabaseStatus.testing}
                        className="px-4 py-2 rounded-lg bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                      >
                        {supabaseStatus.testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                        Test & Save Connection
                      </button>

                      <button
                        type="button"
                        onClick={handleSeedCloudDatabase}
                        disabled={seedingCloud}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                      >
                        {seedingCloud ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                        Seed Initial News to Cloud
                      </button>

                      <button
                        type="button"
                        onClick={handleCopySqlScript}
                        className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                      >
                        {copiedSql ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedSql ? 'SQL Copied!' : 'Copy SQL Schema Script'}
                      </button>
                    </div>

                    <div className="p-3 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                      <p className="font-bold text-slate-800 dark:text-slate-200">
                        🚀 Hostinger किंवा कोणत्याही सर्व्हरवर वापरण्यासाठी:
                      </p>
                      <p>
                        १. Supabase.com वर मोफत खाते तयार करून <strong>New Project</strong> बनवा.
                      </p>
                      <p>
                        २. वरील <strong>"Copy SQL Schema Script"</strong> बटणावर क्लिक करून Supabase SQL Editor मध्ये Paste करून Run करा.
                      </p>
                      <p>
                        ३. Storage विभागात <strong>news-images</strong> नावाचे Public Bucket तयार करा.
                      </p>
                      <p>
                        ४. Project URL आणि Anon Key येथे टाकून <strong>"Test & Save Connection"</strong> करा. त्यानंतर कोणत्याही मोबाईलवरून बातमी प्रकाशित केल्यास सर्व उपकरणांवर त्वरित दिसेल!
                      </p>
                    </div>
                  </div>
                </div>

                {/* Official Domain & Sharing Configuration */}
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-3">
                  <div className="flex items-center gap-2">
                    <Globe className="w-5 h-5 text-[#0737A5]" />
                    <h4 className="text-sm font-bold">Portal Live Domain & WhatsApp Share URL</h4>
                  </div>
                  <p className="text-xs text-slate-500">
                    व्हॉट्सॲप आणि सोशल मीडियावर शेअर होताना कोणती अधिकृत वेबसाइट लिंक दिसावी ते येथे ठरवा.
                  </p>

                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Official Portal Domain
                    </label>
                    <input
                      type="url"
                      value={siteDomain}
                      onChange={(e) => setSiteDomain(e.target.value)}
                      placeholder="https://lokshahilivenews.com"
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono"
                    />
                    <p className="text-[11px] text-slate-500">
                      सध्या सर्व बातम्या <strong>{siteDomain}/article/slug</strong> या अधिकृत लिंकसह आणि छायाचित्राच्या बॅनरसह शेअर केल्या जातील.
                    </p>
                  </div>
                </div>

                {/* Admin Password Change */}
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-4">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-5 h-5 text-[#ED1018]" />
                    <h4 className="text-sm font-bold">Admin Password & Security</h4>
                  </div>

                  {passwordChangeSuccess && (
                    <div className="p-3 rounded-lg bg-emerald-100 text-emerald-800 text-xs">
                      {passwordChangeSuccess}
                    </div>
                  )}
                  {passwordChangeError && (
                    <div className="p-3 rounded-lg bg-red-100 text-red-800 text-xs">
                      {passwordChangeError}
                    </div>
                  )}

                  <form onSubmit={handleChangePassword} className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Current Password
                      </label>
                      <input
                        type="password"
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                        New Password (minimum 6 characters)
                      </label>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Confirm New Password
                      </label>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[#0737A5] text-white font-bold text-xs hover:bg-blue-800 transition cursor-pointer"
                    >
                      Update Password
                    </button>
                  </form>
                </div>

                {/* Global Website Advertisements Toggle Card in Settings */}
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Megaphone className="w-5 h-5 text-amber-500" />
                      <h4 className="text-sm font-bold">Website Advertisements Visibility</h4>
                    </div>
                    <p className="text-xs text-slate-500">
                      वेबसाइटवरील सर्व जाहिराती एका स्विचने सुरू किंवा पूर्णपणे बंद (Hide) करा.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={adsEnabled}
                    onClick={handleToggleGlobalAds}
                    disabled={togglingGlobalAds}
                    className="flex items-center gap-2.5 self-start sm:self-center shrink-0 px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 cursor-pointer disabled:opacity-60"
                  >
                    <span className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      adsEnabled ? 'bg-emerald-600' : 'bg-slate-400 dark:bg-slate-600'
                    }`}>
                      <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                        adsEnabled ? 'translate-x-5' : 'translate-x-0.5'
                      }`} />
                    </span>
                    <span className="text-xs font-bold">
                      {togglingGlobalAds ? 'Saving...' : adsEnabled ? 'Ads Enabled' : 'All Ads Hidden'}
                    </span>
                  </button>
                </div>

                {/* Website Settings Form */}
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-4">
                  <div className="flex items-center gap-2">
                    <Settings className="w-5 h-5 text-[#0737A5]" />
                    <h4 className="text-sm font-bold">Website & Editorial Information</h4>
                  </div>

                  <form onSubmit={handleSaveSettings} className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Editorial Contact Email
                      </label>
                      <input
                        type="email"
                        value={siteSettings.contact_email || 'Lokshahilivenews@gmail.com'}
                        onChange={(e) => setSiteSettings({ ...siteSettings, contact_email: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Primary Tagline (मराठी)
                      </label>
                      <input
                        type="text"
                        value={siteSettings.site_tagline_mr || 'लोकशाहीचा आवाज, जनतेचा विश्वास!'}
                        onChange={(e) => setSiteSettings({ ...siteSettings, site_tagline_mr: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Secondary Tagline (मराठी)
                      </label>
                      <input
                        type="text"
                        value={siteSettings.site_tagline_secondary_mr || 'बातमी सत्याची, भूमिका जनतेची!'}
                        onChange={(e) => setSiteSettings({ ...siteSettings, site_tagline_secondary_mr: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                        YouTube Channel URL
                      </label>
                      <input
                        type="url"
                        value={siteSettings.youtube_url || 'https://youtube.com/@lokshahilivenews'}
                        onChange={(e) => setSiteSettings({ ...siteSettings, youtube_url: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="px-5 py-2 rounded-lg bg-[#0737A5] hover:bg-blue-800 text-white font-bold text-xs transition cursor-pointer"
                    >
                      {savingSettings ? 'Saving...' : 'Save All Settings'}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* TAB: SYSTEM DIAGNOSTICS & DB HEALTH */}
            {activeTab === 'diagnostics' && (
              <SystemDiagnosticsPanel />
            )}

          </div>
        </div>
      </div>
    </div>
  );
};
