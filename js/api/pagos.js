// Tabla "pagos": un renglón por cada pago hecho (persona + ronda).
import { api } from "./cliente.js";

export const listar = () => api("/rest/v1/pagos?select=persona_id,ronda");

export const marcar = (personaId, ronda) =>
  api("/rest/v1/pagos", { method: "POST", body: JSON.stringify({ persona_id: personaId, ronda }) });

export const quitar = (personaId, ronda) =>
  api(`/rest/v1/pagos?persona_id=eq.${personaId}&ronda=eq.${ronda}`, { method: "DELETE" });