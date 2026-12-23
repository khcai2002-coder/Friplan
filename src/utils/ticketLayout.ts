// Round up to a whole number of repeats between the fixed paper edges.
export function paperHeight(width: number, height: number) {
  const edges = width * .26986;
  const repeat = width * .013743;
  return Math.ceil((height - edges) / repeat) * repeat + edges;
}

export function ticketSize(w: number) {
  const u = w / 344;
  return { w, u, hf: paperHeight(w, 186 * u) };
}

export function ticketLayout(width: number, height: number, count: number, history = false, footer = 80) {
  const big = width >= 720;
  const size = ticketSize(Math.round(big
    ? Math.min(600, Math.max(400, (height - 250) * 1.12))
    : Math.min(width - 16, 430)));
  const { w, hf } = size;
  const s = big ? 58 : 48;
  const ah = big ? 66 : 56;
  const ovl = Math.max(40, Math.ceil(w * .275) - ah);
  const extra = history ? 0 : ah;
  const room = height - 64 - hf - extra - footer;
  const m = Math.max(0, Math.min(count - 1, Math.floor(room / s)));
  const group = m * s + hf + extra + footer;
  const center = big ? (height - group) / 2 + m * s : height * .57 - hf / 2;
  const y = Math.max(60 + m * s, Math.min(center, height - hf - extra - footer - 2));
  return {
    ...size, s, ah, ovl, m, y,
    addHeight: history ? 0 : ovl + ah,
    addY: count ? y + hf - ovl : height * .45,
    controlsY: y + hf + extra + 8,
  };
}

export function ticketOffset(layout: ReturnType<typeof ticketLayout>, depth: number) {
  const { m, y, s } = layout;
  return {
    top: y - Math.min(depth, m) * s,
    scale: 1 - Math.min(depth, m + 1) * .035,
    visible: depth <= m,
  };
}

export function ticketFit(available: number, country: number, city: number, unit: number) {
  return Math.max(.6, Math.min(1, available / (country + city + 10 * unit) * .98));
}
