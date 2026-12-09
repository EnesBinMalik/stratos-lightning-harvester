# STRATOS: The Lightning Harvester

<div align="center">

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Three.js](https://img.shields.io/badge/Three.js-111111?logo=threedotjs&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white) ![License](https://img.shields.io/badge/License-MIT-2ea44f) ![Durum-Tamamlandı](https://img.shields.io/badge/Durum-Tamamland%C4%B1-2ea44f)

**3D Atmosferik Kriz Yönetimi Simülasyonu**

[Canlı Depo](https://github.com/EnesBinMalik/stratos-lightning-harvester) • [Sorun Bildir](https://github.com/EnesBinMalik/stratos-lightning-harvester/issues) • [Lisans](#lisans)

</div>

Anatolia-Zenith atmosferik istasyonunda geçen, Three.js tabanlı 3D kriz yönetimi ve hayatta kalma simülasyonu.

## Oyun / Uygulama Görselleri

| Başlangıç ekranı | Komuta köprüsü ve oynanış |
|---|---|
| ![Başlangıç ekranı](docs/ekran-1-baslangic.png) | ![Komuta köprüsü ve oynanış](docs/ekran-2-komuta-koprusu.png) |

| Üst katman görünümü | Zirve katman görev görünümü |
|---|---|
| ![Üst katman görünümü](docs/ekran-3-ust-katman.png) | ![Zirve katman görev görünümü](docs/ekran-4-zirve-gorev.png) |

## Özellikler

- Beş katmanlı istasyon yapısı (Komuta Köprüsü, Kapasitör Galerisi, Kaldırma Balonları, Paratoner Kuleleri, Mikrodalga Verici)
- Araç/karakter kontrolü, kamera modları ve görev panelli oynanış
- Kapasitör dengeleme, halat onarımı ve istasyon stabilizasyonu mekanikleri
- Three.js sahne kurulumu, sis/ışıklandırma ve etkileşimli HUD
- TypeScript ile ayrıştırılmış oyun motoru, durum ve sistem modülleri

## Teknoloji Yığını

- React 19
- TypeScript
- Three.js
- Vite
- Tailwind CSS

## Kurulum

```bash
npm install
```

## Geliştirme

```bash
npm run dev
```

## Üretim Derlemesi

```bash
npm run build
npm run preview
```

## Proje Yapısı

- `src/game/StratosEngine.ts`: Ana oyun motoru ve sahne döngüsü
- `src/game/state.ts`: Oyun durumu ve ilerleme yönetimi
- `src/game/systems/`: Oynanış sistemleri (araç, görev, istasyon vb.)
- `src/game/StationBuilder.ts`: İstasyon ve katman kurulumu
- `src/game/HUD.tsx`: Arayüz ve görev göstergeleri

## Not

Bu proje bir simülasyon/etkileşimli deneyim prototipidir; gerçek mühendislik hesapları yerine oynanış amaçlı modelleme kullanır.

## Lisans

Bu proje MIT Lisansı ile sunulur. Ayrıntılar için `LICENSE` dosyasına bakın.

## Sahiplik ve Haklar

Telif Hakkı (c) 2026 Enes Ozturk. Tüm hakları saklıdır.
Bu depodaki içerik, tasarım ve uygulama varlıkları Enes Ozturk'e aittir.
İzinsiz kopyalama, dağıtım veya ticari kullanım için yazar izni gerekir.

---
Hazırlayan: Enes Ozturk
