# 史料、数据与影像授权

> 根目录的 [`LICENSE`](LICENSE) 只包含 MIT 正文，以便 GitHub 等平台自动识别。
> 第三方数据（尤其是 `geography.js`）另有许可义务，详见下文。

本项目把三类来源合并成一个离线页面。代码按 MIT 提供；历史边界数据来自
GPL v3 项目，游戏内嵌了完整的 GPL v3 正文。若你只取代码、不取 `geography.js`
中的数据，MIT 条款即可覆盖你的使用。

## 1. 历史政治边界

| 来源 | 用途 | 许可 |
| --- | --- | --- |
| [André Ourednik 与 historical-basemaps 贡献者：1914 年世界历史边界](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/geojson/world_1914.geojson) | 238 个地区的初始归属 | GNU GPL v3（衍生数据同许可） |
| [同上：1900 年世界历史边界](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/geojson/world_1900.geojson) | 波斯尼亚和黑塞哥维那省界 | GNU GPL v3 |
| [Grégoire David：France GeoJSON（IGN Admin Express）](https://github.com/gregoiredavid/france-geojson) | 阿尔萨斯－洛林边界近似重建 | Licence Ouverte / Open Licence |
| [Australian legislation：British New Guinea Letters Patent](https://www.legislation.gov.au/files/1914Vol_3.pdf) | 英属、德属新几内亚分界 | 历史文献参考 |
| [Avalon Project：凡尔赛条约相关条款](https://avalon.law.yale.edu/imt/partiv.asp) | 殖民地、摩洛哥、埃及、胶州湾归属核查 | 史实核查，未收录原文 |

改编内容包括：历史归属合并与订正、中文地名、多边形清理与内部标签点、
个别海岸校准。`geography.js` 文件头保留了来源与改动说明，文件末尾附
GPL v3 完整英文正文；`LICENSES-HISTORICAL-BASEMAPS.txt` 为同一份正文的
独立副本。

## 2. 自然地理

| 来源 | 用途 | 许可 |
| --- | --- | --- |
| [Natural Earth 1:10m / 1:50m 文化矢量](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/) | 国别单元、省区、岛屿、陆地轮廓 | 公有领域 |
| [Natural Earth 1:50m 自然矢量](https://www.naturalearthdata.com/downloads/50m-physical-vectors/) | 主要河流、湖泊、里海岸线；历史咸海与乍得湖轮廓 | 公有领域 |
| [Natural Earth 1:10m 湖泊](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-lakes/) | 历史湖泊轮廓补充 | 公有领域 |
| [Natural Earth Shaded Relief Basic](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-shaded-relief/) | 地形模式灰度晕渲，缩放为 3072×1536 JPEG | 公有领域 |
| [Natural Earth 使用条款](https://www.naturalearthdata.com/about/terms-of-use/) | 许可声明 | 公有领域 |

Natural Earth 建议署名 *Made with Natural Earth*，本项目在游戏内与本文档中
均予以标注。

## 3. 历史影像

| 影像 | 用途 | 许可 |
| --- | --- | --- |
| [巴黎：埃菲尔铁塔与世博会喷泉，1900](https://www.loc.gov/resource/cph.3g10687/) | 法国档案页题图 | 美国国会图书馆，公有领域 |
| [米兰：大教堂广场，约 1900](https://www.loc.gov/resource/cph.3g10688/) | 意大利档案页题图 | 美国国会图书馆，公有领域 |

两张影像仅作裁切与色调处理，未改变内容。

## 4. 历史事件出处

游戏内 31 个事件各自带来源链接，集中在 `simulation.js` 的 `SOURCES` 表中；
正文陈述史实，选项与数值是游戏推演。主要参考：

- [1914-1918-Online 国际百科全书](https://encyclopedia.1914-1918-online.net/)（萨拉热窝、七月危机、高加索战线、太平洋岛屿、加里波利、中国政局、巴西参战等）
- 法国[国民议会](https://www.assemblee-nationale.fr/histoire/guerre_14-18/loi_3_ans/loi.asp)与[所得税立法档案](https://www2.assemblee-nationale.fr/decouvrir-l-assemblee/histoire/1914-1918/institution-de-l-impot-sur-le-revenu/presentation)
- 美国[国会图书馆](https://guides.loc.gov/chronicling-america-occupation-vera-cruz)、[国家档案馆](https://www.archives.gov/education/lessons/zimmermann)
- 英国[国家陆军博物馆](https://www.nam.ac.uk/explore/1916-year-attrition)、[新西兰 Te Papa](https://blog.tepapa.govt.nz/2012/08/29/august-1914-this-month-last-century/)、[加拿大政府](https://www.canada.ca/en/parks-canada/news/2016/08/the-komagata-maru-incident-of-1914.html)

## 5. 声明

游戏中的国家指标（国库、产业、民心、发展）与决议数值是为玩法设计的抽象量，
不代表任何历史统计口径。历史边界以全球、洲级观察为适用尺度，不宜用于
现代法律界线或市街级定位。