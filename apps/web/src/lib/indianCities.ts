export type CityLocationInfo = {
  city: string;
  district: string;
  state: string;
  pincode: string;
};

export const INDIAN_CITIES: CityLocationInfo[] = [
  // Tamil Nadu & Puducherry
  { city: 'Chennai', district: 'Chennai', state: 'Tamil Nadu', pincode: '600001' },
  { city: 'Coimbatore', district: 'Coimbatore', state: 'Tamil Nadu', pincode: '641001' },
  { city: 'Madurai', district: 'Madurai', state: 'Tamil Nadu', pincode: '625001' },
  { city: 'Tiruchirappalli', district: 'Tiruchirappalli', state: 'Tamil Nadu', pincode: '620001' },
  { city: 'Salem', district: 'Salem', state: 'Tamil Nadu', pincode: '636001' },
  { city: 'Tirunelveli', district: 'Tirunelveli', state: 'Tamil Nadu', pincode: '627001' },
  { city: 'Tiruppur', district: 'Tiruppur', state: 'Tamil Nadu', pincode: '641601' },
  { city: 'Erode', district: 'Erode', state: 'Tamil Nadu', pincode: '638001' },
  { city: 'Vellore', district: 'Vellore', state: 'Tamil Nadu', pincode: '632001' },
  { city: 'Thoothukudi', district: 'Thoothukudi', state: 'Tamil Nadu', pincode: '628001' },
  { city: 'Thanjavur', district: 'Thanjavur', state: 'Tamil Nadu', pincode: '613001' },
  { city: 'Dindigul', district: 'Dindigul', state: 'Tamil Nadu', pincode: '624001' },
  { city: 'Nagercoil', district: 'Kanyakumari', state: 'Tamil Nadu', pincode: '629001' },
  { city: 'Hosur', district: 'Krishnagiri', state: 'Tamil Nadu', pincode: '635109' },
  { city: 'Kanchipuram', district: 'Kanchipuram', state: 'Tamil Nadu', pincode: '631501' },
  { city: 'Chengalpattu', district: 'Chengalpattu', state: 'Tamil Nadu', pincode: '603001' },
  { city: 'Tambaram', district: 'Chengalpattu', state: 'Tamil Nadu', pincode: '600045' },
  { city: 'Avadi', district: 'Tiruvallur', state: 'Tamil Nadu', pincode: '600054' },
  { city: 'Tiruvallur', district: 'Tiruvallur', state: 'Tamil Nadu', pincode: '602001' },
  { city: 'Cuddalore', district: 'Cuddalore', state: 'Tamil Nadu', pincode: '607001' },
  { city: 'Kumbakonam', district: 'Thanjavur', state: 'Tamil Nadu', pincode: '612001' },
  { city: 'Karur', district: 'Karur', state: 'Tamil Nadu', pincode: '639001' },
  { city: 'Namakkal', district: 'Namakkal', state: 'Tamil Nadu', pincode: '637001' },
  { city: 'Pollachi', district: 'Coimbatore', state: 'Tamil Nadu', pincode: '642001' },
  { city: 'Pudukkottai', district: 'Pudukkottai', state: 'Tamil Nadu', pincode: '622001' },
  { city: 'Sivakasi', district: 'Virudhunagar', state: 'Tamil Nadu', pincode: '626123' },
  { city: 'Virudhunagar', district: 'Virudhunagar', state: 'Tamil Nadu', pincode: '626001' },
  { city: 'Krishnagiri', district: 'Krishnagiri', state: 'Tamil Nadu', pincode: '635001' },
  { city: 'Dharmapuri', district: 'Dharmapuri', state: 'Tamil Nadu', pincode: '636701' },
  { city: 'Tiruvannamalai', district: 'Tiruvannamalai', state: 'Tamil Nadu', pincode: '606601' },
  { city: 'Villupuram', district: 'Villupuram', state: 'Tamil Nadu', pincode: '605602' },
  { city: 'Nagapattinam', district: 'Nagapattinam', state: 'Tamil Nadu', pincode: '611001' },
  { city: 'Tiruvarur', district: 'Tiruvarur', state: 'Tamil Nadu', pincode: '610001' },
  { city: 'Mayiladuthurai', district: 'Mayiladuthurai', state: 'Tamil Nadu', pincode: '609001' },
  { city: 'Ariyalur', district: 'Ariyalur', state: 'Tamil Nadu', pincode: '621704' },
  { city: 'Perambalur', district: 'Perambalur', state: 'Tamil Nadu', pincode: '621212' },
  { city: 'Ramanathapuram', district: 'Ramanathapuram', state: 'Tamil Nadu', pincode: '623501' },
  { city: 'Sivaganga', district: 'Sivaganga', state: 'Tamil Nadu', pincode: '630561' },
  { city: 'Karaikudi', district: 'Sivaganga', state: 'Tamil Nadu', pincode: '630001' },
  { city: 'Theni', district: 'Theni', state: 'Tamil Nadu', pincode: '625531' },
  { city: 'Tenkasi', district: 'Tenkasi', state: 'Tamil Nadu', pincode: '627811' },
  { city: 'Ooty', district: 'Nilgiris', state: 'Tamil Nadu', pincode: '643001' },
  { city: 'Ranipet', district: 'Ranipet', state: 'Tamil Nadu', pincode: '632401' },
  { city: 'Tirupattur', district: 'Tirupattur', state: 'Tamil Nadu', pincode: '635601' },
  { city: 'Kallakurichi', district: 'Kallakurichi', state: 'Tamil Nadu', pincode: '606202' },
  { city: 'Puducherry', district: 'Puducherry', state: 'Puducherry', pincode: '605001' },

  // Major Indian Cities
  { city: 'Bengaluru', district: 'Bengaluru Urban', state: 'Karnataka', pincode: '560001' },
  { city: 'Mysuru', district: 'Mysuru', state: 'Karnataka', pincode: '570001' },
  { city: 'Mangaluru', district: 'Dakshina Kannada', state: 'Karnataka', pincode: '575001' },
  { city: 'Hyderabad', district: 'Hyderabad', state: 'Telangana', pincode: '500001' },
  { city: 'Warangal', district: 'Warangal', state: 'Telangana', pincode: '506002' },
  { city: 'Visakhapatnam', district: 'Visakhapatnam', state: 'Andhra Pradesh', pincode: '530001' },
  { city: 'Vijayawada', district: 'NTR', state: 'Andhra Pradesh', pincode: '520001' },
  { city: 'Tirupati', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517501' },
  { city: 'Kochi', district: 'Ernakulam', state: 'Kerala', pincode: '682001' },
  { city: 'Thiruvananthapuram', district: 'Thiruvananthapuram', state: 'Kerala', pincode: '695001' },
  { city: 'Kozhikode', district: 'Kozhikode', state: 'Kerala', pincode: '673001' },
  { city: 'Thrissur', district: 'Thrissur', state: 'Kerala', pincode: '680001' },
  { city: 'Mumbai', district: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
  { city: 'Pune', district: 'Pune', state: 'Maharashtra', pincode: '411001' },
  { city: 'Nagpur', district: 'Nagpur', state: 'Maharashtra', pincode: '440001' },
  { city: 'Nashik', district: 'Nashik', state: 'Maharashtra', pincode: '422001' },
  { city: 'New Delhi', district: 'New Delhi', state: 'Delhi', pincode: '110001' },
  { city: 'Gurugram', district: 'Gurugram', state: 'Haryana', pincode: '122001' },
  { city: 'Noida', district: 'Gautam Buddha Nagar', state: 'Uttar Pradesh', pincode: '201301' },
  { city: 'Lucknow', district: 'Lucknow', state: 'Uttar Pradesh', pincode: '226001' },
  { city: 'Kolkata', district: 'Kolkata', state: 'West Bengal', pincode: '700001' },
  { city: 'Ahmedabad', district: 'Ahmedabad', state: 'Gujarat', pincode: '380001' },
  { city: 'Surat', district: 'Surat', state: 'Gujarat', pincode: '395001' },
  { city: 'Jaipur', district: 'Jaipur', state: 'Rajasthan', pincode: '302001' },
  { city: 'Bhopal', district: 'Bhopal', state: 'Madhya Pradesh', pincode: '462001' },
  { city: 'Indore', district: 'Indore', state: 'Madhya Pradesh', pincode: '452001' },
  { city: 'Chandigarh', district: 'Chandigarh', state: 'Chandigarh', pincode: '160001' },
  { city: 'Bhubaneswar', district: 'Khordha', state: 'Odisha', pincode: '751001' },
  { city: 'Patna', district: 'Patna', state: 'Bihar', pincode: '800001' },
  { city: 'Guwahati', district: 'Kamrup Metropolitan', state: 'Assam', pincode: '781001' },
];

let allIndiaIndex: CityLocationInfo[] | null = null;
let loadPromise: Promise<CityLocationInfo[]> | null = null;

/** Lazily load the full ~4,000+ Indian city dataset on demand so initial OP Registration stays ultra-fast. */
export async function loadAllIndiaIndex(): Promise<CityLocationInfo[]> {
  if (allIndiaIndex) return allIndiaIndex;
  if (loadPromise) return loadPromise;
  loadPromise = import('country-state-city').then(({ City, State }) => {
    const seen = new Map<string, CityLocationInfo>();
    for (const item of INDIAN_CITIES) {
      seen.set(`${item.city.toLowerCase()}|${item.state.toLowerCase()}`, item);
    }
    const stateMap = new Map<string, string>();
    for (const s of State.getStatesOfCountry('IN')) {
      stateMap.set(s.isoCode, s.name);
    }
    for (const c of City.getCitiesOfCountry('IN') || []) {
      const stateName = stateMap.get(c.stateCode) || '';
      const key = `${c.name.toLowerCase()}|${stateName.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.set(key, {
          city: c.name,
          district: '',
          state: stateName,
          pincode: '',
        });
      }
    }
    allIndiaIndex = Array.from(seen.values());
    return allIndiaIndex;
  }).catch(() => INDIAN_CITIES);
  return loadPromise;
}

export function searchCitiesLocal(query: string, limit = 25): CityLocationInfo[] {
  const index = allIndiaIndex || INDIAN_CITIES;
  const q = query.trim().toLowerCase();
  if (!q) return INDIAN_CITIES.slice(0, limit);

  const prefix: CityLocationInfo[] = [];
  const contains: CityLocationInfo[] = [];

  for (const item of index) {
    const cityLower = item.city.toLowerCase();
    const stateLower = item.state.toLowerCase();
    const distLower = item.district.toLowerCase();
    if (cityLower.startsWith(q)) {
      prefix.push(item);
    } else if (cityLower.includes(q) || distLower.includes(q) || stateLower.includes(q)) {
      contains.push(item);
    }
    if (prefix.length >= limit) break;
  }

  return [...prefix, ...contains].slice(0, limit);
}

export function findCityInfo(cityName: string): CityLocationInfo | undefined {
  const normalized = cityName.trim().toLowerCase();
  if (!normalized) return undefined;
  return INDIAN_CITIES.find((c) => c.city.toLowerCase() === normalized);
}

export async function searchIndiaPostRemote(
  cityName: string,
  signal?: AbortSignal,
): Promise<CityLocationInfo[]> {
  const q = cityName.trim();
  if (q.length < 3) return [];
  try {
    const res = await fetch(`https://api.postalpincode.in/postoffice/${encodeURIComponent(q)}`, {
      signal,
    });
    if (!res.ok) return [];
    const json = await res.json();
    const first = Array.isArray(json) ? json[0] : null;
    if (first?.Status !== 'Success' || !Array.isArray(first.PostOffice)) return [];
    const seen = new Set<string>();
    const results: CityLocationInfo[] = [];
    for (const po of first.PostOffice) {
      const city = (po.Block && po.Block !== 'NA' ? po.Block : po.Name || q).trim();
      const district = (po.District || '').trim();
      const state = (po.State || '').trim();
      const pincode = (po.Pincode || '').trim();
      const key = `${city.toLowerCase()}|${district.toLowerCase()}|${pincode}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({ city, district, state, pincode });
      }
      if (results.length >= 12) break;
    }
    return results;
  } catch {
    return [];
  }
}

export async function lookupCityRemote(cityName: string): Promise<CityLocationInfo | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const list = await searchIndiaPostRemote(cityName, controller.signal);
    return list[0] || null;
  } finally {
    clearTimeout(timer);
  }
}
