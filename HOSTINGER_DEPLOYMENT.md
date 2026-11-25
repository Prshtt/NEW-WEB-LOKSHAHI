# Hostinger Deployment Guide for Lokshahi Live News (Lokshahilivenews.com)

This guide provides step-by-step instructions for deploying and connecting your custom domain **Lokshahilivenews.com** on Hostinger.

---

## 1. Global Multi-Device Synchronization (Supabase PostgreSQL)

Because Hostinger standard hosting (`public_html`) is static Apache web hosting without a continuous Node.js backend process, published articles are synchronized across all devices (Android, iPhone, Mac, Windows, Incognito) using **Supabase PostgreSQL & Storage**:

1. Create a free account at [supabase.com](https://supabase.com) and click **New Project**.
2. Go to **SQL Editor** in Supabase, paste the schema script (or copy it with 1 click from `/admin` > **Settings & Security**), and click **Run**.
3. In **Storage**, create a public bucket named `news-images`.
4. Open your Lokshahi Live News website, log into `/admin` (credentials: `lokshahi` / `lokshahi2026`), go to **Settings & Security** > **Global Cloud Database & Device Synchronization**, enter your **Supabase URL** and **Anon Key**, and click **Test & Save Connection**.
5. Click **"Seed Initial News to Cloud"** to sync all Marathi & English news categories, articles, and local advertisements.
6. Now, whenever an admin publishes or edits an article from their mobile phone or laptop, **every single device, browser, and reader worldwide sees it instantly**!

---

## 2. Connecting Your Domain on Hostinger

1. Log in to your **Hostinger hPanel** ([hpanel.hostinger.com](https://hpanel.hostinger.com)).
2. Navigate to **Websites** > **Add Website** or manage your existing domain **Lokshahilivenews.com**.
3. Under **DNS / Name Servers**, ensure your nameservers point to Hostinger:
   - `ns1.dns-parking.com`
   - `ns2.dns-parking.com` (or your assigned Hostinger nameservers).
4. Go to **Security** > **SSL** and click **Install SSL** to activate free automated HTTPS encryption.
5. Enable **Force HTTPS** toggle in hPanel.

---

## 3. Option A: Quick Web Hosting Deployment (hPanel File Manager)

This is the standard deployment for Hostinger Web & Cloud hosting plans:

### Step 1: Build the Production Bundle
In the project directory, run:
```bash
npm run build
```
This generates the optimized production files in the `/dist` directory.

### Step 2: Upload Files to Hostinger `public_html`
1. In Hostinger hPanel, go to **Files** > **File Manager**.
2. Open the `public_html` folder for `lokshahilivenews.com`.
3. If there is a default `default.php` or `index.php`, delete or rename it.
4. Upload all files and folders from the `/dist` folder directly into `public_html`:
   - `index.html`
   - `assets/` (all JS and CSS bundles)
   - `logo.png` (official high-res Lokshahi Live News logo)
   - `.htaccess` (already included in `dist/` for smooth Apache SPA routing)
   - `uploads/`

### Step 3: Verify `.htaccess` Apache Routing
The included `.htaccess` file ensures that direct URLs (e.g., `lokshahilivenews.com/article/...` or `lokshahilivenews.com/admin`) do not return 404 errors:
```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteCond %{REQUEST_FILENAME} !-l
  RewriteRule . /index.html [L]
</IfModule>
```

---

## 3. Option B: Hostinger VPS / Node.js Deployment (Full-Stack + SQLite)

If you are using a Hostinger VPS or Node.js plan:

### Step 1: Upload Project Files
Upload the project files to your server directory (e.g., `/home/username/lokshahi`).

### Step 2: Install Node Dependencies
```bash
npm install
npm run build
```

### Step 3: Environment Variables
Create `.env` file:
```env
PORT=3000
NODE_ENV=production
ADMIN_USERNAME=lokshahi
ADMIN_PASSWORD=lokshahi2026
APP_URL=https://lokshahilivenews.com
```

### Step 4: Run with PM2 or Systemd
```bash
# Install PM2 if not already installed
npm install -g pm2

# Start the full-stack server
pm2 start server.ts --name "lokshahi-news" --interpreter ./node_modules/.bin/tsx

# Save PM2 process list to start automatically on reboot
pm2 save
pm2 startup
```

### Step 5: Reverse Proxy with Nginx (Port 3000 -> Port 80/443)
In your Nginx site configuration (`/etc/nginx/sites-available/lokshahilivenews.com`):
```nginx
server {
    server_name lokshahilivenews.com www.lokshahilivenews.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 4. Key Verification Checklist

- [x] **Header Navigation:** Sticky blue category bar with Marathi/English news beats is permanently visible on both mobile and desktop.
- [x] **Day & Dark Mode:** Day mode uses pure `#ffffff` white background; Dark mode renders charcoal `#101318`.
- [x] **Complete Pages:** Every page (homepage, category beats, article view, search) displays the complete header, breaking news ticker, main stories, Most Read ranking sidebar, video bulletins, newsletter box, and footer.
- [x] **Admin Portal:** Access via `lokshahilivenews.com/admin` (credentials: `lokshahi` / `lokshahi2026`).
