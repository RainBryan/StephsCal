/**
 * Fonts built into StephsCal (open licenses, from Fontsource): only their
 * Latin files ship, and they load from the app itself, never the network.
 * Windows fonts need nothing here. Call `installFonts()` once per window.
 */
import f0 from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import f1 from "@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2?url";
import f2 from "@fontsource-variable/open-sans/files/open-sans-latin-wght-normal.woff2?url";
import f3 from "@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2?url";
import f4 from "@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2?url";
import f5 from "@fontsource-variable/merriweather/files/merriweather-latin-wght-normal.woff2?url";
import f6 from "@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2?url";
import f7 from "@fontsource-variable/quicksand/files/quicksand-latin-wght-normal.woff2?url";
import f8 from "@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2?url";
import f9 from "@fontsource-variable/baloo-2/files/baloo-2-latin-wght-normal.woff2?url";
import f10 from "@fontsource-variable/comfortaa/files/comfortaa-latin-wght-normal.woff2?url";
import f11 from "@fontsource-variable/pixelify-sans/files/pixelify-sans-latin-wght-normal.woff2?url";
import f12 from "@fontsource/lato/files/lato-latin-400-normal.woff2?url";
import f13 from "@fontsource/lato/files/lato-latin-700-normal.woff2?url";
import f14 from "@fontsource/poppins/files/poppins-latin-400-normal.woff2?url";
import f15 from "@fontsource/poppins/files/poppins-latin-700-normal.woff2?url";
import f16 from "@fontsource/mochiy-pop-one/files/mochiy-pop-one-latin-400-normal.woff2?url";
import f17 from "@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2?url";
import f18 from "@fontsource/pacifico/files/pacifico-latin-400-normal.woff2?url";
import f19 from "@fontsource-variable/crimson-pro/files/crimson-pro-latin-wght-normal.woff2?url";

const FACES: Array<[family: string, url: string, weight: string]> = [
  ["Inter Variable", f0, "100 900"],
  ["Roboto Variable", f1, "100 900"],
  ["Open Sans Variable", f2, "100 900"],
  ["Montserrat Variable", f3, "100 900"],
  ["Playfair Display Variable", f4, "100 900"],
  ["Merriweather Variable", f5, "100 900"],
  ["Nunito Variable", f6, "100 900"],
  ["Quicksand Variable", f7, "100 900"],
  ["Fredoka Variable", f8, "100 900"],
  ["Baloo 2 Variable", f9, "100 900"],
  ["Comfortaa Variable", f10, "100 900"],
  ["Pixelify Sans Variable", f11, "100 900"],
  ["Lato", f12, "400"],
  ["Lato", f13, "700"],
  ["Poppins", f14, "400"],
  ["Poppins", f15, "700"],
  ["Mochiy Pop One", f16, "400"],
  ["Patrick Hand", f17, "400"],
  ["Pacifico", f18, "400"],
  ["Crimson Pro Variable", f19, "200 900"],
];

let installed = false;

/** Adds the @font-face rules. Browsers only fetch a font file once something uses it. */
export function installFonts() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  const style = document.createElement("style");
  style.dataset.fonts = "stephscal";
  style.textContent = FACES.map(
    ([family, url, weight]) => `@font-face{font-family:"${family}";src:url("${url}") format("woff2");font-weight:${weight};font-style:normal;font-display:swap}`,
  ).join("\n");
  document.head.appendChild(style);
}
