const { google } = require('googleapis');

let _sheets = null;

function getSheetsClient() {
  if (_sheets) return _sheets;
  const auth = new google.auth.JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: (() => {
      let k = (process.env.GOOGLE_PRIVATE_KEY || '').replace(/^["']|["']$/g, '');
      if (!k.startsWith('-----')) k = Buffer.from(k, 'base64').toString('utf8');
      return k.replace(/\\n/g, '\n');
    })(),
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });
  _sheets = google.sheets({ version: 'v4', auth });
  return _sheets;
}

async function getSheetRange(sheetName, range) {
  const sheets = getSheetsClient();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: process.env.GOOGLE_SPREADSHEET_ID,
    range: `${sheetName}!${range}`,
    valueRenderOption: 'UNFORMATTED_VALUE',
    dateTimeRenderOption: 'FORMATTED_STRING',
  });
  return response.data.values || [];
}

module.exports = { getSheetRange };
