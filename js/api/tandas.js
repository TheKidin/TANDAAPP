// Tabla "tandas": los ajustes generales.
import { api } from "./cliente.js";

// Devuelve tu tanda; si todavía no existe, la crea la primera vez.
export async function obtenerTanda() {
  let tandas = await api("/rest/v1/tandas?select=*&limit=1");
  if (!tandas.length) {
    tandas = await api("/rest/v1/tandas", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ nombre: "Tanda de perfumes", inicio: "2026-12-15" }),
    });
  }
  return tandas[0];
}

// Guarda solo los campos que cambiaron (cuota, inicio, dias_envio).
export const actualizarTanda = (id, cambios) =>
  api(`/rest/v1/tandas?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(cambios) });