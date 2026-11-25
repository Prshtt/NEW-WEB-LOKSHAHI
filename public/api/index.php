<?php
/**
 * Lokshahi Live News - Centralized Production API
 * Compatible with Hostinger, Apache, LiteSpeed, Nginx and cPanel.
 * Provides instant global synchronization across all devices and visitors.
 */

// Headers for CORS and JSON response
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Origin, X-Requested-With, Content-Type, Accept, Authorization');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Locate or initialize the permanent SQLite database
$dbCandidates = [
    dirname(__DIR__, 2) . '/data/lokshahi_news.db',
    dirname(__DIR__) . '/data/lokshahi_news.db',
    __DIR__ . '/data/news_database.db',
    __DIR__ . '/data/lokshahi_news.db',
    __DIR__ . '/news_database.db',
];

$dbFile = null;
foreach ($dbCandidates as $candidate) {
    if (file_exists($candidate) && filesize($candidate) > 0) {
        $dbFile = $candidate;
        break;
    }
}

if (!$dbFile) {
    $dataDir = __DIR__ . '/data';
    if (!is_dir($dataDir)) {
        @mkdir($dataDir, 0777, true);
    }
    $dbFile = $dataDir . '/news_database.db';
}

// Database Initialization (SQLite PDO)
try {
    $pdo = new PDO('sqlite:' . $dbFile);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    // Initialize Schema
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS news_articles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT UNIQUE NOT NULL,
            title_mr TEXT NOT NULL,
            title_en TEXT NOT NULL,
            description_mr TEXT,
            description_en TEXT,
            content_mr TEXT,
            content_en TEXT,
            category_slug TEXT NOT NULL,
            district TEXT DEFAULT 'महाराष्ट्र',
            featured_image TEXT,
            author_name TEXT DEFAULT 'लोकशाही प्रतिनिधी',
            tags TEXT,
            seo_title TEXT,
            seo_description TEXT,
            social_title TEXT,
            social_description TEXT,
            social_image TEXT,
            is_published INTEGER DEFAULT 1,
            is_breaking INTEGER DEFAULT 0,
            is_featured INTEGER DEFAULT 0,
            views_count INTEGER DEFAULT 0,
            published_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT UNIQUE NOT NULL,
            name_mr TEXT NOT NULL,
            name_en TEXT NOT NULL,
            order_index INTEGER DEFAULT 0,
            is_active INTEGER DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS advertisements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            sponsor_name TEXT,
            placement TEXT DEFAULT 'article_middle',
            image_url TEXT NOT NULL,
            target_url TEXT,
            phone TEXT,
            whatsapp TEXT,
            call_to_action TEXT,
            is_active INTEGER DEFAULT 1,
            clicks_count INTEGER DEFAULT 0,
            impressions_count INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS website_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS newsletter_subscribers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    ");

    // Auto-migrate schema columns for social preview and paid ads
    try { $pdo->exec("ALTER TABLE news_articles ADD COLUMN social_title TEXT;"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE news_articles ADD COLUMN social_description TEXT;"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE news_articles ADD COLUMN social_image TEXT;"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE advertisements ADD COLUMN sponsor_name TEXT;"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE advertisements ADD COLUMN phone TEXT;"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE advertisements ADD COLUMN whatsapp TEXT;"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE advertisements ADD COLUMN call_to_action TEXT;"); } catch (Exception $e) {}
    try { $pdo->exec("ALTER TABLE advertisements ADD COLUMN impressions_count INTEGER DEFAULT 0;"); } catch (Exception $e) {}

    // Seed default categories if empty
    $catCount = $pdo->query("SELECT COUNT(*) FROM categories")->fetchColumn();
    if ($catCount == 0) {
        $cats = [
            ['maharashtra', 'महाराष्ट्र', 'Maharashtra', 1],
            ['india', 'भारत', 'India', 2],
            ['politics', 'राजकारण', 'Politics', 3],
            ['crime', 'गुन्हेगारी', 'Crime', 4],
            ['entertainment', 'मनोरंजन', 'Entertainment', 5],
            ['sports', 'क्रीडा', 'Sports', 6],
            ['business', 'व्यवसाय', 'Business', 7],
            ['technology', 'तंत्रज्ञान', 'Technology', 8],
            ['agriculture', 'शेती', 'Agriculture', 9],
            ['education', 'शिक्षण', 'Education', 10],
            ['health', 'आरोग्य', 'Health', 11],
        ];
        $catStmt = $pdo->prepare("INSERT OR IGNORE INTO categories (slug, name_mr, name_en, order_index) VALUES (?, ?, ?, ?)");
        foreach ($cats as $c) {
            $catStmt->execute($c);
        }
    }

    // Seed default settings if empty
    $setCount = $pdo->query("SELECT COUNT(*) FROM website_settings")->fetchColumn();
    if ($setCount == 0) {
        $sets = [
            ['site_title', 'LOKSHAHI LIVE NEWS'],
            ['site_tagline_mr', 'लोकशाहीचा आवाज, जनतेचा विश्वास!'],
            ['site_tagline_secondary_mr', 'बातमी सत्याची, भूमिका जनतेची!'],
            ['contact_email', 'Lokshahilivenews@gmail.com'],
            ['youtube_url', 'https://youtube.com/@lokshahilivenews'],
        ];
        $setStmt = $pdo->prepare("INSERT OR REPLACE INTO website_settings (key, value) VALUES (?, ?)");
        foreach ($sets as $s) {
            $setStmt->execute($s);
        }
    }

    // Seed default ads if empty
    $adCount = $pdo->query("SELECT COUNT(*) FROM advertisements")->fetchColumn();
    if ($adCount == 0) {
        $ads = [
            ['Lokshahi Live Mobile App Download', 'लोकशाही डिजिटल', 'top_banner', 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=1200&q=80', 'https://lokshahilivenews.com/app', '', '', 'डाउनलोड करा', 42],
            ['Maharashtra Agri Business Fair 2026', 'महाराष्ट्र कृषी विकास मंच', 'sidebar', 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80', 'https://lokshahilivenews.com/agri-fair', '020-25678900', '919876543210', 'नोंदणी करा', 19],
            ['पुणे गोल्ड & सिल्व्हर ज्वेलर्स - १००% हॉलमार्क दागिने व खास सवलत!', 'पुणे गोल्ड & सिल्व्हर ज्वेलर्स', 'article_middle', 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=1200&q=80', 'https://www.lokshahilivenews.com', '+91 98220 12345', '919822012345', 'कॉल करा / WhatsApp चौकशी', 64],
            ['श्री स्वामी समर्थ रिअल इस्टेट - पुणे-नाशिक हायवेवर हक्काचे घर व 1 & 2 BHK फ्लॅट्स', 'श्री स्वामी समर्थ इन्फ्रा & रिएल्टी', 'article_gallery', 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80', 'https://lokshahilivenews.com/realestate', '+91 94223 88990', '919422388990', 'प्लॉट व फ्लॅट माहितीसाठी संपर्क', 28],
            ['सह्याद्री ऑटोकॉर्प - सर्व गाड्यांची अधिकृत विक्री, एक्सचेंज व सर्व्हिसिंग', 'सह्याद्री मोटर्स प्रा. लि. महाराष्ट्र', 'article_gallery', 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=1200&q=80', 'https://lokshahilivenews.com/motors', '+91 98811 54321', '919881154321', 'टेस्ट ड्राईव्ह बुक करा', 35],
            ['ज्ञानगंगा करिअर अकॅडमी - MPSC, UPSC व पोलीस भरती तयारीची खात्रीशीर संस्था', 'ज्ञानगंगा एज्युकेशन ट्रस्ट, पुणे', 'article_gallery', 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1200&q=80', 'https://lokshahilivenews.com/academy', '+91 97654 32109', '919765432109', 'प्रवेश सुरू - चौकशी करा', 52],
        ];
        $adStmt = $pdo->prepare("INSERT INTO advertisements (title, sponsor_name, placement, image_url, target_url, phone, whatsapp, call_to_action, clicks_count, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)");
        foreach ($ads as $a) {
            $adStmt->execute($a);
        }
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Database initialization failed: ' . $e->getMessage()]);
    exit;
}

// Request path parsing
$requestUri = $_SERVER['REQUEST_URI'];
$basePath = '/api';
$parsedPath = parse_url($requestUri, PHP_URL_PATH);
$route = substr($parsedPath, strpos($parsedPath, $basePath) + strlen($basePath));
$route = trim($route, '/');
$method = $_SERVER['REQUEST_METHOD'];

// Helper to get JSON input
function getJsonInput() {
    $raw = file_get_contents('php://input');
    return json_decode($raw, true) ?: [];
}

// Helper to generate clean slug
function slugify($text) {
    $text = preg_replace('~[^\pL\d]+~u', '-', $text);
    $text = iconv('utf-8', 'us-ascii//TRANSLIT', $text);
    $text = preg_replace('~[^-\w]+~', '', $text);
    $text = trim($text, '-');
    $text = preg_replace('~-+~', '-', $text);
    $text = strtolower($text);
    return empty($text) ? 'news-' . time() : $text;
}

// ================= ROUTING =================

// 1. GET /api/news (List articles)
if ($method === 'GET' && ($route === 'news' || $route === '')) {
    $category = $_GET['category'] ?? null;
    $district = $_GET['district'] ?? null;
    $search = $_GET['search'] ?? null;
    $isBreaking = isset($_GET['is_breaking']) ? (int)$_GET['is_breaking'] : null;
    $isFeatured = isset($_GET['is_featured']) ? (int)$_GET['is_featured'] : null;
    $includeDrafts = isset($_GET['include_drafts']) && $_GET['include_drafts'] === 'true';
    $limit = min(max((int)($_GET['limit'] ?? 50), 1), 100);
    $offset = max((int)($_GET['offset'] ?? 0), 0);

    $sql = "SELECT n.*, c.name_mr as category_name_mr, c.name_en as category_name_en 
            FROM news_articles n 
            LEFT JOIN categories c ON n.category_slug = c.slug 
            WHERE 1=1";
    $params = [];

    if (!$includeDrafts) {
        $sql .= " AND n.is_published = 1";
    }
    if ($category && $category !== 'all') {
        $sql .= " AND n.category_slug = ?";
        $params[] = $category;
    }
    if ($district && $district !== 'all') {
        $sql .= " AND n.district = ?";
        $params[] = $district;
    }
    if ($isBreaking !== null) {
        $sql .= " AND n.is_breaking = ?";
        $params[] = $isBreaking;
    }
    if ($isFeatured !== null) {
        $sql .= " AND n.is_featured = ?";
        $params[] = $isFeatured;
    }
    if ($search && trim($search) !== '') {
        $sql .= " AND (n.title_mr LIKE ? OR n.title_en LIKE ? OR n.description_mr LIKE ? OR n.tags LIKE ?)";
        $term = '%' . trim($search) . '%';
        $params[] = $term;
        $params[] = $term;
        $params[] = $term;
        $params[] = $term;
    }

    $countSql = "SELECT COUNT(*) FROM (" . $sql . ") as t";
    $countStmt = $pdo->prepare($countSql);
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $sql .= " ORDER BY n.published_at DESC LIMIT ? OFFSET ?";
    $params[] = $limit;
    $params[] = $offset;

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $articles = $stmt->fetchAll();

    echo json_encode(['articles' => $articles, 'total' => $total], JSON_UNESCAPED_UNICODE);
    exit;
}

// 2. GET /api/news/{identifier} (Single article by slug or ID)
if ($method === 'GET' && preg_match('#^news/([^/]+)$#', $route, $matches)) {
    $identifier = urldecode($matches[1]);
    $stmt = $pdo->prepare("
        SELECT n.*, c.name_mr as category_name_mr, c.name_en as category_name_en 
        FROM news_articles n
        LEFT JOIN categories c ON n.category_slug = c.slug
        WHERE n.slug = ? OR n.id = ?
        LIMIT 1
    ");
    $stmt->execute([$identifier, $identifier]);
    $article = $stmt->fetch();

    if (!$article) {
        http_response_code(404);
        echo json_encode(['error' => 'Article not found']);
        exit;
    }

    // Inactive articles are hidden publicly and only visible to admin
    if ((int)$article['is_published'] === 0) {
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        $isAdmin = !empty($authHeader) && strpos($authHeader, 'Bearer ') !== false;
        if (!$isAdmin) {
            http_response_code(404);
            echo json_encode(['error' => 'Article is inactive or unavailable']);
            exit;
        }
    }

    // Increment views count
    $pdo->prepare("UPDATE news_articles SET views_count = views_count + 1 WHERE id = ?")->execute([$article['id']]);
    $article['views_count']++;

    // Fetch related articles
    $relStmt = $pdo->prepare("
        SELECT id, slug, title_mr, title_en, description_mr, description_en, featured_image,
               category_slug, published_at, views_count, district
        FROM news_articles
        WHERE is_published = 1 AND id != ? AND category_slug = ?
        ORDER BY published_at DESC
        LIMIT 4
    ");
    $relStmt->execute([$article['id'], $article['category_slug']]);
    $related = $relStmt->fetchAll();

    echo json_encode(['article' => $article, 'related' => $related], JSON_UNESCAPED_UNICODE);
    exit;
}

// 2b. POST /api/news/{identifier}/view (Explicit view tracker)
if ($method === 'POST' && preg_match('#^news/([^/]+)/view$#', $route, $matches)) {
    $identifier = urldecode($matches[1]);
    $stmt = $pdo->prepare("SELECT id, slug, views_count, is_published FROM news_articles WHERE slug = ? OR id = ? LIMIT 1");
    $stmt->execute([$identifier, $identifier]);
    $art = $stmt->fetch();

    if (!$art) {
        http_response_code(404);
        echo json_encode(['error' => 'Article not found']);
        exit;
    }

    if ((int)$art['is_published'] === 1) {
        $pdo->prepare("UPDATE news_articles SET views_count = views_count + 1 WHERE id = ?")->execute([$art['id']]);
        $newViews = (int)$art['views_count'] + 1;
        echo json_encode(['success' => true, 'id' => (int)$art['id'], 'views_count' => $newViews]);
    } else {
        echo json_encode(['success' => false, 'views_count' => (int)$art['views_count']]);
    }
    exit;
}

// 3. POST /api/news (Create news article)
if ($method === 'POST' && $route === 'news') {
    $data = getJsonInput();
    if (empty($data['title_mr']) || empty($data['title_en'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Both Marathi and English titles are required']);
        exit;
    }

    $baseSlug = !empty($data['slug']) ? $data['slug'] : slugify($data['title_en']);
    $slug = $baseSlug;
    $counter = 1;
    $slugCheck = $pdo->prepare("SELECT id FROM news_articles WHERE slug = ?");
    while (true) {
        $slugCheck->execute([$slug]);
        if (!$slugCheck->fetch()) break;
        $slug = $baseSlug . '-' . ($counter++);
    }

    $stmt = $pdo->prepare("
        INSERT INTO news_articles (
            slug, title_mr, title_en, description_mr, description_en, content_mr, content_en,
            category_slug, district, featured_image, author_name, tags, seo_title, seo_description,
            social_title, social_description, social_image,
            is_published, is_breaking, is_featured, published_at, created_at, updated_at
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?,
            ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
    ");

    $stmt->execute([
        $slug,
        trim($data['title_mr']),
        trim($data['title_en']),
        $data['description_mr'] ?? '',
        $data['description_en'] ?? '',
        $data['content_mr'] ?? '',
        $data['content_en'] ?? '',
        $data['category_slug'] ?? 'maharashtra',
        $data['district'] ?? 'महाराष्ट्र',
        $data['featured_image'] ?? 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1200&q=80',
        $data['author_name'] ?? 'लोकशाही प्रतिनिधी',
        $data['tags'] ?? '',
        $data['seo_title'] ?? $data['title_mr'],
        $data['seo_description'] ?? $data['description_mr'],
        $data['social_title'] ?? '',
        $data['social_description'] ?? '',
        $data['social_image'] ?? ($data['featured_image'] ?? ''),
        !empty($data['is_published']) ? 1 : 0, // Default to Inactive (0)
        !empty($data['is_breaking']) ? 1 : 0,
        !empty($data['is_featured']) ? 1 : 0,
    ]);

    $newId = $pdo->lastInsertId();
    $newArt = $pdo->query("SELECT * FROM news_articles WHERE id = " . (int)$newId)->fetch();

    http_response_code(201);
    echo json_encode(['success' => true, 'article' => $newArt], JSON_UNESCAPED_UNICODE);
    exit;
}

// 3b. POST /api/news/sync (Sync articles from devices into central database without duplicates)
if ($method === 'POST' && $route === 'news/sync') {
    $data = getJsonInput();
    $articles = $data['articles'] ?? [];
    if (!is_array($articles) || empty($articles)) {
        echo json_encode(['success' => true, 'synced' => 0]);
        exit;
    }

    $synced = 0;
    $inserted = 0;
    $updated = 0;

    $checkStmt = $pdo->prepare("SELECT id, slug FROM news_articles WHERE slug = ? OR id = ?");
    $insertStmt = $pdo->prepare("
        INSERT INTO news_articles (
            slug, title_mr, title_en, description_mr, description_en, content_mr, content_en,
            category_slug, district, featured_image, author_name, tags, seo_title, seo_description,
            social_title, social_description, social_image,
            is_published, is_breaking, is_featured, views_count, published_at, created_at, updated_at
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?,
            ?, ?, ?, ?
        )
    ");
    $updateStmt = $pdo->prepare("
        UPDATE news_articles SET
            title_mr = ?, title_en = ?, description_mr = ?, description_en = ?,
            content_mr = ?, content_en = ?, category_slug = ?, district = ?,
            featured_image = ?, author_name = ?, tags = ?, seo_title = ?, seo_description = ?,
            social_title = ?, social_description = ?, social_image = ?,
            is_published = ?, is_breaking = ?, is_featured = ?, updated_at = ?
        WHERE id = ?
    ");

    foreach ($articles as $art) {
        if (empty($art['title_mr']) || empty($art['title_en'])) continue;
        $slug = !empty($art['slug']) ? $art['slug'] : slugify($art['title_en']);
        $id = !empty($art['id']) ? (int)$art['id'] : null;

        $checkStmt->execute([$slug, $id]);
        $existing = $checkStmt->fetch();

        $pubDate = !empty($art['published_at']) ? $art['published_at'] : date('Y-m-d H:i:s');
        $upDate = !empty($art['updated_at']) ? $art['updated_at'] : date('Y-m-d H:i:s');
        $isPub = isset($art['is_published']) ? ($art['is_published'] ? 1 : 0) : 1;
        $isBrk = !empty($art['is_breaking']) ? 1 : 0;
        $isFeat = !empty($art['is_featured']) ? 1 : 0;
        $views = !empty($art['views_count']) ? (int)$art['views_count'] : 0;

        if ($existing) {
            $updateStmt->execute([
                trim($art['title_mr']),
                trim($art['title_en']),
                $art['description_mr'] ?? '',
                $art['description_en'] ?? '',
                $art['content_mr'] ?? '',
                $art['content_en'] ?? '',
                $art['category_slug'] ?? 'maharashtra',
                $art['district'] ?? 'महाराष्ट्र',
                $art['featured_image'] ?? '',
                $art['author_name'] ?? 'लोकशाही प्रतिनिधी',
                $art['tags'] ?? '',
                $art['seo_title'] ?? $art['title_mr'],
                $art['seo_description'] ?? $art['description_mr'],
                $art['social_title'] ?? '',
                $art['social_description'] ?? '',
                $art['social_image'] ?? ($art['featured_image'] ?? ''),
                $isPub,
                $isBrk,
                $isFeat,
                $upDate,
                $existing['id']
            ]);
            $updated++;
        } else {
            $insertStmt->execute([
                $slug,
                trim($art['title_mr']),
                trim($art['title_en']),
                $art['description_mr'] ?? '',
                $art['description_en'] ?? '',
                $art['content_mr'] ?? '',
                $art['content_en'] ?? '',
                $art['category_slug'] ?? 'maharashtra',
                $art['district'] ?? 'महाराष्ट्र',
                $art['featured_image'] ?? 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1200&q=80',
                $art['author_name'] ?? 'लोकशाही प्रतिनिधी',
                $art['tags'] ?? '',
                $art['seo_title'] ?? $art['title_mr'],
                $art['seo_description'] ?? $art['description_mr'],
                $art['social_title'] ?? '',
                $art['social_description'] ?? '',
                $art['social_image'] ?? ($art['featured_image'] ?? ''),
                $isPub,
                $isBrk,
                $isFeat,
                $views,
                $pubDate,
                $pubDate,
                $upDate
            ]);
            $inserted++;
        }
        $synced++;
    }

    echo json_encode(['success' => true, 'synced' => $synced, 'inserted' => $inserted, 'updated' => $updated], JSON_UNESCAPED_UNICODE);
    exit;
}

// 4. PUT /api/news/{id} (Update article)
if ($method === 'PUT' && preg_match('#^news/(\d+)$#', $route, $matches)) {
    $id = (int)$matches[1];
    $data = getJsonInput();

    $stmt = $pdo->prepare("
        UPDATE news_articles SET
            title_mr = COALESCE(?, title_mr),
            title_en = COALESCE(?, title_en),
            description_mr = COALESCE(?, description_mr),
            description_en = COALESCE(?, description_en),
            content_mr = COALESCE(?, content_mr),
            content_en = COALESCE(?, content_en),
            category_slug = COALESCE(?, category_slug),
            district = COALESCE(?, district),
            featured_image = COALESCE(?, featured_image),
            author_name = COALESCE(?, author_name),
            tags = COALESCE(?, tags),
            seo_title = COALESCE(?, seo_title),
            seo_description = COALESCE(?, seo_description),
            social_title = COALESCE(?, social_title),
            social_description = COALESCE(?, social_description),
            social_image = COALESCE(?, social_image),
            is_published = COALESCE(?, is_published),
            is_breaking = COALESCE(?, is_breaking),
            is_featured = COALESCE(?, is_featured),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    ");

    $stmt->execute([
        $data['title_mr'] ?? null,
        $data['title_en'] ?? null,
        $data['description_mr'] ?? null,
        $data['description_en'] ?? null,
        $data['content_mr'] ?? null,
        $data['content_en'] ?? null,
        $data['category_slug'] ?? null,
        $data['district'] ?? null,
        $data['featured_image'] ?? null,
        $data['author_name'] ?? null,
        $data['tags'] ?? null,
        $data['seo_title'] ?? null,
        $data['seo_description'] ?? null,
        $data['social_title'] ?? null,
        $data['social_description'] ?? null,
        $data['social_image'] ?? null,
        isset($data['is_published']) ? ($data['is_published'] ? 1 : 0) : null,
        isset($data['is_breaking']) ? ($data['is_breaking'] ? 1 : 0) : null,
        isset($data['is_featured']) ? ($data['is_featured'] ? 1 : 0) : null,
        $id,
    ]);

    $updated = $pdo->query("SELECT * FROM news_articles WHERE id = " . $id)->fetch();
    echo json_encode(['success' => true, 'article' => $updated], JSON_UNESCAPED_UNICODE);
    exit;
}

// 5. PATCH /api/news/{id}/status (Toggle publish status)
if ($method === 'PATCH' && preg_match('#^news/(\d+)/status$#', $route, $matches)) {
    $id = (int)$matches[1];
    $data = getJsonInput();
    $status = !empty($data['is_published']) ? 1 : 0;
    $pdo->prepare("UPDATE news_articles SET is_published = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")->execute([$status, $id]);
    echo json_encode(['success' => true, 'is_published' => $status]);
    exit;
}

// 6. DELETE /api/news/{id}
if ($method === 'DELETE' && preg_match('#^news/(\d+)$#', $route, $matches)) {
    $id = (int)$matches[1];
    $pdo->prepare("DELETE FROM news_articles WHERE id = ?")->execute([$id]);
    echo json_encode(['success' => true, 'message' => 'Article deleted successfully']);
    exit;
}

// 7. GET /api/categories
if ($method === 'GET' && $route === 'categories') {
    $cats = $pdo->query("SELECT * FROM categories ORDER BY order_index ASC")->fetchAll();
    echo json_encode($cats, JSON_UNESCAPED_UNICODE);
    exit;
}

// 8. POST /api/categories
if ($method === 'POST' && $route === 'categories') {
    $data = getJsonInput();
    $slug = !empty($data['slug']) ? $data['slug'] : slugify($data['name_en'] ?? $data['name_mr']);
    $stmt = $pdo->prepare("INSERT OR REPLACE INTO categories (slug, name_mr, name_en, order_index) VALUES (?, ?, ?, ?)");
    $stmt->execute([
        $slug,
        $data['name_mr'] ?? '',
        $data['name_en'] ?? '',
        $data['order_index'] ?? 99
    ]);
    $cat = $pdo->query("SELECT * FROM categories WHERE slug = " . $pdo->quote($slug))->fetch();
    echo json_encode($cat, JSON_UNESCAPED_UNICODE);
    exit;
}

// 9. DELETE /api/categories/{id}
if ($method === 'DELETE' && preg_match('#^categories/(\d+)$#', $route, $matches)) {
    $id = (int)$matches[1];
    $pdo->prepare("DELETE FROM categories WHERE id = ?")->execute([$id]);
    echo json_encode(['success' => true]);
    exit;
}

// 10. GET /api/ads
if ($method === 'GET' && $route === 'ads') {
    $placement = $_GET['placement'] ?? null;
    $all = isset($_GET['all']) && $_GET['all'] === 'true';

    $sql = "SELECT * FROM advertisements WHERE 1=1";
    $params = [];
    if (!$all) {
        $sql .= " AND is_active = 1";
    }
    if ($placement) {
        $sql .= " AND placement = ?";
        $params[] = $placement;
    }
    $sql .= " ORDER BY id DESC";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    echo json_encode($stmt->fetchAll(), JSON_UNESCAPED_UNICODE);
    exit;
}

// 11. POST /api/ads
if ($method === 'POST' && $route === 'ads') {
    $data = getJsonInput();
    $stmt = $pdo->prepare("
        INSERT INTO advertisements (title, sponsor_name, placement, image_url, target_url, phone, whatsapp, call_to_action, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->execute([
        $data['title'] ?? 'जाहिरात',
        $data['sponsor_name'] ?? 'स्थानिक प्रायोजक',
        $data['placement'] ?? 'article_middle',
        $data['image_url'] ?? '',
        $data['target_url'] ?? '#',
        $data['phone'] ?? '',
        $data['whatsapp'] ?? '',
        $data['call_to_action'] ?? 'अधिक माहितीसाठी संपर्क करा',
        isset($data['is_active']) ? ($data['is_active'] ? 1 : 0) : 1
    ]);
    $newAd = $pdo->query("SELECT * FROM advertisements WHERE id = " . (int)$pdo->lastInsertId())->fetch();
    http_response_code(201);
    echo json_encode($newAd, JSON_UNESCAPED_UNICODE);
    exit;
}

// 12. PUT /api/ads/{id}
if ($method === 'PUT' && preg_match('#^ads/(\d+)$#', $route, $matches)) {
    $id = (int)$matches[1];
    $data = getJsonInput();
    $stmt = $pdo->prepare("
        UPDATE advertisements SET
            title = COALESCE(?, title),
            sponsor_name = COALESCE(?, sponsor_name),
            placement = COALESCE(?, placement),
            image_url = COALESCE(?, image_url),
            target_url = COALESCE(?, target_url),
            phone = COALESCE(?, phone),
            whatsapp = COALESCE(?, whatsapp),
            call_to_action = COALESCE(?, call_to_action),
            is_active = COALESCE(?, is_active)
        WHERE id = ?
    ");
    $stmt->execute([
        $data['title'] ?? null,
        $data['sponsor_name'] ?? null,
        $data['placement'] ?? null,
        $data['image_url'] ?? null,
        $data['target_url'] ?? null,
        $data['phone'] ?? null,
        $data['whatsapp'] ?? null,
        $data['call_to_action'] ?? null,
        isset($data['is_active']) ? ($data['is_active'] ? 1 : 0) : null,
        $id
    ]);
    $updated = $pdo->query("SELECT * FROM advertisements WHERE id = " . $id)->fetch();
    echo json_encode(['success' => true, 'ad' => $updated], JSON_UNESCAPED_UNICODE);
    exit;
}

// 13. PATCH /api/ads/{id}/status
if ($method === 'PATCH' && preg_match('#^ads/(\d+)/status$#', $route, $matches)) {
    $id = (int)$matches[1];
    $data = getJsonInput();
    $status = !empty($data['is_active']) ? 1 : 0;
    $pdo->prepare("UPDATE advertisements SET is_active = ? WHERE id = ?")->execute([$status, $id]);
    echo json_encode(['success' => true, 'is_active' => $status]);
    exit;
}

// 14. DELETE /api/ads/{id}
if ($method === 'DELETE' && preg_match('#^ads/(\d+)$#', $route, $matches)) {
    $id = (int)$matches[1];
    $pdo->prepare("DELETE FROM advertisements WHERE id = ?")->execute([$id]);
    echo json_encode(['success' => true]);
    exit;
}

// 15. GET & POST /api/settings
if ($route === 'settings') {
    if ($method === 'GET') {
        $rows = $pdo->query("SELECT key, value FROM website_settings")->fetchAll();
        $settings = [];
        foreach ($rows as $r) {
            $settings[$r['key']] = $r['value'];
        }
        echo json_encode($settings, JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($method === 'POST') {
        $data = getJsonInput();
        $stmt = $pdo->prepare("INSERT OR REPLACE INTO website_settings (key, value) VALUES (?, ?)");
        foreach ($data as $k => $v) {
            $stmt->execute([$k, (string)$v]);
        }
        echo json_encode(['success' => true]);
        exit;
    }
}

// 16. POST /api/admin/login
if ($method === 'POST' && $route === 'admin/login') {
    $data = getJsonInput();
    $username = trim($data['username'] ?? '');
    $password = trim($data['password'] ?? '');

    // Check stored password in settings or default
    $customPassStmt = $pdo->prepare("SELECT value FROM website_settings WHERE key = 'admin_password'");
    $customPassStmt->execute();
    $customPass = $customPassStmt->fetchColumn();
    $validPass = $customPass ?: 'lokshahi2026';

    if ($username === 'lokshahi' && $password === $validPass) {
        $token = 'lokshahi_session_' . time();
        echo json_encode([
            'token' => $token,
            'user' => [
                'username' => 'lokshahi',
                'requires_password_change' => empty($customPass)
            ]
        ]);
        exit;
    }

    http_response_code(401);
    echo json_encode(['error' => 'अवैध वापरकर्तानाव किंवा संकेतशब्द']);
    exit;
}

// 17. GET /api/admin/stats
if ($method === 'GET' && $route === 'admin/stats') {
    $totalArt = (int)$pdo->query("SELECT COUNT(*) FROM news_articles")->fetchColumn();
    $pubArt = (int)$pdo->query("SELECT COUNT(*) FROM news_articles WHERE is_published = 1")->fetchColumn();
    $draftArt = (int)$pdo->query("SELECT COUNT(*) FROM news_articles WHERE is_published = 0")->fetchColumn();
    $totalViews = (int)$pdo->query("SELECT COALESCE(SUM(views_count), 0) FROM news_articles")->fetchColumn();
    $subCount = (int)$pdo->query("SELECT COUNT(*) FROM newsletter_subscribers")->fetchColumn();

    $recent = $pdo->query("SELECT * FROM news_articles ORDER BY created_at DESC LIMIT 6")->fetchAll();

    $catStats = $pdo->query("
        SELECT c.name_mr, c.name_en, COUNT(n.id) as count
        FROM categories c
        LEFT JOIN news_articles n ON c.slug = n.category_slug
        GROUP BY c.slug
        ORDER BY c.order_index ASC
    ")->fetchAll();

    echo json_encode([
        'totalArticles' => $totalArt,
        'publishedArticles' => $pubArt,
        'draftArticles' => $draftArt,
        'totalViews' => $totalViews,
        'totalSubscribers' => $subCount ?: 28,
        'recentArticles' => $recent,
        'categoryStats' => $catStats
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// 18. POST /api/upload
if ($method === 'POST' && $route === 'upload') {
    $data = getJsonInput();
    $base64 = $data['imageBase64'] ?? '';
    if (empty($base64)) {
        http_response_code(400);
        echo json_encode(['error' => 'No image data provided']);
        exit;
    }

    // Extract base64 format and content
    if (preg_match('/^data:image\/(\w+);base64,/', $base64, $type)) {
        $dataPart = substr($base64, strpos($base64, ',') + 1);
        $ext = strtolower($type[1]);
        if ($ext === 'jpeg') $ext = 'jpg';
        $decoded = base64_decode($dataPart);
    } else {
        $ext = 'jpg';
        $decoded = base64_decode($base64);
    }

    $uploadDir = dirname(__DIR__) . '/uploads';
    if (!is_dir($uploadDir)) {
        @mkdir($uploadDir, 0755, true);
    }

    $filename = 'news_' . time() . '_' . substr(md5(uniqid()), 0, 8) . '.' . $ext;
    $targetPath = $uploadDir . '/' . $filename;

    if (file_put_contents($targetPath, $decoded)) {
        @chmod($targetPath, 0644);
        $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https://' : 'http://';
        $host = $_SERVER['HTTP_HOST'] ?? 'www.lokshahilivenews.com';
        if (strpos($host, 'lokshahilivenews.com') !== false) {
            $protocol = 'https://';
        }
        $fullUrl = $protocol . $host . '/uploads/' . $filename;
        echo json_encode(['success' => true, 'url' => $fullUrl, 'filename' => $filename]);
        exit;
    }

    http_response_code(500);
    echo json_encode(['error' => 'Failed to save image']);
    exit;
}

// 19. Fallback
http_response_code(404);
echo json_encode(['error' => 'Endpoint not found: ' . $route]);
