# STRATOS: The Lightning Harvester

Anatolia-Zenith atmosferik istasyonunda geçen, Three.js tabanlı 3D kriz yönetimi ve hayatta kalma simülasyonu.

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

Telif Hakkı (c) 2026 Enes Ozturk. Tum haklari saklidir.
Bu depodaki icerik, tasarim ve uygulama varliklari Enes Ozturk'e aittir.
Izinsiz kopyalama, dagitim veya ticari kullanim icin yazar izni gerekir.

---
Hazirlayan: Enes Ozturk
