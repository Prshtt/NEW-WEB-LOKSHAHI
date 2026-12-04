import { NewsArticle, Category } from '../types';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 1, slug: 'maharashtra', name_mr: 'महाराष्ट्र', name_en: 'Maharashtra', order_index: 1 },
  { id: 2, slug: 'india', name_mr: 'भारत', name_en: 'India', order_index: 2 },
  { id: 3, slug: 'politics', name_mr: 'राजकारण', name_en: 'Politics', order_index: 3 },
  { id: 4, slug: 'crime', name_mr: 'गुन्हेगारी', name_en: 'Crime', order_index: 4 },
  { id: 5, slug: 'entertainment', name_mr: 'मनोरंजन', name_en: 'Entertainment', order_index: 5 },
  { id: 6, slug: 'sports', name_mr: 'क्रीडा', name_en: 'Sports', order_index: 6 },
  { id: 7, slug: 'business', name_mr: 'व्यवसाय', name_en: 'Business', order_index: 7 },
  { id: 8, slug: 'technology', name_mr: 'तंत्रज्ञान', name_en: 'Technology', order_index: 8 },
  { id: 9, slug: 'agriculture', name_mr: 'शेती', name_en: 'Agriculture', order_index: 9 },
  { id: 10, slug: 'education', name_mr: 'शिक्षण', name_en: 'Education', order_index: 10 },
  { id: 11, slug: 'health', name_mr: 'आरोग्य', name_en: 'Health', order_index: 11 },
];

export const DEFAULT_ARTICLES: NewsArticle[] = [
  {
    id: -1,
    slug: 'murti-baramati-burglary-case-cracked-police-arrest',
    title_mr: 'मुर्टीतील घरफोडीचा पर्दाफाश! वडगाव निंबाळकर पोलिसांची धडाकेबाज कारवाई; तीन आरोपी अटकेत!',
    title_en: 'Murti Burglary Case Cracked! Wadgaon Nimbalkar Police Arrest Three Accused in Major Operation',
    description_mr: 'सीसीटीव्ही फुटेज आणि गोपनीय माहितीच्या आधारे पोलिसांचा तपास; ५१ हजार ३०० रुपयांचा चोरीचा मुद्देमाल जप्त.',
    description_en: 'Wadgaon Nimbalkar police successfully cracked the burglary case in Murti, Baramati, arresting three suspects and recovering stolen property worth Rs 51,300.',
    content_mr: `बारामती तालुक्यातील मुर्टी येथे झालेल्या घरफोडी चोरीच्या गुन्ह्याचा छडा लावण्यात वडगाव निंबाळकर पोलिसांना यश आले आहे. सीसीटीव्ही फुटेज, तांत्रिक विश्लेषण आणि गोपनीय माहितीच्या आधारे तपासाची चक्रे फिरवत पोलिसांनी या गुन्ह्यातील तीन आरोपींना अटक केली आहे. विशेष म्हणजे, आरोपींकडून चोरीस गेलेले वॉशिंग मशीन, टीव्ही, इलेक्ट्रिक शेगडीसह संसारोपयोगी साहित्य असा संपूर्ण मुद्देमाल जप्त करण्यात आला आहे.

याबाबत मिळालेल्या माहितीनुसार, मौजे मुर्टी, ता. बारामती येथील एका बंगल्यात २१ ऑक्टोबर २०२६ रोजी सायंकाळी ५ ते २२ ऑक्टोबर २०२६ रोजी सायंकाळी ५ या कालावधीत अज्ञात चोरट्यांनी घरफोडी केली होती. घरमालक मुंबई येथे राहत असल्याची माहिती मिळवून चोरट्यांनी बंगल्याच्या पाठीमागील खिडकीचे गज कापले. तसेच दरवाजाचा कडी-कोयंडा तोडून घरात प्रवेश केला. त्यानंतर बेडरूम, हॉल आणि किचनमधील वॉशिंग मशीन, टीव्ही, इलेक्ट्रिक शेगडी व इतर संसारोपयोगी साहित्य असा एकूण ५१ हजार ३०० रुपये किमतीचा मुद्देमाल चोरून नेला होता.

गुन्ह्याचा तपास करताना पोलिसांनी घटनास्थळ परिसरातील सीसीटीव्ही फुटेज तपासले. तांत्रिक विश्लेषण आणि गोपनीय माहितीच्या आधारे तपासाला दिशा मिळाली. त्यानुसार ३ नोव्हेंबर २०२६ रोजी सिद्धार्थ सोमनाथ सोनवणे (वय २४, रा. नावळी, ता. पुरंदर, जि. पुणे) याला ताब्यात घेऊन अटक करण्यात आली. त्याच्याकडे केलेल्या तपासातून मिळालेल्या माहितीच्या आधारे त्याचे साथीदार अजय अंकुश राठोड (वय २७) आणि रॉबिन शैलेंद्र राठोड (वय २५), दोघेही रा. जेजुरी, ता. पुरंदर, जि. पुणे यांना १ डिसेंबर २०२६ रोजी अटक करण्यात आली.

अटक करण्यात आलेल्या तिन्ही आरोपींकडून चोरीस गेलेले वॉशिंग मशीन, टीव्ही, इलेक्ट्रिक शेगडी आणि इतर संसारोपयोगी साहित्य असा मुद्देमाल पोलिसांनी जप्त केला आहे. त्यामुळे मुर्टी येथील घरफोडी चोरीचा गुन्हा उघडकीस आणण्यात पोलिसांना यश आले आहे.या प्रकरणी वडगाव निंबाळकर पोलीस स्टेशनमध्ये भारतीय न्याय संहिता कलम ३०५(अ), ३३१(३)(४) प्रमाणे गुन्हा दाखल करण्यात आला होता.

ही कारवाई वडगाव निंबाळकर पोलीस स्टेशनचे प्रभारी अधिकारी श्री. जीवन मोहिते यांच्या मार्गदर्शनाखाली करण्यात आली. या कारवाईत पोलीस उपनिरीक्षक राहुल साबळे, दीपक वारुळे, पोलीस हवालदार सादिक इनामदार, नितीन तांबे, किरण शेलार, दत्तात्रय शेगर तसेच पोलीस शिपाई नरेंद्र यादव, आबा जाधव, निलेश जाधव, धनंजय भोसले आणि सचिन घाडगे यांनी महत्त्वाची भूमिका बजावली.

वडगाव निंबाळकर पोलिसांनी केलेल्या या कारवाईमुळे घरफोडीच्या गुन्ह्याचा यशस्वी उलगडा झाला असून, पोलिसांच्या तपास पथकाच्या कामगिरीचे परिसरातून कौतुक होत आहे.`,
    content_en: `Baramati: Wadgaon Nimbalkar police successfully cracked the burglary case in Murti village, arresting three accused and recovering stolen home appliances worth Rs 51,300 using CCTV footage and technical analysis.`,
    category_slug: 'crime',
    category_name_mr: 'गुन्हेगारी',
    category_name_en: 'Crime',
    district: 'बारामती',
    featured_image: '/assets/aistudio/WhatsApp_Image_2026-12-04_at_2.39.50_PM_e3e15c14.jpeg',
    author_name: 'विशेष प्रतिनिधी, बारामती',
    tags: '#Baramati #MurtiBurglary #WadgaonNimbalkarPolice #CrimeNews #MaharashtraPolice #BaramatiNews #LokshahiLiveNews',
    seo_title: 'मुर्टीतील घरफोडीचा पर्दाफाश, तीन आरोपी अटकेत | Lokshahi Live News',
    seo_description: 'वडगाव निंबाळकर पोलिसांची धडाकेबाज कारवाई, ५१,३०० रुपयांचा मुद्देमाल जप्त.',
    social_title: 'मुर्टीतील घरफोडीचा पर्दाफाश! वडगाव निंबाळकर पोलिसांची कारवाई',
    social_description: 'तीन आरोपी अटकेտ, वॉशिंग मशीन व टीव्हीसह ५१,३०० रुपयांचा मुद्देमाल हस्तगत.',
    is_published: 1,
    is_breaking: 1,
    is_featured: 1,
    views_count: 4210,
    published_at: new Date().toISOString(),
  },
  {
    id: 0,
    slug: 'baramati-power-marathon-tribute-ajit-pawar',
    title_mr: 'दिवंगत अजितदादांच्या स्मृतींना अभिवादन; हजारो धावपटूंच्या सहभागाने बारामती पॉवर मॅरेथॉन उत्साहात संपन्न!',
    title_en: 'Baramati Power Marathon: Thousands of Runners Pay Tribute to Late Ajit Pawar at the 4th Edition',
    description_mr: 'सुनेत्रा पवार आणि कृषिमंत्री दत्तात्रय भरणे यांच्या उपस्थितीत हिरवा झेंडा दाखवून शुभारंभ; ४२ आणि २१ किलोमीटरसह फन रनला जोरदार प्रतिसाद.',
    description_en: 'Thousands of runners participated in the 4th Baramati Power Marathon dedicated to late Ajit Pawar, flagged off by Deputy CM Sunetra Pawar and Agriculture Minister Dattatray Bharne.',
    content_mr: `बारामती | प्रतिनिधी

बारामतीच्या क्रीडा नगरीत आयोजित चौथ्या बारामती पॉवर मॅरेथॉनला हजारो धावपटूंच्या उत्स्फूर्त सहभागामुळे उत्साहपूर्ण वातावरणात सुरुवात झाली. महाराष्ट्र राज्याच्या उपमुख्यमंत्री सुनेत्रा पवार आणि राज्याचे कृषिमंत्री दत्तात्रय भरणे यांच्या प्रमुख उपस्थितीत मान्यवरांच्या हस्ते हिरवा झेंडा दाखवून मॅरेथॉनचा शुभारंभ करण्यात आला.

यंदाच्या मॅरेथॉनमध्ये ४२ किलोमीटरची फुल मॅरेथॉन, २१ किलोमीटरची हाफ मॅरेथॉन तसेच फन रन अशा विविध प्रकारांचे आयोजन करण्यात आले होते. यामध्ये महिला, पुरुष आणि विविध वयोगटांतील हजारो धावपटूंनी उत्स्फूर्त सहभाग नोंदवत आपल्या धावण्याच्या कौशल्याचे प्रदर्शन केले. बारामतीसह विविध भागांतून आलेल्या धावपटूंमुळे संपूर्ण परिसरात क्रीडामय वातावरण निर्माण झाले.

विशेष म्हणजे, यंदाची चौथी बारामती पॉवर मॅरेथॉन दिवंगत उपमुख्यमंत्री अजितदादा पवार यांच्या स्मृतींना समर्पित करण्यात आली होती. त्यामुळे या मॅरेथॉनला केवळ क्रीडा स्पर्धेचे स्वरूप न राहता भावनिक आणि स्मरणीय स्वरूप प्राप्त झाले. मॅरेथॉनदरम्यान अजितदादांच्या आठवणींना उजाळा देत उपस्थित मान्यवर, आयोजक आणि धावपटूंनी त्यांच्या स्मृतींना अभिवादन केले.

क्रीडा, आरोग्य आणि सामाजिक एकतेचा संदेश देणाऱ्या या उपक्रमातून बारामतीची क्रीडा संस्कृती पुन्हा एकदा अधोरेखित झाली. दिवंगत अजितदादांच्या स्मृतींना अभिवादन करत हजारो धावपटूंच्या सहभागाने चौथी बारामती पॉवर मॅरेथॉन संस्मरणीय ठरली.`,
    content_en: `Baramati: The 4th Baramati Power Marathon commenced with immense enthusiasm in the sports city of Baramati, featuring thousands of runners. Deputy Chief Minister Sunetra Pawar and Agriculture Minister Dattatray Bharne flagged off the event, which included a full 42km marathon, 21km half marathon, and fun run.

This year's 4th Baramati Power Marathon was specially dedicated to the memory of late Deputy Chief Minister Ajit Dada Pawar. Participants, organizers, and dignitaries paid heartfelt tributes to Ajit Dada, recalling his visionary contributions.

Promoting sports, health, and social unity, the event once again highlighted Baramati's vibrant sports culture.`,
    category_slug: 'sports',
    category_name_mr: 'क्रीडा',
    category_name_en: 'Sports',
    district: 'बारामती',
    featured_image: '/assets/aistudio/WhatsApp_Image_2026-11-29_at_3.58.33_PM_cdabdd00.jpeg',
    author_name: 'विशेष प्रतिनिधी, बारामती',
    tags: '#BaramatiPowerMarathon #AjitPawar #SunetraPawar #Baramati #LokshahiLiveNews #Marathon2026 #RunningEvent #MaharashtraNews #SportsNews #TributeToAjitDada',
    seo_title: 'बारामती पॉवर मॅरेथॉन संपन्न | Lokshahi Live News',
    seo_description: 'सुनेत्रा पवार व कृषिमंत्री दत्तात्रय भरणे यांच्या उपस्थितीत बारामती पॉवर मॅरेथॉन उत्साहात संपन्न.',
    social_title: 'दिवंगत अजितदादांच्या स्मृतींना अभिवादन; बारामती पॉवर मॅरेथॉन संपन्न',
    social_description: 'हजारो धावपटूंच्या सहभागाने बारामतीत चौथी पॉवर मॅरेथॉन उत्साहात पार पडली.',
    is_published: 1,
    is_breaking: 1,
    is_featured: 1,
    views_count: 5420,
    published_at: new Date().toISOString(),
  },
  {
    id: 1,
    slug: 'maharashtra-cabinet-major-infrastructure-decisions',
    title_mr: 'महाराष्ट्र मंत्रिमंडळाचे मोठे निर्णय: राज्यातील महत्त्वाच्या पायाभूत विकास प्रकल्पांना मंजुरी',
    title_en: 'Maharashtra Cabinet Approves Major Infrastructure Projects Across State',
    description_mr: 'मंत्रिमंडळाच्या बैठकीत शेतकरी आणि ग्रामीण भागातील रस्ते विकासासाठी तब्बल १५,००० कोटी रुपयांच्या निधीला मंजुरी देण्यात आली आहे.',
    description_en: 'The state cabinet has greenlit Rs 15,000 crore funds for rural road development and direct farmer welfare initiatives.',
    content_mr: `मुंबई: महाराष्ट्र राज्य मंत्रिमंडळाच्या आज पार पडलेल्या महत्त्वपूर्ण बैठकीत राज्यभरातील महत्त्वाकांक्षी विकास प्रकल्पांना गती देण्यासाठी अनेक ऐतिहासिक निर्णय घेण्यात आले आहेत.

मुख्यमंत्री आणि उपमुख्यमंत्र्यांच्या उपस्थितीत झालेल्या या बैठकीत ग्रामीण भागातील रस्ते जाळे मजबूत करणे, सिंचन प्रकल्प वेळेत पूर्ण करणे आणि मराठवाडा तसेच विदर्भातील औद्योगिक वसाहतींना अतिरिक्त वीज सवलत देण्यावर शिक्कामोर्तब करण्यात आले.

प्रमुख निर्णयांचा तपशील:
१. ग्रामीण भागातील सर्व महत्त्वाच्या रस्त्यांचे रुंदीकरण आणि डांबरीकरण करण्यासाठी १५ हजार कोटी रुपयांची तरतूद.
२. शेतकऱ्यांसाठी शाश्वत सौर कृषी पंप योजनेचा दुसरा टप्पा तात्काळ सुरू करण्याचे निर्देश.
३. पुणे-नाशिक सेमी हायस्पीड रेल्वे प्रकल्पाच्या भूसंपादनास गती देण्यासाठी विशेष कक्ष स्थापन.
४. छत्रपती संभाजीनगर, नागपूर आणि बारामती येथील आरोग्य सुविधांच्या विस्तारासाठी अतिरिक्त निधी मंजूर.

या निर्णयामुळे राज्यातील ग्रामीण अर्थव्यवस्थेला मोठा हातभार लागेल असा विश्वास यावेळी व्यक्त करण्यात आला.`,
    content_en: `Mumbai: In a significant meeting held today, the Maharashtra state cabinet took landmark decisions to accelerate key development projects across the state.

Key highlights of the cabinet decisions:
1. Special allocation of Rs 15,000 crore for widening and repairing all major rural roads.
2. Immediate launch of Phase 2 of the Solar Agri-Pump Scheme for farmers.
3. Dedicated land acquisition cell for the Pune-Nashik Semi High-Speed Rail corridor.
4. Additional healthcare facility grants for Chhatrapati Sambhajinagar, Nagpur, and Baramati.

Officials expressed confidence that these decisions will provide immense impetus to the rural economy and citizen welfare.`,
    category_slug: 'maharashtra',
    category_name_mr: 'महाराष्ट्र',
    category_name_en: 'Maharashtra',
    district: 'मुंबई',
    featured_image: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1200&q=80',
    author_name: 'अतुल जोशी (विशेष प्रतिनिधी)',
    tags: 'महाराष्ट्र, मंत्रिमंडळ, विकास प्रकल्प, मुंबई',
    seo_title: 'महाराष्ट्र मंत्रिमंडळाचे मोठे निर्णय | Lokshahi Live News',
    seo_description: 'मंत्रिमंडळाच्या बैठकीत शेतकरी आणि ग्रामीण रस्ते विकासासाठी १५,००० कोटी मंजूर.',
    is_published: 1,
    is_breaking: 1,
    is_featured: 1,
    views_count: 3845,
    published_at: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 2,
    slug: 'pune-metro-phase-three-expansion-approved',
    title_mr: 'पुणेकरांसाठी गूड न्यूज! मेट्रोच्या तिसऱ्या टप्प्याला वेग, स्वारगेट ते कात्रज मार्गाचे काम जोरात',
    title_en: 'Big Boost for Pune Metro: Swargate to Katraj Underground Stretch Construction Begins',
    description_mr: 'पुणे शहरातील वाढती वाहतूक कोंडी लक्षात घेता स्वारगेट ते कात्रज या भुयारी मार्गाच्या कामाला अधिक गती देण्याचे आदेश प्रशासनाने दिले आहेत.',
    description_en: 'To curb traffic congestion in southern Pune, authorities have fast-tracked civil work on the crucial Swargate to Katraj underground metro corridor.',
    content_mr: `पुणे: पुणे शहर आणि पिंपरी-चिंचवड मधील नागरिकांसाठी अत्यंत दिलासादायक बातमी समोर आली आहे. पुणे मेट्रोच्या स्वारगेट ते कात्रज या सुमारे ५.४ किलोमीटर लांबीच्या भूमिगत मेट्रो मार्गाच्या कामाला वेग आला आहे.

महामेट्रोच्या अधिकाऱ्यांनी दिलेल्या माहितीनुसार, या मार्गावर पद्मावती, धनकवडी आणि कात्रज अशी तीन महत्त्वाची स्थानके असणार आहेत. या विस्तारामुळे सातारा रस्त्यावरील वाहतूक कोंडी मोठ्या प्रमाणावर कमी होणार असून लाखो प्रवाशांचा दररोजचा प्रवासाचा वेळ वाचणार आहे.

पुणे महापालिका आयुक्त आणि जिल्हाधिकाऱ्यांनी संयुक्त बैठक घेऊन भुयारी कामासाठीच्या सुरक्षेचा आढावा घेतला असून नागरिकांना कमीत कमी त्रास होईल अशा पद्धतीने कामाचे नियोजन करण्यात येत आहे.`,
    content_en: `Pune: Great news for commuters in Pune as construction work on the 5.4 km underground metro corridor between Swargate and Katraj has commenced in top gear.

According to Maha Metro officials, the route will feature three key underground stations at Padmavati, Dhanakawadi, and Katraj. This expansion is slated to alleviate daily traffic bottlenecks on Satara Road and save thousands of commuters crucial travel time.`,
    category_slug: 'maharashtra',
    category_name_mr: 'महाराष्ट्र',
    category_name_en: 'Maharashtra',
    district: 'पुणे',
    featured_image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80',
    author_name: 'सचिन कुलकर्णी',
    tags: 'पुणे, पुणे मेट्रो, वाहतूक, स्वारगेट, कात्रज',
    seo_title: 'पुणे मेट्रो स्वारगेट ते कात्रज मार्ग अपडेट | Lokshahi Live News',
    seo_description: 'पुणे मेट्रोच्या तिसऱ्या टप्प्याला गती, कात्रज भुयारी मार्गाचे काम सुरू.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 1,
    views_count: 2495,
    published_at: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: 3,
    slug: 'baramati-agritech-summit-farmer-innovations',
    title_mr: 'बारामतीमध्ये भव्य कृषी तंत्रज्ञान प्रदर्शन; आधुनिक ठिबक सिंचन आणि ड्रोन तंत्रज्ञानाने वेधले लक्ष',
    title_en: 'Baramati Hosts Grand Agri-Tech Summit Showcasing Drone Spraying and Smart Drip Systems',
    description_mr: 'राज्यभरातील हजारो शेतकऱ्यांनी प्रदर्शनाला भेट दिली असून कमी पाण्यात जास्त उत्पादनाचे आधुनिक तंत्रज्ञान सादर करण्यात आले.',
    description_en: 'Thousands of farmers across Maharashtra gathered at Baramati to witness next-generation water-saving smart sensors and agricultural drone demonstrations.',
    content_mr: `बारामती: कृषी क्षेत्रात आधुनिक तंत्रज्ञानाचा वापर वाढवून शेतकऱ्यांचे उत्पन्न दुप्पट करण्याच्या उद्देशाने बारामती कृषी विज्ञान केंद्रात तीन दिवसीय भव्य राष्ट्रीय कृषी तंत्रज्ञान प्रदर्शनाचे आयोजन करण्यात आले आहे.

या प्रदर्शनात सौरऊर्जेवर चालणाऱ्या स्वयंचलित सिंचन प्रणाली, कीड नियंत्रणासाठी अत्याधुनिक कृषी ड्रोन आणि माती परीक्षण करणाऱ्या पोर्टेबल उपकरणांचे थेट प्रात्यक्षिक दाखवण्यात आले. परिसरातील शेतकरी उत्पादक कंपन्यांनी (FPO) थेट सेंद्रिय उत्पादनांचे दालनही उभारले आहे.

शेतकऱ्यांनी या आधुनिक तंत्रज्ञानाचा अवलंब करून उत्पादन खर्च कमी करावा आणि बाजारातील मागणीनुसार फळबागा व भाजीपाला पिकांची लागवड करावी, असा सल्ला तज्ज्ञांनी दिला.`,
    content_en: `Baramati: A grand 3-day national agricultural technology exhibition opened at the Krishi Vigyan Kendra in Baramati, focusing on cutting-edge innovations to empower farmers.

Live demonstrations of solar automated irrigation, precision crop-spraying drones, and handheld soil diagnostic kits attracted massive footfall from farming communities across western Maharashtra.`,
    category_slug: 'agriculture',
    category_name_mr: 'शेती',
    category_name_en: 'Agriculture',
    district: 'बारामती',
    featured_image: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=1200&q=80',
    author_name: 'प्रशांत गायकवाड',
    tags: 'शेती, बारामती, ड्रोन, कृषी प्रदर्शन, शेतकरी',
    seo_title: 'बारामती कृषी तंत्रज्ञान प्रदर्शन | Lokshahi Live News',
    seo_description: 'बारामतीत कृषी तंत्रज्ञान प्रदर्शन संपन्न, ड्रोन व ठिबक तंत्रज्ञानाचे प्रात्यक्षिक.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 1,
    views_count: 1855,
    published_at: new Date(Date.now() - 3600000 * 7).toISOString(),
  },
  {
    id: 4,
    slug: 'nashik-onion-market-prices-stabilize',
    title_mr: 'नाशिक: लासलगाव बाजार समितीत कांद्याचे भाव सुधारले; शेतकऱ्यांना दिलासा',
    title_en: 'Nashik: Onion Prices Stabilize at Lasalgaon APMC, Relief for Onion Growers',
    description_mr: 'निर्यात नियमांमध्ये शिथिलता आल्यानंतर देशातील सर्वात मोठ्या कांदा बाजारात आवक आणि दरात समतोल दिसून आला.',
    description_en: 'Following positive export policy updates, onion arrivals and wholesale rates have improved at Lasalgaon market committee.',
    content_mr: `नाशिक: आशिया खंडातील कांद्याची सर्वात मोठी बाजारपेठ समजल्या जाणाऱ्या लासलगाव कृषी उत्पन्न बाजार समितीत आज कांद्याच्या दरात प्रति क्विंटल २०० ते ३०० रुपयांची सुधारणा पाहायला मिळाली.

गेल्या काही दिवसांपासून दरात होणाऱ्या घसरणीमुळे कांदा उत्पादक शेतकरी चिंतेत होते. मात्र नव्या निर्यातीची मागणी सुरू झाल्यामुळे बाजारात खरेदीदारांचा उत्साह वाढला असून प्रतवारीनुसार चांगल्या प्रतीच्या उन्हाळी कांद्याला समाधानकारक भाव मिळत आहे.`,
    content_en: `Nashik: Asia's premier wholesale onion trading hub at Lasalgaon recorded a steady price uptick of Rs 200-300 per quintal today, providing much needed respite to onion cultivators.`,
    category_slug: 'agriculture',
    category_name_mr: 'शेती',
    category_name_en: 'Agriculture',
    district: 'नाशिक',
    featured_image: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=1200&q=80',
    author_name: 'दीपक शिंदे',
    tags: 'नाशिक, लासलगाव, कांदा, शेती, बाजार समिती',
    seo_title: 'नाशिक लासलगाव कांदा बाजार भाव | Lokshahi Live News',
    seo_description: 'लासलगाव बाजार समितीत कांद्याचे दर स्थिर, शेतकऱ्यांना दिलासा.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 0,
    views_count: 1425,
    published_at: new Date(Date.now() - 3600000 * 10).toISOString(),
  },
  {
    id: 5,
    slug: 'india-gdp-growth-manufacturing-exports',
    title_mr: 'भारताच्या अर्थव्यवस्थेची भरारी: उत्पादन आणि तंत्रज्ञान क्षेत्रात देशाचा जागतिक दबदबा वाढला',
    title_en: 'Indian Economy Soars: Manufacturing and Tech Exports Drive Record Momentum',
    description_mr: 'जागतिक पतमानांकन संस्थांनी भारताचा चालू वर्षातील विकास दर ७ टक्क्यांपेक्षा जास्त राहण्याचा अंदाज वर्तवला आहे.',
    description_en: 'Leading global credit rating agencies forecast India to maintain an impressive growth trajectory exceeding 7% this fiscal year.',
    content_mr: `नवी दिल्ली: भारताच्या अर्थव्यवस्थेने पुन्हा एकदा जागतिक पातळीवर आपली मजबूत स्थिती सिद्ध केली आहे. इलेक्ट्रॉनिक्स उत्पादन, ऑटोमोबाईल आणि सौर ऊर्जा घटकांच्या निर्यातीत झालेल्या भरघोस वाढीमुळे देशाच्या सकल राष्ट्रीय उत्पादनात (GDP) सातत्याने सकारात्मक वाढ नोंदवली जात आहे.

रिझर्व्ह बँकेच्या अहवालानुसार, देशांतर्गत मागणी स्थिर राहिल्याने आणि महागाई आटोक्यात असल्याने भारतीय बाजारपेठ आंतरराष्ट्रीय गुंतवणूकदारांसाठी सर्वाधिक पसंतीचे केंद्र ठरत आहे.`,
    content_en: `New Delhi: The Indian economy continues to exhibit resilient momentum on global indices, bolstered by expansive surges in high-tech electronics manufacturing and renewable components export.`,
    category_slug: 'business',
    category_name_mr: 'व्यवसाय',
    category_name_en: 'Business',
    district: 'नवी दिल्ली',
    featured_image: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=1200&q=80',
    author_name: 'आदित्य मेहता',
    tags: 'भारत, अर्थव्यवस्था, व्यवसाय, GDP, उत्पादन',
    seo_title: 'भारतीय अर्थव्यवस्थेची जोरदार घौडदौड | Lokshahi Live News',
    seo_description: 'उत्पादन आणि तंत्रज्ञानाच्या जोरावर भारताचा विकास दर ७ टक्क्यांवर पोहोचण्याचा अंदाज.',
    is_published: 1,
    is_breaking: 1,
    is_featured: 0,
    views_count: 3105,
    published_at: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
  {
    id: 6,
    slug: 'cricket-india-thrills-in-t20-series-opener',
    title_mr: 'रोमांचक सामन्यात भारताचा दणदणीत विजय! युवा फलंदाजांच्या फटकेबाजीने सामन्यात मिळवला विजय',
    title_en: 'India Triumphs in Nail-Biting T20 Thriller Led by Youthful Power Hitting',
    description_mr: 'शेवटच्या षटकात अटीतटीच्या लढतीत भारतीय संघाने विजय खेचून आणला; कर्णधाराचे नाबाद अर्धशतक ठरले निर्णायक.',
    description_en: 'A composed finish in the final over sealed a memorable triumph for the Men in Blue, underscored by sensational all-round heroics.',
    content_mr: `वानखेडे स्टेडियम, मुंबई: टी-२० मालिकेच्या पहिल्याच सामन्यात भारतीय क्रिकेट संघाने शानदार खेळाचे प्रदर्शन करत थरारक विजय मिळवला.

नाणेफेक जिंकून प्रथम फलंदाजी करणाऱ्या पाहुण्या संघाने उभारलेल्या आव्हानात्मक धावसंख्येचा पाठलाग करताना भारताची सुरुवात अडखळती झाली. मात्र मधल्या फळीतील खेळाडूंनी आक्रमक भागीदारी रचून सामन्यावर नियंत्रण मिळवले. शेवटच्या चेंडूवर आवश्यक असलेल्या धावा काढून भारताने विजय साजरा केला.`,
    content_en: `Wankhede Stadium, Mumbai: Team India kicked off their international T20 series with an electrifying victory before an ecstatic home crowd, chasing down a challenging target in a last-over thriller.`,
    category_slug: 'sports',
    category_name_mr: 'क्रीडा',
    category_name_en: 'Sports',
    district: 'मुंबई',
    featured_image: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1200&q=80',
    author_name: 'मंदार साळुंखे',
    tags: 'क्रीडा, क्रिकेट, भारत, विजय, टी२०',
    seo_title: 'भारताचा क्रिकेट सामन्यात रोमहर्षक विजय | Lokshahi Live News',
    seo_description: 'शेवटच्या चेंडूपर्यंत रंगलेल्या सामन्यात भारताचा दणदणीत विजय.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 0,
    views_count: 4215,
    published_at: new Date(Date.now() - 3600000 * 15).toISOString(),
  },
  {
    id: 7,
    slug: 'marathi-cinema-international-award-nomination',
    title_mr: 'मराठी सिनेसृष्टीचा आंतरराष्ट्रीय सन्मान! मराठी चित्रपटाला आंतरराष्ट्रीय चित्रपट महोत्सवात मानाचे नामांकन',
    title_en: 'Marathi Cinema Strikes Gold: Acclaimed Indie Feature Nominated at Global Film Festival',
    description_mr: 'महाराष्ट्राच्या ग्रामीण जीवन आणि मानवी संघर्षावर भाष्य करणाऱ्या चित्रपटाला कान महोत्सवात समीक्षकांची उत्स्फूर्त दाद.',
    description_en: 'Highlighting raw emotional depth and rural Maharashtrian cultural fabric, the independent feature earned standing ovations overseas.',
    content_mr: `पुणे/पॅरिस: मराठी चित्रपटसृष्टीने पुन्हा एकदा जागतिक पातळीवर आपल्या कसदार अभिनयाचा आणि संवेदनशील दिग्दर्शनाचा ठसा उमटवला आहे. आंतरराष्ट्रीय चित्रपट महोत्सवात भारतीय प्रतिनिधी म्हणून निवडलेल्या मराठी चित्रपटाला सर्वोत्कृष्ट दिग्दर्शन आणि पटकथा या दोन्ही विभागांमध्ये नामांकन प्राप्त झाले आहे.

चित्रपटाचे दिग्दर्शक आणि कलाकारांवर सध्या देशभरातून कौतुकाचा वर्षाव होत आहे. चित्रपट लवकरच महाराष्ट्रातील चित्रपटगृहांमध्ये प्रदर्शित करण्यात येणार असल्याची माहिती निर्मात्यांनी दिली आहे.`,
    content_en: `Pune/Paris: Raising the benchmark for regional cinematic brilliance, the Marathi feature film captured rave reviews and official competition nominations at the international film festival today.`,
    category_slug: 'entertainment',
    category_name_mr: 'मनोरंजन',
    category_name_en: 'Entertainment',
    district: 'पुणे',
    featured_image: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80',
    author_name: 'प्रिया सरपोतदार',
    tags: 'मनोरंजन, मराठी चित्रपट, पुरस्कार, सिनेमा',
    seo_title: 'मराठी चित्रपटाला आंतरराष्ट्रीय गौरव | Lokshahi Live News',
    seo_description: 'आंतरराष्ट्रीय चित्रपट महोत्सवात मराठी चित्रपटाचा झेंडा फडकला.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 0,
    views_count: 1985,
    published_at: new Date(Date.now() - 3600000 * 18).toISOString(),
  },
  {
    id: 8,
    slug: 'maharashtra-board-ssc-hsc-exam-reforms',
    title_mr: 'दहावी-बारावी परीक्षा पद्धतीत मोठे बदल; राज्य शिक्षण मंडळाचा विद्यार्थ्यांच्या हिताचा निर्णय',
    title_en: 'Maharashtra State Board Introduces Progressive Reforms for SSC and HSC Examinations',
    description_mr: 'विद्यार्थ्यांचा मानसिक ताण कमी करण्यासाठी प्रात्यक्षिक गुणांचे फेरनियोजन आणि उत्तरपत्रिका तपासणीसाठी संगणकीय प्रणाली लागू होणार.',
    description_en: 'Aiming to alleviate examination stress, the Maharashtra State Board has revised internal evaluation patterns and digitized result workflows.',
    content_mr: `पुणे: महाराष्ट्र राज्य माध्यमिक आणि उच्च माध्यमिक शिक्षण मंडळाने (SSC-HSC Board) आगामी शैक्षणिक सत्रापासून परीक्षा पद्धतीत अनेक महत्त्वपूर्ण सुधारणा जाहीर केल्या आहेत.

नवीन धोरणानुसार, विद्यार्थ्यांच्या व्यावहारिक कौशल्यांना अधिक गुण दिले जातील. तसेच प्रश्नपत्रिकेचे स्वरूप संकल्पनांवर आधारित (Concept-oriented) ठेवण्यात येणार असून पाठांतरापेक्षा आकलनावर भर दिला जाईल.`,
    content_en: `Pune: The Maharashtra State Board of Secondary and Higher Secondary Education announced crucial procedural updates designed to evaluate student potential constructively while easing exam stress.`,
    category_slug: 'education',
    category_name_mr: 'शिक्षण',
    category_name_en: 'Education',
    district: 'पुणे',
    featured_image: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=80',
    author_name: 'अनिकेत जोशी',
    tags: 'शिक्षण, दहावी, बारावी, बोर्ड परीक्षा, सुधारणा',
    seo_title: 'दहावी-बारावी परीक्षा पद्धतीत मोठे बदल | Lokshahi Live News',
    seo_description: 'राज्य शिक्षण मंडळाने परीक्षा पद्धतीत केले महत्त्वाचे बदल.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 0,
    views_count: 2755,
    published_at: new Date(Date.now() - 3600000 * 22).toISOString(),
  },
  {
    id: 9,
    slug: 'ai-revolution-indian-tech-startups',
    title_mr: 'भारतातील कृत्रिम बुद्धिमत्ता (AI) क्षेत्राचा विस्तार: पुणे आणि बंगळुरूमध्ये विक्रमी स्टार्टअप गुंतवणूक',
    title_en: 'AI Revolution Across Indian Tech Hubs: Pune & Bengaluru Draw Record Venture Funding',
    description_mr: 'भारतीय भाषांमध्ये संवाद साधणाऱ्या नव्या जनरेटिव्ह AI मॉडेल्ससाठी जगभरातून कोट्यवधी डॉलर्सची गुंतवणूक दाखल.',
    description_en: 'Deep-tech startups developing multilingual Indic LLMs have secured record seed rounds from international venture funds.',
    content_mr: `पुणे: तंत्रज्ञान क्षेत्रात कृत्रिम बुद्धिमत्ता (AI) चे वारे वेगाने वाहत असताना भारतीय स्टार्टअप्सने आघाडी घेतली आहे. स्थानिक भाषांमध्ये काम करू शकणाऱ्या एआय टूल्सची निर्मिती करणाऱ्या पुणे आणि बंगळुरू येथील स्टार्टअपनी कोट्यवधी डॉलर्सचा निधी उभारला आहे.

या तंत्रज्ञानामुळे शेती, आरोग्य आणि ई-गव्हर्नन्स या क्षेत्रांमध्ये नागरिकांना मराठी आणि इतर प्रादेशिक भाषांमध्ये थेट माहिती मिळवणे सोपे होणार आहे.`,
    content_en: `Pune: Driven by rising global interest in localized artificial intelligence architectures, Indian deep-tech ventures headquartered in Pune and Bengaluru have pulled historic venture financing.`,
    category_slug: 'technology',
    category_name_mr: 'तंत्रज्ञान',
    category_name_en: 'Technology',
    district: 'पुणे',
    featured_image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
    author_name: 'रोहित सावंत',
    tags: 'तंत्रज्ञान, AI, स्टार्टअप, पुणे, गुंतवणूक',
    seo_title: 'भारतातील AI स्टार्टअप्सची भरारी | Lokshahi Live News',
    seo_description: 'स्थानिक भाषांमधील AI साधनांसाठी भारतीय स्टार्टअपने उभारला मोठा निधी.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 0,
    views_count: 1645,
    published_at: new Date(Date.now() - 3600000 * 26).toISOString(),
  },
  {
    id: 10,
    slug: 'ayurveda-modern-health-wellness-revolution',
    title_mr: 'आरोग्य वार्ता: ऋतू बदलात रोगप्रतिकारशक्ती कशी वाढवाल? तज्ज्ञ डॉक्टरांचा बहुमूल्य सल्ला',
    title_en: 'Health Alert: Proven Expert Guidance on Boosting Immunity During Seasonal Transitions',
    description_mr: 'हवामानातील बदलांमुळे होणारे सर्दी, ताप आणि अॅलर्जीपासून बचाव करण्यासाठी नैसर्गिक जीवनशैली आणि सकस आहाराचे महत्त्व.',
    description_en: 'Medical specialists share practical nutrition and lifestyle guidelines to shield families from seasonal viral infections.',
    content_mr: `छत्रपती संभाजीनगर: हवामानातील बदलांमुळे साथीचे आजार पसरण्याची शक्यता लक्षात घेऊन आरोग्य विभागाने नागरिकांना सतर्कतेचा इशारा दिला आहे.

तज्ज्ञ डॉक्टरांच्या मते, आहारात हळद, आले, तुळस आणि आवळा यांसारख्या रोगप्रतिकारशक्ती वाढवणाऱ्या घटकांचा नियमित समावेश केल्यास मौसमी संसर्गापासून नैसर्गिकरीत्या बचाव करता येतो. दररोज किमान ३० मिनिटे हलका व्यायाम आणि पुरेशी झोप शरीराची प्रतिकारशक्ती उत्तम ठेवण्यास मदत करते.`,
    content_en: `Chhatrapati Sambhajinagar: With shifting climate conditions, medical experts emphasize proactive dietary hygiene and immunity-strengthening habits to fend off seasonal flu.`,
    category_slug: 'health',
    category_name_mr: 'आरोग्य',
    category_name_en: 'Health',
    district: 'छत्रपती संभाजीनगर',
    featured_image: 'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&w=1200&q=80',
    author_name: 'डॉ. शुभांगी कुलकर्णी',
    tags: 'आरोग्य, जीवनशैली, प्रतिकारशक्ती, आहार',
    seo_title: 'ऋतू बदलात आरोग्य कसे सांभाळायचे | Lokshahi Live News',
    seo_description: 'मौसमी आजारांपासून संरक्षणासाठी तज्ज्ञांचा बहुमूल्य आरोग्य सल्ला.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 0,
    views_count: 2115,
    published_at: new Date(Date.now() - 3600000 * 30).toISOString(),
  },
  {
    id: 11,
    slug: 'nagpur-metro-phase-two-work-speeded-up',
    title_mr: 'नागपूर: मिहान आणि औद्योगिक परिसराला जोडणाऱ्या मेट्रोच्या दुसऱ्या टप्प्याला गती',
    title_en: 'Nagpur: Metro Phase 2 Link to MIHAN and Industrial Hubs Accelerated',
    description_mr: 'विदर्भातील दळणवळणाला नवा वेग देणाऱ्या नागपूर मेट्रोच्या दुसऱ्या टप्प्याचे काम वेगाने सुरू असून लवकरच चाचणी होणार.',
    description_en: 'Construction of Nagpur Metro Phase 2 connecting key industrial hubs in MIHAN enters decisive completion phase.',
    content_mr: `नागपूर: उपराजधानी नागपूरच्या सर्वांगीण विकासासाठी अत्यंत महत्त्वाच्या ठरणाऱ्या नागपूर मेट्रो फेज २ च्या कामांनी आता वेग घेतला आहे. मिहान आणि बुटीबोरी औद्योगिक वसाहतीला शहराच्या मध्यवर्ती भागाशी जोडणाऱ्या या मार्गामुळे विदर्भातील हजारो नोकरदार आणि कामगारांना सुरक्षित आणि वेगवान प्रवासाची सुविधा मिळणार आहे.`,
    content_en: `Nagpur: Construction work on Nagpur Metro Phase 2 has picked up significant speed, connecting MIHAN and surrounding industrial sectors with the heart of Nagpur city.`,
    category_slug: 'maharashtra',
    category_name_mr: 'महाराष्ट्र',
    category_name_en: 'Maharashtra',
    district: 'नागपूर',
    featured_image: 'https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=1200&q=80',
    author_name: 'प्रमोद वानखेडे',
    tags: 'नागपूर, मेट्रो, मिहान, विदर्भ, विकास',
    seo_title: 'नागपूर मेट्रो फेज २ काम प्रगतीपथावर | Lokshahi Live News',
    seo_description: 'मिहान आणि बुटीबोरीला जोडणाऱ्या नागपूर मेट्रोचे काम वेगात.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 0,
    views_count: 1725,
    published_at: new Date(Date.now() - 3600000 * 34).toISOString(),
  },
  {
    id: 12,
    slug: 'kolhapur-sugar-factories-crushing-season-record',
    title_mr: 'कोल्हापूर: यंदाच्या ऊस गाळप हंगामात साखर कारखान्यांची विक्रमी कामगिरी',
    title_en: 'Kolhapur: Sugar Mills Register Record Cane Crushing and Sugar Recovery This Season',
    description_mr: 'जिल्ह्यातील साखर कारखान्यांनी शेतकऱ्यांना वेळेत FRP रक्कम जमा केली असून उत्पादनात नवा उच्चांक गाठला.',
    description_en: 'Sugar mills across Kolhapur district achieved superior sugar recovery percentages while ensuring timely FRP payments to farmers.',
    content_mr: `कोल्हापूर: पश्चिम महाराष्ट्रातील ऊस पट्ट्यात यंदाचा साखर हंगाम शेतकऱ्यांसाठी लाभदायक ठरत आहे. कोल्हापूर जिल्ह्यातील बहुतांश सहकारी आणि खाजगी साखर कारखान्यांनी वेळेपूर्वी गाळपाचे उद्दिष्ट साध्य केले असून उच्च दर्जाच्या साखर उताऱ्यामुळे शेतकऱ्यांना विक्रमी दर देणे शक्य झाले आहे.`,
    content_en: `Kolhapur: The ongoing sugarcane crushing season in Kolhapur district has brought cheering dividends for farmers, with mills reporting high recovery yields.`,
    category_slug: 'agriculture',
    category_name_mr: 'शेती',
    category_name_en: 'Agriculture',
    district: 'कोल्हापूर',
    featured_image: 'https://images.unsplash.com/photo-1595974482597-4b8da8879bc5?auto=format&fit=crop&w=1200&q=80',
    author_name: 'सुनील पाटील',
    tags: 'कोल्हापूर, ऊस, साखर कारखाने, शेती, पश्चिम महाराष्ट्र',
    seo_title: 'कोल्हापूर साखर हंगाम अपडेट | Lokshahi Live News',
    seo_description: 'कोल्हापूर जिल्ह्यातील साखर कारखान्यांचे विक्रमी गाळप.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 0,
    views_count: 1395,
    published_at: new Date(Date.now() - 3600000 * 38).toISOString(),
  },
  {
    id: 13,
    slug: 'pune-cyber-police-busts-interstate-digital-arrest-gang',
    title_mr: 'पुणे सायबर पोलिसांची मोठी कारवाई! "डिजिटल अरेस्ट"च्या नावाखाली कोट्यवधींची फसवणूक करणारी टोळी जेरबंद',
    title_en: 'Pune Cyber Police Busts Interstate Digital Arrest Cyber Fraud Syndicate',
    description_mr: 'सीबीआय आणि मुंबई पोलिसांचे खोटे अधिकारी बनून ज्येष्ठ नागरिकांना धमकावणाऱ्या ५ आंतरराज्यीय सायबर भामट्यांना अटक करण्यात आली.',
    description_en: 'Pune Cyber Crime branch arrests 5 interstate fraudsters who siphoned off crores from senior citizens posing as bogus CBI officers.',
    content_mr: `पुणे: देशभरात खळबळ माजवणाऱ्या "डिजिटल अरेस्ट" सायबर फसवणुकीच्या आंतरराज्यीय रॅकेटचा पुणे पोलिसांच्या सायबर गुन्हे शाखेने पर्दाफाश केला आहे. या कारवाईत पोलिसांनी मुख्य सूत्रधारासह पाच जणांना अटक केली असून त्यांच्याकडून लॅपटॉप, ५० हून अधिक सिमकार्ड, बँक पासबुक आणि रोकड जप्त करण्यात आली आहे.

सायबर पोलिसांच्या माहितीनुसार, आरोपी स्वतःला सीबीआय, कस्टम्स आणि मुंबई सायबर क्राईमचे वरिष्ठ अधिकारी असल्याचे भासवत नागरिकांना व्हिडिओ कॉल करायचे. तुमच्या बँक खात्यातून मनी लाँड्रिंग झाले असून तात्काळ तपासणीसाठी पैसे पाठवा अन्यथा अटक केली जाईल, अशी भीती दाखवून पैसे उकळले जात होते.

पुण्यातील एका ज्येष्ठ नागरिकाची तब्बल १ कोटी ४० लाख रुपयांची फसवणूक झाल्यानंतर पोलिसांनी तांत्रिक तपासाची चक्रे वेगाने फिरवून या टोळीचा छडा लावला. पुणे पोलीस आयुक्तांनी नागरिकांना आवाहन केले आहे की कायद्यात "डिजिटल अरेस्ट" अशी कोणतीही तरतूद नाही. असा कॉल आल्यास तात्काळ १९३० या सायबर हेल्पलाईनवर तक्रार करावी.`,
    content_en: `Pune: The Pune Cyber Crime Branch has busted a sophisticated interstate cyber syndicate involved in multiple "digital arrest" extortion schemes. Five key operatives were arrested with dozens of high-end mobile phones, forged credentials, and cloned bank accounts seized.

Police officials revealed that the syndicate targeted elderly residents through fake video calls posing as senior CBI and Enforcement Directorate officials. Victims were coerced under threat of immediate arrest into transferring large sums to dummy accounts.

The operation succeeded after months of tracking technical trails. Police authorities reiterated that law enforcement agencies never conduct arrests or investigations via Skype or WhatsApp video calls.`,
    category_slug: 'crime',
    category_name_mr: 'गुन्हेगारी',
    category_name_en: 'Crime',
    district: 'पुणे',
    featured_image: 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&w=1200&q=80',
    author_name: 'महेश गायकवाड (गुन्हे प्रतिनिधी)',
    tags: 'पुणे, गुन्हेगारी, सायबर क्राईम, डिजिटल अरेस्ट, पोलीस कारवाई',
    seo_title: 'पुणे सायबर पोलिसांची मोठी कारवाई | Lokshahi Live News',
    seo_description: 'पुणे पोलिसांकडून डिजिटल अरेस्ट रॅकेटचा पर्दाफाश, ५ भामट्यांना अटक.',
    social_title: 'पुणे सायबर पोलिसांची मोठी कारवाई! "डिजिटल अरेस्ट" टोळी जेरबंद',
    social_description: 'सीबीआयच्या नावाखाली कोट्यवधींची फसवणूक करणारे आंतरराज्यीय भामटे पुण्यात गजाआड.',
    is_published: 1,
    is_breaking: 1,
    is_featured: 1,
    views_count: 4890,
    published_at: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
  {
    id: 14,
    slug: 'thane-crime-branch-unearths-counterfeit-gold-mortgage-racket',
    title_mr: 'ठाणे गुन्हे शाखेचा दणका: बनावट सोन्यावर बँकांकडून कोट्यवधींचे कर्ज लाटणारी टोळी गजाआड, २ किलो बनावट दागिने जप्त',
    title_en: 'Thane Crime Branch Unearths High-Profile Counterfeit Gold Loan Racket',
    description_mr: 'विविध वित्तीय संस्था आणि सहकारी बँकांना गंडा घालणाऱ्या सराईत आरोपींच्या मुसक्या आवळल्या असून मुख्य सूत्रधार ताब्यात.',
    description_en: 'Thane police uncover large-scale financial fraud involving spurious gold pledged across multiple cooperative banks.',
    content_mr: `ठाणे: राष्ट्रीयीकृत आणि सहकारी बँकांमध्ये बनावट सोन्याचे दागिने गहाण ठेवून कोट्यवधी रुपयांचे कर्ज लाटणाऱ्या एका आंतरजिल्हा टोळीचा ठाणे गुन्हे अन्वेषण शाखेने पर्दाफाश केला आहे.

या कारवाईत पोलिसांनी तिघांना अटक केली असून त्यांच्या ताब्यातून सुमारे २ किलो बनावट सोन्याचे दागिने आणि नामांकित हॉलमार्क बनावट शिक्के हस्तगत केले आहेत. आरोपींनी नामांकित सराफांच्या बनावट पावत्या तयार करून बँकेच्या व्हॅल्युअरशी हातमिळवणी करून कर्ज उचलल्याचे प्राथमिक तपासात उघड झाले आहे.

गुन्हे शाखेचे उपायुक्त यांनी सांगितले की, या टोळीने ठाणे, कल्याण, नवी मुंबई आणि पालघर परिसरातील सुमारे ७ बँकांना गंडा घातला आहे. या प्रकरणाची व्याप्ती मोठी असून आणखी काही बँक कर्मचाऱ्यांची चौकशी सुरू आहे.`,
    content_en: `Thane: The Crime Branch has cracked a multi-crore gold loan fraud nexus involving spurious gold jewelry pledged with nationalized and urban cooperative banks.

Detectives seized nearly 2 kilograms of high-grade copper ornaments coated with thin gold foil alongside forged hallmarking stamps. Further investigation is underway across Thane and Navi Mumbai jurisdictions.`,
    category_slug: 'crime',
    category_name_mr: 'गुन्हेगारी',
    category_name_en: 'Crime',
    district: 'ठाणे',
    featured_image: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80',
    author_name: 'प्रशांत कांबळे',
    tags: 'ठाणे, गुन्हेगारी, बँक फसवणूक, बनावट सोने, पोलीस',
    seo_title: 'ठाणे गुन्हे शाखा कारवाई: बनावट सोने कर्ज रॅकेट उघडकीस',
    seo_description: 'ठाण्यात बनावट सोन्यावर कर्ज लाटणारी टोळी गजाआड.',
    social_title: 'ठाणे गुन्हे शाखेचा दणका: बनावट सोन्यावर कर्ज लाटणारी टोळी गजाआड',
    social_description: '२ किलो बनावट दागिन्यांसह आरोपींना पोलिसांनी बेड्या ठोकल्या.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 1,
    views_count: 2740,
    published_at: new Date(Date.now() - 3600000 * 8).toISOString(),
  },
  {
    id: 15,
    slug: 'mumbai-anti-narcotics-cell-seizure-worth-fifteen-crores',
    title_mr: 'मुंबई अमली पदार्थ विरोधी पथकाची आंतरराष्ट्रीय ड्रग्ज रॅकेटवर धडक कारवाई; १५ कोटींचा मुद्देमाल हस्तगत',
    title_en: 'Mumbai Anti-Narcotics Cell Seizes Contraband Worth Rs 15 Crores in Major Raid',
    description_mr: 'वरळी आणि मानखुर्द परिसरात टाकलेल्या छाप्यात परदेशी नागरिकांसह ४ तस्करांना अटक करण्यात यश आले आहे.',
    description_en: 'The Anti-Narcotics Cell of Mumbai Police detains four international peddlers in coordinated raids across Mankhurd and Worli.',
    content_mr: `मुंबई: अमली पदार्थ मुक्त मुंबई अभियानांतर्गत मुंबई पोलिसांच्या अमली पदार्थ विरोधी पथकाने (ANC) धडक मोहीम राबवून आंतरराष्ट्रीय अमली पदार्थ पुरवठा साखळीचा पर्दाफाश केला आहे.

वरळी आणि मानखुर्द परिसरात मिळालेल्या गुप्त माहितीच्या आधारे पथकाने सापळा रचून ४ आरोपींना ताब्यात घेतले. त्यांच्याकडून आंतरराष्ट्रीय बाजारात सुमारे १५ कोटी रुपये किंमत असलेले उच्च दर्जाचे अमली पदार्थ आणि डिजिटल वजनकाटे जप्त करण्यात आले आहेत.

पोलिसांनी दिलेल्या माहितीनुसार हे अमली पदार्थ नववर्ष पार्ट्यांसाठी वितरित केले जाणार होते. आरोपींविरुद्ध एनडीपीएस (NDPS) कायद्यान्वये कठोर गुन्हे नोंदवण्यात आले असून या रॅकेटचे आंतरराष्ट्रीय कनेक्शन तपासले जात आहे.`,
    content_en: `Mumbai: In a major clampdown against illicit trafficking, Mumbai Police's Anti-Narcotics Cell seized prohibited substances valued at Rs 15 crore and apprehended four international syndicate operatives.

Rigorous surveillance led to targeted operations across central and eastern suburbs. Authorities stated that strict zero-tolerance enforcement will continue unabated.`,
    category_slug: 'crime',
    category_name_mr: 'गुन्हेगारी',
    category_name_en: 'Crime',
    district: 'मुंबई',
    featured_image: 'https://images.unsplash.com/photo-1589578527966-fdac0f44566c?auto=format&fit=crop&w=1200&q=80',
    author_name: 'अतुल जोशी',
    tags: 'मुंबई, गुन्हेगारी, अमली पदार्थ विरोधी पथक, मुंबई पोलीस',
    seo_title: 'मुंबई अमली पदार्थ विरोधी पथकाची कारवाई | Lokshahi Live News',
    seo_description: 'मुंबईत १५ कोटींचे अमली पदार्थ जप्त, ४ तस्कर गजाआड.',
    social_title: 'मुंबई अमली पदार्थ विरोधी पथकाची धडक कारवाई: १५ कोटींचा माल जप्त',
    social_description: 'मुंबईत आंतरराष्ट्रीय ड्रग्ज पुरवठा साखळीचा पर्दाफाश.',
    is_published: 1,
    is_breaking: 0,
    is_featured: 0,
    views_count: 3120,
    published_at: new Date(Date.now() - 3600000 * 18).toISOString(),
  }
];

export const DEFAULT_ADS: import('../types').Advertisement[] = [
  {
    id: 1,
    title: 'Lokshahi Live Mobile App Download',
    sponsor_name: 'लोकशाही डिजिटल',
    placement: 'top_banner',
    image_url: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=1200&q=80',
    target_url: 'https://lokshahilivenews.com/app',
    call_to_action: 'मोफत डाउनलोड करा',
    is_active: 1,
    clicks_count: 42,
  },
  {
    id: 2,
    title: 'Maharashtra Agri Business Fair 2026',
    sponsor_name: 'महाराष्ट्र कृषी विकास मंच',
    placement: 'sidebar',
    image_url: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80',
    target_url: 'https://lokshahilivenews.com/agri-fair',
    phone: '020-25678900',
    whatsapp: '919876543210',
    call_to_action: 'नोंदणी करा',
    is_active: 1,
    clicks_count: 19,
  },
  {
    id: 3,
    title: 'पुणे गोल्ड & सिल्व्हर ज्वेलर्स - १००% हॉलमार्क दागिने व खास सवलत!',
    sponsor_name: 'पुणे गोल्ड & सिल्व्हर ज्वेलर्स',
    placement: 'article_middle',
    image_url: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=1200&q=80',
    target_url: 'https://www.lokshahilivenews.com',
    phone: '+91 98220 12345',
    whatsapp: '919822012345',
    call_to_action: 'कॉल करा / WhatsApp चौकशी',
    is_active: 1,
    clicks_count: 64,
  },
  {
    id: 4,
    title: 'श्री स्वामी समर्थ रिअल इस्टेट - पुणे-नाशिक हायवेवर हक्काचे घर व 1 & 2 BHK फ्लॅट्स',
    sponsor_name: 'श्री स्वामी समर्थ इन्फ्रा & रिएल्टी',
    placement: 'article_gallery',
    image_url: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80',
    target_url: 'https://lokshahilivenews.com/realestate',
    phone: '+91 94223 88990',
    whatsapp: '919422388990',
    call_to_action: 'प्लॉट व फ्लॅट माहितीसाठी संपर्क',
    is_active: 1,
    clicks_count: 28,
  },
  {
    id: 5,
    title: 'सह्याद्री ऑटोकॉर्प - सर्व गाड्यांची अधिकृत विक्री, एक्सचेंज व सर्व्हिसिंग',
    sponsor_name: 'सह्याद्री मोटर्स प्रा. लि. महाराष्ट्र',
    placement: 'article_gallery',
    image_url: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=1200&q=80',
    target_url: 'https://lokshahilivenews.com/motors',
    phone: '+91 98811 54321',
    whatsapp: '919881154321',
    call_to_action: 'टेस्ट ड्राईव्ह बुक करा',
    is_active: 1,
    clicks_count: 35,
  },
  {
    id: 6,
    title: 'ज्ञानगंगा करिअर अकॅडमी - MPSC, UPSC व पोलीस भरती तयारीची खात्रीशीर संस्था',
    sponsor_name: 'ज्ञानगंगा एज्युकेशन ट्रस्ट, पुणे',
    placement: 'article_gallery',
    image_url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1200&q=80',
    target_url: 'https://lokshahilivenews.com/academy',
    phone: '+91 97654 32109',
    whatsapp: '919765432109',
    call_to_action: 'प्रवेश सुरू - चौकशी करा',
    is_active: 1,
    clicks_count: 52,
  }
];

