// Supabase Edge Function: casas de francesinha perto de uma localização, a partir do Google Places (API nova).
// Ficheiro: supabase/functions/casas/index.ts
// Chave guardada em segredo: supabase secrets set GOOGLE_PLACES_KEY=a_tua_chave
// Pedido: GET /functions/v1/casas?lat=41.15&lon=-8.61&raio=5000   (raio em metros, máx. 50000)

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Cada campo pedido pode mudar o escalão de preço do pedido: pede só o que a app usa.
const CAMPOS = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.rating",
  "places.userRatingCount",
  "places.priceLevel",
  "places.regularOpeningHours",
  "places.currentOpeningHours",
].join(",");

const PRECO: Record<string, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

function json(corpo: unknown, estado = 200) {
  return new Response(JSON.stringify(corpo), {
    status: estado,
    headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "public, max-age=300" },
  });
}

function distanciaKm(a: number, b: number, c: number, d: number) {
  const rad = (x: number) => (x * Math.PI) / 180;
  const q =
    Math.sin(rad(c - a) / 2) ** 2 +
    Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(q));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  const chave = Deno.env.get("GOOGLE_PLACES_KEY");
  if (!chave) return json({ erro: "Falta o segredo GOOGLE_PLACES_KEY" }, 500);

  const p = new URL(req.url).searchParams;
  const lat = Number(p.get("lat"));
  const lon = Number(p.get("lon"));
  const raio = Math.min(Number(p.get("raio") ?? 5000), 50000);
  if (![lat, lon, raio].every(Number.isFinite)) {
    return json({ erro: "lat, lon e raio têm de ser números" }, 400);
  }

  const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": chave,
      "X-Goog-FieldMask": CAMPOS,
    },
    body: JSON.stringify({
      textQuery: "francesinha",
      languageCode: "pt-PT",
      regionCode: "PT",
      maxResultCount: 20,
      locationBias: { circle: { center: { latitude: lat, longitude: lon }, radius: raio } },
    }),
  });
  if (!r.ok) return json({ erro: "O Google Places não respondeu", estado: r.status }, 502);

  const dados = await r.json();
  const casas = (dados.places ?? [])
    .map((x: any) => ({
      id: x.id,
      nome: x.displayName?.text ?? "Sem nome",
      morada: x.formattedAddress ?? null,
      lat: x.location?.latitude,
      lon: x.location?.longitude,
      nota_google: x.rating ?? null,
      avaliacoes_google: x.userRatingCount ?? null,
      preco: PRECO[x.priceLevel] ?? null,
      aberto_agora: x.currentOpeningHours?.openNow ?? null,
      periodos: x.regularOpeningHours?.periods ?? null, // day: 0 = domingo
      horario_texto: x.regularOpeningHours?.weekdayDescriptions ?? null,
    }))
    .filter((c: any) => Number.isFinite(c.lat) && Number.isFinite(c.lon))
    .map((c: any) => ({ ...c, distancia_km: distanciaKm(lat, lon, c.lat, c.lon) }))
    .sort((a: any, b: any) => a.distancia_km - b.distancia_km);

  return json({ casas, fonte: "Google Maps" });
});
