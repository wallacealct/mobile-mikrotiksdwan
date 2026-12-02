// Detecção de alertas novos entre duas buscas (para tocar o som), como o fetchWarnings do PWA.
//
// Diferença proposital: o PWA usa "lista vazia" como estado inicial, então se a primeira busca
// volta vazia a segunda ainda conta como carga inicial e não toca. Aqui o estado inicial é
// `null` ("ainda não carregou"), e uma primeira carga vazia já vira a base de comparação.

export type AlertIdBaseline = ReadonlySet<string> | null;

export type NewAlertsResult = {
  /** IDs que não estavam na busca anterior (vazio na primeira carga). */
  newIds: string[];
  /** Base para a próxima comparação. */
  baseline: ReadonlySet<string>;
};

export function detectNewAlerts(
  previous: AlertIdBaseline,
  alerts: readonly { id: number | string }[],
): NewAlertsResult {
  const ids = alerts.map((a) => String(a.id));
  const baseline = new Set(ids);
  if (previous === null) {
    return { newIds: [], baseline };
  }
  const newIds = [...baseline].filter((id) => !previous.has(id));
  return { newIds, baseline };
}
