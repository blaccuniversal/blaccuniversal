/*
  HUSTLBRK event data
  -------------------
  Categories, event titles/dates and ticket prices below are real.
  Time and venue aren't set yet, so those are left as honest "to be
  announced" placeholders (time/venue: "To be announced", capacity/
  deadline: null) rather than invented specifics — see
  claude/how-the-site-works.md working method note. Fill these in
  (or, once a backend exists, fetch them from the real database) as
  the logistics for each event are confirmed.

  Shape is deliberately close to what a real backend table would
  return, so swapping this file for a fetch() later is a small change,
  not a rewrite.
*/
window.HUSTLBRK_DEMO = true;

window.HUSTLBRK_CATEGORIES = [
  { slug: "parties", name: "Parties", blurb: "Raves, house parties and pool parties — open floor, good sound, the right crowd.", img: "/assets/img/hustlbrk/categories/parties.webp" },
  { slug: "barstool", name: "The Barstool Experience", blurb: "HUSTLBRK's flagship live-music night — candid performances from some of the best contemporary talents, run once a year.", img: "/assets/img/hustlbrk/categories/barstool.webp" },
  { slug: "escapes", name: "Escapes", blurb: "Short trips out of the city, planned so you don't have to.", img: "/assets/img/hustlbrk/categories/escapes.webp" },
  { slug: "adventures", name: "Adventures", blurb: "Outdoors, active, a little bit of nerve required.", img: "/assets/img/hustlbrk/categories/adventures.webp" },
  { slug: "chill", name: "Chill", blurb: "Low-key hangouts — games, movies, good talk.", img: "/assets/img/hustlbrk/categories/chill.webp" },
  { slug: "trifecta", name: "Trifecta", blurb: "A signature three-part experience, four times a year.", img: "/assets/img/hustlbrk/categories/trifecta.webp" },
];

// Food and drinks are complimentary — included in the ticket price, not a
// paid add-on (price: 0 on every item, shown as "Free" at checkout). The
// same menu is offered at every event for now.
var HUSTLBRK_FOOD = [
  { id: "chicken-fries", name: "Chicken & fries", price: 0, img: "/assets/img/hustlbrk/menu/chicken-fries.webp" },
  { id: "fries", name: "Fries", price: 0, img: "/assets/img/hustlbrk/menu/fries.webp" },
  { id: "pizza", name: "A slice of pizza", price: 0, img: "/assets/img/hustlbrk/menu/pizza.webp" },
  { id: "stirfry-pasta", name: "Stirfry pasta", price: 0, img: "/assets/img/hustlbrk/menu/stirfry-pasta.webp" },
  { id: "noodles", name: "Noodles", price: 0, img: "/assets/img/hustlbrk/menu/noodles.webp" },
  { id: "asun-jollof", name: "Asun jollof rice", price: 0, img: "/assets/img/hustlbrk/menu/asun-jollof.webp" },
];
// Attendees can pick up to 2 drinks from this list (enforced in checkout.js).
var HUSTLBRK_DRINKS = [
  { id: "coke", name: "Coca-Cola", price: 0, img: "/assets/img/hustlbrk/menu/coke.webp" },
  { id: "monster", name: "Monster Energy", price: 0, img: "/assets/img/hustlbrk/menu/monster.webp" },
  { id: "redbull", name: "Red Bull", price: 0, img: "/assets/img/hustlbrk/menu/redbull.webp" },
  { id: "fanta", name: "Fanta Orange", price: 0, img: "/assets/img/hustlbrk/menu/fanta.webp" },
  { id: "smirnoff-ice", name: "Smirnoff Ice", price: 0, img: "/assets/img/hustlbrk/menu/smirnoff-ice.webp" },
  { id: "desperados", name: "Desperados", price: 0, img: "/assets/img/hustlbrk/menu/desperados.webp" },
  { id: "heineken", name: "Heineken", price: 0, img: "/assets/img/hustlbrk/menu/heineken.webp" },
  { id: "trophy", name: "Trophy Premium Lager", price: 0, img: "/assets/img/hustlbrk/menu/trophy.webp" },
  { id: "budweiser", name: "Budweiser", price: 0, img: "/assets/img/hustlbrk/menu/budweiser.webp" },
  { id: "guinness", name: "Guinness Draught", price: 0, img: "/assets/img/hustlbrk/menu/guinness.webp" },
  { id: "whiskey", name: "Whiskey", price: 0, img: "/assets/img/hustlbrk/menu/whiskey.webp" },
  { id: "white-wine", name: "White Wine", price: 0, img: "/assets/img/hustlbrk/menu/white-wine.webp" },
  { id: "red-wine", name: "Red Wine", price: 0, img: "/assets/img/hustlbrk/menu/red-wine.webp" },
];

// ts = ISO date (YYYY-MM-DD), status: upcoming | soldout | cancelled | completed
// capacity/deadline: null means "to be announced" — rendered honestly as
// such rather than as a made-up number. spotsLeft is set to 50 (not shown
// anywhere since capacity is null) purely as the checkout's per-order
// ticket-quantity ceiling while real capacity is still being decided —
// keep it comfortably above any realistic single-order ticket count.
// Ticket prices are real; time and venue are plain "To be announced"
// strings until confirmed.
window.HUSTLBRK_EVENTS = [
  {
    slug: "christmas-eve-games-night",
    title: "Christmas Eve Games Night",
    category: "chill",
    status: "upcoming",
    date: "2026-12-24",
    time: "To be announced",
    venue: "To be announced",
    price: 10000,
    capacity: null,
    spotsLeft: 50,
    deadline: null,
    description: "A relaxed games night to kick off Christmas Eve — good company, good games, before the holiday proper gets going.",
    includes: [],
    food: HUSTLBRK_FOOD,
    drinks: HUSTLBRK_DRINKS,
  },
  {
    slug: "nye-games-night",
    title: "New Year's Eve Games Night",
    category: "chill",
    status: "upcoming",
    date: "2026-12-31",
    time: "To be announced",
    venue: "To be announced",
    price: 10000,
    capacity: null,
    spotsLeft: 50,
    deadline: null,
    description: "See the year out with a games night — low-key, social, a good way to ease into midnight.",
    includes: [],
    food: HUSTLBRK_FOOD,
    drinks: HUSTLBRK_DRINKS,
  },
  {
    slug: "games-night-jan-8",
    title: "Games Night",
    category: "chill",
    status: "upcoming",
    date: "2027-01-08",
    time: "To be announced",
    venue: "To be announced",
    price: 10000,
    capacity: null,
    spotsLeft: 50,
    deadline: null,
    description: "HUSTLBRK's regular games night — teams, rounds, good company.",
    includes: [],
    food: HUSTLBRK_FOOD,
    drinks: HUSTLBRK_DRINKS,
  },
  {
    slug: "ucl-man-utd-bayern",
    title: "UCL Night: Man Utd v. Bayern Munich",
    category: "parties",
    status: "upcoming",
    date: "2027-01-20",
    time: "To be announced",
    venue: "To be announced",
    price: 7000,
    capacity: null,
    spotsLeft: 50,
    deadline: null,
    description: "Big screen, big sound, for a big Champions League fixture — Manchester United host Bayern Munich.",
    includes: [],
    food: HUSTLBRK_FOOD,
    drinks: HUSTLBRK_DRINKS,
  },
  {
    slug: "big-debate-night-jan",
    title: "Big Debate Night",
    category: "parties",
    status: "upcoming",
    date: "2027-01-29",
    time: "To be announced",
    venue: "To be announced",
    price: 10000,
    capacity: null,
    spotsLeft: 50,
    deadline: null,
    description: "HUSTLBRK's debate night — structured, friendly arguments over interesting and unconventional subjects.",
    includes: [],
    food: HUSTLBRK_FOOD,
    drinks: HUSTLBRK_DRINKS,
  },
  {
    slug: "powerpoint-night-feb",
    title: "PowerPoint Night",
    category: "parties",
    status: "upcoming",
    date: "2027-02-05",
    time: "To be announced",
    venue: "To be announced",
    price: 10000,
    capacity: null,
    spotsLeft: 50,
    deadline: null,
    description: "Five minutes, one deck, zero shame — bring a PowerPoint arguing something ridiculous.",
    includes: [],
    food: HUSTLBRK_FOOD,
    drinks: HUSTLBRK_DRINKS,
  },
  {
    slug: "games-night-feb-12",
    title: "Games Night",
    category: "chill",
    status: "upcoming",
    date: "2027-02-12",
    time: "To be announced",
    venue: "To be announced",
    price: 10000,
    capacity: null,
    spotsLeft: 50,
    deadline: null,
    description: "HUSTLBRK's regular games night — teams, rounds, good company.",
    includes: [],
    food: HUSTLBRK_FOOD,
    drinks: HUSTLBRK_DRINKS,
  },
  {
    slug: "fifa-comp-feb",
    title: "FIFA Comp",
    category: "chill",
    status: "upcoming",
    date: "2027-02-20",
    time: "To be announced",
    venue: "To be announced",
    price: 15000,
    capacity: null,
    spotsLeft: 50,
    deadline: null,
    description: "A FIFA competition — bring your best XI and your best excuses.",
    includes: [],
    food: HUSTLBRK_FOOD,
    drinks: HUSTLBRK_DRINKS,
  },
  {
    slug: "movie-night-feb",
    title: "Movie Night",
    category: "chill",
    status: "upcoming",
    date: "2027-02-26",
    time: "To be announced",
    venue: "To be announced",
    price: 10000,
    capacity: null,
    spotsLeft: 50,
    deadline: null,
    description: "A relaxed movie night — one film, good snacks, good company.",
    includes: [],
    food: HUSTLBRK_FOOD,
    drinks: HUSTLBRK_DRINKS,
  },
];

window.HUSTLBRK_GALLERY = [];
