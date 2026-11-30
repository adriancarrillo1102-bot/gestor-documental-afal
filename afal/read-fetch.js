const readFunctions = new Set([
 'afal_trial_access_role', 'afal_trial_snapshot', 'afal_trial_read_edits',
 'afal_organization_read', 'afal_inactivation_ledger', 'afal_report_document_catalog',
 'afal_document_alignment_catalog', 'afal_procedure_history', 'afal_separation_history',
 'afal_separation_preview', 'afal_procedure_preview', 'afal_alignment_preview',
]);

export function createReadFetch(baseFetch, pause = ms => new Promise(resolve => setTimeout(resolve, ms))) {
 return async (input, options = {}) => {
  const request = input instanceof Request ? input : null;
  const url = new URL(request?.url || String(input));
  const method = (options.method || request?.method || 'GET').toUpperCase();
  const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/([^/]+)$/)?.[1];
  const retryable = method === 'GET' || method === 'HEAD' || method === 'POST' && readFunctions.has(rpc);
  const signal = options.signal || request?.signal;
  for (let attempt = 0; ; attempt++) {
   signal?.throwIfAborted();
   try {
    const response = await baseFetch(request ? request.clone() : input, options);
    if (!retryable || attempt === 2 || ![502, 503, 504].includes(response.status)) return response;
    await response.body?.cancel();
   } catch (error) {
    if (!retryable || attempt === 2 || signal?.aborted || !(error instanceof TypeError)) throw error;
   }
   await pause(attempt === 0 ? 300 : 900);
  }
 };
}
