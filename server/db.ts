import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import type { DestinationInfo } from '../src/types/travel';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'voyageai.db');
export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export const DESTINATIONS: DestinationInfo[] = [
  {
    name: 'Goa',
    state: 'Goa',
    tagline: 'Sunlit beaches, coastal heritage & laid-back Konkan cafes',
    description: 'Golden Arabian Sea coves, Portuguese-era quarters in Fontainhas, and vibrant coastal spice plantations.',
    lat: 15.2993,
    lng: 74.124,
    imageUrl: '/src/assets/images/dest_goa_coast_1796056772761.jpg',
    accentGradient: 'from-sky-500 to-teal-500',
    idealDays: 5,
    avgDailyCostInr: 2800,
    bestSeason: 'Nov – Feb',
    highlights: ['Palolem & Baga Beaches', 'Fontainhas Heritage Walk', 'Dudhsagar Falls', 'Chapora Sunset'],
  },
  {
    name: 'Ooty',
    state: 'Tamil Nadu',
    tagline: 'Misty Nilgiri tea estates & heritage mountain railway',
    description: 'Cool Western Ghats hill station famed for botanical gardens, Doddabetta Peak, and family-friendly hillside cottages.',
    lat: 11.4102,
    lng: 76.695,
    imageUrl: '/src/assets/images/dest_ooty_tea_1796056774059.jpg',
    accentGradient: 'from-teal-500 to-emerald-600',
    idealDays: 3,
    avgDailyCostInr: 2400,
    bestSeason: 'Oct – Jun',
    highlights: ['Nilgiri Mountain Railway', 'Ooty Botanical Gardens', 'Doddabetta Peak', 'Pykara Boat House'],
  },
  {
    name: 'Kerala',
    state: 'Kerala',
    tagline: 'Emerald backwaters, houseboats & misty Munnar hills',
    description: 'Slow travel along Alleppey canals, spice gardens of Thekkady, and tranquil Fort Kochi art alleys.',
    lat: 9.4981,
    lng: 76.3388,
    imageUrl: '/src/assets/images/dest_kerala_backwaters_1796056773342.jpg',
    accentGradient: 'from-emerald-500 to-teal-600',
    idealDays: 5,
    avgDailyCostInr: 3200,
    bestSeason: 'Sep – Mar',
    highlights: ['Alleppey Houseboat Cruise', 'Fort Kochi Chinese Nets', 'Munnar Tea Trails', 'Kathakali Evening'],
  },
  {
    name: 'Pondicherry',
    state: 'Puducherry',
    tagline: 'Ochre French boulevards & tranquil Bay of Bengal promenade',
    description: 'Walkable White Town streets, artisanal bakeries, Auroville serenity, and breezy sunrise cycling along Rock Beach.',
    lat: 11.9416,
    lng: 79.8083,
    imageUrl: '/src/assets/images/dest_pondicherry_promenade_1796056774396.jpg',
    accentGradient: 'from-cyan-500 to-sky-600',
    idealDays: 3,
    avgDailyCostInr: 2300,
    bestSeason: 'Oct – Mar',
    highlights: ['Promenade Beach Sunrise', 'White Town Cycling', 'Auroville Matrimandir', 'Paradise Beach Boat'],
  },
  {
    name: 'Kodaikanal',
    state: 'Tamil Nadu',
    tagline: 'Pine-fringed mountain lake & misty cliffside valleys',
    description: 'Peaceful Shola forests, Coaker’s Walk panoramas, and star-shaped Kodaikanal Lake boating.',
    lat: 10.2381,
    lng: 77.4892,
    imageUrl: '/src/assets/images/dest_kodaikanal_lake_1796056774739.jpg',
    accentGradient: 'from-sky-600 to-indigo-600',
    idealDays: 3,
    avgDailyCostInr: 2200,
    bestSeason: 'Sep – May',
    highlights: ['Kodaikanal Lake Boating', 'Coaker’s Walk', 'Pillar Rocks', 'Pine Forest Walk'],
  },
  {
    name: 'Delhi',
    state: 'Delhi NCR',
    tagline: 'Monumental sandstone heritage & vibrant culinary lanes',
    description: 'Centuries of Mughal and colonial architecture paired with Chandni Chowk street flavours and metro convenience.',
    lat: 28.6139,
    lng: 77.209,
    imageUrl: '/src/assets/images/dest_heritage_courtyard_1796056775238.jpg',
    accentGradient: 'from-violet-600 to-sky-600',
    idealDays: 4,
    avgDailyCostInr: 2900,
    bestSeason: 'Oct – Mar',
    highlights: ['Humayun’s Tomb', 'Qutub Minar Complex', 'Lodhi Art District', 'Old Delhi Food Walk'],
  },
  {
    name: 'Chennai',
    state: 'Tamil Nadu',
    tagline: 'Coromandel coastline, temple architecture & filter coffee trails',
    description: 'Marina Beach sunrises, Mylapore cultural heritage, and gateway to Mahabalipuram shore temples.',
    lat: 13.0827,
    lng: 80.2707,
    accentGradient: 'from-sky-500 to-blue-700',
    idealDays: 3,
    avgDailyCostInr: 2100,
    bestSeason: 'Nov – Feb',
    highlights: ['Kapaleeshwarar Temple', 'Marina Beach Promenade', 'Mahabalipuram Day Trip', 'Mylapore Filter Coffee'],
  },
  {
    name: 'Bangalore',
    state: 'Karnataka',
    tagline: 'Garden boulevards, craft cafes & cultural crossroads',
    description: 'Tree-lined Cubbon Park mornings, Lalbagh botanical walks, and easy weekend rail links across South India.',
    lat: 12.9716,
    lng: 77.5946,
    accentGradient: 'from-teal-500 to-violet-600',
    idealDays: 3,
    avgDailyCostInr: 2700,
    bestSeason: 'Year-round',
    highlights: ['Cubbon Park & Vidhana Soudha', 'Lalbagh Glass House', 'Indiranagar Cafes', 'Bangalore Palace'],
  },
  {
    name: 'Hyderabad',
    state: 'Telangana',
    tagline: 'Charminar bazaars, Golconda forts & royal Deccan cuisine',
    description: 'Historic pearl markets, sunset panoramas over Hussain Sagar, and iconic Hyderabadi biryani trails.',
    lat: 17.385,
    lng: 78.4867,
    accentGradient: 'from-indigo-500 to-teal-600',
    idealDays: 3,
    avgDailyCostInr: 2500,
    bestSeason: 'Oct – Feb',
    highlights: ['Charminar & Laad Bazaar', 'Golconda Fort Sound Show', 'Chowmahalla Palace', 'Hussain Sagar'],
  },
  {
    name: 'Mumbai',
    state: 'Maharashtra',
    tagline: 'Art Deco seafronts, ferry harbours & bustling cultural energy',
    description: 'Marine Drive twilight walks, Colaba heritage galleries, and Elephanta Island ferry crossings.',
    lat: 19.076,
    lng: 72.8777,
    accentGradient: 'from-blue-600 to-cyan-500',
    idealDays: 4,
    avgDailyCostInr: 3400,
    bestSeason: 'Nov – Feb',
    highlights: ['Marine Drive & Gateway', 'Kala Ghoda Art Precinct', 'Elephanta Caves Ferry', 'Bandra Seafront'],
  },
];

function hashDemoPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      preferred_language TEXT NOT NULL DEFAULT 'en-IN',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trips (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      travellers_count INTEGER NOT NULL DEFAULT 1,
      budget_inr INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS travellers (
      id TEXT PRIMARY KEY,
      trip_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      age_group TEXT NOT NULL DEFAULT 'Adult',
      accessibility_need TEXT NOT NULL DEFAULT 'None',
      created_at TEXT NOT NULL,
      FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transport_options (
      id TEXT PRIMARY KEY,
      mode TEXT NOT NULL,
      provider TEXT NOT NULL,
      route_code TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      departure_time TEXT NOT NULL,
      arrival_time TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      price_inr INTEGER NOT NULL,
      travel_class TEXT NOT NULL,
      seats_available INTEGER NOT NULL,
      convenience_score REAL NOT NULL,
      cancellation_policy TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS hotels (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      destination TEXT NOT NULL,
      area TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      price_per_night_inr INTEGER NOT NULL,
      rating REAL NOT NULL,
      amenities_json TEXT NOT NULL,
      rooms_available INTEGER NOT NULL,
      family_friendly INTEGER NOT NULL DEFAULT 1,
      cancellation_policy TEXT NOT NULL,
      check_in_time TEXT NOT NULL DEFAULT '14:00',
      check_out_time TEXT NOT NULL DEFAULT '11:00',
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS activities (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      destination TEXT NOT NULL,
      category TEXT NOT NULL,
      duration_hours REAL NOT NULL,
      price_inr INTEGER NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      family_friendly INTEGER NOT NULL DEFAULT 1,
      rating REAL NOT NULL,
      description TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS itineraries (
      id TEXT PRIMARY KEY,
      trip_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      days_count INTEGER NOT NULL,
      travellers_count INTEGER NOT NULL,
      budget_inr INTEGER NOT NULL,
      total_estimated_cost_inr INTEGER NOT NULL,
      transport_summary TEXT NOT NULL,
      hotel_summary TEXT NOT NULL,
      cost_breakdown_json TEXT NOT NULL DEFAULT '{}',
      days_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_consents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      provider_name TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      terms_summary TEXT NOT NULL,
      approved INTEGER NOT NULL,
      channel TEXT NOT NULL DEFAULT 'web_ui',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      trip_id TEXT,
      booking_ref TEXT UNIQUE NOT NULL,
      transaction_id TEXT NOT NULL,
      idempotency_key TEXT UNIQUE NOT NULL,
      item_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      provider_name TEXT NOT NULL,
      item_title TEXT NOT NULL,
      origin TEXT,
      destination TEXT NOT NULL,
      check_in_or_departure TEXT NOT NULL,
      check_out_or_arrival TEXT NOT NULL,
      travellers_count INTEGER NOT NULL DEFAULT 1,
      amount_inr INTEGER NOT NULL,
      status TEXT NOT NULL,
      cancellation_policy TEXT NOT NULL,
      refund_amount_inr INTEGER NOT NULL DEFAULT 0,
      consent_record_id TEXT,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      transaction_ref TEXT UNIQUE NOT NULL,
      tx_type TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      status TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      trip_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      booking_id TEXT,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      status TEXT NOT NULL,
      expense_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS travel_groups (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      destination TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      common_budget_inr INTEGER NOT NULL,
      split_mode TEXT NOT NULL DEFAULT 'equal',
      group_recommendation TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_members (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      preference_note TEXT NOT NULL DEFAULT '',
      contribution_inr INTEGER NOT NULL DEFAULT 0,
      share_inr INTEGER NOT NULL DEFAULT 0,
      settled INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (group_id) REFERENCES travel_groups(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      is_simulated INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mcp_execution_logs (
      id TEXT PRIMARY KEY,
      tool_name TEXT NOT NULL,
      request_payload TEXT NOT NULL,
      response_payload TEXT NOT NULL,
      status TEXT NOT NULL,
      execution_time_ms INTEGER NOT NULL,
      caller_type TEXT NOT NULL DEFAULT 'mcp_http',
      created_at TEXT NOT NULL
    );
  `);

  // Safe migration for pre-existing local SQLite databases
  try {
    db.exec("ALTER TABLE itineraries ADD COLUMN cost_breakdown_json TEXT NOT NULL DEFAULT '{}'");
  } catch {
    // Column already exists
  }

  seedInitialData();
}

function seedInitialData(): void {
  const existingUser = db.prepare('SELECT id FROM users WHERE id = ?').get('demo-user');
  const now = new Date().toISOString();

  if (!existingUser) {
    db.prepare(`
      INSERT INTO users (id, name, email, phone, password_hash, preferred_language, is_demo, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'demo-user',
      'Ananya Krishnan (Guest Demo)',
      'guest@voyageai.demo',
      '+91 98400 00123',
      hashDemoPassword('voyage-demo-guest-only'),
      'en-IN',
      1,
      now
    );
  }

  const transportCount = (db.prepare('SELECT COUNT(*) as c FROM transport_options').get() as { c: number }).c;
  if (transportCount === 0) {
    const transports = [
      // Chennai -> Bangalore
      ['trn-chn-blr-1', 'train', 'Indian Railways · Shatabdi Express', '12027', 'Chennai', 'Bangalore', '06:00', '10:55', 295, 980, 'AC Chair Car', 42, 9.2, 'Free cancellation up to 24h before departure (₹120 clerkage)', 1],
      ['trn-chn-blr-2', 'train', 'Indian Railways · Lalbagh Express', '12607', 'Chennai', 'Bangalore', '15:30', '21:15', 345, 310, 'Second Sitting (2S)', 68, 8.4, 'Lowest fare · ₹60 cancellation fee up to 48h prior', 1],
      ['trn-chn-blr-3', 'train', 'Indian Railways · Vande Bharat', '20607', 'Chennai', 'Bangalore', '05:50', '10:25', 275, 1340, 'Executive / CC', 19, 9.7, 'Free reschedule up to 12h before departure', 1],
      ['bus-chn-blr-1', 'bus', 'KSRTC Airavat Club Class', 'KA-01-VOLVO', 'Chennai', 'Bangalore', '22:30', '05:15', 405, 760, 'AC Semi-Sleeper', 14, 7.9, '85% refund up to 12h prior', 1],
      ['flt-chn-blr-1', 'flight', 'IndiGo', '6E-418', 'Chennai', 'Bangalore', '08:15', '09:20', 65, 3490, 'Economy', 9, 9.5, '₹1,500 change fee · Free 24h hold', 1],

      // Chennai -> Goa
      ['flt-chn-goa-1', 'flight', 'IndiGo', '6E-6312', 'Chennai', 'Goa', '07:20', '08:55', 95, 4250, 'Economy', 11, 9.4, 'Full refund within 24h of booking; ₹1,750 change fee later', 1],
      ['trn-chn-goa-1', 'train', 'Indian Railways · Vasco Express', '17311', 'Chennai', 'Goa', '14:45', '06:30', 945, 1180, '3AC Sleeper', 28, 8.3, 'Standard IRCTC 3AC cancellation policy', 1],
      ['bus-chn-goa-1', 'bus', 'VRL Travels Multi-Axle', 'VRL-904', 'Chennai', 'Goa', '18:00', '09:30', 930, 1650, 'AC Sleeper', 16, 7.8, '75% refund up to 24h before boarding', 1],

      // Bangalore -> Goa
      ['flt-blr-goa-1', 'flight', 'Akasa Air', 'QP-1342', 'Bangalore', 'Goa', '09:10', '10:25', 75, 3290, 'Saver', 14, 9.5, '₹1,200 modification fee up to 4h prior', 1],
      ['trn-blr-goa-1', 'train', 'Indian Railways · Yesvantpur Vasco Exp', '17309', 'Bangalore', 'Goa', '15:00', '05:40', 880, 890, 'Sleeper / 3AC', 35, 8.1, 'Full refund minus ₹180 up to 48h prior', 1],
      ['bus-blr-goa-1', 'bus', 'Sugama Sleeper Coach', 'SG-220', 'Bangalore', 'Goa', '21:15', '08:45', 690, 1150, 'AC Sleeper', 18, 8.5, 'Free reschedule up to 6h before boarding', 1],

      // Chennai -> Ooty
      ['trn-chn-oot-1', 'train', 'Indian Railways · Nilgiri Express + Toy Train', '12671', 'Chennai', 'Ooty', '21:05', '08:40', 695, 790, '3AC + Heritage Chair', 24, 9.1, 'Free cancellation up to 48h prior', 1],
      ['bus-chn-oot-1', 'bus', 'SETC / Parveen Travels', 'TN-43-AC', 'Chennai', 'Ooty', '20:30', '07:15', 645, 960, 'AC Sleeper', 20, 8.2, '80% refund up to 12h prior', 1],

      // Bangalore -> Ooty
      ['bus-blr-oot-1', 'bus', 'KSRTC FlyBus / Ambari', 'KA-09-312', 'Bangalore', 'Ooty', '06:30', '13:15', 405, 680, 'AC Executive', 26, 8.9, '90% refund up to 8h prior', 1],
      ['loc-blr-oot-1', 'local', 'Savaari Intercity Cab', 'CAB-SUV-01', 'Bangalore', 'Ooty', '07:00', '13:00', 360, 4200, 'Private SUV (Up to 6 pax)', 5, 9.6, 'Free cancellation up to 6h before pickup', 1],

      // Chennai -> Pondicherry
      ['bus-chn-pon-1', 'bus', 'PRTC Coastal Express', 'PY-01-ECR', 'Chennai', 'Pondicherry', '07:00', '10:15', 195, 340, 'AC Volvo', 31, 9.0, 'Free cancellation up to 4h prior', 1],
      ['loc-chn-pon-1', 'local', 'ECR Coastal Cab Share', 'ECR-CAB-12', 'Chennai', 'Pondicherry', '08:30', '11:20', 170, 850, 'Sedan Seat', 8, 9.3, 'Free reschedule anytime before pickup', 1],

      // Chennai -> Kerala (Kochi/Alleppey)
      ['trn-chn-ker-1', 'train', 'Indian Railways · Alleppey Express', '22639', 'Chennai', 'Kerala', '20:55', '10:40', 825, 920, '3AC', 33, 8.8, 'Standard IRCTC flexible refund', 1],
      ['flt-chn-ker-1', 'flight', 'Air India Express', 'IX-642', 'Chennai', 'Kerala', '10:30', '11:50', 80, 3650, 'Economy', 12, 9.4, '₹1,400 date change fee', 1],

      // Mumbai -> Goa
      ['trn-bom-goa-1', 'train', 'Indian Railways · Konkan Kanya / Vande Bharat', '22229', 'Mumbai', 'Goa', '05:25', '13:10', 465, 1480, 'AC Chair Car', 22, 9.6, 'Free cancellation up to 24h prior', 1],
      ['flt-bom-goa-1', 'flight', 'IndiGo', '6E-5109', 'Mumbai', 'Goa', '11:15', '12:30', 75, 3190, 'Economy', 15, 9.3, '24h zero-fee hold available', 1],

      // Delhi -> Mumbai
      ['flt-del-bom-1', 'flight', 'Vistara / Air India', 'AI-865', 'Delhi', 'Mumbai', '09:00', '11:15', 135, 4890, 'Economy Flex', 17, 9.6, 'Free date change up to 24h prior', 1],
      ['trn-del-bom-1', 'train', 'Indian Railways · Rajdhani Express', '12952', 'Delhi', 'Mumbai', '16:55', '08:35', 940, 2850, '2AC (Meals Included)', 21, 9.3, 'IRCTC standard refund', 1],

      // Hyderabad -> Bangalore
      ['trn-hyd-blr-1', 'train', 'Indian Railways · Kacheguda Vande Bharat', '20703', 'Hyderabad', 'Bangalore', '05:30', '14:00', 510, 1540, 'AC Chair Car', 27, 9.4, 'Free reschedule up to 12h prior', 1],
      ['flt-hyd-blr-1', 'flight', 'IndiGo', '6E-714', 'Hyderabad', 'Bangalore', '07:45', '09:00', 75, 3150, 'Economy', 19, 9.5, '₹1,200 modification fee', 1],

      // Chennai -> Kodaikanal
      ['trn-chn-kod-1', 'train', 'Indian Railways · Pandian Express + Hill Shuttle', '12637', 'Chennai', 'Kodaikanal', '21:40', '08:15', 635, 840, '3AC + Shuttle', 29, 8.9, 'Free cancellation up to 24h prior', 1],
      ['bus-chn-kod-1', 'bus', 'KPN Travels Overnight', 'KPN-402', 'Chennai', 'Kodaikanal', '20:45', '07:00', 615, 1120, 'AC Sleeper', 14, 8.4, '80% refund up to 12h prior', 1],

      // Local destination shuttles
      ['loc-goa-1', 'local', 'GoaMiles Verified EV Cab', 'GM-DAY-01', 'Goa', 'Goa', '09:00', '18:00', 540, 1450, 'Full-Day AC Hatchback', 12, 9.5, 'Free cancellation up to 2h prior', 1],
      ['loc-oot-1', 'local', 'Nilgiri Heritage Cab Co-op', 'NHC-DAY-02', 'Ooty', 'Ooty', '09:00', '17:30', 510, 1600, 'Family Sedan Sightseeing', 9, 9.4, 'Free cancellation up to 4h prior', 1],
    ];

    const insertTransport = db.prepare(`
      INSERT OR IGNORE INTO transport_options (
        id, mode, provider, route_code, origin, destination, departure_time, arrival_time,
        duration_minutes, price_inr, travel_class, seats_available, convenience_score, cancellation_policy, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of transports) {
      insertTransport.run(...t);
    }
  }

  // Ensure regional Aeroplane & Train links exist even on upgraded databases
  const extraTransports = [
    ['flt-chn-oot-1', 'flight', 'IndiGo (Chennai → Coimbatore + Cab)', '6E-512', 'Chennai', 'Ooty', '06:45', '09:30', 165, 3450, 'Economy + Hill Transfer', 11, 9.1, '₹1,400 date change fee', 1],
    ['trn-blr-oot-1', 'train', 'Indian Railways · Mysuru Exp + Hill Bus', '16535', 'Bangalore', 'Ooty', '07:15', '13:45', 390, 560, 'Chair Car + Transfer', 30, 8.7, 'Standard IRCTC refund', 1],
    ['flt-blr-oot-1', 'flight', 'Alliance Air (BLR → Mysuru + Cab)', '9I-521', 'Bangalore', 'Ooty', '08:40', '11:30', 170, 2950, 'Economy + Cab', 9, 8.9, '₹1,200 modification fee', 1],
    ['trn-chn-pon-1', 'train', 'Indian Railways · Puducherry Express', '16115', 'Chennai', 'Pondicherry', '06:35', '10:30', 235, 195, 'Second Sitting (2S)', 54, 8.9, 'Free cancellation up to 24h prior', 1],
    ['flt-chn-kod-1', 'flight', 'IndiGo (Chennai → Madurai + Cab)', '6E-721', 'Chennai', 'Kodaikanal', '07:10', '10:45', 215, 3680, 'Economy + Transfer', 10, 9.0, '₹1,500 date change fee', 1],
    ['trn-del-goa-1', 'train', 'Indian Railways · Goa Express', '12780', 'Delhi', 'Goa', '15:15', '05:40', 2305, 1940, '3AC Sleeper', 24, 8.4, 'Standard IRCTC 3AC cancellation policy', 1],
    ['flt-del-goa-1', 'flight', 'IndiGo', '6E-2104', 'Delhi', 'Goa', '09:30', '12:05', 155, 5190, 'Economy', 14, 9.5, '₹1,750 change fee', 1],
  ];
  const insertExtraTransport = db.prepare(`
    INSERT OR IGNORE INTO transport_options (
      id, mode, provider, route_code, origin, destination, departure_time, arrival_time,
      duration_minutes, price_inr, travel_class, seats_available, convenience_score, cancellation_policy, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const t of extraTransports) {
    insertExtraTransport.run(...t);
  }

  const hotelCount = (db.prepare('SELECT COUNT(*) as c FROM hotels').get() as { c: number }).c;
  if (hotelCount === 0) {
    const hotels = [
      ['htl-goa-1', 'Coconut Palm Cove Resort', 'Goa', 'Palolem Beach, South Goa', 15.01, 74.023, 2100, 4.6, JSON.stringify(['Wi-Fi', 'Breakfast Included', 'Beach Access', 'Family Cottages']), 8, 1, 'Free cancellation up to 48 hours before check-in', '14:00', '11:00', 1],
      ['htl-goa-2', 'Mandovi Heritage Boutique Stay', 'Goa', 'Fontainhas, Panaji', 15.498, 73.831, 1650, 4.4, JSON.stringify(['Wi-Fi', 'Heritage Courtyard', 'Bicycle Rental', 'AC']), 11, 1, 'Free cancellation up to 24 hours before check-in', '13:00', '11:00', 1],
      ['htl-goa-3', 'SeaBreeze Hostel & Pods', 'Goa', 'Anjuna, North Goa', 15.573, 73.741, 890, 4.2, JSON.stringify(['Wi-Fi', 'Shared Kitchen', 'Lockers', 'Coworking']), 18, 0, 'Non-refundable within 24h; 90% refund earlier', '12:00', '10:00', 1],

      ['htl-oot-1', 'Fernhill Meadow Family Suites', 'Ooty', 'Fern Hill, Ooty', 11.402, 76.688, 2450, 4.7, JSON.stringify(['Heated Rooms', 'Kids Play Lawn', 'Breakfast Included', 'Bonfire', 'Parking']), 7, 1, 'Free cancellation & reschedule up to 24 hours before check-in', '13:00', '11:00', 1],
      ['htl-oot-2', 'Nilgiri Tea Estate Bungalow', 'Ooty', 'Coonoor Road, Ooty', 11.391, 76.712, 3100, 4.8, JSON.stringify(['Tea Estate View', 'Family Dining', 'Senior Accessible Ground Floor', 'Wi-Fi']), 4, 1, 'Free cancellation up to 48 hours before check-in', '14:00', '11:00', 1],
      ['htl-oot-3', 'Charing Cross Comfort Inn', 'Ooty', 'Charing Cross, Ooty', 11.412, 76.703, 1450, 4.3, JSON.stringify(['Wi-Fi', 'Hot Water 24x7', 'Room Service']), 12, 1, 'Free cancellation up to 12 hours before check-in', '12:00', '10:30', 1],

      ['htl-ker-1', 'Vembanad Horizon Houseboat & Villa', 'Kerala', 'Alleppey Backwaters', 9.501, 76.345, 3400, 4.8, JSON.stringify(['All Meals Included', 'Private Deck', 'AC Bedrooms', 'Family Safe Rails']), 5, 1, 'Free reschedule up to 48 hours prior', '12:00', '09:30', 1],
      ['htl-ker-2', 'Fort Kochi Courtyard Inn', 'Kerala', 'Princess Street, Fort Kochi', 9.965, 76.242, 2200, 4.5, JSON.stringify(['Wi-Fi', 'Breakfast Included', 'Airport Shuttle', 'Lift Access']), 9, 1, 'Free cancellation up to 24 hours prior', '14:00', '11:00', 1],

      ['htl-pon-1', 'Maison Promenade Heritage Hotel', 'Pondicherry', 'White Town', 11.933, 79.835, 2350, 4.6, JSON.stringify(['Ocean View Terrace', 'French Breakfast', 'Wi-Fi', 'Bicycles']), 6, 1, 'Free cancellation up to 24 hours prior', '14:00', '11:00', 1],
      ['htl-kod-1', 'Pine Crest Lakeside Resort', 'Kodaikanal', 'Lake Road, Kodaikanal', 10.233, 77.486, 2150, 4.5, JSON.stringify(['Fireplace', 'Lake View', 'Family Rooms', 'Parking']), 8, 1, 'Free cancellation up to 24 hours prior', '13:00', '11:00', 1],
      ['htl-del-1', 'Lodhi Garden Boutique Suites', 'Delhi', 'Jor Bagh, New Delhi', 28.589, 77.219, 3250, 4.7, JSON.stringify(['Metro 300m', 'Breakfast Included', 'Elevator', 'Airport Pickup']), 10, 1, 'Free cancellation up to 24 hours prior', '14:00', '12:00', 1],
      ['htl-chn-1', 'Mylapore Coastal Residency', 'Chennai', 'Mylapore, Chennai', 13.034, 80.268, 1950, 4.5, JSON.stringify(['South Indian Breakfast', 'Senior Friendly Elevator', 'Wi-Fi']), 14, 1, 'Free cancellation up to 12 hours prior', '12:00', '11:00', 1],
      ['htl-blr-1', 'Cubbon Park Terrace Hotel', 'Bangalore', 'MG Road, Bangalore', 12.975, 77.605, 2600, 4.6, JSON.stringify(['Metro Access', 'Breakfast', 'Coworking Lounge', 'Wi-Fi']), 12, 1, 'Free cancellation up to 24 hours prior', '14:00', '11:00', 1],
      ['htl-hyd-1', 'Banjara Hills Deccan Stay', 'Hyderabad', 'Banjara Hills, Hyderabad', 17.415, 78.435, 2250, 4.5, JSON.stringify(['Wi-Fi', 'Breakfast', 'Family Suites', 'Parking']), 11, 1, 'Free cancellation up to 24 hours prior', '14:00', '11:00', 1],
      ['htl-bom-1', 'Colaba Seafront Heritage Inn', 'Mumbai', 'Apollo Bunder, Mumbai', 18.922, 72.833, 3600, 4.6, JSON.stringify(['Sea Breeze Terrace', 'Breakfast', 'Wi-Fi', 'Concierge']), 7, 1, 'Free cancellation up to 48 hours prior', '14:00', '11:00', 1],
    ];

    const insertHotel = db.prepare(`
      INSERT INTO hotels (
        id, name, destination, area, lat, lng, price_per_night_inr, rating,
        amenities_json, rooms_available, family_friendly, cancellation_policy, check_in_time, check_out_time, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const h of hotels) {
      insertHotel.run(...h);
    }
  }

  const activityCount = (db.prepare('SELECT COUNT(*) as c FROM activities').get() as { c: number }).c;
  if (activityCount === 0) {
    const activities = [
      ['act-goa-1', 'Fontainhas Latin Quarter Guided Walk', 'Goa', 'Cultural', 2.5, 450, 15.498, 73.831, 1, 4.8, 'Stroll pastel Portuguese lanes with local Konkani snacks.', 1],
      ['act-goa-2', 'Palolem Sunset Kayaking & Dolphin Watch', 'Goa', 'Adventure', 2.0, 750, 15.01, 74.022, 1, 4.7, 'Guided calm-water kayaking along South Goa cove.', 1],
      ['act-goa-3', 'Dudhsagar Spice Plantation & Waterfall Trail', 'Goa', 'Sightseeing', 5.0, 1100, 15.314, 74.314, 1, 4.6, 'Jeep safari and organic spice farm lunch.', 1],

      ['act-oot-1', 'Nilgiri Mountain Toy Train Heritage Ride', 'Ooty', 'Family', 2.5, 350, 11.409, 76.697, 1, 4.9, 'UNESCO heritage steam/diesel rail across mist-covered viaducts.', 1],
      ['act-oot-2', 'Ooty Botanical Garden & Tea Factory Tasting', 'Ooty', 'Cultural', 3.0, 280, 11.418, 76.711, 1, 4.7, 'Wheelchair-friendly botanical paths and Nilgiri orthodox tea tasting.', 1],

      ['act-ker-1', 'Alleppey Backwater Canoe & Village Breakfast', 'Kerala', 'Cultural', 3.0, 650, 9.498, 76.338, 1, 4.9, 'Morning glide through narrow palm-lined canals.', 1],
      ['act-ker-2', 'Fort Kochi Kathakali & Heritage Circuit', 'Kerala', 'Guided Tour', 3.5, 550, 9.966, 76.243, 1, 4.8, 'Evening classical dance performance and Dutch Palace tour.', 1],

      ['act-pon-1', 'White Town Sunrise Heritage Cycling', 'Pondicherry', 'Sightseeing', 2.0, 400, 11.933, 79.835, 1, 4.7, 'Guided loop covering Promenade, French Quarter, and local bakeries.', 1],
      ['act-kod-1', 'Kodaikanal Lake Rowboat & Coaker’s Walk', 'Kodaikanal', 'Family', 2.5, 300, 10.233, 77.487, 1, 4.6, 'Calm family boating followed by misty valley boardwalk.', 1],
      ['act-del-1', 'Humayun’s Tomb & Lodhi Art District Tour', 'Delhi', 'Guided Tour', 3.5, 600, 28.593, 77.251, 1, 4.8, 'Early morning architectural walk with certified heritage guide.', 1],
      ['act-chn-1', 'Mylapore Temple Heritage & Filter Coffee Walk', 'Chennai', 'Cultural', 2.5, 350, 13.034, 80.269, 1, 4.8, 'Explore Dravidian gopurams and classic brass-tumbler coffee.', 1],
      ['act-blr-1', 'Lalbagh Glasshouse & Botanical Morning Walk', 'Bangalore', 'Family', 2.0, 250, 12.95, 77.584, 1, 4.6, 'Peaceful morning flora trail with local breakfast stop.', 1],
      ['act-hyd-1', 'Charminar Evening Heritage & Bazaar Tasting', 'Hyderabad', 'Cultural', 3.0, 500, 17.361, 78.474, 1, 4.7, 'Guided walk through bangle markets and historic arches.', 1],
      ['act-bom-1', 'Marine Drive Sunset & Art Deco Walk', 'Mumbai', 'Sightseeing', 2.5, 450, 18.943, 72.823, 1, 4.8, 'Discover UNESCO Art Deco facades along Back Bay.', 1],
    ];

    const insertActivity = db.prepare(`
      INSERT INTO activities (
        id, title, destination, category, duration_hours, price_inr, lat, lng,
        family_friendly, rating, description, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of activities) {
      insertActivity.run(...a);
    }
  }

  const tripCount = (db.prepare('SELECT COUNT(*) as c FROM trips').get() as { c: number }).c;
  if (tripCount === 0) {
    db.prepare(`
      INSERT INTO trips (id, user_id, title, origin, destination, start_date, end_date, travellers_count, budget_inr, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'trip-goa-demo',
      'demo-user',
      'Goa 5-Day Coastal Escape',
      'Chennai',
      'Goa',
      '2026-12-18',
      '2026-12-22',
      2,
      15000,
      'active',
      now
    );

    const sampleDays = [
      {
        dayNumber: 1,
        date: '2026-12-18',
        title: 'Arrival & Fontainhas Heritage Walk',
        morning: 'Board IndiGo 6E-6312 from Chennai (07:20) arriving Goa (08:55); transfer to Mandovi Heritage Boutique Stay.',
        afternoon: 'Settle in and enjoy Konkani fish thali lunch in Panaji.',
        evening: 'Guided stroll through pastel-hued Fontainhas Latin Quarter & Mandovi riverfront sunset.',
        meals: { breakfast: 'Airport filter coffee & idli', lunch: 'Viva Panjim Konkani Thali', dinner: 'Fontainhas Cafe Courtyard' },
        estimatedCostInr: 3200,
        routeStops: [{ name: 'Goa Airport / Dabolim', lat: 15.38, lng: 73.831 }, { name: 'Fontainhas, Panaji', lat: 15.498, lng: 73.831 }],
      },
      {
        dayNumber: 2,
        date: '2026-12-19',
        title: 'South Goa Coves & Sunset Kayaking',
        morning: 'Drive down to serene Palolem Beach and check into coastal cottages.',
        afternoon: 'Relax under coconut palms with fresh tender coconut and coastal lunch.',
        evening: 'Palolem Sunset Kayaking & Dolphin Watch along calm Arabian Sea waters.',
        meals: { breakfast: 'Hotel complimentary breakfast', lunch: 'Palolem Shack Grilled Pomfret / Veg Curry', dinner: 'Beachfront Candlelight Cafe' },
        estimatedCostInr: 2800,
        routeStops: [{ name: 'Palolem Beach', lat: 15.01, lng: 74.023 }],
      },
      {
        dayNumber: 3,
        date: '2026-12-20',
        title: 'Spice Plantation & Dudhsagar Foothills',
        morning: 'Visit Sahakari organic spice farm with guided botanical tour.',
        afternoon: 'Traditional Goan spice lunch served on banana leaves.',
        evening: 'Return to coastal cove for peaceful twilight walk.',
        meals: { breakfast: 'Poee bread & masala omelette', lunch: 'Spice Farm Buffet', dinner: 'Local Saraswat Thali' },
        estimatedCostInr: 2600,
        routeStops: [{ name: 'Ponda Spice Plantation', lat: 15.402, lng: 74.007 }],
      },
      {
        dayNumber: 4,
        date: '2026-12-21',
        title: 'Old Goa Churches & Aguada Seafront',
        morning: 'Explore Basilica of Bom Jesus and Se Cathedral heritage complex.',
        afternoon: 'Coastal drive to Fort Aguada lighthouse viewpoints.',
        evening: 'Local craft market browsing and farewell coastal dinner.',
        meals: { breakfast: 'Hotel breakfast', lunch: 'Reis Magos Coastal Kitchen', dinner: 'Panaji Riverside Bistro' },
        estimatedCostInr: 2450,
        routeStops: [{ name: 'Old Goa Heritage', lat: 15.501, lng: 73.912 }, { name: 'Fort Aguada', lat: 15.492, lng: 73.773 }],
      },
      {
        dayNumber: 5,
        date: '2026-12-22',
        title: 'Sunrise Promenade & Return Journey',
        morning: 'Early morning beach walk, local cashew shopping, and 11:00 check-out.',
        afternoon: 'Transfer to station/airport for return journey to Chennai.',
        evening: 'Arrive home with verified digital receipts and budget summary.',
        meals: { breakfast: 'Bebinca & filter coffee', lunch: 'Transit Cafe Wrap', dinner: 'Home / Arrival' },
        estimatedCostInr: 1850,
        routeStops: [{ name: 'Panaji Market', lat: 15.496, lng: 73.827 }],
      },
    ];

    const demoCostBreakdown = {
      selectedMode: 'train',
      roundTripMultiplier: 2,
      cheapestTrain: {
        id: 'trn-chn-goa-1',
        provider: 'Indian Railways · Vasco Express',
        routeCode: '17311',
        oneWayPerPersonInr: 1180,
        totalForGroupRoundTripInr: 4720,
        durationMinutes: 945,
      },
      cheapestFlight: {
        id: 'flt-chn-goa-1',
        provider: 'IndiGo',
        routeCode: '6E-6312',
        oneWayPerPersonInr: 4250,
        totalForGroupRoundTripInr: 17000,
        durationMinutes: 95,
      },
      cheapestBus: {
        id: 'bus-chn-goa-1',
        provider: 'VRL Travels Multi-Axle',
        routeCode: 'VRL-904',
        oneWayPerPersonInr: 1650,
        totalForGroupRoundTripInr: 6600,
        durationMinutes: 930,
      },
      leastCostTransportMode: 'train',
      leastCostTransportInr: 4720,
      selectedTransportCostInr: 4720,
      stayCostInr: 6600,
      foodAndActivitiesCostInr: 3200,
      leastPossibleTripCostInr: 14520,
      flightTripTotalInr: 26800,
      savingsWithLeastCostInr: 12280,
    };

    db.prepare(`
      INSERT INTO itineraries (
        id, trip_id, user_id, origin, destination, start_date, end_date,
        days_count, travellers_count, budget_inr, total_estimated_cost_inr,
        transport_summary, hotel_summary, cost_breakdown_json, days_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'itin-goa-demo',
      'trip-goa-demo',
      'demo-user',
      'Chennai',
      'Goa',
      '2026-12-18',
      '2026-12-22',
      5,
      2,
      15000,
      14520,
      'Indian Railways · Vasco Express (Train · Least Cost) · ₹1,180/person one-way (₹4,720 round-trip)',
      'Mandovi Heritage Boutique Stay · ₹1,650/night',
      JSON.stringify(demoCostBreakdown),
      JSON.stringify(sampleDays),
      now,
      now
    );

    // Seed verified demo booking + consent + transaction + budget expenses
    db.prepare(`
      INSERT INTO user_consents (id, user_id, action_type, provider_name, amount_inr, terms_summary, approved, channel, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'consent-demo-1',
      'demo-user',
      'create_booking',
      'Mandovi Heritage Boutique Stay',
      3300,
      '2 nights (2026-12-18 to 2026-12-20) · Free cancellation up to 24h prior',
      1,
      'voice_demo',
      now
    );

    db.prepare(`
      INSERT INTO bookings (
        id, user_id, trip_id, booking_ref, transaction_id, idempotency_key,
        item_type, item_id, provider_name, item_title, origin, destination,
        check_in_or_departure, check_out_or_arrival, travellers_count,
        amount_inr, status, cancellation_policy, refund_amount_inr, consent_record_id,
        is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'bkg-demo-1',
      'demo-user',
      'trip-goa-demo',
      'VYG-84219',
      'TXN-DEMO-90124',
      'seed-idem-goa-hotel-1',
      'hotel',
      'htl-goa-2',
      'Mandovi Heritage Boutique Stay',
      '2 Nights Heritage Courtyard Room',
      'Chennai',
      'Goa',
      '2026-12-18',
      '2026-12-20',
      2,
      3300,
      'Confirmed',
      'Free cancellation up to 24 hours before check-in',
      0,
      'consent-demo-1',
      1,
      now,
      now
    );

    db.prepare(`
      INSERT INTO transactions (id, booking_id, user_id, transaction_ref, tx_type, amount_inr, status, verified, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('tx-demo-1', 'bkg-demo-1', 'demo-user', 'TXN-DEMO-90124', 'debit', 3300, 'Completed', 1, now);

    const seedExpenses = [
      ['exp-1', 'trip-goa-demo', 'demo-user', 'bkg-demo-1', 'Accommodation', 'Mandovi Heritage Boutique Stay (2 nights)', 3300, 'confirmed', '2026-12-18', now],
      ['exp-2', 'trip-goa-demo', 'demo-user', null, 'Transport', 'Chennai → Goa Train Round-Trip (Least Cost)', 4720, 'estimated', '2026-12-18', now],
      ['exp-3', 'trip-goa-demo', 'demo-user', null, 'Food', 'Konkani coastal meals & cafes (5 days)', 2400, 'estimated', '2026-12-19', now],
      ['exp-4', 'trip-goa-demo', 'demo-user', null, 'Activities', 'Fontainhas Walk & Sunset Kayaking', 1200, 'estimated', '2026-12-19', now],
      ['exp-5', 'trip-goa-demo', 'demo-user', null, 'Local transportation', 'GoaMiles EV cab & ferry transfers', 950, 'estimated', '2026-12-20', now],
      ['exp-6', 'trip-goa-demo', 'demo-user', null, 'Miscellaneous', 'Local spice souvenirs & water', 400, 'estimated', '2026-12-21', now],
    ];
    const insertExp = db.prepare(`
      INSERT INTO expenses (id, trip_id, user_id, booking_id, category, description, amount_inr, status, expense_date, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const e of seedExpenses) {
      insertExp.run(...e);
    }
  }

  // Backfill cost_breakdown_json on pre-existing itin-goa-demo row if upgraded from earlier schema
  const existingGoaItin = db
    .prepare("SELECT id, cost_breakdown_json FROM itineraries WHERE id = 'itin-goa-demo'")
    .get() as { id: string; cost_breakdown_json: string } | undefined;
  if (existingGoaItin && (!existingGoaItin.cost_breakdown_json || existingGoaItin.cost_breakdown_json === '{}')) {
    const backfillBreakdown = {
      selectedMode: 'train',
      roundTripMultiplier: 2,
      cheapestTrain: {
        id: 'trn-chn-goa-1',
        provider: 'Indian Railways · Vasco Express',
        routeCode: '17311',
        oneWayPerPersonInr: 1180,
        totalForGroupRoundTripInr: 4720,
        durationMinutes: 945,
      },
      cheapestFlight: {
        id: 'flt-chn-goa-1',
        provider: 'IndiGo',
        routeCode: '6E-6312',
        oneWayPerPersonInr: 4250,
        totalForGroupRoundTripInr: 17000,
        durationMinutes: 95,
      },
      cheapestBus: {
        id: 'bus-chn-goa-1',
        provider: 'VRL Travels Multi-Axle',
        routeCode: 'VRL-904',
        oneWayPerPersonInr: 1650,
        totalForGroupRoundTripInr: 6600,
        durationMinutes: 930,
      },
      leastCostTransportMode: 'train',
      leastCostTransportInr: 4720,
      selectedTransportCostInr: 4720,
      stayCostInr: 6600,
      foodAndActivitiesCostInr: 3200,
      leastPossibleTripCostInr: 14520,
      flightTripTotalInr: 26800,
      savingsWithLeastCostInr: 12280,
    };
    db.prepare(`
      UPDATE itineraries
      SET cost_breakdown_json = ?,
          total_estimated_cost_inr = 14520,
          transport_summary = 'Indian Railways · Vasco Express (Train · Least Cost) · ₹1,180/person one-way (₹4,720 round-trip)'
      WHERE id = 'itin-goa-demo'
    `).run(JSON.stringify(backfillBreakdown));
    db.prepare(`
      UPDATE expenses
      SET description = 'Chennai → Goa Train Round-Trip (Least Cost)', amount_inr = 4720
      WHERE id = 'exp-2'
    `).run();
  }

  const groupCount = (db.prepare('SELECT COUNT(*) as c FROM travel_groups').get() as { c: number }).c;
  if (groupCount === 0) {
    db.prepare(`
      INSERT INTO travel_groups (id, owner_user_id, name, destination, start_date, end_date, common_budget_inr, split_mode, group_recommendation, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'grp-demo-1',
      'demo-user',
      'Nilgiri Weekend Crew (4 Friends)',
      'Ooty',
      '2026-12-26',
      '2026-12-28',
      24000,
      'equal',
      'Recommended: KSRTC Ambari from Bangalore + Fernhill Meadow Family Suites (2 interconnected cottages, vegetarian-friendly dining & heated rooms) keeps per-person cost at ₹6,000.',
      now
    );

    const members = [
      ['gm-1', 'grp-demo-1', 'Ananya Krishnan', 'ananya@demo.in', 'Prefers window train/bus seat & early morning sightseeing', 7000, 6000, 1],
      ['gm-2', 'grp-demo-1', 'Karthik Rajan', 'karthik@demo.in', 'Vegetarian food & tea estate photography', 6000, 6000, 1],
      ['gm-3', 'grp-demo-1', 'Meera Nair', 'meera@demo.in', 'Calm hillside stay with high Wi-Fi speed', 5500, 6000, 0],
      ['gm-4', 'grp-demo-1', 'Rohan Deshmukh', 'rohan@demo.in', 'Budget conscious, open to shared SUV', 5500, 6000, 0],
    ];
    const insertMem = db.prepare(`
      INSERT INTO group_members (id, group_id, name, email, preference_note, contribution_inr, share_inr, settled)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of members) {
      insertMem.run(...m);
    }
  }

  const notifCount = (db.prepare('SELECT COUNT(*) as c FROM notifications').get() as { c: number }).c;
  if (notifCount === 0) {
    const notifs = [
      ['ntf-1', 'demo-user', 'booking_confirmation', 'Booking Verified · VYG-84219', 'Simulated confirmation recorded for Mandovi Heritage Boutique Stay (₹3,300).', 0, 1, now],
      ['ntf-2', 'demo-user', 'checkin_reminder', 'Upcoming Check-in Reminder', 'Demo Trip: Goa Coastal Escape check-in opens Dec 18 at 13:00.', 0, 1, now],
      ['ntf-3', 'demo-user', 'group_update', 'Group Split Updated · Nilgiri Crew', '2 of 4 members have settled their ₹6,000 equal split share.', 0, 1, now],
    ];
    const insertNotif = db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, message, is_read, is_simulated, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const n of notifs) {
      insertNotif.run(...n);
    }
  }
}
