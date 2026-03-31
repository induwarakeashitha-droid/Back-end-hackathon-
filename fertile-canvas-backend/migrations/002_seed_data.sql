-- ============================================================
-- FERTILE CANVAS - SEED DATA
-- Sri Lankan Crops, Soil Types, AER Regions
-- ============================================================

-- ============================================================
-- SOIL TYPES (Sri Lanka specific)
-- ============================================================
INSERT INTO soil_type (id, name, default_ph_min, default_ph_max, drainage_capacity, nutrient_level) VALUES
  (uuid_generate_v4(), 'Reddish Brown Earth',     5.5, 6.5, 'good',     'moderate'),
  (uuid_generate_v4(), 'Low Humic Gley',          4.5, 5.5, 'poor',     'moderate'),
  (uuid_generate_v4(), 'Red Yellow Latosol',       5.0, 6.5, 'good',     'low'),
  (uuid_generate_v4(), 'Sandy Regosol',            5.5, 7.0, 'excessive','low'),
  (uuid_generate_v4(), 'Grumusol (Black Cotton)',  6.0, 8.5, 'poor',     'high'),
  (uuid_generate_v4(), 'Alluvial Soil',            6.0, 7.5, 'moderate', 'high'),
  (uuid_generate_v4(), 'Reddish Brown Latosol',   5.0, 6.0, 'good',     'low'),
  (uuid_generate_v4(), 'Immature Brown Loam',     5.5, 7.0, 'good',     'moderate');

-- ============================================================
-- AGRO ECOLOGICAL REGIONS (Sri Lanka)
-- ============================================================
INSERT INTO agro_ecological_region (id, name, description) VALUES
  (uuid_generate_v4(), 'WL1', 'Wet Zone Low Country - Elevation < 300m, Rainfall > 2500mm/yr'),
  (uuid_generate_v4(), 'WL2', 'Wet Zone Low Country - Colombo, Gampaha, Kalutara'),
  (uuid_generate_v4(), 'WM1', 'Wet Zone Mid Country - Elevation 300-900m'),
  (uuid_generate_v4(), 'WM2', 'Wet Zone Mid Country - Kandy, Matale regions'),
  (uuid_generate_v4(), 'WU1', 'Wet Zone Up Country - Elevation 900-1500m, Nuwara Eliya'),
  (uuid_generate_v4(), 'WU2', 'Wet Zone Up Country - High Rainfall Upcountry'),
  (uuid_generate_v4(), 'WU3', 'Wet Zone Up Country - Highest Elevations > 1500m'),
  (uuid_generate_v4(), 'IL1', 'Intermediate Zone Low Country - Kurunegala, Puttalam'),
  (uuid_generate_v4(), 'IM1', 'Intermediate Zone Mid Country - Badulla, Monaragala lower'),
  (uuid_generate_v4(), 'IU1', 'Intermediate Zone Up Country - Nuwara Eliya fringe'),
  (uuid_generate_v4(), 'DL1', 'Dry Zone Low Country - Anuradhapura, Polonnaruwa'),
  (uuid_generate_v4(), 'DL2', 'Dry Zone Low Country - Vavuniya, Mannar'),
  (uuid_generate_v4(), 'DL3', 'Dry Zone Low Country - Trincomalee, Ampara'),
  (uuid_generate_v4(), 'DU1', 'Dry Zone Up Country - Dry Upcountry Valleys'),
  (uuid_generate_v4(), 'DU2', 'Dry Zone Up Country - Haputale, Wellawaya');

-- ============================================================
-- CROPS (Sri Lanka major agricultural crops)
-- ============================================================
INSERT INTO crop (id, name, scientific_name, ideal_ph_min, ideal_ph_max, ideal_temp_min, ideal_temp_max, water_req_mm_per_week, growing_duration_days, expected_yield_per_acre_kg) VALUES
  (uuid_generate_v4(), 'Paddy Rice (Maha)',     'Oryza sativa',            5.5, 7.0, 20, 35, 50,  120, 2200),
  (uuid_generate_v4(), 'Paddy Rice (Yala)',     'Oryza sativa',            5.5, 7.0, 25, 38, 60,  110, 1800),
  (uuid_generate_v4(), 'Maize (Corn)',          'Zea mays',                5.8, 7.0, 18, 32, 25,   95, 3000),
  (uuid_generate_v4(), 'Green Chilli',          'Capsicum annuum',         6.0, 7.0, 20, 30, 20,   90, 2200),
  (uuid_generate_v4(), 'MICH Chilli 1',         'Capsicum annuum (hybrid)',6.0, 7.0, 22, 32, 22,   85, 2200),
  (uuid_generate_v4(), 'Thilina Tomato',        'Solanum lycopersicum',    5.5, 7.0, 18, 29, 25,  100, 18000),
  (uuid_generate_v4(), 'Dambulla Red Onion',    'Allium cepa',             5.5, 7.0, 18, 28, 15,  100, 6500),
  (uuid_generate_v4(), 'Big Onion',             'Allium cepa',             5.8, 7.0, 15, 25, 15,  110, 5500),
  (uuid_generate_v4(), 'Carrot',                'Daucus carota',           5.5, 7.0, 15, 25, 20,  100, 4000),
  (uuid_generate_v4(), 'Leeks',                 'Allium ampeloprasum',     6.0, 7.0, 15, 22, 20,  120, 5000),
  (uuid_generate_v4(), 'Cabbage',               'Brassica oleracea',       6.0, 7.5, 12, 22, 20,   90, 8000),
  (uuid_generate_v4(), 'Potato',                'Solanum tuberosum',       5.0, 6.0, 12, 22, 30,  100, 5000),
  (uuid_generate_v4(), 'Sweet Potato',          'Ipomoea batatas',         5.5, 6.5, 20, 32, 20,  100, 4500),
  (uuid_generate_v4(), 'Cassava',               'Manihot esculenta',       5.5, 7.0, 25, 35, 10,  300, 8000),
  (uuid_generate_v4(), 'Banana',                'Musa acuminata',          5.5, 7.0, 22, 30, 30,  330, 6000),
  (uuid_generate_v4(), 'Pineapple',             'Ananas comosus',          4.5, 6.5, 20, 32, 15,  365, 3500),
  (uuid_generate_v4(), 'Papaya',                'Carica papaya',           6.0, 7.0, 22, 30, 25,  270, 20000),
  (uuid_generate_v4(), 'Coconut',               'Cocos nucifera',          5.5, 7.5, 25, 35, 30, 1825, 10000),
  (uuid_generate_v4(), 'Tea (Low Grown)',       'Camellia sinensis',       4.5, 5.5, 22, 30, 50, 1095, 1200),
  (uuid_generate_v4(), 'Tea (Up Grown)',        'Camellia sinensis',       4.5, 5.5, 15, 22, 60, 1095, 900),
  (uuid_generate_v4(), 'Rubber',               'Hevea brasiliensis',       4.5, 6.0, 24, 32, 50, 2190, 500),
  (uuid_generate_v4(), 'Cinnamon',             'Cinnamomum verum',         5.0, 7.0, 25, 35, 20, 1825, 300),
  (uuid_generate_v4(), 'Ginger',               'Zingiber officinale',      5.5, 6.5, 20, 30, 25,  240, 2500),
  (uuid_generate_v4(), 'Turmeric',             'Curcuma longa',            5.5, 7.0, 20, 30, 20,  270, 3000),
  (uuid_generate_v4(), 'Bitter Gourd',         'Momordica charantia',      6.0, 7.0, 22, 32, 20,   75, 3000),
  (uuid_generate_v4(), 'Long Beans',           'Vigna unguiculata',        5.5, 7.5, 20, 30, 20,   70, 2500),
  (uuid_generate_v4(), 'Winged Bean',          'Psophocarpus tetragonolobus',5.5,7.0,22,30, 20,   90, 2000),
  (uuid_generate_v4(), 'Soybean',              'Glycine max',              6.0, 7.0, 20, 30, 25,   90, 1200);

-- ============================================================
-- FERTILIZERS CATALOG
-- ============================================================
INSERT INTO fertilizers_catalog (id, name, type, nitrogen_content, phosphorus_content, potassium_content) VALUES
  (uuid_generate_v4(), 'Urea',                       'inorganic', 46.0, 0.0,  0.0),
  (uuid_generate_v4(), 'Triple Super Phosphate (TSP)','inorganic', 0.0, 46.0,  0.0),
  (uuid_generate_v4(), 'Muriate of Potash (MOP)',    'inorganic',  0.0,  0.0, 60.0),
  (uuid_generate_v4(), 'NPK 15-15-15',               'inorganic', 15.0, 15.0, 15.0),
  (uuid_generate_v4(), 'Eppawela Rock Phosphate',    'inorganic',  0.0, 28.0,  0.0),
  (uuid_generate_v4(), 'Organic Compost',            'organic',    1.5,  1.0,  1.5),
  (uuid_generate_v4(), 'Well Decomposed Cow Dung',   'organic',    0.5,  0.3,  0.5),
  (uuid_generate_v4(), 'Vermicompost',               'organic',    1.8,  0.8,  1.2),
  (uuid_generate_v4(), 'Neem Cake',                  'organic',    5.0,  1.0,  1.5),
  (uuid_generate_v4(), 'Bio-NPK',                    'bio',        3.0,  3.0,  3.0),
  (uuid_generate_v4(), 'Rhizobium Inoculant',        'bio',        0.0,  0.0,  0.0),
  (uuid_generate_v4(), 'Mycorrhiza',                 'bio',        0.0,  5.0,  0.0);

-- ============================================================
-- NATURAL HAZARD GUIDELINES
-- ============================================================
INSERT INTO natural_hazard_guideline (id, hazard_type, description, prevention_measures, recovery_action) VALUES
  (uuid_generate_v4(), 'drought',    'Prolonged dry period with rainfall well below normal for the region.', 'Install drip irrigation. Mulch soil surface. Use drought-tolerant varieties. Store rainwater in tanks.', 'Apply foliar sprays. Reduce plant density. Harvest mature crops early. Apply compost to restore soil.'),
  (uuid_generate_v4(), 'flood',      'Excess water inundation causing waterlogging and root asphyxiation.', 'Maintain bunds and drainage channels. Plant on raised beds. Use flood-tolerant varieties in low areas.', 'Drain fields within 24 hours. Apply potassium fertilizer. Watch for fungal diseases post-flood.'),
  (uuid_generate_v4(), 'heavy_rain', 'Intense rainfall causing soil erosion, nutrient leaching and disease.', 'Create contour bunds. Use cover crops. Apply mulch. Ensure drainage channels are clear.', 'Re-apply leached nutrients. Treat for fungal diseases. Replace eroded topsoil with compost.'),
  (uuid_generate_v4(), 'heat_wave',  'Extreme heat above crop thresholds causing heat stress and crop failure.', 'Use shade nets 30-50% shade. Irrigate in early morning and evening. Mulch to cool soil.', 'Remove damaged plant parts. Apply anti-transpirant sprays. Increase irrigation frequency.'),
  (uuid_generate_v4(), 'cold_wave',  'Temperature drop below minimum threshold causing chilling injury.', 'Use row covers and plastic mulch. Plant cold-hardy varieties. Avoid planting in frost-prone valleys.', 'Remove frost-damaged tissue. Apply phosphorus to encourage root recovery.'),
  (uuid_generate_v4(), 'strong_wind','High velocity winds causing lodging, physical crop damage.', 'Install windbreaks. Stake tall plants. Select short-stature varieties for exposed areas.', 'Re-stake lodged plants. Apply copper fungicide to prevent wound infections.');

-- ============================================================
-- PEST & DISEASE CATALOG (common Sri Lankan crop pests)
-- ============================================================
INSERT INTO pest_disease_catalog (id, crop_id, hazzard_name, symptoms, recommended_cure) VALUES
  (uuid_generate_v4(), NULL, 'Brown Plant Hopper (BPH)', 'Yellowing and drying of paddy in circular patches (hopper burn). Stunted growth.', 'Apply imidacloprid or thiamethoxam. Drain fields intermittently. Use BPH-resistant varieties like Bg 352.'),
  (uuid_generate_v4(), NULL, 'Paddy Blast (Pyricularia oryzae)', 'Diamond-shaped lesions with gray centers on leaves. Neck rot causing empty panicles.', 'Apply tricyclazole or isoprothiolane. Avoid excess nitrogen. Use resistant variety Bg 300.'),
  (uuid_generate_v4(), NULL, 'Tomato Leaf Curl Virus (ToLCV)', 'Upward curling of leaves, yellowing, stunted plant growth, poor fruit set.', 'Control whitefly vector with imidacloprid. Remove infected plants. Use virus-free seedlings.'),
  (uuid_generate_v4(), NULL, 'Chilli Thrips (Scirtothrips dorsalis)', 'Silvery streaks on leaves, distorted young leaves, scarred fruits.', 'Apply spinosad or abamectin. Use blue sticky traps. Spray neem oil as preventive.'),
  (uuid_generate_v4(), NULL, 'Downy Mildew (Onion)', 'Pale green to yellow patches on leaves, grayish-purple fuzzy growth underneath.', 'Apply mancozeb or metalaxyl-M. Improve air circulation. Avoid overhead irrigation.'),
  (uuid_generate_v4(), NULL, 'Root Knot Nematode', 'Galls on roots, stunted yellow plants, wilting despite adequate water.', 'Apply carbofuran or bio-nematicide (Pasteuria penetrans). Incorporate neem cake at planting.'),
  (uuid_generate_v4(), NULL, 'Coconut Mite (Aceria guerreronis)', 'Triangular brown patches on nuts, premature nut fall, reduced copra quality.', 'Apply wettable sulfur or dicofol. Collect and destroy fallen nuts. Release predatory mites.'),
  (uuid_generate_v4(), NULL, 'Tea Mosquito Bug (Helopeltis antonii)', 'Dark brown lesions on tender shoots, die-back of growing tips, yield loss.', 'Apply dimethoate or imidacloprid. Maintain shade trees. Remove affected shoots.'),
  (uuid_generate_v4(), NULL, 'Fruit Fly (Bactrocera dorsalis)', 'Premature fruit drop, maggots inside fruits, soft rotting.', 'Use protein bait traps with malathion. Collect and destroy fallen fruits. Use Cue-lure attractants.');
