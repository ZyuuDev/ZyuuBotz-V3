import fs from "fs"

const cachedSahamJson = JSON.parse(fs.readFileSync("./json/saham.json", "utf-8"))
const cachedCryptoJson = JSON.parse(fs.readFileSync("./json/crypto.json", "utf-8"))
const cachedStockJson = JSON.parse(fs.readFileSync("./json/stock.json", "utf-8"))
const cachedRumahJson = JSON.parse(fs.readFileSync("./json/rumah.json", "utf-8"))

export const USER_DEFAULTS = {
  money: 0, exp: 0, limit: 50, chat: 0, chatTotal: 0, lastclaim: 0,
  skata: 0, pc: 0, lastseen: 0, donasi: 0, deposit: 0, pacaranTime: 0,
  registered: false, pacar: "", tembak: "", ditembak: false,
  name: "", age: -1, regTime: -1,
  afk: -1, unbanwa: 0, unreg: false, afkReason: "", banned: false, bannedTime: 0,
  WarnReason: "", warning: 0, level: 0, role: "Beginner", skill: "", rank: "Bronze",
  created: 0,
  email: "", verif: false, command: 0, commandTotal: 0, commandLimit: 50, cmdLimitMsg: 0,
  chip: 0, atm: 0, fullatm: 0, bank: 0, health: 100, energy: 100, sleep: 100,
  potion: 0, trash: 0, wood: 0, rock: 0, string: 0, petfood: 0,
  emerald: 0, diamond: 0, gold: 0, botol: 0, kardus: 0, kaleng: 0, gelas: 0,
  plastik: 0, iron: 0,
  common: 0, uncommon: 0, mythic: 0, legendary: 0, umpan: 0, pet: 0,
  paus: 0, kepiting: 0, gurita: 0, cumi: 0, buntal: 0, dory: 0, lumba: 0,
  lobster: 0, hiu: 0, udang: 0, orca: 0,
  banteng: 0, gajah: 0, harimau: 0, kambing: 0, panda: 0, buaya: 0, kerbau: 0,
  sapi: 0, monyet: 0, babihutan: 0, babi: 0, ayam: 0,
  steak: 0, ayam_goreng: 0, ribs: 0, roti: 0, udang_goreng: 0, bacon: 0,
  gandum: 0, minyak: 0, garam: 0,
  ojek: 0, polisi: 0, roket: 0, taxy: 0,
  lockBankCD: 0, lasthackbank: 0, lastadventure: 0, lastkill: 0, lastmisi: 0,
  lastdungeon: 0, lastwar: 0, lastsda: 0, lastduel: 0, lastmining: 0,
  lasthunt: 0, lastgift: 0, lastberkebon: 0, lastdagang: 0, lasthourly: 0,
  lastbansos: 0, lastrampok: 0, lastnebang: 0, lastweekly: 0, lastmonthly: 0,
  apel: 0, anggur: 0, jeruk: 0, mangga: 0, pisang: 0, makanan: 0,
  bibitanggur: 0, bibitpisang: 0, bibitapel: 0, bibitmangga: 0, bibitjeruk: 0,
  horse: 0, horseexp: 0, cat: 0, catexp: 0, fox: 0, foxexp: 0,
  dog: 0, dogexp: 0, robo: 0, roboexp: 0,
  horselastfeed: 0, catlastfeed: 0, robolastfeed: 0, foxlastfeed: 0, doglastfeed: 0,
  robodurability: 0, armor: 0, armordurability: 0, sword: 0, sworddurability: 0,
  pickaxe: 0, pickaxedurability: 0, fishingrod: 0, fishingroddurability: 0,
  premium: false, notifExpired: false, autolevelup: false, autodownload: false,
  sticker: {}, invest: {}, saham: {}, task: {}, historyTrx: [],
  rumah: {}, premiumTime: 0, contactSaved: false, servers: [],
}

export const NEW_USER_OVERRIDES = { potion: 10, apel: 20 }

export const CHAT_DEFAULTS = {
  isBanned: false, isBannedTime: false, mute: false, adminOnly: false, antiBot: false,
  welcome: false, detect: false, sWelcome: "", sBye: "", sPromote: "", sDemote: "",
  otakuNews: false, otakuNow: "", komikuNews: false, komikuNow: "",
  antidelete: false, antiLinks: false, antiTagSW: false, antiLinkGc: false,
  antiVn: false, antiSticker: false, antiLinkWa: false, antiVirtex: false,
  antiToxic: false, antiBadword: false, pembatasan: false, viewonce: false,
  simi: false, nsfw: false, rpg: true, game: true, teks: false,
  notifgempa: false, notifAdzan: false, notifSholat: {}, gempaDateTime: "",
  autolevelup: false, autodownload: false, expired: 0, notifExpired: false,
  antiCustomText: false, customText: [],
  opentime: "", closetime: "", antiImage: false, prosesTransaksi: {},
  store: {}, member: {}, blacklist: [], lastSewaNotif: 0,
}

export const NEW_CHAT_OVERRIDES = { teks: true }

export const MEMBER_DEFAULTS = {
  warn: 0, banned: false, bannedTime: 0,
  chat: 0, chatTotal: 0, command: 0, commandTotal: 0, lastseen: 0,
}

export const SETTINGS_DEFAULTS = {
  self: false, autoread: true, composing: false, restrict: true,
  autorestart: true, backup: false, cleartmp: false, anticall: true,
  adReply: false, smlcap: false, noerror: false, nsfw: true,
  rpg: true, game: true, loading: false, loadingText: false,
  delay: 0, reminder: {}, button: false,
}

export const BOT_DEFAULTS = {
  autoRestock: true, cekSaldoDG: false, refID: {}, replyText: {}, rating: {}, users: {},
  menfess: {}, anonymous: {}, absen: {}, logs: {}, ultah: {},
  gempaDateTime: "", otakuNow: "", komikuNow: "",
  sellRumah: {}, transaksi: {}, panelOrders: {},
  backupInterval: 0, backupDBInterval: 0, lastBackupSC: 0, lastBackupDB: 0,
}

export const NEW_BOT_DEFAULTS = {
  ...BOT_DEFAULTS,
  invest: cachedCryptoJson,
  stock: cachedStockJson,
  saham: cachedSahamJson,
  rumah: cachedRumahJson,
}

export { cachedSahamJson, cachedCryptoJson, cachedStockJson, cachedRumahJson }
