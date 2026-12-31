/* ============================================================================
 *  E3Z KOST TEBET — DATA CONFIG (data.js)
 *  Edit only this file to update all 5 pages.
 *  - Set `showDraftBanner: false` when finalized.
 *  - Fill `establishedYear` / `openedYear` (plain number, e.g. 2020) or keep null.
 *  - Confirm `owner.name` and set `owner.nameConfirmed: true`.
 *  - Update room `price`, `size`, and `status` ("available"|"occupied"|"facility").
 * ========================================================================== */

const DATA = {
  showDraftBanner: true,
  brandName: "E3Z Kost Tebet",
  instagramUrl: "https://www.instagram.com/kost_putra_e3z_tebet/",
  instagramHandle: "@kost_putra_e3z_tebet",
  defaultWhatsApp: "6289527862779",
  defaultPhoneLabel: "0895-2786-2779",

  profile: {
    headline: "E3Z Kost Tebet",
    lead: "Flood-free men's kost in Tebet Barat. 24h patrol, 2 branches, 3D tour.",
    about: "Quiet gated men's kost behind McD Tebet — for students and workers.",
    establishedYear: null,
    establishedFallback: "Set year",
    highlights: [
      { text: "Flood-Free", primary: true },
      { text: "24h Patrol", primary: true },
      { text: "Private Gym (Kos 2)", primary: true },
      { text: "Quiet Complex", primary: false },
      { text: "WiFi", primary: false },
      { text: "Motor Parking", primary: false },
      { text: "Fridge & Laundry", primary: false },
      { text: "Near McD Tebet", primary: false }
    ],
    rules: [
      "Men only",
      "Students & workers",
      "1 person / room",
      "No couples",
      "No pets",
      "No opposite gender in rooms"
    ],
    landmarks: [
      { name: "Universitas Sahid", dist: "428 m" },
      { name: "Bank Mandiri Supomo", dist: "491 m" },
      { name: "Santo Fransiskus Church", dist: "538 m" },
      { name: "McD & RSUD Tebet", dist: "Walk" },
      { name: "Mayapada Kuningan", dist: "2.3 km" }
    ]
  },

  owner: {
    name: "Annisa Nur", // Listed on Mamikos — confirm with owner
    role: "Owner · E3Z Kost Tebet",
    avatarInitials: "AN",
    photoUrl: "",
    nameConfirmed: false,
    message: "Safe, quiet kost in Tebet Barat. Tour the rooms in 3D, then WhatsApp us.",
    milestones: [
      {
        year: null,
        fallbackLabel: "Founded",
        title: "E3Z Kost Tebet",
        desc: "Set founding year in data.js."
      },
      {
        year: null,
        fallbackLabel: "Kos 1",
        title: "E3Z 2.0 · Tebet Barat Dalam I A",
        desc: "5.0 ★ · 8 Google reviews."
      },
      {
        year: null,
        fallbackLabel: "Kos 2",
        title: "E3Z Exclusive + Gym · Dalam I i",
        desc: "5.0 ★ · 7 reviews · Private gym."
      }
    ]
  },

  properties: {
    kos1: {
      id: "kos1",
      shortName: "Kos 1",
      name: "Kost Putra E3Z 2.0 Tebet",
      tagline: "Quiet complex · value rooms",
      openedYear: null,
      address: "Jl. Tebet Barat Dalam I A No.2a, RT.11/RW.3, Tebet Barat, Jakarta Selatan 12810",
      rating: "5.0 (8)",
      reviewCount: 8,
      hours: "Ask admin",
      phoneLabel: "0895-2786-2779", // Confirm if Kos 1 uses a separate admin number
      whatsapp: "6289527862779",
      mapsUrl: "https://maps.app.goo.gl/nSF5WfTDJJ3u7sYa8",
      signText: "E3Z 2.0",
      highlightFeature: "Value rooms",
      // Calibrated mid-tone architectural palette (avoids blown-out white glare)
      style: { wall: 0xd9ccc0, trim: 0x4b3b32, accent: 0xc97b50, wood: 0x8f6241, roof: 0x524239 },
      sharedFacilities: ["WiFi", "24h Access", "Parking", "Fridge", "Laundry", "24h Patrol"],
      footprint: { w: 12, d: 10, floorH: 3.1 },
      rooms: [
        {
          id: "k1-101", code: "101", label: "Room 101", type: "Tipe A",
          floor: 1, x: -3.8, z: -2.5, w: 3.6, d: 3.6,
          price: 1100000, size: "2.5 × 2.5 m", status: "available", hasAC: false,
          amenities: ["Electricity", "WiFi", "Bed", "Wardrobe", "Desk", "Sitting Toilet"],
          note: "Ground floor, near parking."
        },
        {
          id: "k1-102", code: "102", label: "Room 102", type: "Tipe B",
          floor: 1, x: 0.2, z: -2.5, w: 3.4, d: 3.6,
          price: 950000, size: "2.0 × 2.3 m", status: "occupied", hasAC: false,
          amenities: ["Electricity", "WiFi", "Bed", "Wardrobe", "Sitting Toilet"],
          note: "Compact inner room."
        },
        {
          id: "k1-103", code: "103", label: "Room 103", type: "Tipe A",
          floor: 1, x: 4.0, z: -2.5, w: 3.4, d: 3.6,
          price: 1100000, size: "2.5 × 2.5 m", status: "available", hasAC: false,
          amenities: ["Electricity", "WiFi", "Bed", "Desk", "Fan", "Sitting Toilet"],
          note: "Quiet rear corner."
        },
        {
          id: "k1-lounge", code: "AREA", label: "Lobby & Pantry", type: "Shared Area",
          floor: 1, x: -1.8, z: 2.3, w: 7.4, d: 3.4,
          price: 0, size: "Shared", status: "facility", hasAC: false, isLobby: true,
          amenities: ["Fridge", "Washer", "Drying Area", "Parking Outside"],
          note: "Shared ground-floor zone."
        },
        {
          id: "k1-201", code: "201", label: "Room 201", type: "Tipe A+ AC",
          floor: 2, x: -3.8, z: -2.5, w: 3.6, d: 3.6,
          price: 1650000, size: "3.0 × 2.8 m", status: "available", hasAC: true,
          amenities: ["AC", "WiFi", "Bed", "Desk", "Wardrobe", "Ensuite Bath", "Window"],
          note: "Bright upstairs corner."
        },
        {
          id: "k1-202", code: "202", label: "Room 202", type: "Tipe A",
          floor: 2, x: 0.2, z: -2.5, w: 3.4, d: 3.6,
          price: 1150000, size: "2.5 × 2.5 m", status: "available", hasAC: false,
          amenities: ["Electricity", "WiFi", "Bed", "Desk", "Wardrobe", "Sitting Toilet"],
          note: "Upstairs, quiet side."
        },
        {
          id: "k1-203", code: "203", label: "Room 203", type: "Tipe A+ AC",
          floor: 2, x: 4.0, z: -2.5, w: 3.4, d: 3.6,
          price: 1650000, size: "3.0 × 2.8 m", status: "occupied", hasAC: true,
          amenities: ["AC", "WiFi", "Bed", "Desk", "Wardrobe", "Ensuite Bath"],
          note: "Rear upstairs AC room."
        },
        {
          id: "k1-204", code: "204", label: "Room 204", type: "Balcony Front",
          floor: 2, x: -3.6, z: 2.3, w: 3.8, d: 3.4,
          price: 1850000, size: "3.2 × 3.0 m", status: "available", hasAC: true,
          amenities: ["AC", "Balcony", "WiFi", "Bed", "Desk", "Ensuite Bath"],
          note: "Front balcony access."
        }
      ]
    },

    kos2: {
      id: "kos2",
      shortName: "Kos 2 · Gym",
      name: "E3Z Exclusive & Private Gym",
      tagline: "AC suites · private gym",
      openedYear: null,
      address: "Jl. Tebet Bar. Dalam I i No.21, RT.12/RW.3, Tebet Barat, Jakarta Selatan 12810",
      rating: "5.0 (7)",
      reviewCount: 7,
      hours: "Sun–Tue 24h · Wed–Sat 09–17",
      phoneLabel: "0895-2786-2779",
      whatsapp: "6289527862779",
      mapsUrl: "https://maps.app.goo.gl/mnS5cpq4WJcoBCfV8",
      signText: "E3Z GYM",
      highlightFeature: "Private Gym",
      style: { wall: 0xcbc0b4, trim: 0x362b26, accent: 0xbc6a3e, wood: 0x7b5136, roof: 0x3f332e },
      sharedFacilities: ["Private Gym", "WiFi", "Parking", "Lounge", "24h (Sun–Tue)"],
      footprint: { w: 12.6, d: 10.4, floorH: 3.2 },
      rooms: [
        {
          id: "k2-gym", code: "GYM", label: "Private Fitness Studio", type: "Private Gym",
          floor: 1, x: -2.4, z: 2.1, w: 6.6, d: 4.2,
          price: 0, size: "6.6 × 4.2 m", status: "facility", hasAC: true, isGym: true,
          amenities: ["Rubber Floor", "Squat Rack", "Dumbbells", "Bench", "Treadmill", "AC"],
          note: "Floor 1 private gym."
        },
        {
          id: "k2-101", code: "101", label: "Room 101", type: "Exclusive",
          floor: 1, x: -3.2, z: -2.6, w: 4.8, d: 3.8,
          price: 2200000, size: "3.2 × 3.2 m", status: "available", hasAC: true,
          amenities: ["AC", "WiFi", "Ensuite Bath", "Desk", "Wardrobe", "Gym Access"],
          note: "Directly behind gym."
        },
        {
          id: "k2-102", code: "102", label: "Room 102", type: "Exclusive",
          floor: 1, x: 2.7, z: -2.6, w: 4.8, d: 3.8,
          price: 2200000, size: "3.2 × 3.2 m", status: "occupied", hasAC: true,
          amenities: ["AC", "WiFi", "Ensuite Bath", "Desk", "Wardrobe", "Gym Access"],
          note: "Ground-floor rear suite."
        },
        {
          id: "k2-201", code: "201", label: "Room 201", type: "Exclusive Front",
          floor: 2, x: -3.4, z: 2.1, w: 4.4, d: 3.9,
          price: 2500000, size: "3.5 × 3.2 m", status: "available", hasAC: true,
          amenities: ["AC", "Balcony", "WiFi", "Ensuite Bath", "Desk", "Wardrobe", "Gym Access"],
          note: "Front balcony, bright."
        },
        {
          id: "k2-202", code: "202", label: "Room 202", type: "Exclusive Deluxe",
          floor: 2, x: 2.5, z: 2.1, w: 4.4, d: 3.9,
          price: 2400000, size: "3.4 × 3.2 m", status: "available", hasAC: true,
          amenities: ["AC", "Large Window", "WiFi", "Ensuite Bath", "Desk", "Gym Access"],
          note: "Front-right terrace view."
        },
        {
          id: "k2-203", code: "203", label: "Room 203", type: "Exclusive Quiet",
          floor: 2, x: -3.4, z: -2.6, w: 4.4, d: 3.8,
          price: 2300000, size: "3.2 × 3.0 m", status: "occupied", hasAC: true,
          amenities: ["AC", "WiFi", "Ensuite Bath", "Desk", "Wardrobe", "Gym Access"],
          note: "Quiet rear suite."
        },
        {
          id: "k2-204", code: "204", label: "Room 204", type: "Exclusive Corner",
          floor: 2, x: 2.5, z: -2.6, w: 4.4, d: 3.8,
          price: 2350000, size: "3.3 × 3.0 m", status: "available", hasAC: true,
          amenities: ["AC", "WiFi", "Ensuite Bath", "Desk", "Wardrobe", "Gym Access"],
          note: "Corner cross-ventilation."
        }
      ]
    }
  }
};
