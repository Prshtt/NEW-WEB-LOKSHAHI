export interface NewsArticle {
  id: number;
  slug: string;
  title_mr: string;
  title_en: string;
  description_mr: string;
  description_en: string;
  content_mr: string;
  content_en: string;
  category_slug: string;
  category_name_mr?: string;
  category_name_en?: string;
  district: string;
  featured_image: string;
  author_name: string;
  tags: string;
  seo_title?: string;
  seo_description?: string;
  social_title?: string;
  social_description?: string;
  social_image?: string;
  is_published: number;
  is_breaking: number;
  is_featured: number;
  views_count: number;
  published_at: string;
  created_at?: string;
  updated_at?: string;
}

export interface Category {
  id: number;
  slug: string;
  name_mr: string;
  name_en: string;
  order_index: number;
  is_active?: number;
}

export interface Advertisement {
  id: number;
  title: string;
  sponsor_name?: string;
  placement: 'article_middle' | 'top_banner' | 'sidebar' | 'footer' | string;
  image_url: string;
  target_url: string;
  phone?: string;
  whatsapp?: string;
  call_to_action?: string;
  is_active: number;
  clicks_count: number;
  impressions_count?: number;
  created_at?: string;
}

export interface AdminUser {
  username: string;
  requires_password_change: boolean;
}

export interface DashboardStats {
  totalArticles: number;
  publishedArticles: number;
  draftArticles: number;
  totalViews: number;
  totalSubscribers: number;
  recentArticles: NewsArticle[];
  categoryStats: { name_mr: string; name_en: string; count: number }[];
}

export type Language = 'mr' | 'en';
export type Theme = 'light' | 'dark';
