// Tabla "pagos": un renglón por cada pago hecho (persona + ronda).
import { api } from "./cliente.js";

// Solo los pagos de las personas que se pidan (los ids son UUID generados por la base).
export function listar(personaIds) {
  if (!personaIds.length) return Promise.resolve([]);
  return api(`/rest/v1/pagos?select=persona_id,ronda&persona_id=in.(${personaIds.join(",")})`);
}
export const marcar = (personaId, ronda) =>
  api("/rest/v1/pagos", { method: "POST", body: JSON.stringify({ persona_id: personaId, ronda }) });

export const quitar = (personaId, ronda) =>
  api(`/rest/v1/pagos?persona_id=eq.${personaId}&ronda=eq.${ronda}`, { method: "DELETE" });