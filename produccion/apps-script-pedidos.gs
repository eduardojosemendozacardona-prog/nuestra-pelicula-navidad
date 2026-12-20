/**
 * Pega este código en tu Google Sheet "Pedidos — Nuestra Película":
 * Extensiones -> Apps Script -> borra lo que hay -> pega esto -> Guardar.
 * Luego: Implementar -> Nueva implementación -> Tipo: "Aplicación web":
 *   - Ejecutar como: Yo
 *   - Quién tiene acceso: Cualquier usuario
 * Copia la URL resultante (termina en /exec) y pégala en app.js en:
 *   sheetWebhookUrl: 'https://script.google.com/macros/s/....../exec'
 */
function doPost(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Pedidos')
      || SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    var data = JSON.parse(e.postData.contents);

    var now = Utilities.formatDate(new Date(), 'America/Bogota', 'yyyy-MM-dd HH:mm:ss');
    sheet.appendRow([
      data.orderCode || '',
      now,
      'Previa solicitada',
      data.buyerName || '',
      data.recipient || '',
      data.occasion || '',
      data.durationLabel || '',
      data.protagonists || '',
      data.whereMet || '',
      data.memory || '',
      data.posterTitle || '',
      data.dedication || '',
      data.planLabel || '',
      data.extraPeople || 0,
      data.extrasText || 'Ninguno',
      data.currency || 'COP',
      data.totalFormatted || '',
      data.halfFormatted || ''
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, orderCode: data.orderCode }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
