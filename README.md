# LOKSHAHI LIVE NEWS (लोकशाही LIVE NEWS)

**Website:** [Lokshahilivenews.com](https://lokshahilivenews.com)  
**Brand:** LOKSHAHI LIVE NEWS  
**Email:** Lokshahilivenews@gmail.com  
**Primary Tagline:** लोकशाहीचा आवाज, जनतेचा विश्वास!  
**Secondary Tagline:** बातमी सत्याची, भूमिका जनतेची!

A modern, responsive Marathi and English digital news portal built with React, Vite, Tailwind CSS, Express, and SQLite.

---

## Features

1. **Brand Identity & Typography**:
   - Official high-resolution Lokshahi Live News logo in header and footer.
   - Royal Blue (`#0737A5`) and Breaking Red (`#ED1018`) brand palette.
   - Noto Sans Devanagari font for crisp, authentic Marathi typography.

2. **Full Bilingual Support (Marathi & English)**:
   - Marathi as primary default language with instant English toggle.
   - Centralized dictionary for all static UI, categories, navigation, and badges.
   - Separate Marathi and English titles, descriptions, and full article contents for all news pieces.
   - Language preference persists across sessions in `localStorage`.

3. **Light & Dark Theme Switcher**:
   - Seamless toggle between Newspaper Light Mode and Charcoal Dark Mode.
   - Persists in `localStorage`.

4. **News Organization & Sections**:
   - **Breaking News Ticker**: Red banner with pulsing LIVE indicator and cycling latest headlines.
   - **Hero Section**: 7:5 split featuring top breaking story and highlight cards.
   - **Maharashtra News**: District-wise coverage with filter pills (Pune, Mumbai, Baramati, Nashik, Nagpur, Kolhapur, Chhatrapati Sambhajinagar, etc.).
   - **Categorized Sections**: India, Politics, Sports, Entertainment, Business & Tech, Agriculture & Education.
   - **Most Read News**: Ranked real-time based on actual views counter.
   - **Video News**: YouTube video embeds and interactive player modal.
   - **Newsletter**: Real email subscription system stored in SQLite.

5. **Single Article View**:
   - Full article layout with author, date, views counter, tags, and category badge.
   - One-click social sharing: WhatsApp direct share, Facebook share, and copy link to clipboard.
   - Dynamic related articles feed.

6. **Full-Featured Admin Editorial Desk (`/admin`)**:
   - Secure login with scrypt password hashing and session tokens.
   - Initial credentials: `lokshahi` / `lokshahi2026`.
   - Security prompt enforcing password change upon first login.
   - Full News CRUD: Add, edit, delete, publish/unpublish, feature, and mark breaking.
   - Image upload supporting base64 and persistent disk storage in `/public/uploads`.
   - Live dashboard metrics: Total published, drafts, total views, subscriber count, and category breakdown.
   - Website settings management (taglines, social URLs, contact email).

7. **SEO & Performance**:
   - SEO-friendly URL slugs supporting Devanagari and Latin Unicode.
   - Dynamic XML Sitemap at `/sitemap.xml`.
   - Standard `/robots.txt`.
   - OpenGraph and Twitter meta cards.

---

## Environment Variables

Configure the following in `.env`:

```env
PORT=3000
NODE_ENV=development
ADMIN_USERNAME=lokshahi
ADMIN_PASSWORD=lokshahi2026
APP_URL=https://lokshahilivenews.com
```

---

## Quickstart & Local Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Dev Server
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

### 3. Run Unit Tests
```bash
npx --yes tsx --test src/utils/newsUtils.test.ts
```

### 4. Build for Production
```bash
npm run build
npm start
```

---

## Initial Admin Login

1. Click the **"संपादकीय पोर्टल"** (Admin Portal) button in the header or navigate directly to `/admin`.
2. Login credentials:
   - **Username:** `lokshahi`
   - **Password:** `lokshahi2026`
3. Upon first login, you will be prompted to update your password in the **Portal Settings & Security** tab.
