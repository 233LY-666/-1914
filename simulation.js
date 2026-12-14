/*
 * Atlas 1914 simulation rules and historical scenario data.
 * Offline, deterministic, JSON-saveable; no UI or external dependencies.
 * Historical context is in event.body/source. Every option is a fictional
 * policy counterfactual, unless an editor explicitly rewrites it.
 */
(function (root) {
  'use strict';

  const VERSION = 2;

  function country(id, name, short, government, governmentEn, capital, coords, economy, economyEn, treasury, industry, support, development, income, expense) {
    return { id, name, short, government, governmentEn, capital, coords, economy, economyEn,
      initial: { treasury, industry, support, development }, budget: { income, expense } };
  }

  const countries = {
    FRA: country('FRA', '法兰西共和国', '法国', '议会制共和国（第三共和国）', 'Parliamentary republic (Third Republic)', '巴黎', [2.35, 48.86], '北部煤矿和钢铁、里昂纺织与巴黎金融并立。小农仍占重要地位，铁路把粮食与制成品送往城市。', 'Northern coal and steel, Lyon textiles and Paris banking share the economy with family farms and a national railway network.', 100, 58, 62, 45, 19, 16),
    GBR: country('GBR', '大不列颠及爱尔兰联合王国', '英国', '议会制君主立宪制', 'Parliamentary constitutional monarchy', '伦敦', [-0.12, 51.51], '全球贸易、航运、金融与帝国网络提供高收入，也承担海军和殖民防务开支。', 'Global trade, shipping, finance and imperial networks fund high revenues alongside naval and imperial costs.', 520, 63, 60, 55, 29, 24),
    USA: country('USA', '美利坚合众国', '美国', '联邦总统制共和国', 'Federal presidential republic', '华盛顿', [-77.04, 38.91], '大陆型农业与快速扩张的工业市场。战争初期保持中立。', 'Continental agriculture and a rapidly expanding industrial market; neutral at the war’s outset.', 650, 65, 66, 58, 30, 21),
    CHN: country('CHN', '中华民国', '中国', '共和国（袁世凯任总统，北京政府执政）', 'Republic under President Yuan Shikai and the Beijing government', '北京', [116.40, 39.90], '农业人口占多数，关税与铁路受外力影响，中央财政和工业能力有限。', 'Predominantly agrarian, with foreign influence over customs and railways and limited central revenue and industry.', 150, 30, 48, 27, 15, 17),
    DEU: country('DEU', '德意志帝国', '德国', '联邦君主制帝国', 'Federal constitutional monarchy (German Empire)', '柏林', [13.40, 52.52], '欧洲领先的重工业、化学与工程体系，依赖海外贸易并承担庞大军费。', 'A leading European base in heavy industry, chemicals and engineering, with large military costs and overseas-trade exposure.', 430, 76, 59, 61, 27, 22),
    AUT: country('AUT', '奥匈帝国', '奥匈', '二元君主制', 'Dual monarchy', '维也纳、布达佩斯', [16.37, 48.21], '多民族农业与工业经济并存。铁路和军费竞争中央资源。', 'A multiethnic economy combining agriculture and industry, with rail and military demands on central funds.', 260, 49, 50, 42, 19, 17),
    RUS: country('RUS', '俄罗斯帝国', '俄国', '沙皇君主制，设国家杜马', 'Tsarist monarchy with a State Duma', '圣彼得堡', [30.32, 59.94], '广阔农业、铁路扩张和资源产业并存，基础设施及国民教育仍不均衡。', 'Vast agriculture, expanding railways and resource industries alongside uneven infrastructure and education.', 400, 48, 45, 34, 23, 22),
    OTT: country('OTT', '奥斯曼帝国', '奥斯曼', '君主立宪制帝国', 'Constitutional monarchy', '君士坦丁堡', [28.98, 41.01], '以农业和过境贸易为主，外债与地区治理成本高。', 'Agriculture and transit trade dominate; foreign debt and regional administration are costly.', 185, 34, 46, 30, 15, 18),
    JPN: country('JPN', '大日本帝国', '日本', '君主立宪制帝国', 'Constitutional monarchy', '东京', [139.69, 35.68], '工业化与海运贸易快速增长，依赖进口原料并扩展海外影响。', 'Rapid industrialisation and maritime trade, with reliance on imported resources and expanding overseas influence.', 300, 57, 58, 48, 21, 18),
    BRA: country('BRA', '巴西合众国', '巴西', '联邦总统制共和国', 'Federal presidential republic', '里约热内卢', [-43.20, -22.91], '咖啡、橡胶和初级产品出口支撑经济，工业化集中于沿海城市。', 'Coffee, rubber and primary exports underpin an economy with coastal industrial centres.', 220, 36, 57, 35, 16, 15),
    MEX: country('MEX', '墨西哥合众国', '墨西哥', '革命时期的共和国', 'Republic amid revolution', '墨西哥城', [-99.13, 19.43], '革命冲突冲击农业、铁路与矿业，财政和社会秩序承压。', 'Revolutionary conflict disrupts agriculture, rail and mining while straining public finance and social order.', 130, 38, 39, 31, 12, 16),
    ARG: country('ARG', '阿根廷共和国', '阿根廷', '联邦总统制共和国', 'Federal presidential republic', '布宜诺斯艾利斯', [-58.38, -34.60], '谷物、肉类出口和铁路贸易带来繁荣，对国际航运和信贷敏感。', 'Grain, meat exports and rail trade bring prosperity, with sensitivity to shipping and international credit.', 250, 45, 62, 43, 18, 15),
    ETH: country('ETH', '埃塞俄比亚帝国', '埃塞俄比亚', '君主制帝国', 'Monarchy (Ethiopian Empire)', '亚的斯亚贝巴', [38.76, 8.98], '以农业、畜牧和区域贸易为主，中央交通与工业基础有限。', 'Agriculture, pastoralism and regional trade dominate. Central transport and industry are limited.', 95, 19, 53, 20, 9, 11),
    THA: country('THA', '暹罗王国', '暹罗', '绝对君主制（拉玛六世时期）', 'Absolute monarchy under Rama VI', '曼谷', [100.50, 13.76], '稻米出口和区域贸易增长，国家推进行政、铁路与教育改革。', 'Rice exports and regional trade grow as the state pursues administrative, rail and education reforms.', 140, 28, 57, 31, 12, 12),
    ITA: country('ITA', '意大利王国', '意大利', '议会制君主国', 'Parliamentary monarchy', '罗马', [12.50, 41.90], '北部工业与南部农业差异显著，国家预算受军费及地区不平衡牵制。', 'Industrial north and agrarian south differ sharply; military spending and regional imbalance strain budgets.', 245, 52, 51, 43, 19, 18),
    BEL: country('BEL', '比利时王国', '比利时', '议会制君主国', 'Parliamentary monarchy', '布鲁塞尔', [4.35, 50.85], '列日钢铁与埃诺煤矿支撑制造业，安特卫普港连接欧洲腹地和海外市场。', 'Dense manufacturing, coal and port trade support prosperity, with exposure to European conflict.', 180, 62, 61, 55, 17, 15),
    NLD: country('NLD', '荷兰王国', '荷兰', '议会制君主国', 'Parliamentary monarchy', '阿姆斯特丹', [4.90, 52.37], '港口、航运、金融与海外贸易发达。中立需要外交和防务投入。', 'Strong ports, shipping, finance and overseas trade. Neutrality requires diplomacy and defence.', 310, 51, 60, 52, 20, 16),
    POR: country('POR', '葡萄牙共和国', '葡萄牙', '议会制共和国', 'Parliamentary republic', '里斯本', [-9.14, 38.72], '农业、港口贸易和殖民网络支撑经济，政局与财政较脆弱。', 'Agriculture, port trade and colonial networks support a fragile political and fiscal base.', 160, 34, 49, 35, 13, 14),
    ESP: country('ESP', '西班牙王国', '西班牙', '议会制君主国', 'Parliamentary monarchy', '马德里', [-3.70, 40.42], '农业、矿业及沿海工业并存，保持中立可承接贸易但社会矛盾突出。', 'Agriculture, mining and coastal industry coexist; neutrality can attract trade amid social tensions.', 220, 42, 51, 40, 16, 15),
    DNK: country('DNK', '丹麦王国', '丹麦', '议会制君主国', 'Parliamentary monarchy', '哥本哈根', [12.57, 55.68], '农牧产品出口、海运与合作社经济发达，邻近交战区。', 'Agricultural exports, shipping and cooperatives are strong, near the theatres of war.', 160, 38, 60, 51, 13, 12),
    NOR: country('NOR', '挪威王国', '挪威', '议会制君主国', 'Parliamentary monarchy', '克里斯蒂安尼亚', [10.75, 59.91], '商船、渔业和海运贸易重要，战时航运面临风险。', 'Merchant shipping, fisheries and maritime trade are important and exposed to wartime risk.', 175, 34, 61, 47, 14, 13),
    SWE: country('SWE', '瑞典王国', '瑞典', '君主立宪制', 'Constitutional monarchy', '斯德哥尔摩', [18.07, 59.33], '铁矿、木材、制造业与波罗的海贸易并重。', 'Iron ore, timber, manufacturing and Baltic trade are important.', 220, 48, 58, 48, 16, 14),
    CHE: country('CHE', '瑞士联邦', '瑞士', '联邦共和国', 'Federal republic', '伯尔尼（联邦政府驻地）', [7.45, 46.95], '精密制造、金融和跨境贸易发达，中立依赖动员与外交。', 'Precision manufacturing, finance and cross-border trade. Neutrality depends on mobilisation and diplomacy.', 190, 46, 63, 54, 15, 13),
    GRC: country('GRC', '希腊王国', '希腊', '议会制君主国', 'Parliamentary monarchy', '雅典', [23.73, 37.98], '海运、农业和地区外交交织，国内对战争方向意见分裂。', 'Shipping, agriculture and regional diplomacy intersect amid domestic divisions over war.', 135, 30, 47, 34, 11, 13),
    SRB: country('SRB', '塞尔维亚王国', '塞尔维亚', '议会制君主国', 'Parliamentary monarchy', '贝尔格莱德', [20.46, 44.82], '以内陆农业为主，战争动员和基础设施需求极高。', 'Landlocked and agrarian, with immense demands from mobilisation and infrastructure.', 100, 25, 53, 24, 10, 15),
    MNE: country('MNE', '黑山王国', '黑山', '君主国', 'Monarchy', '采蒂涅', [18.92, 42.39], '小规模山地农业与区域贸易，财政资源有限。', 'Small-scale mountain agriculture and regional trade with limited public revenue.', 55, 13, 54, 18, 6, 8),
    ALB: country('ALB', '阿尔巴尼亚公国', '阿尔巴尼亚', '公国（国际监督下的新政体）', 'Principality under international supervision', '发罗拉（临时政府驻地）', [19.49, 40.47], '农业为主，中央行政薄弱，财政和政治秩序不稳。', 'Agriculture dominates; central administration, public finance and political order are fragile.', 70, 15, 43, 19, 7, 9),
    ROU: country('ROU', '罗马尼亚王国', '罗马尼亚', '议会制君主国', 'Parliamentary monarchy', '布加勒斯特', [26.10, 44.43], '谷物、石油和铁路贸易重要，外交在交战集团之间权衡。', 'Grain, petroleum and rail trade matter as diplomacy weighs rival blocs.', 170, 40, 53, 39, 15, 14),
    BGR: country('BGR', '保加利亚王国', '保加利亚', '君主国', 'Monarchy', '索菲亚', [23.32, 42.70], '农业出口为主，巴尔干战争后的领土与财政问题突出。', 'Agricultural exports dominate; territorial and fiscal issues remain after the Balkan Wars.', 120, 31, 47, 32, 11, 13),
    LUX: country('LUX', '卢森堡大公国', '卢森堡', '议会制君主国', 'Parliamentary monarchy', '卢森堡', [6.13, 49.61], '钢铁工业、金融和欧洲过境贸易集中于小型经济体。', 'Steel, finance and transit trade are concentrated in a small economy.', 75, 42, 58, 48, 10, 9),
    CAN: country('CAN', '加拿大自治领', '加拿大', '联邦议会制自治领', 'Federal parliamentary dominion', '渥太华', [-75.70, 45.42], '小麦、木材、矿产和铁路推动增长，国防外交仍与帝国相连。', 'Wheat, timber, minerals and railways drive growth. Defence and diplomacy remain tied to the Empire.', 230, 46, 58, 46, 17, 14),
    AUS: country('AUS', '澳大利亚联邦', '澳大利亚', '联邦议会制自治领', 'Federal parliamentary dominion', '墨尔本（联邦议会临时驻地）', [144.96, -37.81], '羊毛、矿业、港口及沿海制造业发展，远洋运输至关重要。', 'Wool, mining, ports and coastal manufacturing depend on maritime transport.', 200, 43, 60, 47, 15, 14),
    NZL: country('NZL', '新西兰自治领', '新西兰', '议会制自治领', 'Parliamentary dominion', '惠灵顿', [174.78, -41.29], '畜牧、乳制品出口和航运支撑经济，与帝国贸易紧密。', 'Pastoral and dairy exports and shipping underpin close imperial trade.', 115, 30, 61, 44, 10, 10),
    ZAF: country('ZAF', '南非联邦', '南非', '议会制自治领（单一制）', 'Unitary parliamentary dominion', '比勒陀利亚', [28.19, -25.75], '黄金、钻石、矿业和农业出口重要，社会制度高度不平等。', 'Gold, diamonds, mining and agriculture are important amid deep social inequality.', 155, 47, 48, 39, 13, 13),
    EGY: country('EGY', '埃及赫迪夫领', '埃及', '奥斯曼宗主权下的世袭赫迪夫领，英国实际占领', 'Hereditary khedivate under Ottoman suzerainty and British occupation', '开罗', [31.24, 30.04], '尼罗河农业、苏伊士运河和棉花出口具有战略价值。', 'Nile agriculture, the Suez Canal and cotton exports have strategic value.', 120, 33, 45, 34, 11, 13),
    IRN: country('IRN', '卡扎尔王朝波斯', '波斯', '君主立宪制王国', 'Constitutional monarchy', '德黑兰', [51.39, 35.69], '农业、地毯与新兴石油资源并存，受英俄势力和外债牵制。', 'Agriculture, carpets and emerging oil coexist under foreign influence and debt.', 110, 22, 44, 26, 9, 11),
    AFG: country('AFG', '阿富汗酋长国', '阿富汗', '世袭酋长国', 'Hereditary emirate', '喀布尔', [69.17, 34.53], '山地农业和区域贸易为主，中央税收与道路网络有限。', 'Mountain agriculture and regional trade dominate. Central revenue and roads are limited.', 85, 17, 50, 19, 7, 9),
    TIB: country('TIB', '西藏地方政权', '西藏', '政教合一地方政权', 'Theocratic regional government', '拉萨', [91.13, 29.65], '高原畜牧、农业和区域贸易，交通与工业基础有限。', 'Highland pastoralism, agriculture and regional trade with limited transport and industry.', 55, 10, 55, 16, 5, 7),
    MNG: country('MNG', '大蒙古国（博克多汗政权）', '蒙古', '政教合一君主制', 'Theocratic monarchy', '库伦', [106.92, 47.92], '畜牧和矿产潜力为主，外交承认与基础设施有限。', 'Pastoralism and mineral potential with limited diplomatic recognition and infrastructure.', 50, 12, 49, 17, 5, 7),
    PRY: country('PRY', '巴拉圭共和国', '巴拉圭', '总统制共和国', 'Presidential republic', '亚松森', [-57.58, -25.29], '农业、畜牧及河运贸易为主的内陆经济。', 'A landlocked economy based on agriculture, livestock and river trade.', 80, 22, 54, 27, 7, 9),
    URY: country('URY', '乌拉圭东岸共和国', '乌拉圭', '总统制共和国', 'Presidential republic', '蒙得维的亚', [-56.16, -34.90], '肉类、畜牧和港口贸易支撑区域繁荣。', 'Meat, livestock and port trade support regional prosperity.', 120, 31, 62, 43, 10, 10),
    BOL: country('BOL', '玻利维亚共和国', '玻利维亚', '总统制共和国', 'Presidential republic', '苏克雷（法定首都）', [-65.26, -19.04], '锡矿与高原农业支撑出口，交通条件制约发展。', 'Tin and highland agriculture support exports; transport constrains development.', 95, 28, 50, 29, 8, 10),
    CHL: country('CHL', '智利共和国', '智利', '议会制共和国', 'Parliamentary republic', '圣地亚哥', [-70.67, -33.45], '硝石、铜矿、港口贸易重要，受全球航运市场影响。', 'Nitrates, copper and port trade matter; global shipping conditions affect markets.', 145, 38, 56, 39, 12, 12),
    PER: country('PER', '秘鲁共和国', '秘鲁', '总统制共和国', 'Presidential republic', '利马', [-77.04, -12.05], '矿业、棉糖和港口出口与有限的国内交通网络并存。', 'Mining, cotton, sugar and port exports coexist with limited domestic transport.', 110, 30, 52, 32, 9, 10),
    COL: country('COL', '哥伦比亚共和国', '哥伦比亚', '总统制共和国', 'Presidential republic', '波哥大', [-74.07, 4.71], '咖啡和农业出口为主，山地地形增加交通成本。', 'Coffee and agriculture dominate; mountainous terrain raises transport costs.', 100, 26, 54, 30, 8, 10),
    VEN: country('VEN', '委内瑞拉合众国', '委内瑞拉', '联邦总统制共和国', 'Federal presidential republic', '加拉加斯', [-66.90, 10.48], '咖啡、可可和农业为主，石油产业尚处早期。', 'Coffee, cocoa and agriculture dominate. The oil sector is only emerging.', 105, 24, 49, 28, 9, 10),
    CUB: country('CUB', '古巴共和国', '古巴', '总统制共和国', 'Presidential republic', '哈瓦那', [-82.37, 23.11], '蔗糖出口和美洲贸易高度重要，经济集中于少数商品。', 'Sugar exports and American trade are central; the economy relies on a narrow range of commodities.', 120, 32, 54, 34, 10, 11),
    GTM: country('GTM', '危地马拉共和国', '危地马拉', '总统制共和国', 'Presidential republic', '危地马拉城', [-90.51, 14.63], '咖啡出口和农业占主导，铁路和土地分配影响民生。', 'Coffee and agriculture dominate; rail access and land distribution shape livelihoods.', 65, 18, 44, 23, 6, 8),
    HTI: country('HTI', '海地共和国', '海地', '总统制共和国', 'Presidential republic', '太子港', [-72.34, 18.54], '农业与咖啡出口为主，政治和财政稳定性较弱。', 'Agriculture and coffee exports dominate amid political and fiscal fragility.', 55, 14, 43, 19, 5, 7),
    DOM: country('DOM', '多米尼加共和国', '多米尼加', '总统制共和国', 'Presidential republic', '圣多明各', [-69.90, 18.49], '糖、烟草和农业出口重要，财政受海关收入影响。', 'Sugar, tobacco and agriculture matter; public revenue depends on customs.', 65, 17, 46, 22, 6, 8),
    PAN: country('PAN', '巴拿马共和国', '巴拿马', '总统制共和国', 'Presidential republic', '巴拿马城', [-79.52, 8.98], '运河工程与跨洋贸易塑造经济，财政和基础设施受美国影响。', 'Canal construction and interoceanic trade shape the economy under strong US influence.', 90, 24, 53, 29, 8, 9),
    ECU: country('ECU', '厄瓜多尔共和国', '厄瓜多尔', '总统制共和国', 'Presidential republic', '基多', [-78.52, -0.18], '可可、农业和山海港口贸易并存。', 'Cocoa, agriculture and trade across mountain and coastal ports coexist.', 70, 19, 49, 25, 6, 8),
    HND: country('HND', '洪都拉斯共和国', '洪都拉斯', '总统制共和国', 'Presidential republic', '特古西加尔巴', [-87.21, 14.07], '香蕉、矿业和农业出口受外国企业与基础设施影响。', 'Banana, mining and agricultural exports are shaped by foreign firms and infrastructure.', 55, 17, 44, 21, 5, 7),
    NIC: country('NIC', '尼加拉瓜共和国', '尼加拉瓜', '总统制共和国', 'Presidential republic', '马那瓜', [-86.25, 12.11], '咖啡、农业和中美洲过境贸易并存，财政承压。', 'Coffee, agriculture and Central American transit trade coexist under fiscal pressure.', 55, 17, 46, 21, 5, 7),
    CRI: country('CRI', '哥斯达黎加共和国', '哥斯达黎加', '总统制共和国', 'Presidential republic', '圣何塞', [-84.09, 9.93], '咖啡与香蕉出口较重要，小型经济依赖港口和外贸。', 'Coffee and banana exports matter in a small port- and trade-dependent economy.', 60, 20, 56, 28, 6, 7),
    SLV: country('SLV', '萨尔瓦多共和国', '萨尔瓦多', '总统制共和国', 'Presidential republic', '圣萨尔瓦多', [-89.19, 13.69], '咖啡种植与出口占据经济核心，土地分配影响社会稳定。', 'Coffee cultivation and exports dominate; land distribution affects stability.', 55, 16, 47, 22, 5, 7),
    BAH: country('BAH', '巴哈马群岛', '巴哈马', '英国殖民地', 'British colony', '拿骚', [-77.34, 25.05], '港口服务、渔业和贸易规模有限，与英国殖民网络相连。', 'Small port, fisheries and trade economy tied to British colonial networks.', 35, 11, 52, 23, 4, 5),
    IND: country('IND', '英属印度', '印度', '英国殖民统治', 'British colonial administration', '德里', [77.21, 28.61], '农业、纺织、铁路和港口贸易规模巨大，殖民税制影响民生。', 'Vast agriculture, textiles, railways and ports under a colonial tax system.', 340, 52, 45, 36, 24, 25),
    KOR: country('KOR', '朝鲜（日本统治下）', '朝鲜', '日本殖民统治', 'Japanese colonial rule', '汉城', [126.98, 37.57], '农业和渔业为主，铁路和港口纳入日本帝国体系。', 'Agriculture and fisheries dominate; rail and ports are integrated into Japan’s imperial system.', 65, 19, 38, 22, 6, 8),
    TAI: country('TAI', '台湾（日治时期）', '台湾', '日本殖民统治', 'Japanese colonial rule', '台北', [121.57, 25.04], '稻米、糖业、港口及公共工程扩张与日本市场相连。', 'Rice, sugar, ports and public works expand in connection with Japanese markets.', 80, 25, 46, 29, 7, 9),
    VNM: country('VNM', '法属印度支那', '印度支那', '法国殖民联邦', 'French colonial federation', '河内', [105.85, 21.03], '稻米、橡胶、矿产和港口贸易支撑殖民经济。', 'Rice, rubber, minerals and ports support the colonial economy.', 115, 30, 44, 30, 10, 12),
    PHI: country('PHI', '菲律宾群岛（美国统治下）', '菲律宾', '美国属地政府', 'US territorial government', '马尼拉', [120.98, 14.60], '农业、制糖、港口和跨太平洋贸易发展。', 'Agriculture, sugar, ports and trans-Pacific trade are expanding.', 105, 28, 48, 31, 9, 10),
    MAR: country('MAR', '摩洛哥苏丹国', '摩洛哥', '苏丹国（法国与西班牙保护国）', 'Sultanate under French and Spanish protectorates', '拉巴特', [-6.84, 34.02], '农业、矿产和港口投资增长，主权受保护国安排限制。', 'Agriculture, mining and port investment grow under protectorate constraints.', 100, 24, 40, 26, 8, 10),
    LBR: country('LBR', '利比里亚共和国', '利比里亚', '总统制共和国', 'Presidential republic', '蒙罗维亚', [-10.80, 6.30], '棕榈产品、咖啡与沿海贸易提供出口收入，海关税收承担偿债压力。', 'Palm products, coffee and coastal trade bring export revenue. Customs receipts are pledged against external debt.', 45, 13, 46, 19, 4, 6),

  };
  countries.COD = country('COD', '比属刚果', '刚果（比）', '比利时殖民统治', 'Belgian colonial administration', '博马', [13.05, -5.85], '矿产、橡胶与河运贸易增长，殖民经济以原料出口为主。', 'Mining, rubber and river trade grow in an export-oriented colonial economy.', 100, 28, 38, 25, 9, 11);
  countries.NGA = country('NGA', '尼日利亚殖民地和保护国', '尼日利亚', '英国殖民统治', 'British colonial administration', '拉各斯', [3.38, 6.52], '农业、棕榈产品与区域贸易为主，铁路建设刚起步。', 'Agriculture, palm products and regional trade dominate as railways begin to expand.', 125, 27, 41, 25, 10, 12);
  countries.KEN = country('KEN', '英属东非保护国', '英属东非', '英国保护国', 'British protectorate', '内罗毕', [36.82, -1.29], '农业、畜牧和铁路沿线贸易为主，殖民公共投资有限。', 'Agriculture, pastoralism and rail-corridor trade dominate under limited colonial investment.', 75, 17, 40, 21, 6, 8);
  countries.TZA = country('TZA', '德属东非', '德属东非', '德国殖民统治', 'German colonial administration', '达累斯萨拉姆', [39.28, -6.82], '剑麻、棉花和港口铁路发展，殖民经济与出口作物相连。', 'Sisal, cotton, port and rail development tie the colonial economy to exports.', 80, 19, 39, 22, 6, 8);
  countries.NAM = country('NAM', '德属西南非洲', '德属西南非', '德国殖民统治', 'German colonial administration', '温得和克', [17.08, -22.56], '矿业、牧业与殖民铁路构成小型出口经济。', 'Mining, pastoralism and colonial railways form a small export economy.', 70, 18, 38, 22, 6, 8);
  countries.CMR = country('CMR', '德属喀麦隆', '德属喀麦隆', '德国殖民统治', 'German colonial administration', '布埃亚', [9.24, 4.16], '农业原料与海岸贸易为主，交通和工业投资有限。', 'Agricultural commodities and coastal trade dominate under limited infrastructure investment.', 65, 15, 38, 20, 5, 7);
  countries.TGO = country('TGO', '多哥兰', '多哥兰', '德国殖民统治', 'German colonial administration', '洛美', [1.22, 6.13], '可可、棉花和港口贸易规模有限，依赖殖民交通。', 'Cocoa, cotton and port trade are modest and rely on colonial transport.', 45, 13, 39, 20, 4, 6);
  countries.SAM = country('SAM', '德属萨摩亚', '德属萨摩亚', '德国殖民统治', 'German colonial administration', '阿皮亚', [-171.75, -13.83], '椰干、可可和太平洋航运支撑小型岛屿经济。', 'Copra, cocoa and Pacific shipping support a small island economy.', 35, 10, 42, 19, 4, 6);
  countries.QIN = country('QIN', '胶州湾租借地', '胶州湾', '德国租借地', 'German leased territory', '青岛', [120.32, 36.07], '港口、铁路与贸易设施集中，战略价值高于本地经济规模。', 'Port, rail and trade facilities are concentrated; strategic value exceeds local scale.', 65, 24, 47, 35, 7, 8);
  countries.MYS = country('MYS', '英属马来亚', '马来亚', '英国殖民地及保护国', 'British colonies and protectorates', '新加坡', [103.82, 1.35], '橡胶、锡矿、海峡港口和国际航运贸易繁荣。', 'Rubber, tin, Straits ports and international shipping thrive.', 170, 43, 47, 34, 13, 14);
  countries.IRL = country('IRL', '爱尔兰', '爱尔兰', '联合王国组成部分（自治问题争议中）', 'Part of the United Kingdom amid Home Rule disputes', '都柏林', [-6.26, 53.35], '农业与港口贸易重要，土地、自治与社会改革争论突出。', 'Agriculture and ports matter amid disputes over land, Home Rule and reform.', 95, 28, 45, 35, 8, 9);
  countries.FIN = country('FIN', '芬兰大公国', '芬兰', '俄罗斯帝国自治大公国', 'Autonomous grand duchy within the Russian Empire', '赫尔辛基', [24.94, 60.17], '林业、造纸、港口与制造业增长，自治地位受到争论。', 'Forestry, paper, ports and manufacturing grow amid disputes over autonomy.', 120, 36, 51, 43, 10, 10);
  countries.NPL = country('NPL', '尼泊尔王国', '尼泊尔', '世袭君主制王国', 'Hereditary monarchy', '加德满都', [85.32, 27.72], '山地农业和区域贸易为主，交通基础设施有限。', 'Mountain agriculture and regional trade dominate with limited transport infrastructure.', 75, 15, 48, 20, 6, 8);
  countries.BTN = country('BTN', '不丹王国', '不丹', '世袭君主制王国', 'Hereditary monarchy', '普那卡（传统冬都）', [89.87, 27.58], '山地农业和地方贸易为主，国家财政规模有限。', 'Mountain agriculture and local trade dominate in a small fiscal system.', 40, 9, 52, 17, 4, 6);
  countries.YEM = country('YEM', '也门地区', '也门', '奥斯曼帝国辖区及地方酋长势力', 'Ottoman administration and local polities', '萨那', [44.21, 15.37], '高原农业、港口与红海贸易并存，行政控制有限。', 'Highland agriculture, ports and Red Sea trade coexist with limited administration.', 55, 14, 42, 20, 5, 7);
  countries.ERI = country('ERI', '意属厄立特里亚', '厄立特里亚', '意大利殖民地', 'Italian colony', '阿斯马拉', [38.93, 15.34], '牧业、港口和红海贸易规模有限，依赖殖民财政。', 'Pastoralism, ports and Red Sea trade are modest and depend on colonial finance.', 45, 12, 40, 19, 4, 6);


  countries.AND = country('AND', '安道尔公国', '安道尔', '双元首共治公国', 'Co-principality under the bishop of Urgell and the French president', '安道尔城', [1.52, 42.51], '山谷牧业、烟草和跨越比利牛斯山的边境贸易供养各教区。', 'Valley pastures, tobacco and trade across the Pyrenees sustain the parishes.', 35, 12, 52, 23, 4, 5);
  countries.LIE = country('LIE', '列支敦士登公国', '列支敦士登', '君主立宪公国', 'Constitutional principality', '瓦杜兹', [9.52, 47.14], '莱茵河谷的农牧和纺织业规模较小，与奥地利的关税联系影响市场。', 'Farming, livestock and textile mills in the Rhine valley trade under a customs agreement with Austria.', 42, 24, 56, 33, 5, 6);
  countries.MCO = country('MCO', '摩纳哥公国', '摩纳哥', '君主立宪公国（1911年宪法）', 'Constitutional principality under the 1911 constitution', '摩纳哥', [7.42, 43.73], '蒙特卡洛的赌场、酒店与铁路吸引外来访客，旅客流量直接影响财政收入。', 'Monte Carlo’s casino, hotels and railway bring visitors. Public receipts depend on tourism.', 62, 18, 57, 40, 7, 6);
  countries.OMN = country('OMN', '马斯喀特与阿曼苏丹国', '马斯喀特与阿曼', '世袭苏丹国，内陆有伊玛目政权', 'Hereditary sultanate, contested by an imamate inland', '马斯喀特', [58.59, 23.61], '椰枣、渔业和印度洋帆船贸易支持沿海经济，港口关税是苏丹的重要收入。', 'Dates, fishing and Indian Ocean dhow trade sustain the coast and provide customs revenue.', 70, 15, 46, 23, 7, 8);
  countries.NEJ = country('NEJ', '内志与哈萨酋长国', '内志与哈萨', '沙特家族统治的酋长国', 'Emirate ruled by the House of Saud', '利雅得', [46.71, 24.63], '内志的牧业、绿洲椰枣与商队贸易连接1913年取得的哈萨地区和波斯湾沿岸。', 'Pastoralism, date oases and caravan trade connect Najd to al-Hasa, acquired in 1913, and the Gulf coast.', 70, 14, 48, 20, 6, 8);
  countries.QAT = country('QAT', '卡塔尔谢赫国', '卡塔尔', '世袭谢赫国，多哈有奥斯曼驻军', 'Hereditary sheikhdom with an Ottoman garrison at Doha', '多哈', [51.53, 25.29], '采珠船队与波斯湾商人维系沿海聚落，珍珠行情影响船东、潜水员和商户的收入。', 'Pearl fleets and Gulf merchants sustain coastal settlements, leaving incomes exposed to pearl prices.', 45, 12, 49, 20, 5, 6);
  countries.SMR = country('SMR', '圣马力诺共和国', '圣马力诺', '由两名执政官担任元首的共和国', 'Republic headed by two captains regent', '圣马力诺城', [12.45, 43.94], '山坡种植、石料开采与意大利邻近城镇的贸易构成小共和国的经济基础。', 'Hillside farming, quarrying and trade with neighbouring Italian towns sustain the republic.', 34, 14, 55, 26, 4, 5);

  // Older drafts used alternate codes. Keep them out of enumerable editor choices.
  const legacyCodes = { SIA: 'THA', BHU: 'BTN', BUL: 'BGR', COS: 'CRI', SAL: 'SLV', GUA: 'GTM', HAI: 'HTI', HON: 'HND' };

  const SOURCES = {
    franceConscription: { title: 'Loi du 7 août 1913 — Loi des trois ans', url: 'https://www.assemblee-nationale.fr/histoire/guerre_14-18/loi_3_ans/loi.asp' },
    nigeria: { title: 'Lugard and the Amalgamation of Nigeria — National Library of Nigeria', url: 'https://nigeriareposit.nln.gov.ng/items/ba9c8bba-e14a-4a2a-8da2-7bb3e10c815c/full' },
    togoland: { title: 'Colonial Warfare and Occupation (Africa) — 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/colonial-warfare-and-occupation-africa-2-0/' },
    chaplin: { title: 'Charlie Chaplin: 100 Years Ago Today', url: 'https://www.charliechaplin.com/en/infos/389-100-Years-Ago-Today' },
    albania: { title: 'Wied, Wilhelm, Prinz zu — 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/wied-wilhelm-prinz-zu/' },
    veracruz: { title: 'Occupation of Vera Cruz — Library of Congress', url: 'https://guides.loc.gov/chronicling-america-occupation-vera-cruz' },
    komagata: { title: 'The Komagata Maru Incident of 1914 — Government of Canada', url: 'https://www.canada.ca/en/parks-canada/news/2016/08/the-komagata-maru-incident-of-1914.html' },
    sarajevo: { title: 'July Crisis 1914 — Annika Mombauer, 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/july-crisis-1914-1-1/' },
    franceTax: { title: 'Institution de l’impôt sur le revenu — Assemblée nationale', url: 'https://www2.assemblee-nationale.fr/decouvrir-l-assemblee/histoire/1914-1918/institution-de-l-impot-sur-le-revenu/presentation' },
    panama: { title: 'Panama Canal Turns 90 — Panama Canal Authority', url: 'https://pancanal.com/en/panama-canal-turns-90/' },
    japanQingdao: { title: 'Qingdao, Siege of/German-Japanese War — 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/qingdao-siege-ofgerman-japanese-war/' },
    samoa: { title: 'August 1914: This Month Last Century — Museum of New Zealand Te Papa Tongarewa', url: 'https://blog.tepapa.govt.nz/2012/08/29/august-1914-this-month-last-century/' },
    newGuinea: { title: 'Pacific Islands — John Jennings, 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/pacific-islands/' },
    marne: { title: 'First Battle of the Marne — National Army Museum', url: 'https://ww1.nam.ac.uk/timeline/first-battle-marne/' },
    ottoman: { title: 'Caucasus Front — 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/caucasus-front-1-2/' },
    fed: { title: 'Reserve Banks Open for Business — Federal Reserve History', url: 'https://www.federalreservehistory.org/essays/reserve-banks-open' },
    coronel: { title: 'Battle of Coronel — National Army Museum', url: 'https://ww1.nam.ac.uk/timeline/battle-coronel/' },
    truce: { title: 'Christmas Truce — 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/christmas-truce/' },
    twentyOne: { title: 'Governments, Parliaments and Parties (China) — 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/governments-parliaments-and-parties-china/' },
    gallipoli: { title: 'Gallipoli, Campaign and Battle of — 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/gallipoli-campaign-and-battle-of/' },
    lusitania: { title: 'Sinking of the Lusitania — Library of Congress', url: 'https://guides.loc.gov/chronicling-america-lusitania-sinking/introduction' },
    easter: { title: 'The Easter Rising — National Army Museum', url: 'https://www.nam.ac.uk/explore/easter-rising' },
    somme: { title: '1916: Year of Attrition — National Army Museum', url: 'https://www.nam.ac.uk/explore/1916-year-attrition' },
    usEntry: { title: 'The Zimmermann Telegram — U.S. National Archives', url: 'https://www.archives.gov/education/lessons/zimmermann' },
    siam: { title: 'Centenary (Thailand) — 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/centenary-thailand/' },
    brazil: { title: 'Brazil — 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/brazil/' },
    armistice: { title: 'Key Dates — National WWI Museum and Memorial', url: 'https://www.theworldwar.org/learn/about-wwi/key-dates' },
    versailles: { title: 'The Paris Peace Conference and its Consequences — 1914-1918-Online', url: 'https://encyclopedia.1914-1918-online.net/article/the-paris-peace-conference-and-its-consequences-1-1-1-2/' }
  };

  function option(label, effects) { return { label, effects, fictional: true }; }
  function event(id, date, title, body, source, options, countriesFilter) {
    return { id, date, title, body, historical: true, fictionNotice: '正文概述史实。以下均为架空策略选项，效果是游戏推演。', source: { title: source.title, url: source.url }, countries: countriesFilter || [], options };
  }

  const HISTORICAL_EVENTS = [
    event('fra-three-year-law', '1914-01', '三年兵役法的第一个冬天', '1913年8月7日的法律将法国现役兵役从两年延至三年。该法第7条规定，1913年级新兵最迟于11月下旬入营。这个冬天，失去家庭主要劳动力的军属可以向市政府申请第12条规定的津贴。', SOURCES.franceConscription, [
      option('向国内工场订制营房冬衣，暂缓增发津贴', { treasury: -14, industry: 1.1, support: -2, development: 0.2 }),
      option('为军属设申领窗口，拨付过冬补助', { treasury: -9, support: 3, development: 0.3 })
    ], ['FRA']),
    event('nigeria-amalgamation', '1914-01', '南北尼日利亚合并', '1月1日，英国将南北尼日利亚的殖民行政合并。卢加德出任总督。尼日利亚国家图书馆所藏的文件集同时保留了统一预算方案、当天的总督讲话和当地报界的评论。', SOURCES.nigeria, [
      option('拨款让各地公所保留译员与来文窗口', { treasury: -7, support: 3, development: 0.4 }),
      option('统一税单与账目，以节支优先', { treasury: 6, support: -2 })
    ], ['GBR', 'NGA']),
    event('chaplin-tramp', '1914-02', '小流浪汉登上银幕', '1914年2月7日，查理·卓别林在《威尼斯儿童汽车赛》（Kid Auto Races at Venice）中首次以“小流浪汉”造型出现在银幕上。新兴电影业给城市观众带来大众娱乐，也呈现了文化产业投资的机会。', SOURCES.chaplin, [
      option('扶持放映、剧场与城市文化', { treasury: -7, support: 2, development: 1.2 }),
      option('让私人投资承担扩张成本', { treasury: 4, industry: 0.3, support: -1, development: 0.2 })
    ]),
    event('albania-wied', '1914-03', '都拉斯迎来阿尔巴尼亚亲王', '威廉·维德亲王于1914年3月7日抵达都拉斯就任阿尔巴尼亚亲王。新政权遭遇地方起义、列强角力与薄弱行政能力，9月亲王离境。', SOURCES.albania, [
      option('资助国际监督与地方行政调停', { treasury: -10, support: 2, development: 0.8 }),
      option('避免追加承诺，保留财政空间', { treasury: 5, support: -1, development: -0.2 })
    ]),
    event('veracruz', '1914-04', '韦拉克鲁斯港的美军登陆', '美国海军陆战队于4月21日占领墨西哥港口韦拉克鲁斯。美国与墨西哥革命时期的紧张关系升级，港口封锁、撤侨和调停都伴随现实代价。', SOURCES.veracruz, [
      option('支持调停和撤侨通道', { treasury: -8, support: 2, development: 0.4 }),
      option('优先保障贸易航线与边境安全', { treasury: -5, industry: 0.5, support: -2 })
    ]),
    event('komagata-maru', '1914-05', '科马加塔丸号抵达温哥华', '1914年5月23日，载有376名南亚乘客的科马加塔丸号驶抵温哥华。加拿大排斥性入境政策阻止乘客上岸。当地南亚社群组织法律挑战与援助，船只最终在7月离港返印。', SOURCES.komagata, [
      option('出资协助乘客聘请律师与购置补给', { treasury: -9, support: 3, development: 0.4 }),
      option('只资助本国移民咨询，保留援助预算', { treasury: 2, support: -2, development: 0.2 })
    ]),
    event('sarajevo', '1914-06', '萨拉热窝刺杀震动欧洲', '奥匈皇储弗朗茨·斐迪南与妻子索菲于1914年6月28日在萨拉热窝遇刺。刺杀引发外交危机。事件本身没有决定战争必然发生，随后各国政府的决策加速了危机。', SOURCES.sarajevo, [
      option('推动盟国与中立国联络降温', { treasury: -7, support: 2, development: 0.3 }),
      option('提升戒备并保证铁路动员能力', { treasury: -10, industry: 0.8, support: -2 })
    ]),
    event('france-income-tax', '1914-07', '法国通过综合所得税法', '7月15日，法国财政法设立综合累进所得税。战争推迟了实施，税务机关到1916年才首次对1915年的收入征税。新法最高税率为2%，并为有家庭负担的纳税人设置减免。', SOURCES.franceTax, [
      option('以未来税收作担保筹措公共服务预算', { treasury: 14, support: -1, development: 0.8 }),
      option('缩小新税范围以安抚纳税者', { treasury: 3, support: 2, development: -0.3 })
    ], ['FRA']),
    event('july-crisis', '1914-07', '七月危机的最后通牒', '奥匈于7月23日向塞尔维亚发出最后通牒，并在7月28日宣战。随后危机在联盟体系与动员决策下迅速扩大。各国仍有外交选择，但战争扩大的风险极高。', SOURCES.sarajevo, [
      option('支持国际会议与有限调停', { treasury: -9, support: 3, development: 0.3 }),
      option('为国内铁路预留应急运力', { treasury: -15, industry: 1, support: -3 })
    ]),
    event('belgium-invasion', '1914-08', '德军越境进入比利时', '德国于1914年8月4日入侵中立的比利时，英国随后对德宣战。战争改变欧洲边界与民生，难民救助、工业动员和联盟承诺都要求资源。', SOURCES.sarajevo, [
      option('建立跨境难民救济基金', { treasury: -12, support: 3, development: 0.4 }),
      option('立即扩大军需生产', { treasury: -8, industry: 1.2, support: -2 })
    ]),
    event('panama-canal', '1914-08', '巴拿马运河开通跨洋航路', '巴拿马运河于1914年8月15日正式开放通航，缩短大西洋与太平洋之间的航程。世界大战与首年运营限制了它立即发挥的商业价值，但跨洋交通格局由此改变。', SOURCES.panama, [
      option('投资港口、仓储和航运服务', { treasury: -11, industry: 0.9, development: 1.1 }),
      option('以低税吸引贸易和外资', { treasury: 5, industry: 0.4, support: -1, development: 0.4 })
    ]),
    event('japan-ultimatum', '1914-08', '日本向德国提出胶州湾最后通牒', '日本于8月15日要求德国撤出东亚并交还胶州湾租借地，8月23日对德宣战。日本的参战将欧洲战争进一步带入东亚与太平洋。', SOURCES.japanQingdao, [
      option('把海军行动限制在既定盟约范围', { treasury: -9, support: 2, development: 0.3 }),
      option('扩张海军行动以获取战略筹码', { treasury: -15, industry: 0.9, support: -2 })
    ], ['JPN']),
    event('togoland', '1914-08', '多哥兰的八月', '英国从黄金海岸、法国从达荷美出兵德属多哥兰，德方于8月26日投降。居民面对军队征调物资与当地行政易手。英法随后分区占领。', SOURCES.togoland, [
      option('按收据补偿被征用的车马和口粮', { treasury: -10, support: 3 }),
      option('先恢复集市和沿海货运', { treasury: -4, development: 0.8, support: -1 })
    ], ['FRA', 'GBR', 'DEU', 'TGO']),
    event('samoa-occupation', '1914-08', '新西兰远征军占领德属萨摩亚', '8月29日，新西兰远征军在阿皮亚登陆，未遇武装抵抗。德国对萨摩亚西部的行政管理由此中断，新西兰开始实行军事占领。当地社会此后须同新的行政当局交涉。', SOURCES.samoa, [
      option('由新西兰接办行政，给阿皮亚的医院和码头拨款', { treasury: -12, support: 2, development: 0.5, owners: { 'german-samoa': 'NZL' } }),
      option('请当地会议临时管理港务，推迟办理行政移交', { treasury: 3, support: -1 })
    ], ['GBR', 'NZL']),
    event('new-guinea-bita-paka', '1914-09', '比塔帕卡战斗与新几内亚电台', '澳大利亚海军与军事远征军1914年9月在德属新几内亚登陆，9月11日在比塔帕卡交战并夺取无线电台。此后相关德属领地被协约国占领。', SOURCES.newGuinea, [
      option('先保障当地补给与行政连续性', { treasury: -9, support: 2, owners: { 'german-new-guinea': 'AUS' } }),
      option('快速接管海岸无线电与港口', { treasury: -5, industry: 0.6, support: -2, owners: { 'german-new-guinea': 'AUS' } })
    ], ['AUS', 'GBR']),
    event('marne', '1914-09', '马恩河战役阻止德军迅速攻入巴黎', '9月的马恩河战役迫使德军后撤，德国经巴黎快速取胜的计划受挫。此后西线逐渐形成长期阵地战。法国政府曾暂迁波尔多，后勤与民用经济面临长期压力。', SOURCES.marne, [
      option('保护铁路、医院与民用补给', { treasury: -12, support: 3, development: 0.3 }),
      option('把工厂和铁路优先转入军需', { treasury: -7, industry: 1.4, support: -3 })
    ]),
    event('ottoman-black-sea', '1914-10', '奥斯曼舰队袭击黑海港口', '1914年10月29日，奥斯曼舰队袭击俄国黑海港口。11月初奥斯曼与协约国进入战争状态，黑海、海峡与中东战线随之扩大。', SOURCES.ottoman, [
      option('为海峡周边平民和商船设立援助', { treasury: -9, support: 3, development: 0.2 }),
      option('增加港口防御和海岸警备', { treasury: -13, industry: 0.7, support: -1 })
    ]),
    event('coronel', '1914-11', '智利海岸外的科罗内尔海战', '1914年11月1日，英国皇家海军与德国东亚分舰队在智利科罗内尔海战，英国遭受重大损失。远洋海上交通与中立港口的贸易风险陡增。', SOURCES.coronel, [
      option('提高商船护航与海事保险准备', { treasury: -8, support: 2, development: 0.3 }),
      option('缩减高风险航线以保留船队', { treasury: 4, industry: -0.5, support: -1 })
    ]),
    event('qingdao-fall', '1914-11', '青岛守军投降', '11月7日，青岛的德国守军向日英联军投降。日本占领德国向中国租借的胶州湾。由港口通向济南的铁路，也成了中日两国交涉的重点。', SOURCES.japanQingdao, [
      option('接管港口租借区并保障商业航运', { treasury: -10, industry: 0.6, support: -1 }),
      option('交由多国监督并减少占领成本', { treasury: 2, support: 2 })
    ], ['JPN']),
    event('fed-opens', '1914-11', '美国十二家联邦储备银行开业', '美国十二家联邦储备银行于1914年11月16日开始营业，旨在增强货币、信贷和银行体系的稳定性。战争已扰动商业与金融，金融基础设施将影响经济韧性。', SOURCES.fed, [
      option('强化应急信贷与金融稳定', { treasury: -7, industry: 0.5, development: 1.2 }),
      option('优先保持地方银行自主空间', { treasury: 4, support: 1, development: 0.2 })
    ], ['USA']),
    event('christmas-truce', '1914-12', '西线部分地段出现圣诞停火', '1914年圣诞前后，西线一些地段的士兵自发停火、交谈并交换物品。各地停火时间长短不一。伤亡、疲劳与后勤仍是各国社会面临的难题。', SOURCES.truce, [
      option('支持医疗、休整和战俘联络', { treasury: -9, support: 4, development: 0.3 }),
      option('维持既有假期安排，拨款给军需工场', { treasury: -4, industry: 0.7, support: -3 })
    ]),
    event('china-twenty-one-demands', '1915-01', '日本向中国提出“二十一条要求”', '日本于1915年1月向中华民国政府提出一组要求，涉及山东、南满洲、东部内蒙古与在华权益。中国抵抗并寻求国际关注，谈判在5月形成协议。', SOURCES.twentyOne, [
      option('以外交照会和国际舆论争取回旋', { treasury: -7, support: 2, development: 0.2 }),
      option('接受部分要求以换取暂时稳定', { treasury: 3, support: -4, development: -0.8 })
    ], ['CHN']),
    event('lusitania', '1915-05', '卢西塔尼亚号沉没引发外交风暴', '德国潜艇于1915年5月7日击沉英国客轮卢西塔尼亚号，近1,200人死亡，其中包括美国乘客。事件冲击中立国舆论和跨大西洋航运安全。', SOURCES.lusitania, [
      option('扩大海上救援与中立国交涉', { treasury: -8, support: 3, development: 0.2 }),
      option('立即扩充护航与反潜投入', { treasury: -13, industry: 1, support: -2 })
    ]),
    event('gallipoli-evacuation', '1916-01', '加里波利撤退结束一场代价高昂的登陆战', '协约国于1915年底至1916年1月撤出加里波利半岛，伤亡沉重的战役未能打通海峡或迫使奥斯曼退出战争。', SOURCES.gallipoli, [
      option('优先照护伤兵并复盘后勤', { treasury: -10, support: 3, development: 0.5 }),
      option('把撤出的兵力重新投入战场', { treasury: -6, industry: 0.7, support: -2 })
    ]),
    event('easter-rising', '1916-04', '都柏林复活节起义', '1916年4月，爱尔兰共和派在都柏林发动起义，起义持续约一周，随后遭镇压。处决与政治反应推动了爱尔兰民族主义的发展。', SOURCES.easter, [
      option('展开政治谈判并收敛惩罚', { treasury: -7, support: 3, development: 0.3 }),
      option('依靠强制措施恢复秩序', { treasury: -5, support: -5, industry: 0.2 })
    ], ['GBR']),
    event('somme', '1916-07', '索姆河攻势开启', '英法联军于1916年7月1日在索姆河发动大规模攻势，首日英军伤亡极重。战役持续数月，体现阵地战对工业、财政和社会韧性的巨大消耗。', SOURCES.somme, [
      option('加强伤员照护和前线轮换', { treasury: -13, support: 3, industry: -0.2 }),
      option('集中工厂产能和炮弹供应', { treasury: -9, industry: 1.3, support: -3 })
    ]),
    event('us-enters-war', '1917-04', '美国国会对德宣战', '美国国会于1917年4月6日对德宣战。美国的金融、工业与人员投入改变了协约国的资源平衡。', SOURCES.usEntry, [
      option('协调贷款、物资和运输能力', { treasury: -9, industry: 0.7, development: 0.8 }),
      option('优先扩充军队与战争生产', { treasury: -14, industry: 1.5, support: -2 })
    ], ['USA']),
    event('siam-joins-war', '1917-07', '暹罗向同盟国宣战并派遣远征队', '暹罗于1917年7月22日对德、奥匈宣战，随后派出远征军赴欧洲，并借参战推动外交地位与国际承认。', SOURCES.siam, [
      option('有限派遣并优先训练医疗与航空人员', { treasury: -8, development: 1, support: 1 }),
      option('大规模扩军以争取国际筹码', { treasury: -14, industry: 0.7, support: -2 })
    ], ['THA']),
    event('brazil-war', '1917-10', '巴西对德国宣战', '德国潜艇攻击巴西商船后，巴西于1917年10月26日对德宣战，提供海军巡逻与医疗支援。', SOURCES.brazil, [
      option('投入海上巡逻与医疗支援', { treasury: -9, support: 2, development: 0.5 }),
      option('扩大出口供给并限制军事承诺', { treasury: 6, industry: 0.5, support: -1 })
    ], ['BRA']),
    event('armistice-1918', '1918-11', '停战协定于11月11日生效', '停战协定于1918年11月11日上午11时生效，西线战斗停止。停战结束了大规模交战，但欧洲社会仍面对复员、伤残照护、粮食和财政重建。', SOURCES.armistice, [
      option('把预算转向复员、伤残照护和重建', { treasury: -11, support: 4, development: 1.2, industry: -0.3 }),
      option('维持军需产能以稳就业和出口', { treasury: 2, industry: 0.8, support: -2, development: 0.3 })
    ]),
    event('paris-peace', '1919-01', '巴黎和会开幕，讨论战后安排', '巴黎和会于1919年1月18日开幕，主要协约国讨论对德和约及新的国际安排。和会既带来重建与安全框架的机会，也引发赔偿、民族自决和新边界争议。', SOURCES.versailles, [
      option('为重建和国际合作投入资源', { treasury: -12, support: 3, development: 1 }),
      option('优先要求安全保障与赔偿', { treasury: 3, industry: 0.5, support: -3, development: -0.4 })
    ])
  ];
  // Countries without a sourced January dispatch still get an opening cabinet
  // decision based on their own economy, so every start begins with a choice.
  function openingBriefing(state) {
    const id = `opening-${state.player}-${monthOf(state)}`;
    if (state.resolved.includes(id)) return null;
    const date = monthOf(state);
    const country = getCountry(state.player);
    const textile = state.player === 'CHN' || state.player === 'JPN';
    return {
      id, date, title: `新一年：${country.short}内阁履新`,
      body: `这是 ${country.name} 的 ${state.year} 年 ${state.month} 月。${country.economy} 内阁需要在国库、工业与民生之间安排第一批拨款；国家档案与「国政」页中的产业、民心与发展，决定了季度的成绩。`,
      historical: false, fictionNotice: '本公文依据开局国家概况生成，并非史料记载的具体历史事件；选项与数值属于游戏推演。',
      countries: [state.player], source: { title: '国家档案 · 开局经济概况', url: '' },
      options: textile
        ? [option('拨款扶持地方纺织工场', { treasury: -12, industry: 1.2 }),
           option('维持现状，充实国库储备', { treasury: 12, industry: -0.4 })]
        : [option('兴修道路与铁路支线', { treasury: -12, development: 1.2 }),
           option('维持现状，充实国库储备', { treasury: 12, development: -0.4 })]
    };
  }

  const ACTIONS = [
    { id: 'railway', label: '修建货运支线', description: '把煤矿、农场与车站接通，提高产业和发展。', effects: { treasury: -18, industry: 2, development: 2 } },
    { id: 'industrial-contracts', label: '订购国产机床', description: '把公共订单交给国内工场，短期挤占民用品供应。', effects: { treasury: -14, industry: 3.5, support: -1 } },
    { id: 'public-schools', label: '增办市镇学堂', description: '拨款支付教师薪金，改善教育和民心。', effects: { treasury: -11, development: 2.4, support: 0.7 } },
    { id: 'social-relief', label: '开办平价粮站', description: '补贴面粉与谷物，帮助工人家庭渡过物价波动。', effects: { treasury: -10, support: 3.5, development: 0.2 } },
    { id: 'budget-discipline', label: '展缓公署修缮', description: '收回闲置拨款，地方设施的维护将延后。', effects: { treasury: 9, support: -1, development: -0.5 } },
    { id: 'tax-reform', label: '征收临时附加税', description: '补充国库，商号周转与家庭预算将承受压力。', effects: { treasury: 17, industry: -0.8, support: -3 } }
  ];
  const actionsById = new Map(ACTIONS.map(action => [action.id, action]));
  const metricLabels = { treasury: '国库', industry: '产业', support: '民心', development: '发展', debt: '欠款' };
  const indexMetrics = ['industry', 'support', 'development'];
  const cashLimit = 1e12;
  const datePattern = /^(\d{4,})-(0[1-9]|1[0-2])$/;
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const record = obj => !!obj && typeof obj === 'object' && !Array.isArray(obj);
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const tenth = n => Math.round(n * 10) / 10;
  const money = n => Math.round(n * 100) / 100;
  const copy = obj => JSON.parse(JSON.stringify(obj));

  function number(value, fallback = 0) {
    if (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) return fallback;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function safeKey(value) {
    const key = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
    return key && !['__proto__', 'constructor', 'prototype'].includes(key) ? key : '';
  }

  function codeOf(value) {
    const code = safeKey(value).toUpperCase();
    return has(legacyCodes, code) ? legacyCodes[code] : code;
  }
  function monthOf(state) { return `${String(state.year).padStart(4, '0')}-${String(state.month).padStart(2, '0')}`; }
  function validDate(date) { return typeof date === 'string' && datePattern.test(date) && Number(date.split('-')[0]) > 0; }
  function serial(date) { const [year, month] = date.split('-').map(Number); return year * 12 + month; }

  function ownerMap(input) {
    const result = {};
    if (record(input)) {
      for (const [id, value] of Object.entries(input)) {
        const key = safeKey(id), code = codeOf(value);
        if (key && code) result[key] = code;
      }
    }
    return result;
  }

  function geography() { return Array.isArray(root.ATLAS_GEOGRAPHY?.regions) ? root.ATLAS_GEOGRAPHY.regions : []; }

  function baselineOwners() {
    // Keep this small snapshot in the save. Pure turn rules never read live geometry.
    const owners = {};
    for (const region of geography()) {
      const id = safeKey(region?.id), code = codeOf(region?.owner);
      if (id && code) owners[id] = code;
    }
    return owners;
  }

  function getCountry(id) {
    const code = codeOf(id);
    if (has(countries, code)) return copy(countries[code]);
    const regions = geography();
    const region = regions.find(r => codeOf(r?.id) === code) || regions.find(r => codeOf(r?.owner) === code);
    const name = String(region?.name || code || '未知地区');
    return country(code, name, name, '政体待考', 'Government unrecorded', '—', null,
      '本档案沿用地图名称，经济指标取剧本基准值。', 'The map supplies the name. Economic indices use the scenario baseline.', 100, 35, 50, 30, 14, 12);
  }

  function normalizedEffects(raw) {
    const effects = {};
    if (!record(raw)) return effects;
    for (const key of ['treasury', ...indexMetrics]) {
      if (has(raw, key)) effects[key] = number(raw[key]);
    }
    const owners = ownerMap(raw.owners);
    if (Object.keys(owners).length) effects.owners = owners;
    return effects;
  }

  function normalizedEvents(rows) {
    const ids = new Set(), events = [];
    rows.forEach((raw, index) => {
      if (!record(raw) || !validDate(raw.date)) return;
      const seed = safeKey(raw.id) || `custom-${raw.date}-${index + 1}`;
      let id = seed, suffix = 1;
      while (ids.has(id)) id = `${seed}-${++suffix}`;
      ids.add(id);
      const options = (Array.isArray(raw.options) ? raw.options : []).filter(record).map((opt, i) => ({
        label: String(opt.label || `方案 ${i + 1}`), effects: normalizedEffects(opt.effects), fictional: true
      }));
      if (options.length === 0) options.push(option('拨款办理', { treasury: -3, development: 0.5 }));
      if (options.length === 1) options.push(option('保留本期预算', { support: -1 }));
      events.push({ id, date: raw.date, title: String(raw.title || '未命名档案'), body: String(raw.body ?? raw.text ?? ''),
        historical: raw.historical !== false, fictionNotice: String(raw.fictionNotice || '选项与指标变化为剧本推演。'),
        countries: Array.isArray(raw.countries) ? [...new Set(raw.countries.map(codeOf).filter(Boolean))] : [],
        source: { title: String(raw.source?.title || '自定义剧本'), url: String(raw.source?.url || '') }, options });
    });
    return events.sort((a, b) => serial(a.date) - serial(b.date));
  }

  // Event packs live in events/*.js and register as ATLAS_EVENTS_<year>.
  // Each row is the compact tuple: [id, date, title, body, countries, sourceTitle, sourceUrl, options]
  function packEvents() {
    const out = [], seen = new Set();
    for (const key of Object.keys(root)) {
      if (!/^ATLAS_EVENTS_\d{4}$/.test(key)) continue;
      const rows = root[key];
      if (!Array.isArray(rows)) continue;
      for (const row of rows) {
        if (!Array.isArray(row) || row.length < 8) continue;
        const [id, date, title, body, countries, srcTitle, srcUrl, options] = row;
        const key2 = String(id || '');
        if (!key2 || seen.has(key2) || !validDate(date)) continue;
        seen.add(key2);
        const opts = (Array.isArray(options) ? options : [])
          .filter(Array.isArray)
          .map(([label, effects]) => ({ label: String(label), effects: record(effects) ? { ...effects } : {}, fictional: true }));
        if (opts.length < 2) continue;
        out.push({
          id: key2,
          date,
          title: String(title || ''),
          body: String(body || ''),
          historical: true,
          fictionNotice: '正文概述史实。以下均为架空策略选项，效果是游戏推演。',
          source: { title: String(srcTitle || '史实综述'), url: String(srcUrl || '') },
          countries: countries
            ? String(countries).split(',').map(c => codeOf(c.trim())).filter(Boolean)
            : [],
          options: opts,
        });
      }
    }
    return out;
  }

  function defaultScenario() {
    return { id: 'opening-1914', stock: true, name: '1914 · 风暴前的世界', start: '1914-01', treasury: 100, owners: {},
      events: [...copy(HISTORICAL_EVENTS), ...packEvents()], description: '每回合一月。史料记录当时发生的事，选择与数值属于本局推演。' };
  }

  function normalizedScenario(input, profile) {
    const raw = record(input) ? input : {};
    const stock = raw.stock === true;
    const result = { id: String(raw.id || 'opening-1914'), stock, name: String(raw.name || '1914 · 风暴前的世界'),
      start: validDate(raw.start) ? raw.start : '1914-01', treasury: clamp(number(raw.treasury, profile.initial.treasury), 0, cashLimit),
      owners: ownerMap(raw.owners), events: normalizedEvents(Array.isArray(raw.events) ? raw.events : (stock ? defaultScenario().events : HISTORICAL_EVENTS)),
      description: String(raw.description || '每回合一月。史料记录当时发生的事，选择与数值属于本局推演。') };
    // Explicit scenario-wide budget overrides are optional. A changed treasury never changes the tax base.
    for (const key of ['monthlyIncome', 'monthlyExpense']) {
      if (raw[key] != null) result[key] = Math.max(0, number(raw[key], profile.budget[key === 'monthlyIncome' ? 'income' : 'expense']));
    }
    return result;
  }

  function isApplicable(event, player) { return event.countries.length === 0 || event.countries.includes(player); }

  function queueMonth(state, previous = []) {
    const resolved = new Set([...state.resolved, ...state.queue]), now = monthOf(state);
    const due = state.scenario.events.filter(e => e.date === now && !resolved.has(e.id) && isApplicable(e, state.player)).map(e => e.id);
    if (!due.length) {
      const briefing = openingBriefing(state);
      if (briefing) {
        const existing = state.scenario.events.some(e => e.id === briefing.id);
        if (!existing) state.scenario.events.push(briefing);
        due.push(briefing.id);
      }
    }
    const pending = new Set(previous.filter(id => !due.includes(id) && state.scenario.events.some(e => e.id === id)));
    const carry = state.scenario.events.filter(e => pending.has(e.id) && isApplicable(e, state.player)).map(e => e.id);
    state.queue = [...new Set([...previous.filter(id => carry.includes(id)), ...due])];
  }

  function eventById(state, id) {
    return (state?.scenario?.events || []).find(e => e.id === String(id || '')) || null;
  }

  function currentEvent(state) {
    if (!state?.queue?.length) return null;
    return state.scenario.events.find(e => e.id === state.queue[0]) || null;
  }

  function initialGoals(state) {
    const months = 13 - state.month, now = monthOf(state), yearEnd = `${now.split('-')[0]}-12`;
    const dueCount = state.scenario.events.filter(e => e.date >= now && e.date <= yearEnd && isApplicable(e, state.player)).length;
    const targets = [
      { id: 'solvent', label: '留足扣除欠款后的财政储备', metric: 'reserve', target: money(Math.max(8, state.treasury * 0.65)) },
      { id: 'develop', label: '改善交通与公共教育', metric: 'development', target: Math.min(100, tenth(state.development + Math.min(6, months))) },
      { id: 'legitimacy', label: '维持民意支持', metric: 'support', target: clamp(tenth(state.support - 2), 30, 100) }
    ];
    targets.push(dueCount ? { id: 'dispatches', label: '办结本年历史议案', metric: 'termDecisions', target: Math.min(5, dueCount) }
      : { id: 'projects', label: '执行公共投资', metric: 'termInvestments', target: Math.min(3, months) });
    return targets;
  }

  function goals(state) {
    if (!state?.termGoals) return [];
    return state.termGoals.map(goal => {
      const value = goal.metric === 'reserve' ? money(Math.max(0, state.treasury - state.debt)) : number(state[goal.metric]);
      return { ...goal, value, done: value >= goal.target };
    });
  }

  function logEntry(state, kind, title, text, effects = {}, extra = {}) {
    state.log.push({ date: monthOf(state), kind, title, text, effects, ...extra });
  }

  function create(scenario, player = 'FRA') {
    const code = codeOf(player) || 'FRA', profile = getCountry(code);
    const settings = normalizedScenario(scenario, profile);
    const [year, month] = settings.start.split('-').map(Number);
    const state = { version: VERSION, player: code, scenario: settings, year, month, turn: 0,
      ...profile.initial, treasury: settings.treasury, debt: 0,
      monthlyBaseIncome: settings.monthlyIncome ?? profile.budget.income, monthlyBaseExpense: settings.monthlyExpense ?? profile.budget.expense,
      baseOwners: baselineOwners(), owners: { ...settings.owners }, queue: [], resolved: [], actionUsed: null,
      techs: {}, research: {}, economy: { stock: { grain: 40, steel: 30, supplies: 30 }, stance: 'balanced', last: null, shortages: [] },
      civics: { slots: [null, null, null], wellbeing: 50, era: 'normal', streak: 0, history: [] },
      leaders: null,
      termYear: year, termGoals: [], termDecisions: 0, termInvestments: 0, assessments: [], terms: [], log: [] };
    state.termGoals = initialGoals(state);
    queueMonth(state);
    logEntry(state, 'start', `${profile.short}内阁履任`, `期初国库 ${state.treasury}。每月可施行一项国策，每季度结算成绩。`);
    return state;
  }

  function restore(data) {
    const parsed = typeof data === 'string' ? JSON.parse(data) : data;
    const raw = record(parsed?.state) ? parsed.state : parsed;
    if (!record(raw) || !('player' in raw || 'year' in raw || 'scenario' in raw)) throw new TypeError('无法辨认存档内容。');
    const state = create(raw.scenario, raw.player);
    state.year = Math.max(1, Math.floor(number(raw.year, state.year)));
    state.month = clamp(Math.floor(number(raw.month, state.month)), 1, 12);
    state.turn = Math.max(0, Math.floor(number(raw.turn, serial(monthOf(state)) - serial(state.scenario.start))));
    const cash = number(raw.treasury, state.treasury);
    state.treasury = clamp(cash, 0, cashLimit);
    state.debt = clamp(number(raw.debt) + Math.max(0, -cash), 0, cashLimit);
    for (const key of indexMetrics) state[key] = clamp(tenth(number(raw[key], state[key])), 0, 100);
    for (const key of ['monthlyBaseIncome', 'monthlyBaseExpense']) state[key] = Math.max(0, number(raw[key], state[key]));
    if (record(raw.baseOwners)) state.baseOwners = ownerMap(raw.baseOwners);
    state.owners = { ...state.scenario.owners, ...ownerMap(raw.owners) };
    if (record(raw.trade)) state.trade = copy(raw.trade);
    if (record(raw.war)) state.war = copy(raw.war);
    if (Array.isArray(raw.tech)) state.tech = raw.tech.filter(id => typeof id === 'string' && safeKey(id));
    if (record(raw.techs)) state.techs = copy(raw.techs);
    if (record(raw.research)) state.research = copy(raw.research);
    if (record(raw.economy)) state.economy = copy(raw.economy);
    if (record(raw.civics)) state.civics = copy(raw.civics);
    if (record(raw.leaders)) state.leaders = copy(raw.leaders);
    for (const key of ['log', 'assessments', 'terms']) {
      state[key] = (Array.isArray(raw[key]) ? raw[key] : []).filter(record).map(copy);
    }
    const now = monthOf(state), thisYear = `${now.split('-')[0]}-`;
    const yearLog = state.log.filter(line => typeof line.date === 'string' && line.date.startsWith(thisYear) && line.date <= now);
    const resolved = Array.isArray(raw.resolved) ? raw.resolved.map(safeKey).filter(Boolean) : [];
    for (const line of state.log) if (line.kind === 'event' && safeKey(line.eventId)) resolved.push(line.eventId);
    state.resolved = [...new Set(resolved)];
    const currentPolicy = yearLog.find(line => line.date === now && line.kind === 'policy');
    state.actionUsed = safeKey(raw.actionUsed) || (currentPolicy ? safeKey(currentPolicy.actionId) || 'legacy-policy' : null);
    state.termYear = state.year;
    state.termDecisions = Math.max(0, Math.floor(number(raw.termDecisions, yearLog.filter(line => line.kind === 'event').length)));
    state.termInvestments = Math.max(0, Math.floor(number(raw.termInvestments, yearLog.filter(line => line.kind === 'policy' && line.effects?.treasury < 0).length)));
    const oldGoals = Array.isArray(raw.termGoals) ? raw.termGoals.filter(g => record(g) && typeof g.metric === 'string' && Number.isFinite(g.target)) : [];
    if (oldGoals.length && number(raw.termYear, state.year) === state.year) state.termGoals = oldGoals.map(copy);
    else if (state.year !== Number(state.scenario.start.split('-')[0])) state.termGoals = initialGoals(state);
    queueMonth(state, Array.isArray(raw.queue) ? raw.queue.map(safeKey) : []);
    return state;
  }

  // Changes relative to the unedited map affect administration and receipts only at the margin.
  function territoryRevenue(state) {
    let net = 0;
    for (const [id, owner] of Object.entries(state.owners)) {
      if (!has(state.baseOwners, id)) continue;
      const original = state.baseOwners[id];
      if (owner === original) continue;
      net += Number(owner === state.player) - Number(original === state.player);
    }
    return clamp(net * 0.5, -3, 3);
  }

  // Approximate monthly extraordinary appropriations follow the historical entry month.
  const warStarts = { AUT: '1914-07', SRB: '1914-07', FRA: '1914-08', GBR: '1914-08', DEU: '1914-08', RUS: '1914-08',
    BEL: '1914-08', MNE: '1914-08', JPN: '1914-08', AUS: '1914-08', NZL: '1914-08', CAN: '1914-08', IND: '1914-08', ZAF: '1914-08',
    OTT: '1914-10', ITA: '1915-05', BGR: '1915-10', POR: '1916-03', ROU: '1916-08', USA: '1917-04', GRC: '1917-06',
    THA: '1917-07', CHN: '1917-08', BRA: '1917-10' };
  const warEnds = { RUS: '1918-03', BGR: '1918-10', OTT: '1918-11', ROU: '1918-05' };

  function techBonus(state) {
    return typeof root.ATLAS_TECH?.bonus === 'function'
      ? root.ATLAS_TECH.bonus(state)
      : { incomeMul: 0, attackMul: 0, defenceMul: 0, recruitDiscount: 0, supplyBonus: 0, supportDrift: 0, developmentDrift: 0 };
  }

  function actionFor(state, id) {
    if (actionsById.has(id)) return actionsById.get(id);
    return typeof root.ATLAS_TECH?.actionFor === 'function' ? root.ATLAS_TECH.actionFor(state, id) : null;
  }

  function forecast(state) {
    const now = state.year * 12 + state.month, start = warStarts[state.player];
    const wartime = !!start && now >= serial(start) && now < serial(warEnds[state.player] || '1918-11');
    const territorial = territoryRevenue(state);
    const trade = typeof root.ATLAS_TRADE?.income === 'function' ? number(root.ATLAS_TRADE.income(state)) : 0;
    const base = state.monthlyBaseIncome + state.industry * 0.13 + state.development * 0.08 + territorial + trade;
    const tech = techBonus(state);
    const civMul = typeof root.ATLAS_CIVICS?.incomeMul === 'function' ? root.ATLAS_CIVICS.incomeMul(state) : 0;
    const leadMul = typeof root.ATLAS_LEADERS?.incomeMul === 'function' ? root.ATLAS_LEADERS.incomeMul(state) : 0;
    const income = Math.max(0, money(base * (1 + tech.incomeMul + civMul + leadMul)));
    // Standing armies cost money every month; the bill is weighted by division
    // template, so heavy formations are a lasting drain rather than a one-off fee.
    const army = typeof root.ATLAS_WAR?.upkeep === 'function' ? number(root.ATLAS_WAR.upkeep(state)) : 0;
    const operating = money(state.monthlyBaseExpense + (wartime ? 6.5 : 0) + army);
    const repayment = money(Math.min(state.debt, Math.max(0, income - operating)));
    const expense = money(operating + repayment);
    return { income, expense, net: money(income - expense), operating, repayment, territorial, trade, wartime, army, techIncome: money(base * tech.incomeMul) };
  }

  function applyEffects(state, effects) {
    const actual = {};
    if (has(effects, 'treasury')) {
      const before = state.treasury, balance = money(before + effects.treasury);
      state.treasury = clamp(balance, 0, cashLimit);
      actual.treasury = money(state.treasury - before);
      if (balance < 0) {
        const oldDebt = state.debt;
        state.debt = money(Math.min(cashLimit, oldDebt - balance));
        actual.debt = money(state.debt - oldDebt);
      }
    }
    for (const key of indexMetrics) {
      if (!has(effects, key)) continue;
      const before = state[key];
      state[key] = clamp(tenth(before + effects[key]), 0, 100);
      actual[key] = tenth(state[key] - before);
    }
    if (effects.owners) {
      for (const [id, owner] of Object.entries(effects.owners)) {
        if ((state.owners[id] ?? state.baseOwners[id]) === owner) continue;
        state.owners[id] = owner;
        (actual.owners ||= {})[id] = owner;
      }
    }
    return actual;
  }

  const signed = n => n > 0 ? `+${n}` : String(n);
  function describe(effects) {
    const parts = [];
    for (const [key, label] of Object.entries(metricLabels)) {
      if (effects[key]) parts.push(`${label} ${signed(effects[key])}`);
    }
    for (const [id, code] of Object.entries(effects.owners || {})) parts.push(`${id} 移交 ${code}`);
    return parts.join('，') || '账面指标持平';
  }

  /** A small economy feels the same decree in smaller absolute numbers.
   *  Scaling keeps poor starts solvent while rich powers keep their full weight. */
  function fiscalScale(state) {
    const income = number(state.monthlyBaseIncome, 14);
    return clamp(income / 19, 0.55, 1.15);
  }

  function decide(state, index, expectedId) {
    const item = currentEvent(state);
    if (!item) return { ok: false, message: '本月没有待议公文。' };
    if (expectedId !== undefined && expectedId !== item.id) return { ok: false, message: '当前待议公文已更新。' };
    if (!Number.isInteger(index) || index < 0 || index >= item.options.length) return { ok: false, message: '请选择有效的议案选项。' };
    const selected = item.options[index];
    const scaled = { ...selected.effects };
    if (number(scaled.treasury, 0)) scaled.treasury = money(number(scaled.treasury) * fiscalScale(state));
    const effects = applyEffects(state, scaled);
    state.queue.shift();
    state.resolved.push(item.id);
    state.termDecisions++;
    const text = `内阁决定${selected.label}。${describe(effects)}。`;
    logEntry(state, 'event', item.title, text, effects, { eventId: item.id, optionIndex: index, optionLabel: selected.label, source: { ...item.source } });
    return { ok: true, message: text, effects, event: item };
  }

  function canAct(state, id) {
    const action = actionFor(state, id);
    if (!action) return { ok: false, message: '没有这项国策。' };
    if (state?.actionUsed) return { ok: false, message: '本月的国策已经执行。' };
    if (typeof root.ATLAS_TECH?.isTech === 'function' && root.ATLAS_TECH.isTech(id)) {
      const check = root.ATLAS_TECH.canTake(state, id);
      if (!check.ok) return check;
    }
    const cost = Math.max(0, number(action.cost, Math.max(0, -number(action.effects?.treasury, 0))));
    if (!state || state.treasury < cost) return { ok: false, message: `这项国策需要 ${cost} 国库。` };
    return { ok: true, message: '可以执行。', action, cost };
  }

  function act(state, id) {
    const check = canAct(state, id);
    if (!check.ok) return check;
    const action = check.action;
    const isTech = typeof root.ATLAS_TECH?.isTech === 'function' && root.ATLAS_TECH.isTech(id);
    const paid = { ...action.effects };
    // Only tech nodes carry an explicit `cost`; base actions price themselves in effects.
    const price = number(action.cost, 0);
    if (price) paid.treasury = number(paid.treasury, 0) - price;
    const effects = applyEffects(state, paid);
    state.actionUsed = id;
    if (isTech) root.ATLAS_TECH.complete(state, id);
    if (action.effects.treasury < 0 || isTech) state.termInvestments++;
    const text = `${action.description} ${describe(effects)}。`;
    logEntry(state, 'policy', action.label, text, effects, { actionId: id, tech: isTech });
    return { ok: true, message: `${action.label}已执行。${describe(effects)}。`, effects, action };
  }

  function assess(state) {
    const results = goals(state), complete = results.filter(g => g.done).length;
    const fiscal = clamp(40 + (state.treasury - state.debt) * 0.4, 0, 100);
    const score = Math.round(0.25 * fiscal + 0.25 * state.support + 0.15 * state.industry + 0.15 * state.development + 20 * complete / results.length);
    const grade = score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : 'D';
    const summary = `国库 ${state.treasury}，欠款 ${state.debt}，民心 ${state.support}。${state.month === 12 ? '年终' : '本季'}达成 ${complete}/${results.length} 项任期目标。`;
    const entry = { date: monthOf(state), score, grade, summary, goals: results, annual: state.month === 12 };
    state.assessments.push(entry);
    logEntry(state, 'assessment', `第${state.month / 3}季度评估 · ${grade}`, `${score} 分。${summary}`);
    if (entry.annual) {
      state.terms.push({ year: state.year, date: entry.date, complete, total: results.length, passed: complete === results.length, goals: results });
      logEntry(state, 'term', `${state.year} 年度任期结算`, `${summary} 次年一月开始新任期。`);
    }
    return entry;
  }

  function advance(state) {
    if (!state?.scenario || !Array.isArray(state.queue)) return { ok: false, message: '无法读取回合状态。' };
    if (state.queue.length) return { ok: false, message: `本月还有 ${state.queue.length} 件待议公文。` };
    const closingDate = monthOf(state), budget = forecast(state);
    state.debt = money(state.debt - budget.repayment);
    const effects = applyEffects(state, { treasury: budget.net });
    const debtChange = money((effects.debt || 0) - budget.repayment);
    if (debtChange) effects.debt = debtChange;
    if (state.debt >= 15) Object.assign(effects, applyEffects(state, { support: -0.5 }));
    let text = `收入 ${budget.income}，支出 ${budget.expense}，月末国库 ${state.treasury}。`;
    if (budget.territorial) text += `版图变化使本月收入 ${signed(budget.territorial)}。`;
    if (budget.trade) text += `商约收益 ${signed(budget.trade)}。`;
    if (budget.repayment) text += `支出中含偿还欠款 ${budget.repayment}。`;
    if (state.debt) text += `未偿欠款 ${state.debt}。`;
    if (effects.support) text += `欠款压力使民心 ${signed(effects.support)}。`;
    logEntry(state, 'economy', '月度收支', text, effects);
    // Completed technology keeps working every month as a slow drift.
    const tech = techBonus(state);
    if (tech.supportDrift || tech.developmentDrift) {
      const drift = applyEffects(state, { support: tech.supportDrift, development: tech.developmentDrift });
      if (Object.keys(drift).length)
        logEntry(state, 'tech', '技术红利', `已完成项目带来的长期变化：${describe(drift)}。`, drift);
    }
    const assessment = state.month % 3 === 0 ? assess(state) : null;
    // Goods are produced and consumed before the new month starts.
    if (typeof root.ATLAS_ECONOMY?.monthly === 'function') {
      const econ = root.ATLAS_ECONOMY.monthly(state);
      const penalty = root.ATLAS_ECONOMY.penalties(state);
      if (Object.keys(penalty).length) {
        const applied = applyEffects(state, penalty);
        if (Object.keys(applied).length)
          logEntry(state, 'economy', '物资短缺', `库存见底（${econ.shortages.join('、')}），${describe(applied)}。`, applied);
      }
    }
    // Standing policy cards and the public mood move once a month.
    if (typeof root.ATLAS_CIVICS?.monthly === 'function') {
      const civ = root.ATLAS_CIVICS.monthly(state);
      const applied = applyEffects(state, civ.effects || {});
      if (Object.keys(applied).length)
        logEntry(state, 'civics', '政令执行', `现行政令的月度影响：${describe(applied)}。`, applied);
      if (civ.event) logEntry(state, 'civics', civ.event.title, civ.event.text, {});
    }
    // Ministers keep working while the cabinet is away.
    if (typeof root.ATLAS_LEADERS?.monthly === 'function') {
      const lead = root.ATLAS_LEADERS.monthly(state);
      if (Object.keys(lead).length) applyEffects(state, lead);
    }
    state.turn++;
    state.actionUsed = null;
    if (state.month === 12) {
      state.year++;
      state.month = 1;
      state.termYear = state.year;
      state.termDecisions = 0;
      state.termInvestments = 0;
      state.termGoals = initialGoals(state);
    } else state.month++;
    // Other powers keep researching their own trees while the player is not looking.
    if (typeof root.ATLAS_TECH?.monthly === 'function') root.ATLAS_TECH.monthly(state);
    queueMonth(state, state.queue);
    return { ok: true, message: `${state.year} 年 ${state.month} 月开始。`, closingDate, forecast: budget, effects, assessment, event: currentEvent(state) };
  }

  const api = { version: VERSION, defaultScenario, create, restore, currentEvent, eventById, advance, decide, act, invest: act,
    canAct, canInvest: canAct, forecast, goals, getCountry, countries, actions: ACTIONS };
  root.ATLAS_SIM = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
