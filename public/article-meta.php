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
    'maharashtra-cabinet-major-infrastructure-decisions' => [
        'title_mr' => 'महाराष्ट्र मंत्रिमंडळाचे मोठे निर्णय: राज्यातील महत्त्वाच्या पायाभूत विकास प्रकल्पांना मंजुरी',
        'title_en' => 'Maharashtra Cabinet Approves Major Infrastructure and Agri Projects Worth ₹15,000 Crore',
        'description_mr' => 'मंत्रिमंडळाच्या बैठकीत शेतकरी आणि ग्रामीण भागातील रस्ते विकासासाठी तब्बल १५,००० कोटी रुपयांच्या निधीला मंजुरी देण्यात आली आहे.',
        'description_en' => 'Key decisions taken for farmers and rural road connectivity in the cabinet meeting.',
        'featured_image' => 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1200&q=80',
        'slug' => 'maharashtra-cabinet-major-infrastructure-decisions',
    ],
    'maharashtra-cabinet-major-infrastructure-approval' => [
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
    'baramati-agritech-summit-farmer-innovations' => [
        'title_mr' => 'बारामतीमध्ये भव्य कृषी तंत्रज्ञान प्रदर्शन; आधुनिक ठिबक सिंचन आणि ड्रोन तंत्रज्ञानाने वेधले लक्ष',
        'title_en' => 'Baramati Hosts Grand Agri-Tech Summit Showcasing Drone Spraying and Smart Drip Systems',
        'description_mr' => 'राज्यभरातील हजारो शेतकऱ्यांची उपस्थिती, कमी पाण्यात जास्त उत्पादनाचे आधुनिक तंत्रज्ञान.',
        'description_en' => 'Thousands of farmers gather at Baramati to witness next-generation farming technologies.',
        'featured_image' => 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=1200&q=80',
        'slug' => 'baramati-agritech-summit-farmer-innovations',
    ],
    'nashik-onion-market-prices-stabilize-export' => [
        'title_mr' => 'नाशिक लासलगाव बाजार समितीत कांद्याचे भाव स्थिर; निर्यात अनुदान वाढवण्याची शेतकऱ्यांची मागणी',
        'title_en' => 'Nashik Lasalgaon APMC Onion Prices Hold Steady as Export Subsidies Demanded',
        'description_mr' => 'लासलगाव बाजार समितीत कांद्याची आवक वाढली असून भावात स्थिरता दिसून येत आहे.',
        'description_en' => 'Onion arrivals in Lasalgaon market see stability with steady auction prices.',
        'featured_image' => 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=1200&q=80',
        'slug' => 'nashik-onion-market-prices-stabilize-export',
    ],
    'maharashtra-irrigation-projects-accelerated-12000-crore-funds-approved' => [
        'title_mr' => 'महाराष्ट्र सिंचन प्रकल्पांना नवसंजीवनी: १२,००० कोटींचा विशेष निधी मंजूर',
        'title_en' => 'Maharashtra Irrigation Projects Accelerated: 12,000 Crore Funds Approved',
        'description_mr' => 'राज्यातील दुष्काळग्रस्त भागातील रखडलेले प्रकल्प वेळेत पूर्ण करण्यासाठी शासनाचा मोठा निर्णय.',
        'description_en' => 'Government sanctions 12000 crore funds for completing pending water irrigation projects.',
        'featured_image' => 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80',
        'slug' => 'maharashtra-irrigation-projects-accelerated-12000-crore-funds-approved',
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
