// Tabla "tandas": una por cada tanda del usuario.
import { api } from "./cliente.js";

export const listar = () => api("/rest/v1/tandas?select=*&order=created_at");

// Crea una tanda y devuelve el renglón nuevo (el dueño se asigna solo en la base).
export async function crear(nombre, inicio) {
  const filas = await api("/rest/v1/tandas", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ nombre, inicio }),
  });
  return filas[0];
}

// Guarda solo los campos que cambiaron (nombre, cuota, inicio, dias_envio).
export const actualizarTanda = (id, cambios) =>
  api(`/rest/v1/tandas?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(cambios) });

// Borra la tanda; sus personas y pagos se borran con ella (on delete cascade).
export const eliminar = (id) =>
  api(`/rest/v1/tandas?id=eq.${id}`, { method: "DELETE" });