import ExcelJS from 'exceljs';

export const OFFICE_STATUSES = [
  'рассмотрение',
  'доработка',
  'согласование',
  'принят',
  'отказано'
];

export const IGSU_SHEETS = [
  { sheetName: 'ГМУ', fullName: 'Государственное и муниципальное управление' },
  { sheetName: 'Зарубежное регионоведение', fullName: 'Зарубежное регионоведение' },
  { sheetName: 'Журналистика', fullName: 'Журналистика' },
  { sheetName: 'Международные отношения', fullName: 'Международные отношения' },
  { sheetName: 'Медиакоммуникации', fullName: 'Медиакоммуникации' },
  { sheetName: 'Менеджмент', fullName: 'Менеджмент' },
  { sheetName: 'Регионоведение России', fullName: 'Регионоведение России' },
  { sheetName: 'Экономика', fullName: 'Экономика' }
];

export const EXCEL_COLUMNS = [
  { header: 'id', key: 'id', width: 16 },
  { header: 'название проекта', key: 'title', width: 42 },
  { header: 'описание', key: 'description', width: 58 },
  { header: 'Предполагаемые направления', key: 'directions', width: 42 },
  { header: 'ФИО', key: 'contactFio', width: 26 },
  { header: 'почта', key: 'contactEmail', width: 26 },
  { header: 'номер телефона', key: 'contactPhone', width: 19 },
  { header: 'статус в работе', key: 'status', width: 18 }
];

function getDirectionsList(item) {
  if (Array.isArray(item.igsu_directions)) {
    return item.igsu_directions.filter(Boolean);
  }
  return item.igsu_directions ? [String(item.igsu_directions)] : [];
}

function mapSubmissionToRow(item) {
  const dirs = getDirectionsList(item);
  const email = item.notifyEmail || item.contactEmail || '';

  return {
    id: item.id || '',
    title: item.task_title || 'Без названия',
    description: item.task_description || '',
    directions: dirs.join('; '),
    contactFio: item.contactFio || '',
    contactEmail: email,
    contactPhone: item.contactPhone || '',
    status: item.status || 'рассмотрение'
  };
}

function populateSheet(workbook, sheetName, items) {
  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }]
  });

  sheet.columns = EXCEL_COLUMNS;

  const statusColIndex = EXCEL_COLUMNS.length;
  const headerRow = sheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FF0F172A' }, name: 'Arial', size: 10 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE2E8F0' }
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF94A3B8' } },
      bottom: { style: 'medium', color: { argb: 'FF64748B' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
    };
  });

  items.forEach((item) => {
    const row = sheet.addRow(mapSubmissionToRow(item));
    const rowIdx = row.number;

    row.eachCell((cell, colNumber) => {
      const isCenter = colNumber === 1 || colNumber === statusColIndex;
      cell.font = {
        name: 'Arial',
        size: 10,
        bold: colNumber === 1,
        color: { argb: 'FF1E293B' }
      };
      cell.alignment = {
        vertical: 'top',
        horizontal: isCenter ? 'center' : 'left',
        wrapText: true
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };
    });

    // Выпадающий список статусов
    sheet.getCell(rowIdx, statusColIndex).dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: [`'Справочник'!$A$1:$A$${OFFICE_STATUSES.length}`]
    };
  });

  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, items.length + 1), column: EXCEL_COLUMNS.length }
  };
}

function addStatusesReferenceSheet(workbook) {
  const listsSheet = workbook.addWorksheet('Справочник', { state: 'hidden' });
  OFFICE_STATUSES.forEach((s, idx) => {
    listsSheet.getCell(`A${idx + 1}`).value = s;
  });
}

function triggerDownload(buffer, filename) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Для НКО / одной задачи: строго 1 лист с самой задачей в новом дизайне
export async function downloadSubmissionExcel(submission) {
  if (!submission) return;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Проектный офис РАНХиГС (ИГСУ)';
  workbook.created = new Date();

  addStatusesReferenceSheet(workbook);
  populateSheet(workbook, 'Заявка', [submission]);

  const buffer = await workbook.xlsx.writeBuffer();
  const safeId = String(submission.id || 'task').replace(/[^a-zA-Z0-9_-]/g, '_');
  triggerDownload(buffer, `zayavka_${safeId}.xlsx`);
}

// Для Проектного офиса: общий лист «Все заявки» + отдельный лист на каждое направление ИГСУ
export async function downloadAllSubmissionsExcel(submissions = []) {
  if (!Array.isArray(submissions) || submissions.length === 0) return;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Проектный офис РАНХиГС (ИГСУ)';
  workbook.created = new Date();

  addStatusesReferenceSheet(workbook);
  populateSheet(workbook, 'Все заявки', submissions);

  IGSU_SHEETS.forEach(({ sheetName, fullName }) => {
    const filtered = submissions.filter((item) => getDirectionsList(item).includes(fullName));
    populateSheet(workbook, sheetName, filtered);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const dateStr = new Date().toISOString().slice(0, 10);
  triggerDownload(buffer, `proektny_ofis_zayavki_${dateStr}.xlsx`);
}
