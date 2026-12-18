/* ==========================================================================
   Barnacle & Bone — Shared Showcase State Store (localStorage + Defaults)
   Powers live Menu editor + 86'd toggles, Operating Hours, Sample Week
   Reservations fallback, and Loyalty (1 pt/$1 · 2x Tue & Wed · 50 pts = $5)
   ========================================================================== */
(function () {
  const STORAGE_KEY = 'barnacle_bone_state_v2';
  const OWNER_EMAIL = 'bbones.reservations@gmail.com';

  window.BARNACLE_CONFIG = Object.assign({
    BRAND_NAME: 'Barnacle & Bone',
    SLOGAN: 'Where the dock meets the menu.',
    RESERVATIONS_EMAIL: OWNER_EMAIL,
    OWNER_EMAIL: OWNER_EMAIL,
    // Fallback only. Production value comes from GET /api/config (env.GOOGLE_CLIENT_ID).
    GOOGLE_CLIENT_ID: '',

    // Optional: also pull the Google People API profile after sign-in
    // (requires People API enabled on the Google Cloud project).
    ENABLE_PEOPLE_API: false
  }, window.BARNACLE_CONFIG || {});

  const MENU_CATEGORIES = [
    { id: 'raw-bar', label: 'Raw Bar' },
    { id: 'starters', label: 'Dockside Starters' },
    { id: 'steam-pots', label: 'Steam Pots & Boils' },
    { id: 'mains', label: 'Off-the-Boat Mains' },
    { id: 'handhelds', label: 'Handhelds & Baskets' },
    { id: 'sides', label: 'Sides' },
    { id: 'drinks', label: 'Drinks & Buckets' }
  ];
  const CATEGORY_IDS = MENU_CATEGORIES.map((c) => c.id);
  const SLOT_TIMES = ['11:30 AM', '12:30 PM', '1:30 PM', '5:00 PM', '6:00 PM', '7:00 PM', '8:00 PM'];


  const DEFAULT_MENU = [
    // Raw Bar
    { id: 'rb-oysters-half', category: 'raw-bar', name: 'Half-Dozen Harbor Oysters', price: 13, desc: 'Cold-water Wellfleet & Blue Point oysters on crushed ice with shallot mignonette & lemon.', tags: ['GF', 'RAW', 'BOAT'], available: true },
    { id: 'rb-oysters-full', category: 'raw-bar', name: 'Full Dozen Harbor Oysters', price: 24, desc: 'Twelve freshly shucked oysters with dockside cocktail sauce, horseradish & saltines.', tags: ['GF', 'RAW', 'BOAT'], available: true },
    { id: 'rb-clams', category: 'raw-bar', name: 'Littleneck Clams (Half-Dozen)', price: 10, desc: 'Sweet local littlenecks cracked to order with charred lemon and cocktail.', tags: ['GF', 'RAW'], available: true },
    { id: 'rb-shrimp', category: 'raw-bar', name: 'Chilled Peel-&-Eat Shrimp (Half-Lb)', price: 12, desc: 'Old Bay & bay-leaf poached Gulf shrimp served ice-cold with house remoulade.', tags: ['GF'], available: true },

    // Dockside Starters
    { id: 'st-chowder', category: 'starters', name: 'New England Clam Chowder', price: 7, desc: 'Chopped quahogs, Yukon potatoes, smoky bacon, sweet cream, and oyster crackers.', tags: [], available: true },
    { id: 'st-hushpuppies', category: 'starters', name: 'Old Bay Crab Hushpuppies', price: 7, desc: 'Golden cornmeal fritters folded with lump crab and served with honey-cayenne butter.', tags: [], available: true },
    { id: 'st-calamari', category: 'starters', name: 'Crispy Rhode Island Calamari', price: 11, desc: 'Flash-fried tender squid rings tossed with hot cherry peppers, garlic & marinara.', tags: [], available: true },
    { id: 'st-mussels', category: 'starters', name: 'Cider-Steamed P.E.I. Mussels', price: 13, desc: 'Full pound steamed in hard apple cider, garlic & herbs with grilled sourdough.', tags: ['BOAT'], available: true },

    // Steam Pots & Boils
    { id: 'sp-classic-boil', category: 'steam-pots', name: 'The Pier 14 Classic Boil', price: 22, desc: 'Half-pound jumbo shrimp, littleneck clams, sweet corn, red potatoes, andouille & Old Bay broth.', tags: ['GF', 'BOAT'], available: true },

    { id: 'sp-crab-pot', category: 'steam-pots', name: 'Snow Crab & Corn Steam Pot', price: 24, desc: 'Sweet snow crab cluster steamed over seaweed with red-skin potatoes & drawn lemon butter.', tags: ['GF'], available: true },
    { id: 'sp-lobster-bake', category: 'steam-pots', name: 'Single 1.25 lb Harbor Lobster', price: 26, desc: 'Live-tank hard-shell lobster steamed with mussels, sweet corn & clarified butter.', tags: ['GF', 'BOAT'], available: true },
    { id: 'sp-bucket-two', category: 'steam-pots', name: 'Dockside Boil Bucket for Two', price: 42, desc: 'Full pound shrimp, snow crab cluster, mussels, clams, corn, potatoes & cornbread.', tags: ['BOAT'], available: true },

    // Off-the-Boat Mains
    { id: 'mn-fish-chips', category: 'mains', name: 'Beer-Battered Haddock & Chips', price: 15, desc: 'Crisp pilsner-battered North Atlantic haddock, boardwalk fries, slaw & malt vinegar.', tags: ['BOAT'], available: true },
    { id: 'mn-cod', category: 'mains', name: 'Cast-Iron Garlic Herb Cod', price: 17, desc: 'Flaky day-boat cod seared with brown-butter capers, charred lemon & parsley potatoes.', tags: ['GF', 'BOAT'], available: true },
    { id: 'mn-sea-bass', category: 'mains', name: 'Charred Black Sea Bass', price: 19, desc: 'Wood-grilled fillet with sea-salt crust, shaved fennel, citrus & herb olive oil.', tags: ['GF', 'BOAT'], available: true },
    { id: 'mn-salmon', category: 'mains', name: 'Cedar-Planked Wild Salmon', price: 18, desc: 'Maple-mustard glazed salmon over grilled seasonal greens and lemon-dill crema.', tags: ['GF'], available: true },

    // Handhelds & Baskets
    { id: 'hh-lobster-roll', category: 'handhelds', name: 'Warm Buttered Lobster Roll', price: 19, desc: 'Sweet knuckle & claw meat poached in tarragon butter on a toasted split-top brioche bun.', tags: ['BOAT'], available: true },
    { id: 'hh-clam-basket', category: 'handhelds', name: 'Crispy Clam Strip Basket', price: 14, desc: 'Golden sea-clam strips piled high with Old Bay boardwalk fries, slaw & house tartar.', tags: [], available: true },
    { id: 'hh-mahi-tacos', category: 'handhelds', name: 'Blackened Mahi Pier Tacos (3)', price: 14, desc: 'Charred corn tortillas, spiced mahi, pickled red cabbage, pineapple salsa & lime crema.', tags: [], available: true },
    { id: 'hh-poboy', category: 'handhelds', name: 'Crispy Shrimp Po\'Boy', price: 15, desc: 'Cornmeal-fried shrimp, shredded lettuce, tomato, dill pickles & remoulade on French bread.', tags: [], available: true },
    { id: 'hh-burger', category: 'handhelds', name: 'Dockhand Smash Burger', price: 12, desc: 'Double seared chuck patties, sharp cheddar, shaved onion, pickles & dock sauce.', tags: [], available: true },


    // Sides
    { id: 'sd-fries', category: 'sides', name: 'Old Bay Boardwalk Fries', price: 5, desc: 'Hand-cut skin-on fries with sea salt, Old Bay & malt vinegar aioli.', tags: [], available: true },
    { id: 'sd-corn', category: 'sides', name: 'Charred Sweet Corn', price: 4, desc: 'Wood-grilled cob brushed with chili-lime butter and flaky sea salt.', tags: ['GF'], available: true },
    { id: 'sd-slaw', category: 'sides', name: 'Harbor Vinegar Slaw', price: 4, desc: 'Crisp cabbage tossed with apple cider vinegar, celery seed & cracked pepper.', tags: ['GF'], available: true },
    { id: 'sd-cornbread', category: 'sides', name: 'Jalapeño Honey Cornbread', price: 5, desc: 'Warm skillet wedge glazed with wildflower honey butter.', tags: [], available: true },

    // Drinks & Buckets
    { id: 'dr-stormy', category: 'drinks', name: 'Pier 14 Dark & Stormy', price: 9, desc: 'Blackstrap rum over spicy house ginger beer with fresh squeezed lime.', tags: [], available: true },
    { id: 'dr-paloma', category: 'drinks', name: 'Sea-Salt Grapefruit Paloma', price: 9, desc: 'Blanco tequila, ruby grapefruit, lime, soda & smoked sea-salt rim.', tags: [], available: true },
    { id: 'dr-bucket', category: 'drinks', name: 'Bucket of 5 Cold Cans on Ice', price: 18, desc: 'Mix & match coastal lagers, Narragansett tallboys, or hard seltzers in crushed ice.', tags: [], available: true },
    { id: 'dr-draft', category: 'drinks', name: 'Local Harbor Draft Pint', price: 6, desc: 'Rotating coastal pilsner or hazy IPA poured ice-cold.', tags: [], available: true },
    { id: 'dr-lemonade', category: 'drinks', name: 'Blueberry Pier Lemonade', price: 4, desc: 'Zero-proof fresh-squeezed lemonade muddled with wild blueberries & mint.', tags: ['GF'], available: true }
  ];

  const DEFAULT_HOURS = [

    { day: 'Monday', open: '11:30 AM', close: '9:00 PM', isOpen: true, note: 'Raw Bar Happy Hour 3–5 PM' },
    { day: 'Tuesday', open: '11:30 AM', close: '9:00 PM', isOpen: true, note: '2x Double Loyalty Points All Day' },
    { day: 'Wednesday', open: '11:30 AM', close: '9:00 PM', isOpen: true, note: '2x Double Loyalty Points All Day' },
    { day: 'Thursday', open: '11:30 AM', close: '9:30 PM', isOpen: true, note: 'Live Acoustic Deck 6–8:30 PM' },
    { day: 'Friday', open: '11:30 AM', close: '10:30 PM', isOpen: true, note: 'Late Raw Bar Until 10 PM' },
    { day: 'Saturday', open: '11:00 AM', close: '10:30 PM', isOpen: true, note: 'All-Day Boat-Up Slips Open' },
    { day: 'Sunday', open: '11:00 AM', close: '8:30 PM', isOpen: true, note: 'Family Boil Buckets Special' }
  ];

  const DEFAULT_EARNERS = [
    { id: 'u-1', name: 'Capt. Hannah Cole', email: 'hannah.cole@example.com', points: 340, visits: 11, spent: 265 },
    { id: 'u-2', name: 'Marcus Delgado', email: 'marcus.d@example.com', points: 275, visits: 9, spent: 210 },
    { id: 'u-3', name: 'Devon Brooks', email: 'devon.b@example.com', points: 210, visits: 7, spent: 165 },
    { id: 'u-4', name: 'Alex Rivera (Demo)', email: 'alex.rivera@example.com', points: 135, visits: 5, spent: 105 },
    { id: 'u-5', name: 'Tessa Lindholm', email: 'tessa.l@example.com', points: 95, visits: 3, spent: 75 },
    { id: 'u-6', name: 'Owen Gallagher', email: 'owen.g@example.com', points: 60, visits: 2, spent: 48 }

  ];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  // Local-date ISO (toISOString() shifts to UTC and can return the wrong day)
  function toLocalIso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  // Offline/demo sample week (live mode replaces this with GET /api/slots)
  function buildSampleWeek() {
    const week = [];
    const now = new Date();
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    const shortDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const dow = d.getDay();
      week.push({
        iso: toLocalIso(d),
        dayName: dayNames[dow],
        shortDay: shortDays[dow],
        label: `${months[d.getMonth()]} ${d.getDate()}`,
        isDoubleDay: dow === 2 || dow === 3,
        slots: SLOT_TIMES.map((time, idx) => ({
          time,
          seatsLeft: ((i + idx) % 4 === 0) ? 2 : ((i + idx) % 3 === 0 ? 4 : 6)
        }))

      });
    }
    return week;
  }

  function getDefaultAppointments() {
    const week = buildSampleWeek();
    return [
      {
        code: 'BB-4108', name: 'Alex Rivera', email: 'alex.rivera@example.com', phone: '(508) 555-0192',
        date: week[1].iso, dayName: week[1].dayName, time: '6:00 PM', guests: '4 Guests',
        seating: 'Dockside Pilings Deck (Open Air)', notes: 'Celebrating dockside — hoping for sunset view!',
        status: 'Confirmed', source: 'demo'
      },
      {
        code: 'BB-4192', name: 'Alex Rivera', email: 'alex.rivera@example.com', phone: '(508) 555-0192',

        date: week[4].iso, dayName: week[4].dayName, time: '12:30 PM', guests: '2 Guests',
        seating: 'Zinc Raw Bar Counter', notes: 'Stopping by for oysters & clam chowder',
        status: 'Confirmed', source: 'demo'
      }
    ];
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);

      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.menu) && Array.isArray(parsed.hours)) {
          if (!Array.isArray(parsed.earners)) parsed.earners = clone(DEFAULT_EARNERS);
          if (!Array.isArray(parsed.appointments)) parsed.appointments = [];
          return parsed;
        }
      }
    } catch {}
    const fresh = {
      menu: clone(DEFAULT_MENU),
      hours: clone(DEFAULT_HOURS),
      earners: clone(DEFAULT_EARNERS),
      appointments: getDefaultAppointments()
    };
    saveState(fresh);

    return fresh;
  }

  function cleanText(value, max) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
  }

  // Validates a partial menu item; throws Error with a human-readable message.
  function sanitizeMenuPatch(patch) {
    const out = {};
    if ('name' in patch) {
      const name = cleanText(patch.name, 80);
      if (!name) throw new Error('Item name is required.');
      out.name = name;
    }
    if ('price' in patch) {

      const rawPrice = String(patch.price == null ? '' : patch.price).trim();
      const price = Math.round(Number(rawPrice) * 100) / 100;
      if (!rawPrice || !Number.isFinite(price) || price < 0 || price > 999) {
        throw new Error('Price must be a number between 0 and 999.');
      }
      out.price = price;
    }
    if ('desc' in patch) out.desc = cleanText(patch.desc, 240);
    if ('category' in patch) {
      if (!CATEGORY_IDS.includes(patch.category)) throw new Error('Pick a valid menu category.');
      out.category = patch.category;
    }
    if ('available' in patch) out.available = !!patch.available;
    return out;
  }


  function formatPrice(price) {
    const n = Number(price) || 0;
    return n % 1 === 0 ? String(n) : n.toFixed(2);
  }

  // Exact Loyalty Math: 1 pt per $1 | 2x Tue (2) & Wed (3) | 50 pts = $5 credit
  function calcLoyalty(points) {
    const pts = Math.max(0, Math.floor(Number(points) || 0));
    const creditBlocks = Math.floor(pts / 50);
    const creditDollars = creditBlocks * 5;
    const remainder = pts % 50;
    const toNext = 50 - remainder;
    const progressPct = Math.round((remainder / 50) * 100);
    return { pts, creditBlocks, creditDollars, remainder, toNext, progressPct };
  }


  function calcPointsForSpend(dollars, isTueOrWed) {
    return Math.round(dollars * (isTueOrWed ? 2 : 1));
  }

  function isTodayDoublePoints() {
    const dow = new Date().getDay();
    return dow === 2 || dow === 3;
  }

  window.BarnacleStore = {
    STORAGE_KEY,
    MENU_CATEGORIES,
    SLOT_TIMES,
    getState: loadState,
    saveState,
    getSampleWeek: buildSampleWeek,

    calcLoyalty,
    calcPointsForSpend,
    isTodayDoublePoints,
    formatPrice,
    toLocalIso,

    toggleMenuItem(id) {
      const state = loadState();
      const item = state.menu.find((m) => m.id === id);
      if (item) {
        item.available = !item.available;
        saveState(state);
      }
      return state;
    },


    resetAllMenuAvailable() {
      const state = loadState();
      state.menu.forEach((m) => { m.available = true; });
      saveState(state);
      return state;
    },

    addMenuItem(input) {
      const clean = sanitizeMenuPatch({
        name: input.name,
        price: input.price,
        desc: input.desc != null ? input.desc : (input.description || ''),
        category: input.category,
        available: input.available !== false
      });
      const state = loadState();

      const item = Object.assign({
        id: 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        tags: []
      }, clean);
      state.menu.push(item);
      saveState(state);
      return item;
    },

    updateMenuItem(id, patch) {
      const clean = sanitizeMenuPatch(patch || {});
      const state = loadState();
      const item = state.menu.find((m) => m.id === id);
      if (!item) throw new Error('That menu item no longer exists.');
      Object.assign(item, clean);
      saveState(state);

      return item;
    },

    deleteMenuItem(id) {
      const state = loadState();
      const before = state.menu.length;
      state.menu = state.menu.filter((m) => m.id !== id);
      saveState(state);
      return state.menu.length < before;
    },

    resetDefaultMenu() {
      const state = loadState();
      state.menu = clone(DEFAULT_MENU);
      saveState(state);
      return state;

    },

    updateDayHours(dayName, patch) {
      const state = loadState();
      const row = state.hours.find((h) => h.day === dayName);
      if (row) {
        Object.assign(row, patch);
        saveState(state);
      }
      return state;
    },

    addAppointment(appt) {
      const state = loadState();
      state.appointments.unshift(appt);
      saveState(state);

      return state;
    },

    awardPoints(email, dollars, isTueOrWed) {
      const state = loadState();
      const earned = calcPointsForSpend(dollars, isTueOrWed);
      let user = state.earners.find((e) => e.email.toLowerCase() === email.toLowerCase());
      if (!user) {
        user = { id: 'u-' + Date.now(), name: email.split('@')[0], email, points: 0, visits: 0, spent: 0 };
        state.earners.push(user);
      }
      user.points += earned;
      user.visits += 1;
      user.spent += dollars;
      state.earners.sort((a, b) => b.points - a.points);
      saveState(state);

      return { state, earned, user };
    }
  };
})();
