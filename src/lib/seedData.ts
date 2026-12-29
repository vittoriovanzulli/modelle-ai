export interface SeedModelRow {
  id: string;
  slug: string;
  name: string;
  division: 'Women' | 'Men';
  departments: Array<'Image' | 'Main' | 'New Faces'>;
  status: string;
  status_note: string;
  city: string;
  mother_agency: string;
  height_cm: number;
  bust: number;
  waist: number;
  hips: number;
  shoe: string;
  eyes: string;
  hair: string;
  hairstyle?: string;
  ethnicity?: string;
  tags: string[];
  description: string;
  cover: string;
  photos: string[];
  polaroids: string[];
  video_url: string;
  instagram: string;
  tiktok: string;
  passport_expiry: string | null;
  visa_expiry: string | null;
  sizes: { it: string; us: string; uk: string };
}

export const SEED_MODELS: SeedModelRow[] = [
  {
    "id": "seed-alessia-moretti",
    "slug": "alessia-moretti",
    "name": "Alessia Moretti",
    "division": "Women",
    "departments": ["Image", "Main"],
    "status": "in-town",
    "status_note": "In Town",
    "city": "Milano",
    "mother_agency": "MAISON NOVA",
    "height_cm": 178,
    "bust": 82,
    "waist": 60,
    "hips": 89,
    "shoe": "39",
    "eyes": "Verdi",
    "hair": "Castano chiaro",
    "hairstyle": "Lunghi",
    "ethnicity": "European / White",
    "tags": [
      "Runway",
      "Editorial",
      "Beauty"
    ],
    "description": "Look editoriale scandinavo-italiano, portamento sfilata impeccabile, visaggio forte e moderno.",
    "cover": "https://images.pexels.com/photos/7945547/pexels-photo-7945547.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/26448305/pexels-photo-26448305.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/38290948/pexels-photo-38290948.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/25194063/pexels-photo-25194063.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/31823166/pexels-photo-31823166.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/1552542/pexels-photo-1552542.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/3979997/pexels-photo-3979997.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "alessia.moretti",
    "tiktok": "alessiamodel",
    "passport_expiry": "2028-05-14",
    "visa_expiry": "2027-09-30",
    "sizes": {
      "it": "42",
      "us": "6",
      "uk": "10"
    }
  },
  {
    "id": "seed-sofia-lindqvist",
    "slug": "sofia-lindqvist",
    "name": "Sofia Lindqvist",
    "division": "Women",
    "departments": ["Main"],
    "status": "on-option",
    "status_note": "Opzione 1 - Dior",
    "city": "Milano",
    "mother_agency": "Stockholm Elite Mgmt",
    "height_cm": 180,
    "bust": 81,
    "waist": 59,
    "hips": 90,
    "shoe": "40",
    "eyes": "Azzurri",
    "hair": "Platino",
    "hairstyle": "Lunghi",
    "ethnicity": "European / White",
    "tags": [
      "Runway",
      "Beauty"
    ],
    "description": "Bionda nordica con occhi chiari, fisica longilinea, ideale beauty e alta sartoria.",
    "cover": "https://images.pexels.com/photos/7778888/pexels-photo-7778888.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/41398116/pexels-photo-41398116.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/20054066/pexels-photo-20054066.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/17228223/pexels-photo-17228223.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/5588072/pexels-photo-5588072.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/3996334/pexels-photo-3996334.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "sofia.lindqvist",
    "tiktok": "sofialindq",
    "passport_expiry": "2027-11-02",
    "visa_expiry": null,
    "sizes": {
      "it": "40",
      "us": "4",
      "uk": "8"
    }
  },
  {
    "id": "seed-camila-reyes",
    "slug": "camila-reyes",
    "name": "Camila Reyes",
    "division": "Women",
    "departments": ["Main"],
    "status": "travelling",
    "status_note": "Travelling - Parigi",
    "city": "Parigi",
    "mother_agency": "Karizin São Paulo",
    "height_cm": 176,
    "bust": 84,
    "waist": 61,
    "hips": 90,
    "shoe": "39",
    "eyes": "Marroni",
    "hair": "Castano scuro",
    "hairstyle": "Treccine",
    "ethnicity": "Hispanic / Latina",
    "tags": [
      "Commercial",
      "Swimwear"
    ],
    "description": "Soleil latino, sorriso caldo e commerciale, fisica atletica perfetta per swimwear e campagne summer.",
    "cover": "https://images.pexels.com/photos/33847264/pexels-photo-33847264.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/10356436/pexels-photo-10356436.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/41653564/pexels-photo-41653564.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/20054066/pexels-photo-20054066.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/6774274/pexels-photo-6774274.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/27542919/pexels-photo-27542919.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "camila.reyes",
    "tiktok": "camilareysoff",
    "passport_expiry": "2026-11-30",
    "visa_expiry": "2027-02-15",
    "sizes": {
      "it": "42",
      "us": "6",
      "uk": "10"
    }
  },
  {
    "id": "seed-yuki-tanaka",
    "slug": "yuki-tanaka",
    "name": "Yuki Tanaka",
    "division": "Women",
    "departments": ["New Faces"],
    "status": "available",
    "status_note": "Available",
    "city": "Tokyo",
    "mother_agency": "Seed Tokyo",
    "height_cm": 174,
    "bust": 78,
    "waist": 58,
    "hips": 86,
    "shoe": "38",
    "eyes": "Neri",
    "hair": "Neri",
    "hairstyle": "Medi",
    "ethnicity": "East Asian",
    "tags": [
      "Beauty",
      "Editorial"
    ],
    "description": "Nuovo volto, occhi neri intensi, androgino e contemporaneo. Alta potenzialità editoriale.",
    "cover": "https://images.pexels.com/photos/22742255/pexels-photo-22742255.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/33134254/pexels-photo-33134254.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/16575460/pexels-photo-16575460.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/20483654/pexels-photo-20483654.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/5587978/pexels-photo-5587978.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/7520590/pexels-photo-7520590.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "yuki.tnk",
    "tiktok": "yukitanaka",
    "passport_expiry": "2029-01-20",
    "visa_expiry": "2027-06-11",
    "sizes": {
      "it": "38",
      "us": "2",
      "uk": "6"
    }
  },
  {
    "id": "seed-lena-kowalski",
    "slug": "lena-kowalski",
    "name": "Lena Kowalski",
    "division": "Women",
    "departments": ["Main"],
    "status": "in-town",
    "status_note": "In Town",
    "city": "Milano",
    "mother_agency": "Hush Warsaw",
    "height_cm": 179,
    "bust": 80,
    "waist": 59,
    "hips": 88,
    "shoe": "40",
    "eyes": "Azzurri",
    "hair": "Cenere",
    "hairstyle": "Lunghi",
    "ethnicity": "European / White",
    "tags": [
      "Runway",
      "Commercial"
    ],
    "description": "Eleganza slava, camminata decisa, doppia anima runway/commercial molto richiesta.",
    "cover": "https://images.pexels.com/photos/987577/pexels-photo-987577.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/14048053/pexels-photo-14048053.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/38290951/pexels-photo-38290951.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/34921744/pexels-photo-34921744.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/1552542/pexels-photo-1552542.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/4192879/pexels-photo-4192879.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "lena.kowalski",
    "tiktok": "lenakow",
    "passport_expiry": "2028-03-08",
    "visa_expiry": null,
    "sizes": {
      "it": "40",
      "us": "4",
      "uk": "8"
    }
  },
  {
    "id": "seed-zoe-laurent",
    "slug": "zoe-laurent",
    "name": "Zoe Laurent",
    "division": "Women",
    "departments": ["Image"],
    "status": "on-option",
    "status_note": "Opzione 2 - Vogue IT",
    "city": "Milano",
    "mother_agency": "Direct (Maison Nova)",
    "height_cm": 177,
    "bust": 82,
    "waist": 60,
    "hips": 89,
    "shoe": "39",
    "eyes": "Verdi",
    "hair": "Biondo scuro",
    "hairstyle": "Medi",
    "ethnicity": "European / White",
    "tags": [
      "Editorial",
      "Beauty"
    ],
    "description": "Capelli biondo scuro naturali, pelle di porcellana, volto da copertina. Booking diretto, nessuna madre agenzia.",
    "cover": "https://images.pexels.com/photos/39168902/pexels-photo-39168902.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/19222076/pexels-photo-19222076.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/7778888/pexels-photo-7778888.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/34519168/pexels-photo-34519168.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/3996334/pexels-photo-3996334.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/3979997/pexels-photo-3979997.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "zoe.laurent",
    "tiktok": "zoelaurent",
    "passport_expiry": "2027-08-19",
    "visa_expiry": "2027-08-05",
    "sizes": {
      "it": "42",
      "us": "6",
      "uk": "10"
    }
  },
  {
    "id": "seed-maja-novak",
    "slug": "maja-novak",
    "name": "Maja Novak",
    "division": "Women",
    "departments": ["New Faces"],
    "status": "available",
    "status_note": "Available",
    "city": "Milano",
    "mother_agency": "Braun Prague",
    "height_cm": 181,
    "bust": 79,
    "waist": 58,
    "hips": 87,
    "shoe": "40",
    "eyes": "Grigi",
    "hair": "Biondo scuro",
    "hairstyle": "Lunghi",
    "ethnicity": "European / White",
    "tags": [
      "Runway",
      "Editorial"
    ],
    "description": "Sfilata pura: spalle non larghe ma linea dritta, altezza 181, cresciuta di 3cm nell ultimo anno.",
    "cover": "https://images.pexels.com/photos/3378893/pexels-photo-3378893.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/22742255/pexels-photo-22742255.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/16297726/pexels-photo-16297726.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/16575460/pexels-photo-16575460.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/5587978/pexels-photo-5587978.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/5588072/pexels-photo-5588072.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "maja.novak",
    "tiktok": "majanvk",
    "passport_expiry": "2030-02-11",
    "visa_expiry": null,
    "sizes": {
      "it": "38",
      "us": "2",
      "uk": "6"
    }
  },
  {
    "id": "seed-ines-fernandez",
    "slug": "ines-fernandez",
    "name": "Ines Fernandez",
    "division": "Women",
    "departments": ["Main"],
    "status": "travelling",
    "status_note": "Travelling - New York",
    "city": "New York",
    "mother_agency": "View Madrid",
    "height_cm": 175,
    "bust": 83,
    "waist": 60,
    "hips": 91,
    "shoe": "39",
    "eyes": "Hazel",
    "hair": "Castano chiaro",
    "hairstyle": "Lunghi",
    "ethnicity": "Hispanic / Latina",
    "tags": [
      "Swimwear",
      "Commercial"
    ],
    "description": "Fisica equilibriata, curve armoniose, forte richiesta per beachwear e lingerie a New York.",
    "cover": "https://images.pexels.com/photos/19445633/pexels-photo-19445633.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/41653564/pexels-photo-41653564.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/10356436/pexels-photo-10356436.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/31823166/pexels-photo-31823166.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/6774274/pexels-photo-6774274.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/7520590/pexels-photo-7520590.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "ines.fernandez",
    "tiktok": "inesfdez",
    "passport_expiry": "2027-04-25",
    "visa_expiry": "2027-05-30",
    "sizes": {
      "it": "42",
      "us": "6",
      "uk": "10"
    }
  },
  {
    "id": "seed-nikolai-petrov",
    "slug": "nikolai-petrov",
    "name": "Nikolai Petrov",
    "division": "Men",
    "departments": ["Image", "Main"],
    "status": "in-town",
    "status_note": "In Town",
    "city": "Milano",
    "mother_agency": "MAISON NOVA",
    "height_cm": 188,
    "bust": 96,
    "waist": 76,
    "hips": 92,
    "shoe": "43",
    "eyes": "Azzurri",
    "hair": "Biondo",
    "hairstyle": "Corti",
    "ethnicity": "European / White",
    "tags": [
      "Runway",
      "Commercial"
    ],
    "description": "Biondo est europeo, spalle larghe, sartoria e commercial doppia guida.",
    "cover": "https://images.pexels.com/photos/31589335/pexels-photo-31589335.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/39915457/pexels-photo-39915457.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/10482937/pexels-photo-10482937.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/6454667/pexels-photo-6454667.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/3938465/pexels-photo-3938465.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/10690912/pexels-photo-10690912.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "nikolai.petrov",
    "tiktok": "nikpetrov",
    "passport_expiry": "2028-09-01",
    "visa_expiry": null,
    "sizes": {
      "it": "48",
      "us": "38",
      "uk": "38"
    }
  },
  {
    "id": "seed-adama-diallo",
    "slug": "adama-diallo",
    "name": "Adama Diallo",
    "division": "Men",
    "departments": ["Main"],
    "status": "on-option",
    "status_note": "Opzione 1 - Prada",
    "city": "Milano",
    "mother_agency": "Premium Lagos",
    "height_cm": 189,
    "bust": 98,
    "waist": 78,
    "hips": 94,
    "shoe": "44",
    "eyes": "Marroni",
    "hair": "Neri",
    "hairstyle": "Afro",
    "ethnicity": "Black / African Descent",
    "tags": [
      "Runway",
      "Editorial"
    ],
    "description": "Presenza scenica unica, pelle luminosa, finale sfilata perfetto. Richiesto per show black-tie.",
    "cover": "https://images.pexels.com/photos/37577489/pexels-photo-37577489.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/40546184/pexels-photo-40546184.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/16762656/pexels-photo-16762656.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/3938465/pexels-photo-3938465.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/10690912/pexels-photo-10690912.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/27542919/pexels-photo-27542919.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "adama.diallo",
    "tiktok": "adamadl",
    "passport_expiry": "2027-12-05",
    "visa_expiry": "2027-03-22",
    "sizes": {
      "it": "50",
      "us": "40",
      "uk": "40"
    }
  },
  {
    "id": "seed-luca-bianchi",
    "slug": "luca-bianchi",
    "name": "Luca Bianchi",
    "division": "Men",
    "departments": ["New Faces"],
    "status": "available",
    "status_note": "Available",
    "city": "Milano",
    "mother_agency": "MAISON NOVA",
    "height_cm": 186,
    "bust": 94,
    "waist": 75,
    "hips": 91,
    "shoe": "43",
    "eyes": "Verdi",
    "hair": "Castano scuro",
    "hairstyle": "Corti",
    "ethnicity": "European / White",
    "tags": [
      "Commercial",
      "Editorial",
      "Beauty"
    ],
    "description": "Nuovo volto italiano, sorriso commerciale, ottimo per e-commerce e catalogo premium.",
    "cover": "https://images.pexels.com/photos/10482937/pexels-photo-10482937.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/6454667/pexels-photo-6454667.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/31589335/pexels-photo-31589335.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/27460861/pexels-photo-27460861.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/3938465/pexels-photo-3938465.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/4192879/pexels-photo-4192879.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "luca.bianchi",
    "tiktok": "lucabianchi",
    "passport_expiry": "2029-07-17",
    "visa_expiry": null,
    "sizes": {
      "it": "48",
      "us": "38",
      "uk": "38"
    }
  },
  {
    "id": "seed-theo-marchand",
    "slug": "theo-marchand",
    "name": "Theo Marchand",
    "division": "Men",
    "departments": ["Image"],
    "status": "in-town",
    "status_note": "In Town",
    "city": "Milano",
    "mother_agency": "Direct (Maison Nova)",
    "height_cm": 187,
    "bust": 95,
    "waist": 77,
    "hips": 92,
    "shoe": "43",
    "eyes": "Verdi",
    "hair": "Castano scuro",
    "hairstyle": "Rasati",
    "ethnicity": "European / White",
    "tags": [
      "Editorial",
      "Runway"
    ],
    "description": "Francese dal taglio netto, barba curata, forte carattere editoriale. Booking diretto.",
    "cover": "https://images.pexels.com/photos/27460861/pexels-photo-27460861.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
    "photos": [
      "https://images.pexels.com/photos/40546184/pexels-photo-40546184.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/27460861/pexels-photo-27460861.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800",
      "https://images.pexels.com/photos/16762656/pexels-photo-16762656.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800"
    ],
    "polaroids": [
      "https://images.pexels.com/photos/10690912/pexels-photo-10690912.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640",
      "https://images.pexels.com/photos/3938465/pexels-photo-3938465.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=480&h=640"
    ],
    "video_url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "instagram": "theo.marchand",
    "tiktok": "theomrch",
    "passport_expiry": "2028-01-09",
    "visa_expiry": "2027-10-12",
    "sizes": {
      "it": "48",
      "us": "38",
      "uk": "38"
    }
  }
];

export const SEED_AGENCY_SETTINGS = {
  id: 1,
  name: 'Maison Nova',
  city: 'Milano',
  logo_text: 'MAISON NOVA',
  accent_color: '#111111',
  website: 'www.maisonnova.example',
  email: 'booking@maisonnova.example',
  phone: '+39 02 0000 1234',
  legalName: 'Maison Nova Management S.r.l.',
  vatNumber: 'IT 09876540152',
  taxCode: '09876540152',
  legalAddress: 'Via Tortona 31',
  postalCode: '20144',
  country: 'Italia',
  sdiCode: 'M5UXCR1',
  pec: 'amministrazione@pec.maisonnova.example',
  bankName: 'Intesa Sanpaolo S.p.A.',
  accountHolder: 'Maison Nova Management S.r.l.',
  iban: 'IT60 X030 6909 6061 0000 0123 456',
  bic: 'BCITITMM',
  emailSignature: 'Maison Nova Management\nVia Tortona 31, 20144 Milano\nbooking@maisonnova.example · www.maisonnova.example',
  updated_at: new Date().toISOString(),
};
