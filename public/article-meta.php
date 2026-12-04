<?php
/**
 * Lokshahi Live News - Server-Side Dynamic Open Graph & WhatsApp Link Preview
 * Generates instant article thumbnail cards for WhatsApp, Facebook, Twitter, and social crawlers.
 */

// Always set HTTP 200 OK so link preview crawlers never reject the page
http_response_code(200);
header('HTTP/1.1 200 OK');
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: public, max-age=300, s-maxage=600');

$slug = $_GET['slug'] ?? '';
if (empty($slug)) {
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
    if (preg_match('#^/article/([^/]+)#', $path, $m)) {
        $slug = $m[1];
    }
}
$slug = urldecode(trim($slug));

$protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https://' : 'https://';
$host = $_SERVER['HTTP_HOST'] ?? 'www.lokshahilivenews.com';
$canonicalDomain = 'https://www.lokshahilivenews.com';
if (strpos($host, 'localhost') !== false || strpos($host, '127.0.0.1') !== false) {
    $canonicalDomain = 'http://' . $host;
}

$article = null;

// Search all possible SQLite database paths
$dbCandidates = [
    __DIR__ . '/api/data/news_database.db',
    __DIR__ . '/api/data/lokshahi_news.db',
    __DIR__ . '/data/news_database.db',
    __DIR__ . '/data/lokshahi_news.db',
    dirname(__DIR__) . '/data/lokshahi_news.db',
    dirname(__DIR__) . '/data/news_database.db',
    __DIR__ . '/news_database.db',
    __DIR__ . '/lokshahi_news.db',
];

if (!empty($slug)) {
    foreach ($dbCandidates as $candidate) {
        if (file_exists($candidate)) {
            try {
                $pdo = new PDO('sqlite:' . $candidate);
                $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_SILENT);
                $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

                $stmt = $pdo->prepare("
                    SELECT n.*, c.name_mr as category_name_mr, c.name_en as category_name_en 
                    FROM news_articles n 
                    LEFT JOIN categories c ON n.category_slug = c.slug 
                    WHERE (n.slug = ? OR n.id = ?) AND n.is_published = 1 
                    LIMIT 1
                ");
                $stmt->execute([$slug, $slug]);
                $found = $stmt->fetch();
                if ($found) {
                    $article = $found;
                    break;
                }
            } catch (Exception $e) {
                // Try next candidate
            }
        }
    }
}

// Embedded Fallback Articles (ensures instant metadata even on fresh installations)
$fallbackArticles = [
    'murti-baramati-burglary-case-cracked-police-arrest' => [
        'title_mr' => 'मुर्टीतील घरफोडीचा पर्दाफाश! वडगाव निंबाळकर पोलिसांची धडाकेबाज कारवाई; तीन आरोपी अटकेत!',
        'title_en' => 'Murti Burglary Case Cracked! Wadgaon Nimbalkar Police Arrest Three Accused in Major Operation',
        'description_mr' => 'सीसीटीव्ही फुटेज आणि गोपनीय माहितीच्या आधारे पोलिसांचा तपास; ५१ हजार ३०० रुपयांचा चोरीचा मुद्देमाल जप्त.',
        'description_en' => 'Wadgaon Nimbalkar police successfully cracked the burglary case in Murti, Baramati, arresting three suspects and recovering stolen property worth Rs 51,300.',
        'featured_image' => 'https://www.lokshahilivenews.com/assets/aistudio/WhatsApp_Image_2026-12-04_at_2.39.50_PM_e3e15c14.jpeg',
        'slug' => 'murti-baramati-burglary-case-cracked-police-arrest',
    ],
    'baramati-power-marathon-tribute-ajit-pawar' => [
        'title_mr' => 'दिवंगत अजितदादांच्या स्मृतींना अभिवादन; हजारो धावपटूंच्या सहभागाने बारामती पॉवर मॅरेथॉन उत्साहात संपन्न!',
        'title_en' => 'Baramati Power Marathon: Thousands of Runners Pay Tribute to Late Ajit Pawar at the 4th Edition',
        'description_mr' => 'सुनेत्रा पवार आणि कृषिमंत्री दत्तात्रय भरणे यांच्या उपस्थितीत हिरवा झेंडा दाखवून शुभारंभ; ४२ आणि २१ किलोमीटरसह फन रनला जोरदार प्रतिसाद.',
        'description_en' => 'Thousands of runners participated in the 4th Baramati Power Marathon dedicated to late Ajit Pawar.',
        'featured_image' => 'https://www.lokshahilivenews.com/assets/aistudio/WhatsApp_Image_2026-11-29_at_3.58.33_PM_cdabdd00.jpeg',
        'slug' => 'baramati-power-marathon-tribute-ajit-pawar',
    ],
    'maharashtra-cabinet-major-infrastructure-decisions' => [
        'title_mr' => 'महाराष्ट्र मंत्रिमंडळाचे मोठे निर्णय: राज्यातील महत्त्वाच्या पायाभूत विकास प्रकल्पांना मंजुरी',
        'title_en' => 'Maharashtra Cabinet Approves Major Infrastructure and Agri Projects Worth ₹15,000 Crore',
        'description_mr' => 'मंत्रिमंडळाच्या बैठकीत शेतकरी आणि ग्रामीण भागातील रस्ते विकासासाठी तब्बल १५,००० कोटी रुपयांच्या निधीला मंजुरी देण्यात आली आहे.',
        'description_en' => 'Key decisions taken for farmers and rural road connectivity in the cabinet meeting.',
        'featured_image' => 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1200&q=80',
        'slug' => 'maharashtra-cabinet-major-infrastructure-decisions',
    ],
    'pune-metro-phase-three-expansion-approved' => [
        'title_mr' => 'पुणेकरांसाठी गूड न्यूज! मेट्रोच्या तिसऱ्या टप्प्याला वेग, स्वारगेट ते कात्रज मार्गाचे काम जोरात',
        'title_en' => 'Big Boost for Pune Metro: Swargate to Katraj Underground Stretch Construction Begins',
        'description_mr' => 'पुणे शहरातील वाहतूक कोंडी लक्षात घेता स्वारगेट ते कात्रज या भुयारी मार्गाच्या कामाला गती.',
        'description_en' => 'Swargate to Katraj underground metro corridor construction work begins in top gear.',
        'featured_image' => 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80',
        'slug' => 'pune-metro-phase-three-expansion-approved',
    ],
];

if (!$article && !empty($slug) && isset($fallbackArticles[$slug])) {
    $article = $fallbackArticles[$slug];
}

// Read base index.html
$indexPath = __DIR__ . '/index.html';
if (!file_exists($indexPath)) {
    $indexPath = dirname(__DIR__) . '/dist/index.html';
}

if (!file_exists($indexPath)) {
    // Ultimate fallback if index.html is missing
    $pageTitle = 'लोकशाही LIVE NEWS - महाराष्ट्राचे अग्रगण्य डिजिटल वृत्तपत्र';
    $imageUrl = $canonicalDomain . '/logo.png';
    echo '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>' . $pageTitle . '</title>';
    echo '<meta property="og:title" content="' . $pageTitle . '">';
    echo '<meta property="og:image" content="' . $imageUrl . '">';
    echo '<meta property="og:url" content="' . $canonicalDomain . '">';
    echo '</head><body><h1>लोकशाही LIVE NEWS</h1></body></html>';
    exit;
}

$html = file_get_contents($indexPath);

if ($article) {
    $headline = !empty($article['social_title']) ? $article['social_title'] : (!empty($article['title_mr']) ? $article['title_mr'] : $article['title_en']);
    $headline = htmlspecialchars(strip_tags($headline), ENT_QUOTES, 'UTF-8');

    $description = !empty($article['social_description']) ? $article['social_description'] : (!empty($article['description_mr']) ? $article['description_mr'] : $article['description_en']);
    $description = htmlspecialchars(strip_tags($description), ENT_QUOTES, 'UTF-8');

    // Featured Image resolution
    $rawImage = !empty($article['social_image']) ? $article['social_image'] : $article['featured_image'];
    $imageUrl = trim($rawImage ?? '');
    if (empty($imageUrl)) {
        $imageUrl = $canonicalDomain . '/logo.png';
    } elseif (!preg_match('#^https?://#i', $imageUrl)) {
        $imageUrl = $canonicalDomain . '/' . ltrim($imageUrl, '/');
    }
    // Force HTTPS for non-localhost
    if (strpos($imageUrl, 'http://') === 0 && strpos($canonicalDomain, 'https://') === 0) {
        $imageUrl = 'https://' . substr($imageUrl, 7);
    }
    $escapedImageUrl = htmlspecialchars($imageUrl, ENT_QUOTES, 'UTF-8');

    $articleSlug = !empty($article['slug']) ? $article['slug'] : $slug;
    $articleUrl = $canonicalDomain . '/article/' . $articleSlug;
    $pageTitle = $headline . ' | लोकशाही LIVE NEWS';

    $imageExt = strtolower(pathinfo(parse_url($imageUrl, PHP_URL_PATH), PATHINFO_EXTENSION));
    $mimeType = 'image/jpeg';
    if ($imageExt === 'png') $mimeType = 'image/png';
    elseif ($imageExt === 'webp') $mimeType = 'image/webp';
    elseif ($imageExt === 'gif') $mimeType = 'image/gif';

    $metaBlock = '<!-- META_TAGS_START -->
    <title>' . $pageTitle . '</title>
    <meta name="description" content="' . $description . '" />
    <link rel="canonical" href="' . $articleUrl . '" />

    <!-- Open Graph / WhatsApp / Facebook Share Metadata -->
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Lokshahi Live News" />
    <meta property="og:title" content="' . $headline . '" />
    <meta property="og:description" content="' . $description . '" />
    <meta property="og:image" content="' . $escapedImageUrl . '" />
    <meta property="og:image:secure_url" content="' . $escapedImageUrl . '" />
    <meta property="og:image:alt" content="' . $headline . '" />
    <meta property="og:image:type" content="' . $mimeType . '" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:url" content="' . $articleUrl . '" />
    <meta property="og:locale" content="mr_IN" />
    <meta property="og:locale:alternate" content="en_IN" />

    <!-- Twitter / X Metadata -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="' . $headline . '" />
    <meta name="twitter:description" content="' . $description . '" />
    <meta name="twitter:image" content="' . $escapedImageUrl . '" />
    <meta name="twitter:image:alt" content="' . $headline . '" />
    <!-- META_TAGS_END -->';

    if (strpos($html, '<!-- META_TAGS_START -->') !== false && strpos($html, '<!-- META_TAGS_END -->') !== false) {
        $html = preg_replace('/<!-- META_TAGS_START -->[\s\S]*?<!-- META_TAGS_END -->/', $metaBlock, $html);
    } else {
        // Strip pre-existing metadata tags to prevent duplicates
        $html = preg_replace('/<title>[\s\S]*?<\/title>/i', '', $html);
        $html = preg_replace('/<meta\s+name=["\']description["\'][^>]*>/i', '', $html);
        $html = preg_replace('/<meta\s+property=["\']og:[^"\']*["\'][^>]*>/i', '', $html);
        $html = str_replace('<head>', "<head>\n" . $metaBlock, $html);
    }

    // Inject preloaded article payload into window object for instant React hydration
    $preloadScript = '<script>window.__PRELOADED_ARTICLE__ = ' . json_encode($article, JSON_UNESCAPED_UNICODE) . ';</script>';
    $html = str_replace('</head>', $preloadScript . "\n</head>", $html);
}

echo $html;
exit;
