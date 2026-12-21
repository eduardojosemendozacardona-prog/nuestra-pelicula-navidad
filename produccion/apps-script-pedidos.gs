/**
 * Apps Script privado para "Pedidos — Nuestra Película"
 * 1) Abre tu Sheet: https://docs.google.com/spreadsheets/d/1wzArjYZHVm2bNCLFGL3IJ8347WdRYVmVC6Bjh2Mhc7k/edit
 * 2) Menú: Extensiones -> Apps Script
 * 3) Borra lo que haya, pega ESTE archivo completo y guarda.
 * 4) Toca: Implementar -> Nueva implementación -> Tipo: "Aplicación web"
 *    - Ejecutar como: Yo
 *    - Quién tiene acceso: Cualquier usuario
 * 5) Autoriza los permisos de Sheets y Drive que pide Google.
 * 6) Copia la URL que termina en /exec y pásasela al asistente (o pégala en app.js -> CONFIG.sheetWebhookUrl).
 */

var SHEET_ID = '1wzArjYZHVm2bNCLFGL3IJ8347WdRYVmVC6Bjh2Mhc7k';
var PHOTOS_FOLDER_ID = '13qeFTtyiM1l9hkYc-BlWF5wSN89A9Z_h'; // Carpeta: Fotos y Entregas (Borrar en 48h)

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);

    var ss = SpreadsheetApp.openById(SHEET_ID);
    var sheet = ss.getSheetByName('Pedidos') || ss.getSheets()[0];
    var now = Utilities.formatDate(new Date(), 'America/Bogota', 'yyyy-MM-dd HH:mm:ss');
    var orderCode = data.orderCode || ('NP-' + Math.floor(1000 + Math.random() * 9000));

    // Guardar fotos enviadas en base64 dentro de "Fotos y Entregas (Borrar en 48h)"
    var photoLinks = [];
    if (data.photos && data.photos.length) {
      var folder = DriveApp.getFolderById(PHOTOS_FOLDER_ID);
      for (var i = 0; i < data.photos.length; i++) {
        var ph = data.photos[i];
        if (!ph || !ph.dataUrl) continue;
        var parts = String(ph.dataUrl).split(',');
        if (parts.length < 2) continue;
        var meta = parts[0];
        var mimeMatch = meta.match(/data:(.*?);base64/);
        var mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        var ext = mime.indexOf('png') >= 0 ? 'png' : 'jpg';
        var bytes = Utilities.base64Decode(parts[1]);
        var fileName = orderCode + '_foto' + (i + 1) + '.' + ext;
        var blob = Utilities.newBlob(bytes, mime, fileName);
        var file = folder.createFile(blob);
        photoLinks.push(file.getUrl());
      }
    }

    var planSummary = (data.planLabel || '')
      + ' | Extra personas: ' + (data.extraPeople || 0)
      + ' | Extras: ' + (data.extrasText || 'Ninguno');
    var totalSummary = (data.totalFormatted || '') + ' (50%: ' + (data.halfFormatted || '') + ')';

    sheet.appendRow([
      orderCode,
      now,
      'Previa solicitada',
      data.buyerName || '',
      data.recipient || '',
      data.branch || '',
      data.occasion || '',
      data.stage || '',
      data.scene1 || '',
      data.scene2 || '',
      data.scene3 || '',
      data.scene4 || '',
      data.mood || '',
      data.setting || '',
      data.protagonists || '',
      data.pet || 'No',
      data.extraNote || '',
      data.posterTitle || '',
      data.dedication || '',
      planSummary,
      totalSummary,
      photoLinks.length ? photoLinks.join('\n') : 'Sin foto (enviará por WhatsApp)'
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, orderCode: orderCode, photosSaved: photoLinks.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
