/* ============================================================================
 *  E3Z KOST TEBET — SINGLE CONFIGURATION FILE (data.js)
 * ============================================================================
 *  This is the ONLY file you need to edit when updating your website!
 *  Changes made here automatically update ALL 5 pages:
 *    - index.html      (Home)
 *    - profile.html    (Kost Profile & Facilities)
 *    - owner.html      (Owner & Story)
 *    - locations.html  (Locations & Contact)
 *    - explorer.html   (Interactive 3D / 2D Room Explorer)
 *
 *  Quick checklist before publishing:
 *  1) Set `showDraftBanner: false` once placeholder details are replaced.
 *  2) Fill `profile.establishedYear` (e.g., 2020) and each branch's `openedYear`
 *     so operating duration auto-calculates every year. Leave `null` if unconfirmed.
 *  3) Confirm `owner.name` and set `owner.nameConfirmed: true`.
 *  4) Update each room's `price` (no dots/commas), `size`, and `status`:
 *     "available" | "occupied" | "facility".
 * ========================================================================== */

const DATA = {
  showDraftBanner: true, // Change to false when real partner data is filled in
  brandName: "E3Z Kost Tebet",
  instagramUrl: "https://www.instagram.com/kost_putra_e3z_tebet/",
  instagramHandle: "@kost_putra_e3z_tebet",
  defaultWhatsApp: "6289527862779", // Indonesia format: 62 + number without leading 0
  defaultPhoneLabel: "0895-2786-2779",

  /* Welcome / Greeting & Kost Profile */
  profile: {
    headline: "Welcome to E3Z Kost Tebet",
    lead: "Calm, flood-free men's boarding houses tucked inside a gated Tebet Barat complex right behind McD Tebet — with 24-hour security patrol, two nearby branches, and an interactive 3D room walkthrough.",
    about: "E3Z Kost Tebet offers clean, well-maintained living spaces designed for students and young professionals working around Tebet, Kuningan, and South Jakarta. Located inside a quiet residential complex with hourly security patrols, both branches keep daily commuting, dining, and essentials within walking distance.",
    establishedYear: null, // Example: 2020 (plain number). Leave null until confirmed!
    establishedFallback: "Set year in data.js",
    highlights: [
      { text: "Flood-Free Area (Bebas Banjir)", primary: true },
      { text: "24h Security + Hourly Patrol", primary: true },
      { text: "Private Fitness Studio (Kos 2)", primary: true },
      { text: "Quiet Residential Complex", primary: false },
      { text: "High-Speed WiFi", primary: false },
      { text: "Motor & Bicycle Parking", primary: false },
      { text: "Shared Fridge & Laundry Area", primary: false },
      { text: "Near Culinary Spots & McD Tebet", primary: false }
    ],
    rules: [
      "Men's Kost (Kost Putra)",
      "Students & Employees",
      "Max 1 Person / Room",
      "No Married Couples",
      "No Pets Allowed",
      "Opposite Gender Not Allowed in Rooms"
    ],
    landmarks: [
      { name: "Universitas Sahid Jakarta", dist: "428 m" },
      { name: "Bank Mandiri Area Jakarta Tebet Supomo", dist: "491 m" },
      { name: "Gereja Santo Fransiskus Asisi Paroki Tebet", dist: "538 m" },
      { name: "McD Tebet, Roti Romi & RSUD Tebet", dist: "Walkable" },
      { name: "Mayapada Hospital Kuningan", dist: "2.3 km" }
    ]
  },

  /* Owner & History / How Long Operating */
  owner: {
    name: "Annisa Nur", // Appears on public Mamikos "Kost E3z" listing — confirm with owner
    role: "Owner & Host · E3Z Kost Tebet",
    avatarInitials: "AN",
    photoUrl: "", // Optional: paste direct image URL or local file like "owner.jpg"
    nameConfirmed: false, // Set true once verified (hides subtle draft badge)
    message: "Welcome! Whether you are moving to Jakarta for university or work, we built E3Z Kost Tebet to feel safe, quiet, and well cared for. Browse our profile and interactive 3D walkthrough, then reach out on WhatsApp anytime to check available rooms or arrange a visit.",
    milestones: [
      {
        year: null, // Example: 2020
        fallbackLabel: "Founding Year",
        title: "Started Serving Tebet Barat Residents",
        desc: "Update this year inside DATA.owner.milestones in data.js to display how long E3Z Kost has been established."
      },
      {
        year: null, // Example: 2023
        fallbackLabel: "Kos 1 · E3Z 2.0",
        title: "Kost Putra E3Z 2.0 Tebet (Jl. Tebet Barat Dalam I A)",
        desc: "Set the year Kos 1 opened (5.0 / 5 rating across 8 Google reviews)."
      },
      {
        year: null, // Example: 2024
        fallbackLabel: "Kos 2 · Gym",
        title: "E3Z Exclusive & Private Fitness Studio (Jl. Tebet Bar. Dalam I i)",
        desc: "Set the year Kos 2 opened with an on-site private gym (5.0 / 5 across 7 Google reviews)."
      }
    ]
  },

  /* Property Data (Powers Locations page and the 3D/2D Explorer) */
  properties: {
    kos1: {
      id: "kos1",
      shortName: "Kos 1 · E3Z 2.0",
      name: "Kost Putra E3Z 2.0 Tebet",
      tagline: "Quiet residential men's kost inside Tebet Barat complex",
      openedYear: null, // Example: 2022
      address: "Jl. Tebet Barat Dalam I A No.2a, RT.11/RW.3, Tebet Bar., Kec. Tebet, Kota Jakarta Selatan, DKI Jakarta 12810",
      rating: "5.0 / 5 (8 reviews)",
      reviewCount: 8,
      hours: "Ask admin for viewing hours",
      phoneLabel: "0895-2786-2779 (confirm if separate admin)",
      whatsapp: "6289527862779",
      mapsUrl: "https://maps.app.goo.gl/nSF5WfTDJJ3u7sYa8",
      signText: "E3Z 2.0",
      highlightFeature: "Quiet Complex & Value Rooms",
      style: { wall: 0xfbf5ee, trim: 0x625046, accent: 0xdf9264, wood: 0xc2956e, roof: 0x766155 },
      sharedFacilities: [
        "WiFi", "24h Access", "Motor & Bike Parking", "Shared Fridge",
        "Washing Area", "Quiet Complex", "24h Security Patrol"
      ],
      footprint: { w: 12, d: 10, floorH: 3.1 },
      rooms: [
        {
          id: "k1-101", code: "101", label: "Room 101", type: "Tipe A (Sample)",
          floor: 1, x: -3.8, z: -2.5, w: 3.6, d: 3.6,
          price: 1100000, size: "2.5 × 2.5 m", status: "available", hasAC: false,
          amenities: ["Electricity Included", "WiFi", "Single Bed", "Wardrobe", "Desk & Chair", "Sitting Toilet", "24h Access"],
          note: "Ground-floor room near front lounge. Easy access to motorbike parking."
        },
        {
          id: "k1-102", code: "102", label: "Room 102", type: "Tipe B (Sample)",
          floor: 1, x: 0.2, z: -2.5, w: 3.4, d: 3.6,
          price: 950000, size: "2.0 × 2.3 m", status: "occupied", hasAC: false,
          amenities: ["Electricity Included", "WiFi", "Single Bed", "Wardrobe", "Sitting Toilet", "24h Access"],
          note: "Compact inner ground-floor room (sample occupied status)."
        },
        {
          id: "k1-103", code: "103", label: "Room 103", type: "Tipe A (Sample)",
          floor: 1, x: 4.0, z: -2.5, w: 3.4, d: 3.6,
          price: 1100000, size: "2.5 × 2.5 m", status: "available", hasAC: false,
          amenities: ["Electricity Included", "WiFi", "Single Bed", "Desk & Chair", "Fan / Ventilation", "Sitting Toilet"],
          note: "Quiet rear corner room on Floor 1 near laundry zone."
        },
        {
          id: "k1-lounge", code: "AREA", label: "Lobby & Pantry", type: "Shared Area",
          floor: 1, x: -1.8, z: 2.3, w: 7.4, d: 3.4,
          price: 0, size: "Shared", status: "facility", hasAC: false, isLobby: true,
          amenities: ["Shared Fridge", "Washing Machine", "Drying Area", "Motor Parking Outside"],
          note: "Common area connecting carport entrance to the ground rooms and stairs."
        },
        {
          id: "k1-201", code: "201", label: "Room 201", type: "Tipe A+ AC (Sample)",
          floor: 2, x: -3.8, z: -2.5, w: 3.6, d: 3.6,
          price: 1650000, size: "3.0 × 2.8 m", status: "available", hasAC: true,
          amenities: ["AC", "WiFi", "Single Bed", "Desk & Chair", "Wardrobe", "Private Bathroom", "Window"],
          note: "Bright upstairs corner room with good airflow and window view."
        },
        {
          id: "k1-202", code: "202", label: "Room 202", type: "Tipe A (Sample)",
          floor: 2, x: 0.2, z: -2.5, w: 3.4, d: 3.6,
          price: 1150000, size: "2.5 × 2.5 m", status: "available", hasAC: false,
          amenities: ["Electricity Included", "WiFi", "Single Bed", "Desk & Chair", "Wardrobe", "Sitting Toilet"],
          note: "Upstairs standard room away from street noise."
        },
        {
          id: "k1-203", code: "203", label: "Room 203", type: "Tipe A+ AC (Sample)",
          floor: 2, x: 4.0, z: -2.5, w: 3.4, d: 3.6,
          price: 1650000, size: "3.0 × 2.8 m", status: "occupied", hasAC: true,
          amenities: ["AC", "WiFi", "Single Bed", "Desk & Chair", "Wardrobe", "Private Bathroom"],
          note: "Rear upstairs AC room (sample occupied status)."
        },
        {
          id: "k1-204", code: "204", label: "Room 204", type: "Balcony Front (Sample)",
          floor: 2, x: -3.6, z: 2.3, w: 3.8, d: 3.4,
          price: 1850000, size: "3.2 × 3.0 m", status: "available", hasAC: true,
          amenities: ["AC", "Balcony Access", "WiFi", "Queen/Single Bed", "Desk", "Private Bathroom"],
          note: "Front-facing room beside the upstairs balcony terrace."
        }
      ]
    },

    kos2: {
      id: "kos2",
      shortName: "Kos 2 · Exclusive + Gym",
      name: "E3Z Kost Putra Eksklusif & Private Fitness Studio Tebet",
      tagline: "Exclusive AC rooms with a Private Fitness Studio right on Floor 1",
      openedYear: null, // Example: 2024
      address: "Jl. Tebet Bar. Dalam I i No.21, RT.12/RW.3, Tebet Bar., Kec. Tebet, Kota Jakarta Selatan, DKI Jakarta 12810",
      rating: "5.0 / 5 (7 reviews)",
      reviewCount: 7,
      hours: "Mon–Tue, Sun: 24h · Wed–Sat: 09:00–17:00",
      phoneLabel: "0895-2786-2779",
      whatsapp: "6289527862779",
      mapsUrl: "https://maps.app.goo.gl/mnS5cpq4WJcoBCfV8",
      signText: "E3Z GYM",
      highlightFeature: "On-site Private Fitness Studio",
      style: { wall: 0xf5eee8, trim: 0x4c3f39, accent: 0xc97b4f, wood: 0xa47452, roof: 0x5d4b42 },
      sharedFacilities: [
        "Private Fitness Studio", "WiFi", "24h Access (Sun–Tue)",
        "Motor Parking", "Shared Lounge", "WhatsApp Admin"
      ],
      footprint: { w: 12.6, d: 10.4, floorH: 3.2 },
      rooms: [
        {
          id: "k2-gym", code: "GYM", label: "Private Fitness Studio", type: "Exclusive Facility",
          floor: 1, x: -2.4, z: 2.1, w: 6.6, d: 4.2,
          price: 0, size: "6.6 × 4.2 m (est.)", status: "facility", hasAC: true, isGym: true,
          amenities: ["Rubber Gym Flooring", "Squat Rack & Barbell", "Dumbbell Rack", "Adjustable Bench", "Treadmill", "AC", "Glass Front"],
          note: "Highlighted feature from the Google Maps listing: Private Fitness Studio right on Floor 1. Replace exact gear & hours in data.js."
        },
        {
          id: "k2-101", code: "101", label: "Room 101", type: "Exclusive (Sample)",
          floor: 1, x: -3.2, z: -2.6, w: 4.8, d: 3.8,
          price: 2200000, size: "3.2 × 3.2 m", status: "available", hasAC: true,
          amenities: ["AC", "WiFi", "Private Bathroom", "Work Desk", "Wardrobe", "Smart TV Ready", "Gym Access"],
          note: "Exclusive ground-floor room directly behind the Private Fitness Studio."
        },
        {
          id: "k2-102", code: "102", label: "Room 102", type: "Exclusive (Sample)",
          floor: 1, x: 2.7, z: -2.6, w: 4.8, d: 3.8,
          price: 2200000, size: "3.2 × 3.2 m", status: "occupied", hasAC: true,
          amenities: ["AC", "WiFi", "Private Bathroom", "Work Desk", "Wardrobe", "Gym Access"],
          note: "Ground-floor rear room (sample occupied status)."
        },
        {
          id: "k2-201", code: "201", label: "Room 201", type: "Exclusive Front (Sample)",
          floor: 2, x: -3.4, z: 2.1, w: 4.4, d: 3.9,
          price: 2500000, size: "3.5 × 3.2 m", status: "available", hasAC: true,
          amenities: ["AC", "Balcony Access", "WiFi", "Private Bathroom", "Desk & Chair", "Wardrobe", "Gym Access"],
          note: "Front balcony suite with natural daylight and easy stairs access."
        },
        {
          id: "k2-202", code: "202", label: "Room 202", type: "Exclusive Deluxe (Sample)",
          floor: 2, x: 2.5, z: 2.1, w: 4.4, d: 3.9,
          price: 2400000, size: "3.4 × 3.2 m", status: "available", hasAC: true,
          amenities: ["AC", "Large Window", "WiFi", "Private Bathroom", "Desk & Chair", "Wardrobe", "Gym Access"],
          note: "Front-right upstairs suite overlooking the entrance terrace."
        },
        {
          id: "k2-203", code: "203", label: "Room 203", type: "Exclusive Quiet (Sample)",
          floor: 2, x: -3.4, z: -2.6, w: 4.4, d: 3.8,
          price: 2300000, size: "3.2 × 3.0 m", status: "occupied", hasAC: true,
          amenities: ["AC", "WiFi", "Private Bathroom", "Desk & Chair", "Wardrobe", "Gym Access"],
          note: "Quiet rear suite ideal for remote work (sample occupied status)."
        },
        {
          id: "k2-204", code: "204", label: "Room 204", type: "Exclusive Corner (Sample)",
          floor: 2, x: 2.5, z: -2.6, w: 4.4, d: 3.8,
          price: 2350000, size: "3.3 × 3.0 m", status: "available", hasAC: true,
          amenities: ["AC", "WiFi", "Private Bathroom", "Desk & Chair", "Wardrobe", "Gym Access"],
          note: "Corner upstairs room with cross-ventilation and ample desk space."
        }
      ]
    }
  }
};
