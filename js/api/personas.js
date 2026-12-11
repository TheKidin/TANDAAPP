// Tabla "personas": una función por operación.
import { api } from "./cliente.js";

export const listar = (tandaId) =>
  api(`/rest/v1/personas?select=*&tanda_id=eq.${tandaId}&order=orden`);

export const agregar = (tandaId, nombre, orden, telefono = null) =>
  api("/rest/v1/personas", { method: "POST", body: JSON.stringify({ tanda_id: tandaId, nombre, orden, telefono }) });

export const quitar = (id) =>
  api(`/rest/v1/personas?id=eq.${id}`, { method: "DELETE" });

export const cambiarOrden = (id, orden) =>
  api(`/rest/v1/personas?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ orden }) });

export const cambiarTelefono = (id, telefono) =>
  api(`/rest/v1/personas?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ telefono }) });


// { idDeTanda: cuántasPersonas } para mostrar en la lista de tandas.
export async function contarPorTanda() {
  const filas = await api("/rest/v1/personas?select=tanda_id");
  const cuenta = {};
  for (const f of filas) cuenta[f.tanda_id] = (cuenta[f.tanda_id] ?? 0) + 1;
  return cuenta;
}