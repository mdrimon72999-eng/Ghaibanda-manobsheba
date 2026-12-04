/**
 * ============================================================================
 * CENTRALIZED BRANDING & DYNAMIC CONFIGURATION (APP_CONFIG)
 * ============================================================================
 * Change `orgName`, `appTitle`, `establishedYear`, or `logoUrl` below ONCE
 * and the updates automatically propagate across:
 *   - Top Navigation Bar & Mobile Header
 *   - 16:9 Centered Hero Banner
 *   - Payment & Donation Receipts
 *   - Browser Page Title (document.title)
 *   - Application Footer
 * ============================================================================
 */
export interface AppConfig {
  orgName: string;
  orgNameBn: string;
  appTitle: string;
  establishedYear: string;
  logoUrl: string;
  bannerImageUrl: string;
  tagline: string;
  taglineBn: string;
  location: string;
  contactEmail: string;
  contactPhone: string;
  paymentAccounts: {
    bKash: string;
    nagad: string;
    rocket: string;
  };
}

export const APP_CONFIG: AppConfig = {
  orgName: 'Seva Manob Foundation',
  orgNameBn: 'সেবা মানব ফাউন্ডেশন',
  appTitle: 'Seva Manob Foundation · Humanitarian & Volunteer Portal',
  establishedYear: '2021',
  logoUrl: '/src/assets/images/org_emblem_logo_1796380278067.jpg',
  bannerImageUrl: '/src/assets/images/hero_humanitarian_banner_1796380278417.jpg',
  tagline: 'Community Solidarity, Transparent Aid & Grassroots Relief',
  taglineBn: 'মানবতার সেবায় ঐক্যবদ্ধ প্রয়াস · স্বচ্ছ তহবিল ও স্বেচ্ছাসেবী নেটওয়ার্ক',
  location: 'Dhaka, Bangladesh',
  contactEmail: 'contact@sevamanob.org',
  contactPhone: '+880 1711-402910',
  paymentAccounts: {
    bKash: '01711-402910 (Merchant / Personal)',
    nagad: '01819-774512 (Personal)',
    rocket: '01912-883204-5 (Personal)',
  },
};
