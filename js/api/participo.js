// Llamadas RPC para el apartado "Participo": unirse con código y reportar depósitos.
import { api } from "./cliente.js";

export const listarParticipaciones = () =>
  api("/rest/v1/rpc/mis_participaciones", { method: "POST", body: "{}" });

export const buscarPorCodigo = (codigo) =>
  api("/rest/v1/rpc/buscar_tanda_por_codigo", {
    method: "POST",
    body: JSON.stringify({ p_codigo: codigo }),
  });

export const unirse = (codigo, personaId) =>
  api("/rest/v1/rpc/unirse_a_tanda", {
    method: "POST",
    body: JSON.stringify({ p_codigo: codigo, p_persona_id: personaId }),
  });

export const salirse = (tandaId) =>
  api("/rest/v1/rpc/salirse_de_tanda", {
    method: "POST",
    body: JSON.stringify({ p_tanda_id: tandaId }),
  });

export const reportarPago = (personaId, ronda, referencia = null) =>
  api("/rest/v1/rpc/reportar_pago", {
    method: "POST",
    body: JSON.stringify({
      p_persona_id: personaId,
      p_ronda: ronda,
      p_referencia: referencia || null,
    }),
  });

export const cancelarReporte = (personaId, ronda) =>
  api("/rest/v1/rpc/cancelar_reporte_pago", {
    method: "POST",
    body: JSON.stringify({ p_persona_id: personaId, p_ronda: ronda }),
  });
