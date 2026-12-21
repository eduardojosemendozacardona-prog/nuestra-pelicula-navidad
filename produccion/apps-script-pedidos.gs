/**
 * Apps Script privado para "Pedidos — Nuestra Película"
 * 1) Abre tu Sheet: https://docs.google.com/spreadsheets/d/1wzArjYZHVm2bNCLFGL3IJ8347WdRYVmVC6Bjh2Mhc7k/edit
 * 2) Menú: Extensiones -> Apps Script
 * 3) Borra lo que haya, pega ESTE archivo completo y guarda.
 * 4) Toca: Implementar -> Nueva implementación -> Tipo: "Aplicación web"
 *    - Ejecutar como: Yo
 *    - Quién tiene acceso: Cualquier usuario
 * 5) Autoriza los permisos de Sheets y Drive que pide Google.
 * 6) Copia la URL que termina en /exec y pégala en app.js -> CONFIG.sheetWebhookUrl
 */

var SHEET_ID = '1wzArjYZHVm2bNCLFGL3IJ8347WdRYVmVC6Bjh2Mhc7k';
var PHOTOS_FOLDER_ID = '13qeFTtyiM1l9hkYc-BlWF5wSN89A9Z_h'; // Carpeta: Fotos y Entregas (Borrar en 48h)
var ALLOWED_MIMES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
var MAX_PHOTOS = 2;
var MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB por foto decodificada

function safeCell(val) {
  var s = String(val === undefined || val === null ? '' : val);
  if (/^[=+\-@\t\r]/.test(s)) return "'" + s;
  return s;
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);

    var rawCode = String(data.orderCode || ('NP-' + Math.floor(100000 + Math.random() * 900000)));
    var orderCode = rawCode.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20) || 'NP-SIN-CODIGO';

    // Guardar hasta 2 fotos en base64 sin abortar el pedido si una falla
    var photoLinks = [];
    var photos = Array.isArray(data.photos) ? data.photos.slice(0, MAX_PHOTOS) : [];
    if (photos.length) {
      var folder = DriveApp.getFolderById(PHOTOS_FOLDER_ID);
      for (var i = 0; i < photos.length; i++) {
        try {
          var ph = photos[i];
          if (!ph || !ph.dataUrl) continue;
          var parts = String(ph.dataUrl).split(',');
          if (parts.length < 2) continue;
          var mimeMatch = parts[0].match(/data:(image\/[a-zA-Z0-9+.-]+);base64/);
          var mime = mimeMatch ? mimeMatch[1].toLowerCase() : '';
          var ext = ALLOWED_MIMES[mime];
          if (!ext) continue;
          var bytes = Utilities.base64Decode(parts[1]);
          if (!bytes || bytes.length === 0 || bytes.length > MAX_PHOTO_BYTES) continue;
          var fileName = orderCode + '_foto' + (i + 1) + '.' + ext;
          var blob = Utilities.newBlob(bytes, mime, fileName);
          var file = folder.createFile(blob);
          photoLinks.push(file.getUrl());
        } catch (photoErr) {
          photoLinks.push('Error foto ' + (i + 1) + ' (pedir por WhatsApp)');
        }
      }
    }

    var now = Utilities.formatDate(new Date(), 'America/Bogota', 'yyyy-MM-dd HH:mm:ss');
    var planSummary = (data.planLabel || '')
      + ' | Extra personas: ' + (Number(data.extraPeople) || 0)
      + ' | Extras: ' + (data.extrasText || 'Ninguno');
    var totalSummary = (data.totalFormatted || '') + ' (50%: ' + (data.halfFormatted || '') + ')';

    lock.tryLock(10000);
    var ss = SpreadsheetApp.openById(SHEET_ID);
    var sheet = ss.getSheetByName('Pedidos') || ss.getSheets()[0];
    sheet.appendRow([
      safeCell(orderCode),
      now,
      'Previa solicitada',
      safeCell(data.buyerName),
      safeCell(data.recipient),
      safeCell(data.branch),
      safeCell(data.occasion),
      safeCell(data.stage),
      safeCell(data.scene1),
      safeCell(data.scene2),
      safeCell(data.scene3),
      safeCell(data.scene4),
      safeCell(data.mood),
      safeCell(data.setting),
      safeCell(data.protagonists),
      safeCell(data.pet || 'No'),
      safeCell(data.extraNote),
      safeCell(data.posterTitle),
      safeCell(data.dedication),
      safeCell(planSummary),
      safeCell(totalSummary),
      photoLinks.length ? photoLinks.join('\n') : 'Sin foto (enviará por WhatsApp)'
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, orderCode: orderCode, photosSaved: photoLinks.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}
