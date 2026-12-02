/**
 * Google's public holiday calendars, used for StephsCal's built-in Holidays
 * calendar. They're public (no account, nothing personal in the link), and
 * downloaded like any other calendar. Each country also has a version with
 * observances (Mother's Day, Halloween): the same id without ".official".
 *
 * Generated from https://gist.github.com/dhoeric/76bd1c15168ee0ee61ad3bf1730dcb65
 * (Google's list on https://support.google.com/calendar/answer/13748345).
 */

import { locale, msg, t } from "../i18n";
export interface HolidayCountry {
  /** ISO 3166 two-letter code, as Windows reports it ("US"). */
  code: string;
  name: string;
  /** Google's holiday calendar id without the "#holiday@..." part. */
  id: string;
}

export const HOLIDAY_COUNTRIES: HolidayCountry[] = [
  { code: "AF", name: "Afghanistan", id: "en.af.official" },
  { code: "AL", name: "Albania", id: "en.al.official" },
  { code: "DZ", name: "Algeria", id: "en.dz.official" },
  { code: "AS", name: "American Samoa", id: "en.as.official" },
  { code: "AD", name: "Andorra", id: "en.ad.official" },
  { code: "AO", name: "Angola", id: "en.ao.official" },
  { code: "AI", name: "Anguilla", id: "en.ai.official" },
  { code: "AG", name: "Antigua & Barbuda", id: "en.ag.official" },
  { code: "AR", name: "Argentina", id: "en.ar.official" },
  { code: "AM", name: "Armenia", id: "en.am.official" },
  { code: "AW", name: "Aruba", id: "en.aw.official" },
  { code: "AU", name: "Australia", id: "en.australian.official" },
  { code: "AT", name: "Austria", id: "en.austrian.official" },
  { code: "AZ", name: "Azerbaijan", id: "en.az.official" },
  { code: "BS", name: "Bahamas", id: "en.bs.official" },
  { code: "BH", name: "Bahrain", id: "en.bh.official" },
  { code: "BD", name: "Bangladesh", id: "en.bd.official" },
  { code: "BB", name: "Barbados", id: "en.bb.official" },
  { code: "BY", name: "Belarus", id: "en.by.official" },
  { code: "BE", name: "Belgium", id: "en.be.official" },
  { code: "BZ", name: "Belize", id: "en.bz.official" },
  { code: "BJ", name: "Benin", id: "en.bj.official" },
  { code: "BM", name: "Bermuda", id: "en.bm.official" },
  { code: "BT", name: "Bhutan", id: "en.bt.official" },
  { code: "BO", name: "Bolivia", id: "en.bo.official" },
  { code: "BA", name: "Bosnia & Herzegovina", id: "en.ba.official" },
  { code: "BW", name: "Botswana", id: "en.bw.official" },
  { code: "BR", name: "Brazil", id: "en.brazilian.official" },
  { code: "VG", name: "British Virgin Islands", id: "en.vg.official" },
  { code: "BN", name: "Brunei", id: "en.bn.official" },
  { code: "BG", name: "Bulgaria", id: "en.bulgarian.official" },
  { code: "BF", name: "Burkina Faso", id: "en.bf.official" },
  { code: "BI", name: "Burundi", id: "en.bi.official" },
  { code: "KH", name: "Cambodia", id: "en.kh.official" },
  { code: "CM", name: "Cameroon", id: "en.cm.official" },
  { code: "CA", name: "Canada", id: "en.canadian.official" },
  { code: "CV", name: "Cape Verde", id: "en.cv.official" },
  { code: "KY", name: "Cayman Islands", id: "en.ky.official" },
  { code: "CF", name: "Central African Republic", id: "en.cf.official" },
  { code: "TD", name: "Chad", id: "en.td.official" },
  { code: "CL", name: "Chile", id: "en.cl.official" },
  { code: "CN", name: "China", id: "en.china.official" },
  { code: "CO", name: "Colombia", id: "en.co.official" },
  { code: "KM", name: "Comoros", id: "en.km.official" },
  { code: "CG", name: "Congo - Brazzaville", id: "en.cg.official" },
  { code: "CD", name: "Congo - Kinshasa", id: "en.cd.official" },
  { code: "CK", name: "Cook Islands", id: "en.ck.official" },
  { code: "CR", name: "Costa Rica", id: "en.cr.official" },
  { code: "CI", name: "Côte d’Ivoire", id: "en.ci.official" },
  { code: "HR", name: "Croatia", id: "en.croatian.official" },
  { code: "CU", name: "Cuba", id: "en.cu.official" },
  { code: "CW", name: "Curaçao", id: "en.cw.official" },
  { code: "CY", name: "Cyprus", id: "en.cy.official" },
  { code: "CZ", name: "Czechia", id: "en.czech.official" },
  { code: "DK", name: "Denmark", id: "en.danish.official" },
  { code: "DJ", name: "Djibouti", id: "en.dj.official" },
  { code: "DM", name: "Dominica", id: "en.dm.official" },
  { code: "DO", name: "Dominican Republic", id: "en.do.official" },
  { code: "EC", name: "Ecuador", id: "en.ec.official" },
  { code: "EG", name: "Egypt", id: "en.eg.official" },
  { code: "SV", name: "El Salvador", id: "en.sv.official" },
  { code: "GQ", name: "Equatorial Guinea", id: "en.gq.official" },
  { code: "ER", name: "Eritrea", id: "en.er.official" },
  { code: "EE", name: "Estonia", id: "en.ee.official" },
  { code: "SZ", name: "Eswatini", id: "en.sz.official" },
  { code: "ET", name: "Ethiopia", id: "en.et.official" },
  { code: "FK", name: "Falkland Islands (Islas Malvinas)", id: "en.fk.official" },
  { code: "FO", name: "Faroe Islands", id: "en.fo.official" },
  { code: "FJ", name: "Fiji", id: "en.fj.official" },
  { code: "FI", name: "Finland", id: "en.finnish.official" },
  { code: "FR", name: "France", id: "en.french.official" },
  { code: "GF", name: "French Guiana", id: "en.gf.official" },
  { code: "PF", name: "French Polynesia", id: "en.pf.official" },
  { code: "GA", name: "Gabon", id: "en.ga.official" },
  { code: "GM", name: "Gambia", id: "en.gm.official" },
  { code: "GE", name: "Georgia", id: "en.ge.official" },
  { code: "DE", name: "Germany", id: "en.german.official" },
  { code: "GH", name: "Ghana", id: "en.gh.official" },
  { code: "GI", name: "Gibraltar", id: "en.gi.official" },
  { code: "GR", name: "Greece", id: "en.greek.official" },
  { code: "GL", name: "Greenland", id: "en.gl.official" },
  { code: "GD", name: "Grenada", id: "en.gd.official" },
  { code: "GP", name: "Guadeloupe", id: "en.gp.official" },
  { code: "GU", name: "Guam", id: "en.gu.official" },
  { code: "GT", name: "Guatemala", id: "en.gt.official" },
  { code: "GG", name: "Guernsey", id: "en.gg.official" },
  { code: "GN", name: "Guinea", id: "en.gn.official" },
  { code: "GW", name: "Guinea-Bissau", id: "en.gw.official" },
  { code: "GY", name: "Guyana", id: "en.gy.official" },
  { code: "HT", name: "Haiti", id: "en.ht.official" },
  { code: "HN", name: "Honduras", id: "en.hn.official" },
  { code: "HK", name: "Hong Kong", id: "en.hong_kong.official" },
  { code: "HU", name: "Hungary", id: "en.hungarian.official" },
  { code: "IS", name: "Iceland", id: "en.is.official" },
  { code: "IN", name: "India", id: "en.indian.official" },
  { code: "ID", name: "Indonesia", id: "en.indonesian.official" },
  { code: "IR", name: "Iran", id: "en.ir.official" },
  { code: "IQ", name: "Iraq", id: "en.iq.official" },
  { code: "IE", name: "Ireland", id: "en.irish.official" },
  { code: "IM", name: "Isle of Man", id: "en.im.official" },
  { code: "IL", name: "Israel", id: "en.jewish.official" },
  { code: "IT", name: "Italy", id: "en.italian.official" },
  { code: "JM", name: "Jamaica", id: "en.jm.official" },
  { code: "JP", name: "Japan", id: "en.japanese.official" },
  { code: "JE", name: "Jersey", id: "en.je.official" },
  { code: "JO", name: "Jordan", id: "en.jo.official" },
  { code: "KZ", name: "Kazakhstan", id: "en.kz.official" },
  { code: "KE", name: "Kenya", id: "en.ke.official" },
  { code: "KI", name: "Kiribati", id: "en.ki.official" },
  { code: "XK", name: "Kosovo", id: "en.xk.official" },
  { code: "KW", name: "Kuwait", id: "en.kw.official" },
  { code: "KG", name: "Kyrgyzstan", id: "en.kg.official" },
  { code: "LA", name: "Laos", id: "en.la.official" },
  { code: "LV", name: "Latvia", id: "en.latvian.official" },
  { code: "LB", name: "Lebanon", id: "en.lb.official" },
  { code: "LS", name: "Lesotho", id: "en.ls.official" },
  { code: "LR", name: "Liberia", id: "en.lr.official" },
  { code: "LY", name: "Libya", id: "en.ly.official" },
  { code: "LI", name: "Liechtenstein", id: "en.li.official" },
  { code: "LT", name: "Lithuania", id: "en.lithuanian.official" },
  { code: "LU", name: "Luxembourg", id: "en.lu.official" },
  { code: "MO", name: "Macao", id: "en.mo.official" },
  { code: "MG", name: "Madagascar", id: "en.mg.official" },
  { code: "MW", name: "Malawi", id: "en.mw.official" },
  { code: "MY", name: "Malaysia", id: "en.malaysia.official" },
  { code: "MV", name: "Maldives", id: "en.mv.official" },
  { code: "ML", name: "Mali", id: "en.ml.official" },
  { code: "MT", name: "Malta", id: "en.mt.official" },
  { code: "MH", name: "Marshall Islands", id: "en.mh.official" },
  { code: "MQ", name: "Martinique", id: "en.mq.official" },
  { code: "MR", name: "Mauritania", id: "en.mr.official" },
  { code: "MU", name: "Mauritius", id: "en.mu.official" },
  { code: "YT", name: "Mayotte", id: "en.yt.official" },
  { code: "MX", name: "Mexico", id: "en.mexican.official" },
  { code: "FM", name: "Micronesia", id: "en.fm.official" },
  { code: "MD", name: "Moldova", id: "en.md.official" },
  { code: "MC", name: "Monaco", id: "en.mc.official" },
  { code: "MN", name: "Mongolia", id: "en.mn.official" },
  { code: "ME", name: "Montenegro", id: "en.me.official" },
  { code: "MS", name: "Montserrat", id: "en.ms.official" },
  { code: "MA", name: "Morocco", id: "en.ma.official" },
  { code: "MZ", name: "Mozambique", id: "en.mz.official" },
  { code: "MM", name: "Myanmar (Burma)", id: "en.mm.official" },
  { code: "NA", name: "Namibia", id: "en.na.official" },
  { code: "NR", name: "Nauru", id: "en.nr.official" },
  { code: "NP", name: "Nepal", id: "en.np.official" },
  { code: "NL", name: "Netherlands", id: "en.dutch.official" },
  { code: "NC", name: "New Caledonia", id: "en.nc.official" },
  { code: "NZ", name: "New Zealand", id: "en.new_zealand.official" },
  { code: "NI", name: "Nicaragua", id: "en.ni.official" },
  { code: "NE", name: "Niger", id: "en.ne.official" },
  { code: "NG", name: "Nigeria", id: "en.ng.official" },
  { code: "MP", name: "Northern Mariana Islands", id: "en.mp.official" },
  { code: "KP", name: "North Korea", id: "en.kp.official" },
  { code: "MK", name: "North Macedonia", id: "en.mk.official" },
  { code: "NO", name: "Norway", id: "en.norwegian.official" },
  { code: "OM", name: "Oman", id: "en.om.official" },
  { code: "PK", name: "Pakistan", id: "en.pk.official" },
  { code: "PW", name: "Palau", id: "en.pw.official" },
  { code: "PA", name: "Panama", id: "en.pa.official" },
  { code: "PG", name: "Papua New Guinea", id: "en.pg.official" },
  { code: "PY", name: "Paraguay", id: "en.py.official" },
  { code: "PE", name: "Peru", id: "en.pe.official" },
  { code: "PH", name: "Philippines", id: "en.philippines.official" },
  { code: "PL", name: "Poland", id: "en.polish.official" },
  { code: "PT", name: "Portugal", id: "en.portuguese.official" },
  { code: "PR", name: "Puerto Rico", id: "en.pr.official" },
  { code: "QA", name: "Qatar", id: "en.qa.official" },
  { code: "RE", name: "Réunion", id: "en.re.official" },
  { code: "RO", name: "Romania", id: "en.romanian.official" },
  { code: "RU", name: "Russia", id: "en.russian.official" },
  { code: "RW", name: "Rwanda", id: "en.rw.official" },
  { code: "WS", name: "Samoa", id: "en.ws.official" },
  { code: "SM", name: "San Marino", id: "en.sm.official" },
  { code: "ST", name: "São Tomé & Príncipe", id: "en.st.official" },
  { code: "SA", name: "Saudi Arabia", id: "en.saudiarabian.official" },
  { code: "SN", name: "Senegal", id: "en.sn.official" },
  { code: "RS", name: "Serbia", id: "en.rs.official" },
  { code: "SC", name: "Seychelles", id: "en.sc.official" },
  { code: "SL", name: "Sierra Leone", id: "en.sl.official" },
  { code: "SG", name: "Singapore", id: "en.singapore.official" },
  { code: "SX", name: "Sint Maarten", id: "en.sx.official" },
  { code: "SK", name: "Slovakia", id: "en.slovak.official" },
  { code: "SI", name: "Slovenia", id: "en.slovenian.official" },
  { code: "SB", name: "Solomon Islands", id: "en.sb.official" },
  { code: "SO", name: "Somalia", id: "en.so.official" },
  { code: "ZA", name: "South Africa", id: "en.sa.official" },
  { code: "KR", name: "South Korea", id: "en.south_korea.official" },
  { code: "SS", name: "South Sudan", id: "en.ss.official" },
  { code: "ES", name: "Spain", id: "en.spain.official" },
  { code: "LK", name: "Sri Lanka", id: "en.lk.official" },
  { code: "BL", name: "St. Barthélemy", id: "en.bl.official" },
  { code: "SH", name: "St. Helena", id: "en.sh.official" },
  { code: "KN", name: "St. Kitts & Nevis", id: "en.kn.official" },
  { code: "LC", name: "St. Lucia", id: "en.lc.official" },
  { code: "MF", name: "St. Martin", id: "en.mf.official" },
  { code: "PM", name: "St. Pierre & Miquelon", id: "en.pm.official" },
  { code: "VC", name: "St. Vincent & Grenadines", id: "en.vc.official" },
  { code: "SD", name: "Sudan", id: "en.sd.official" },
  { code: "SR", name: "Suriname", id: "en.sr.official" },
  { code: "SE", name: "Sweden", id: "en.swedish.official" },
  { code: "CH", name: "Switzerland", id: "en.ch.official" },
  { code: "SY", name: "Syria", id: "en.sy.official" },
  { code: "TW", name: "Taiwan", id: "en.taiwan.official" },
  { code: "TJ", name: "Tajikistan", id: "en.tj.official" },
  { code: "TZ", name: "Tanzania", id: "en.tz.official" },
  { code: "TH", name: "Thailand", id: "en.th.official" },
  { code: "TL", name: "Timor-Leste", id: "en.tl.official" },
  { code: "TG", name: "Togo", id: "en.tg.official" },
  { code: "TO", name: "Tonga", id: "en.to.official" },
  { code: "TT", name: "Trinidad & Tobago", id: "en.tt.official" },
  { code: "TN", name: "Tunisia", id: "en.tn.official" },
  { code: "TR", name: "Turkey", id: "en.turkish.official" },
  { code: "TM", name: "Turkmenistan", id: "en.tm.official" },
  { code: "TC", name: "Turks & Caicos Islands", id: "en.tc.official" },
  { code: "TV", name: "Tuvalu", id: "en.tv.official" },
  { code: "VI", name: "U.S. Virgin Islands", id: "en.vi.official" },
  { code: "UG", name: "Uganda", id: "en.ug.official" },
  { code: "UA", name: "Ukraine", id: "en.ukrainian.official" },
  { code: "AE", name: "United Arab Emirates", id: "en.ae.official" },
  { code: "GB", name: "United Kingdom", id: "en.uk.official" },
  { code: "US", name: "United States", id: "en.usa.official" },
  { code: "UY", name: "Uruguay", id: "en.uy.official" },
  { code: "UZ", name: "Uzbekistan", id: "en.uz.official" },
  { code: "VU", name: "Vanuatu", id: "en.vu.official" },
  { code: "VA", name: "Vatican City", id: "en.va.official" },
  { code: "VE", name: "Venezuela", id: "en.ve.official" },
  { code: "VN", name: "Vietnam", id: "en.vietnamese.official" },
  { code: "WF", name: "Wallis & Futuna", id: "en.wf.official" },
  { code: "YE", name: "Yemen", id: "en.ye.official" },
  { code: "ZM", name: "Zambia", id: "en.zm.official" },
  { code: "ZW", name: "Zimbabwe", id: "en.zw.official" },
];

export interface ReligiousHolidays {
  id: string;
  /** English; shown through t(). */
  name: string;
  /** The calendar's name, English; shown through t(). */
  calendar: string;
}

export const RELIGIOUS_HOLIDAYS: ReligiousHolidays[] = [
  { id: "en.christian", name: msg("Christian"), calendar: msg("Christian holidays") },
  { id: "en.hinduism", name: msg("Hindu"), calendar: msg("Hindu holidays") },
  { id: "en.judaism", name: msg("Jewish"), calendar: msg("Jewish holidays") },
  { id: "en.islamic", name: msg("Muslim"), calendar: msg("Muslim holidays") },
  { id: "en.orthodox_christianity", name: msg("Orthodox"), calendar: msg("Orthodox holidays") },
];

/** A country's name in the app's language (Windows knows them all), else English. */
export function countryName(c: HolidayCountry): string {
  try {
    const name = new Intl.DisplayNames([locale()], { type: "region" }).of(c.code);
    if (name && name !== c.code) return name;
  } catch {
    // Older WebView2 or an unknown code: English below.
  }
  return c.name;
}

/** The English name StephsCal gives a holiday calendar when adding it (stored in settings). */
export function holidayCalendarName(id: string): string | null {
  const country = countryForHolidayId(id);
  if (country) return `Holidays in ${country.name}`;
  return RELIGIOUS_HOLIDAYS.find((r) => r.id === id)?.calendar ?? null;
}

/**
 * A calendar's name to show: a holiday calendar still named the way StephsCal
 * named it is shown in the app's language; anything renamed stays as typed.
 */
export function calendarName(c: { name: string; holiday?: string | null }): string {
  if (!c.holiday || c.name !== holidayCalendarName(c.holiday)) return c.name;
  const country = countryForHolidayId(c.holiday);
  return country ? t("Holidays in {country}", { country: countryName(country) }) : t(c.name);
}

/** Holiday calendars refresh once a day: they hardly ever change. */
export const HOLIDAY_REFRESH_MINUTES = 1440;

/** The subscribe link for a Google holiday calendar id. */
export function holidayUrl(id: string): string {
  return `https://calendar.google.com/calendar/ical/${id}%23holiday%40group.v.calendar.google.com/public/basic.ics`;
}

/** A country's holiday calendar id, with or without observances. */
export function countryHolidayId(country: HolidayCountry, observances: boolean): string {
  return observances ? country.id.replace(/\.official$/, "") : country.id;
}

/** The country a holiday calendar id belongs to ("en.usa" or "en.usa.official" -> United States). */
export function countryForHolidayId(id: string): HolidayCountry | undefined {
  const base = id.replace(/\.official$/, "");
  return HOLIDAY_COUNTRIES.find((c) => c.id.replace(/\.official$/, "") === base);
}

export const isReligiousHolidayId = (id: string) => RELIGIOUS_HOLIDAYS.some((r) => r.id === id);

/** The country for a Windows region code, or the United States. */
export function countryForRegion(code: string | null | undefined): HolidayCountry {
  const upper = (code ?? "").toUpperCase();
  return HOLIDAY_COUNTRIES.find((c) => c.code === upper) ?? HOLIDAY_COUNTRIES.find((c) => c.code === "US")!;
}
