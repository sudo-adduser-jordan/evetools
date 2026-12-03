const numFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, useGrouping: false });

export function formatIsk(value) {
  if (value == null || !isFinite(value)) return "—";
  const sign = value < 0 ? "-" : "";
  let scaled = Math.abs(value), suffix = "";
  if (scaled >= 1e9) { scaled /= 1e9; suffix = "b"; }
  else if (scaled >= 1e6) { scaled /= 1e6; suffix = "m"; }
  else if (scaled >= 1e3) { scaled /= 1e3; suffix = "k"; }
  scaled = Math.round(scaled * 100) / 100;
  if (suffix && scaled >= 1000) {
    scaled /= 1000;
    suffix = suffix === "k" ? "m" : "b";
  }
  return sign + numFmt.format(scaled) + suffix;
}
